/*
# Fix Undo FK Ordering + Remove All Draft-System Remnants

## Problem
The undo_posted_transaction function deletes the journal entry BEFORE clearing
the transaction's foreign key references to it (current_journal_entry_id,
original_journal_entry_id). Those FKs have no ON DELETE action (default NO ACTION),
so the DELETE fails with a foreign key violation. Undo is completely broken.

A secondary bug: the frontend calls pair_transfer_transactions with old parameter
names (p_primary_tx_id, p_secondary_tx_id) but the clean rebuild renamed them to
(p_tx_id_1, p_tx_id_2). Transfer pairing from the UI is broken.

## What This Migration Does

### 1. Fixes undo_posted_transaction — clear FK refs before deleting JE
- Reorders both the standard and paired-transfer undo paths to:
  a) Write audit log (captures JE lines before deletion)
  b) Clear journal_entry_id, current_journal_entry_id, original_journal_entry_id
     on the transaction(s) — this removes the FK references
  c) Delete JE lines
  d) Delete the JE
  e) Set transaction status to 'pending'
- This eliminates the foreign key violation that was blocking undo.

### 2. Makes FK constraints forgiving (ON DELETE SET NULL)
- Alters transactions_current_journal_entry_id_fkey to ON DELETE SET NULL
- Alters transactions_original_journal_entry_id_fkey to ON DELETE SET NULL
- transactions_journal_entry_id_fkey already has ON DELETE SET NULL
- This prevents this class of bug from recurring — if a JE is ever deleted
  while still referenced, the references are cleared instead of raising an error.

### 3. Drops dead void_transaction function
- void_transaction(uuid) was part of the old void system where JEs were kept
  and marked voided. The new system deletes JEs on undo instead.
  This function is dead code — the frontend no longer calls it after this change.

### 4. Drops dead draft-system columns from journal_entries
- voided_at — was used to mark when a JE was voided in the old system
- void_reason — was used to record why a JE was voided (paired/replaced/user_voided)
- paired_journal_entry_id — was used to remember which primary JE absorbed a voided secondary
- edit_count — was incremented by the old sync trigger on every transaction edit
- edited_at — was set by the old sync trigger
- edited_by — was set by the old sync trigger

### 5. Cleans up status constraints
- transactions_status_check: remove 'voided' (new system only uses pending/posted)
- journal_entries_status_check: remove 'draft' and 'voided' (only posted/locked)
- journal_entries_void_reason_check: dropped entirely (column is gone)

### 6. Security
- All functions remain SECURITY DEFINER with search_path = public
- Execute grants maintained for authenticated role
- RLS not affected (no new tables)
*/

-- ============================================================
-- 1. Fix FK constraints to ON DELETE SET NULL
-- ============================================================
ALTER TABLE transactions
  DROP CONSTRAINT IF EXISTS transactions_current_journal_entry_id_fkey,
  ADD CONSTRAINT transactions_current_journal_entry_id_fkey
    FOREIGN KEY (current_journal_entry_id) REFERENCES journal_entries(id) ON DELETE SET NULL;

ALTER TABLE transactions
  DROP CONSTRAINT IF EXISTS transactions_original_journal_entry_id_fkey,
  ADD CONSTRAINT transactions_original_journal_entry_id_fkey
    FOREIGN KEY (original_journal_entry_id) REFERENCES journal_entries(id) ON DELETE SET NULL;

-- ============================================================
-- 2. Drop dead void_transaction function
-- ============================================================
DROP FUNCTION IF EXISTS void_transaction(uuid);

-- ============================================================
-- 3. Drop dead draft-system columns from journal_entries
-- ============================================================
ALTER TABLE journal_entries
  DROP COLUMN IF EXISTS voided_at,
  DROP COLUMN IF EXISTS void_reason,
  DROP COLUMN IF EXISTS paired_journal_entry_id,
  DROP COLUMN IF EXISTS edit_count,
  DROP COLUMN IF EXISTS edited_at,
  DROP COLUMN IF EXISTS edited_by;

-- ============================================================
-- 4. Clean up status constraints
-- ============================================================

-- Transactions: remove 'voided' from status check
ALTER TABLE transactions DROP CONSTRAINT IF EXISTS transactions_status_check;
ALTER TABLE transactions
  ADD CONSTRAINT transactions_status_check
    CHECK (status = ANY (ARRAY['pending'::text, 'posted'::text]));

-- Journal entries: remove 'draft' and 'voided' from status check
ALTER TABLE journal_entries DROP CONSTRAINT IF EXISTS journal_entries_status_check;
ALTER TABLE journal_entries
  ADD CONSTRAINT journal_entries_status_check
    CHECK (status = ANY (ARRAY['posted'::text, 'locked'::text]));

-- Drop void_reason check constraint (column is gone)
ALTER TABLE journal_entries DROP CONSTRAINT IF EXISTS journal_entries_void_reason_check;

-- ============================================================
-- 5. Rewrite undo_posted_transaction — clear FK refs before deleting JE
-- ============================================================
CREATE OR REPLACE FUNCTION public.undo_posted_transaction(p_transaction_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  v_user_id          uuid;
  v_profile_id      uuid;
  v_tx_status       text;
  v_tx_date         date;
  v_je_id           uuid;
  v_paired_id       uuid;
  v_entry_number    text;
  v_entry_type      text;
  v_entry_desc      text;
  v_actor_name      text;
  v_lines_json      jsonb;
  v_paired_status   text;
  v_paired_date     date;
BEGIN
  v_user_id := auth.uid();

  IF v_user_id IS NULL THEN
    RETURN jsonb_build_object('success', false, 'error', 'Not authenticated');
  END IF;

  SELECT
    t.status, t.date, t.current_journal_entry_id, t.profile_id, t.paired_transfer_id
  INTO
    v_tx_status, v_tx_date, v_je_id, v_profile_id, v_paired_id
  FROM transactions t
  WHERE t.id = p_transaction_id
    AND has_profile_access(t.profile_id);

  IF NOT FOUND THEN
    RETURN jsonb_build_object('success', false, 'error', 'Transaction not found or access denied');
  END IF;

  IF v_tx_status != 'posted' THEN
    RETURN jsonb_build_object('success', false, 'error', 'Transaction is not posted');
  END IF;

  IF v_je_id IS NULL THEN
    RETURN jsonb_build_object('success', false, 'error', 'No journal entry found for this transaction');
  END IF;

  -- Get JE details
  SELECT entry_number, entry_type, description
  INTO v_entry_number, v_entry_type, v_entry_desc
  FROM journal_entries WHERE id = v_je_id;

  -- Capture all JE lines for the audit log before deleting
  SELECT jsonb_agg(jsonb_build_object(
    'account_id', jel.account_id,
    'debit_amount', jel.debit_amount,
    'credit_amount', jel.credit_amount,
    'line_number', jel.line_number
  ) ORDER BY jel.line_number)
  INTO v_lines_json
  FROM journal_entry_lines jel
  WHERE jel.journal_entry_id = v_je_id;

  -- Get actor display name
  SELECT COALESCE(
    NULLIF(TRIM(COALESCE(display_name, '')), ''),
    NULLIF(TRIM(COALESCE(first_name, '') || ' ' || COALESCE(last_name, '')), '')
  )
  INTO v_actor_name
  FROM user_settings WHERE id = v_user_id;

  PERFORM set_config('app.internal_status_write', 'true', true);

  IF v_paired_id IS NOT NULL THEN
    -- Paired transfer undo
    SELECT t.status, t.date INTO v_paired_status, v_paired_date
    FROM transactions t WHERE t.id = v_paired_id;

    -- Audit log for primary
    INSERT INTO audit_logs (profile_id, user_id, actor_display_name, action, entity_type, entity_id, description, metadata)
    VALUES (
      v_profile_id, v_user_id, v_actor_name,
      'undo_transaction', 'transaction', p_transaction_id,
      'Undid posting of ' || v_entry_number ||
        CASE WHEN v_entry_desc IS NOT NULL AND v_entry_desc != '' THEN ': ' || v_entry_desc ELSE '' END,
      jsonb_build_object(
        'entry_number', v_entry_number, 'entry_type', v_entry_type,
        'entry_description', v_entry_desc, 'transaction_date', v_tx_date,
        'journal_entry_id', v_je_id, 'transaction_id', p_transaction_id,
        'lines', COALESCE(v_lines_json, '[]'::jsonb)
      )
    );

    -- Audit log for paired
    INSERT INTO audit_logs (profile_id, user_id, actor_display_name, action, entity_type, entity_id, description, metadata)
    VALUES (
      v_profile_id, v_user_id, v_actor_name,
      'undo_transaction', 'transaction', v_paired_id,
      'Undid posting of ' || v_entry_number ||
        CASE WHEN v_entry_desc IS NOT NULL AND v_entry_desc != '' THEN ': ' || v_entry_desc ELSE '' END,
      jsonb_build_object(
        'entry_number', v_entry_number, 'entry_type', v_entry_type,
        'entry_description', v_entry_desc, 'transaction_date', v_paired_date,
        'journal_entry_id', v_je_id, 'transaction_id', v_paired_id,
        'lines', COALESCE(v_lines_json, '[]'::jsonb),
        'paired_with', p_transaction_id
      )
    );

    -- Step 1: Clear FK references on BOTH transactions (before deleting JE)
    UPDATE transactions SET
      status = 'pending',
      journal_entry_id = NULL,
      current_journal_entry_id = NULL,
      original_journal_entry_id = NULL,
      updated_at = now()
    WHERE id = p_transaction_id;

    UPDATE transactions SET
      status = 'pending',
      journal_entry_id = NULL,
      current_journal_entry_id = NULL,
      original_journal_entry_id = NULL,
      updated_at = now()
    WHERE id = v_paired_id;

    -- Step 2: Delete JE lines and JE (FK refs are now clear)
    DELETE FROM journal_entry_lines WHERE journal_entry_id = v_je_id;
    DELETE FROM journal_entries WHERE id = v_je_id;

  ELSE
    -- Standard undo
    INSERT INTO audit_logs (profile_id, user_id, actor_display_name, action, entity_type, entity_id, description, metadata)
    VALUES (
      v_profile_id, v_user_id, v_actor_name,
      'undo_transaction', 'transaction', p_transaction_id,
      'Undid posting of ' || v_entry_number ||
        CASE WHEN v_entry_desc IS NOT NULL AND v_entry_desc != '' THEN ': ' || v_entry_desc ELSE '' END,
      jsonb_build_object(
        'entry_number', v_entry_number, 'entry_type', v_entry_type,
        'entry_description', v_entry_desc, 'transaction_date', v_tx_date,
        'journal_entry_id', v_je_id, 'transaction_id', p_transaction_id,
        'lines', COALESCE(v_lines_json, '[]'::jsonb)
      )
    );

    -- Step 1: Clear FK references on the transaction (before deleting JE)
    UPDATE transactions SET
      status = 'pending',
      journal_entry_id = NULL,
      current_journal_entry_id = NULL,
      original_journal_entry_id = NULL,
      updated_at = now()
    WHERE id = p_transaction_id;

    -- Step 2: Delete JE lines and JE (FK refs are now clear)
    DELETE FROM journal_entry_lines WHERE journal_entry_id = v_je_id;
    DELETE FROM journal_entries WHERE id = v_je_id;
  END IF;

  PERFORM set_config('app.internal_status_write', 'false', true);

  RETURN jsonb_build_object(
    'success', true,
    'entry_number', v_entry_number,
    'message', 'Transaction moved back to pending'
  );
END;
$function$;

-- ============================================================
-- 6. Re-grant execute permission
-- ============================================================
GRANT EXECUTE ON FUNCTION undo_posted_transaction(uuid) TO authenticated;