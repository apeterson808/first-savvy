/*
# Clean Posting System Rebuild — QuickBooks-style staging area

## Problem
The current system creates draft journal entries (JEs) the moment a transaction
is inserted, then syncs them on every edit, voids/absorbs them during transfer
pairing, and restores suspense lines on undo. This draft-JE infrastructure has
been the source of dozens of bug-fix migrations.

## Solution
Replace the entire system with a clean two-state model:
- **Pending transactions** are pure staging rows with NO journal entry.
- **Posting** creates the official JE from scratch at post time.
- **Undoing** deletes the JE entirely (gaps in JE numbers are normal).
- **Transfer pairing** only sets transaction fields — no JE manipulation.

## What This Migration Does

### 1. Drops old triggers
- `create_draft_je_on_insert_trigger` on transactions (auto-creates draft JE)
- `sync_je_on_transaction_update_trigger` on transactions (syncs draft JE on edit)

### 2. Drops old functions
- `create_draft_je_on_transaction_insert()` — trigger function for draft JE creation
- `sync_je_on_transaction_update()` — trigger function for draft JE sync
- `backfill_draft_jes_for_profile()` — recreated draft JEs for pending transactions
- `get_je_debit_side_for_bank()` — replaced with internal logic inside new functions

### 3. Rewrites core functions
- `rpc_post_transaction()` — builds JE from scratch at post time (no draft promotion)
- `undo_posted_transaction()` — deletes JE entirely (no demote-to-draft)
- `pair_transfer_transactions()` — only sets transaction fields (no JE void/absorb)
- `unpair_transfer_transactions()` — only clears transaction fields (no JE restore)
- `apply_transfer_match()` — calls simplified pairing function
- `reset_transactions_to_pending()` — no longer recreates draft JEs

### 4. Data cleanup (order matters: clear FK refs before deleting JEs)
- Clear journal_entry_id, current_journal_entry_id, original_journal_entry_id on pending transactions
- Delete all draft and voided journal entry lines (except opening balance)
- Delete all draft and voided journal entries (except opening balance)
- Clear paired_journal_entry_id on all journal entries

### 5. Security
- All functions remain SECURITY DEFINER with search_path = public
- Execute grants maintained for authenticated role
- RLS not affected (no new tables)

## Important Notes
1. Posted transactions and their posted JEs are untouched.
2. Opening balance JEs are preserved.
3. JE number gaps from undos are normal and expected in professional accounting.
4. The `draft` and `voided` JE statuses remain in the constraint but will never
   be used by the new system — they are kept for historical safety.
*/

-- ============================================================
-- 1. Drop old triggers
-- ============================================================
DROP TRIGGER IF EXISTS create_draft_je_on_insert_trigger ON transactions;
DROP TRIGGER IF EXISTS sync_je_on_transaction_update_trigger ON transactions;

-- ============================================================
-- 2. Drop old helper functions (must drop before recreating with different params)
-- ============================================================
DROP FUNCTION IF EXISTS create_draft_je_on_transaction_insert();
DROP FUNCTION IF EXISTS sync_je_on_transaction_update();
DROP FUNCTION IF EXISTS backfill_draft_jes_for_profile(uuid);
DROP FUNCTION IF EXISTS get_je_debit_side_for_bank(text, text, numeric);

-- Drop functions that will be recreated with different parameter names
DROP FUNCTION IF EXISTS pair_transfer_transactions(uuid, uuid);
DROP FUNCTION IF EXISTS unpair_transfer_transactions(uuid);
DROP FUNCTION IF EXISTS apply_transfer_match(uuid, uuid);

-- ============================================================
-- 3. Data cleanup — MUST clear FK references BEFORE deleting JEs
-- ============================================================

-- Step 3a: Clear JE references on pending transactions
UPDATE transactions
SET
  journal_entry_id          = NULL,
  current_journal_entry_id  = NULL,
  original_journal_entry_id = NULL
WHERE status = 'pending';

-- Step 3b: Clear JE references that point to draft/voided JEs (except opening balance)
UPDATE transactions
SET
  journal_entry_id          = NULL,
  current_journal_entry_id  = NULL,
  original_journal_entry_id = NULL
WHERE current_journal_entry_id IN (
    SELECT id FROM journal_entries
    WHERE status IN ('draft', 'voided') AND entry_type != 'opening_balance'
  )
  OR journal_entry_id IN (
    SELECT id FROM journal_entries
    WHERE status IN ('draft', 'voided') AND entry_type != 'opening_balance'
  )
  OR original_journal_entry_id IN (
    SELECT id FROM journal_entries
    WHERE status IN ('draft', 'voided') AND entry_type != 'opening_balance'
  );

-- Step 3c: Delete draft/voided JE lines (except opening balance)
DELETE FROM journal_entry_lines
WHERE journal_entry_id IN (
  SELECT id FROM journal_entries
  WHERE status IN ('draft', 'voided')
    AND entry_type != 'opening_balance'
);

-- Step 3d: Delete draft/voided JEs (except opening balance)
DELETE FROM journal_entries
WHERE status IN ('draft', 'voided')
  AND entry_type != 'opening_balance';

-- Step 3e: Clear paired_journal_entry_id on all JEs
UPDATE journal_entries
SET paired_journal_entry_id = NULL
WHERE paired_journal_entry_id IS NOT NULL;

-- ============================================================
-- 4. Rewrite rpc_post_transaction — build JE from scratch at post time
-- ============================================================
CREATE OR REPLACE FUNCTION public.rpc_post_transaction(p_transaction_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  v_tx             record;
  v_paired_tx      record;
  v_je_id          uuid;
  v_entry_number   text;
  v_bank_class     text;
  v_paired_bank_class text;
  v_suspense_id    uuid;
  v_category_id    uuid;
  v_paired_category_id uuid;
  v_amount         numeric;
  v_paired_amount  numeric;
  v_description    text;
  v_entry_type     text;
  v_bank_is_debit  boolean;
  v_line_num       integer;
  v_total_debits   numeric;
  v_total_credits  numeric;
  v_actor_user_id  uuid;
  v_actor_display_name text;
  v_split          record;
BEGIN
  SELECT * INTO v_tx FROM transactions WHERE id = p_transaction_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Transaction not found: %', p_transaction_id;
  END IF;

  IF NOT has_profile_access(v_tx.profile_id) THEN
    RAISE EXCEPTION 'Access denied';
  END IF;

  IF v_tx.status = 'voided' THEN
    RAISE EXCEPTION 'Cannot post a voided transaction';
  END IF;

  IF v_tx.status = 'posted' THEN
    RAISE EXCEPTION 'Transaction is already posted';
  END IF;

  -- Get bank account class
  SELECT class INTO v_bank_class
  FROM user_chart_of_accounts WHERE id = v_tx.bank_account_id;

  IF v_bank_class IS NULL THEN
    RAISE EXCEPTION 'Bank account not found or has no class';
  END IF;

  -- Category required (except transfers, credit card payments, splits)
  IF v_tx.type NOT IN ('transfer', 'credit_card_payment')
  AND v_tx.paired_transfer_id IS NULL
  AND COALESCE(v_tx.is_transfer_pair, false) = false
  AND COALESCE(v_tx.is_split, false) = false
  AND v_tx.category_account_id IS NULL THEN
    IF v_tx.type = 'income' AND v_bank_class = 'liability' THEN
      RAISE EXCEPTION 'Cannot post credit card payment: must be categorized or marked as a transfer first';
    ELSE
      RAISE EXCEPTION 'Cannot post transaction: category is required';
    END IF;
  END IF;

  -- For non-split, non-transfer: verify category is not suspense (9999)
  IF v_tx.type NOT IN ('transfer', 'credit_card_payment')
  AND v_tx.paired_transfer_id IS NULL
  AND COALESCE(v_tx.is_transfer_pair, false) = false
  AND NOT COALESCE(v_tx.is_split, false) THEN
    SELECT id INTO v_suspense_id
    FROM user_chart_of_accounts
    WHERE profile_id = v_tx.profile_id
      AND account_number = 9999
      AND is_system_account = true
    LIMIT 1;

    IF v_suspense_id IS NOT NULL AND v_tx.category_account_id = v_suspense_id THEN
      RAISE EXCEPTION 'Cannot post transaction: category is required. Assign a category before posting.';
    END IF;
  END IF;

  v_amount      := ABS(COALESCE(v_tx.amount, 0));
  v_description := COALESCE(v_tx.description, v_tx.original_description, '');

  IF v_amount = 0 THEN
    RAISE EXCEPTION 'Cannot post a transaction with zero amount';
  END IF;

  -- Determine entry type
  v_entry_type := CASE v_tx.type
    WHEN 'transfer'   THEN 'transfer'
    WHEN 'income'     THEN
      CASE v_bank_class WHEN 'liability' THEN 'charge' ELSE 'deposit' END
    WHEN 'expense'    THEN
      CASE v_bank_class WHEN 'liability' THEN 'charge' ELSE 'withdrawal' END
    ELSE 'adjustment'
  END;

  -- Determine bank debit/credit direction
  v_bank_is_debit := CASE
    WHEN v_tx.type = 'income'   THEN true
    WHEN v_tx.type = 'expense'  THEN false
    WHEN v_tx.type = 'transfer' THEN true
    ELSE true
  END;

  -- Capture actor
  v_actor_user_id := auth.uid();
  IF v_actor_user_id IS NOT NULL THEN
    SELECT COALESCE(
      NULLIF(TRIM(COALESCE(display_name, '')), ''),
      NULLIF(TRIM(COALESCE(first_name, '') || ' ' || COALESCE(last_name, '')), '')
    )
    INTO v_actor_display_name
    FROM user_settings WHERE id = v_actor_user_id;
  END IF;

  PERFORM set_config('app.actor_user_id', COALESCE(v_actor_user_id::text, ''), true);
  PERFORM set_config('app.actor_display_name', COALESCE(v_actor_display_name, ''), true);
  PERFORM set_config('app.internal_status_write', 'true', true);

  -- Create the journal entry from scratch
  v_entry_number := get_next_je_number(v_tx.profile_id);

  INSERT INTO journal_entries (
    profile_id, user_id, entry_number, entry_date,
    description, status, entry_type,
    posted_at, posted_by, created_by_user_id
  ) VALUES (
    v_tx.profile_id, v_tx.user_id, v_entry_number,
    COALESCE(v_tx.date, CURRENT_DATE),
    v_description, 'posted', v_entry_type,
    now(), v_actor_user_id, v_tx.user_id
  ) RETURNING id INTO v_je_id;

  v_line_num := 0;

  IF v_tx.paired_transfer_id IS NOT NULL THEN
    -- Paired transfer: single shared JE with 4 lines
    SELECT * INTO v_paired_tx FROM transactions WHERE id = v_tx.paired_transfer_id;

    IF NOT FOUND THEN
      RAISE EXCEPTION 'Paired transaction not found';
    END IF;

    v_paired_amount  := ABS(COALESCE(v_paired_tx.amount, 0));
    SELECT class INTO v_paired_bank_class
    FROM user_chart_of_accounts WHERE id = v_paired_tx.bank_account_id;

    -- Primary bank line
    v_line_num := v_line_num + 1;
    INSERT INTO journal_entry_lines (
      journal_entry_id, profile_id, user_id, account_id, line_number,
      debit_amount, credit_amount, description
    ) VALUES (
      v_je_id, v_tx.profile_id, v_tx.user_id, v_tx.bank_account_id, v_line_num,
      CASE WHEN v_bank_is_debit     THEN v_amount ELSE NULL END,
      CASE WHEN NOT v_bank_is_debit THEN v_amount ELSE NULL END,
      v_description
    );

    -- Paired bank line (opposite direction)
    v_line_num := v_line_num + 1;
    INSERT INTO journal_entry_lines (
      journal_entry_id, profile_id, user_id, account_id, line_number,
      debit_amount, credit_amount, description
    ) VALUES (
      v_je_id, v_paired_tx.profile_id, v_paired_tx.user_id, v_paired_tx.bank_account_id, v_line_num,
      CASE WHEN NOT v_bank_is_debit     THEN v_paired_amount ELSE NULL END,
      CASE WHEN v_bank_is_debit         THEN v_paired_amount ELSE NULL END,
      v_description
    );

    -- Primary category line (if assigned, else suspense)
    v_category_id := v_tx.category_account_id;
    IF v_category_id IS NULL THEN
      SELECT id INTO v_suspense_id
      FROM user_chart_of_accounts
      WHERE profile_id = v_tx.profile_id AND account_number = 9999 AND is_system_account = true
      LIMIT 1;
      v_category_id := v_suspense_id;
    END IF;
    IF v_category_id IS NOT NULL THEN
      v_line_num := v_line_num + 1;
      INSERT INTO journal_entry_lines (
        journal_entry_id, profile_id, user_id, account_id, line_number,
        debit_amount, credit_amount, description
      ) VALUES (
        v_je_id, v_tx.profile_id, v_tx.user_id, v_category_id, v_line_num,
        CASE WHEN NOT v_bank_is_debit THEN v_amount ELSE NULL END,
        CASE WHEN v_bank_is_debit     THEN v_amount ELSE NULL END,
        v_description
      );
    END IF;

    -- Paired category line (if assigned, else suspense)
    v_paired_category_id := v_paired_tx.category_account_id;
    IF v_paired_category_id IS NULL THEN
      SELECT id INTO v_suspense_id
      FROM user_chart_of_accounts
      WHERE profile_id = v_paired_tx.profile_id AND account_number = 9999 AND is_system_account = true
      LIMIT 1;
      v_paired_category_id := v_suspense_id;
    END IF;
    IF v_paired_category_id IS NOT NULL THEN
      v_line_num := v_line_num + 1;
      INSERT INTO journal_entry_lines (
        journal_entry_id, profile_id, user_id, account_id, line_number,
        debit_amount, credit_amount, description
      ) VALUES (
        v_je_id, v_paired_tx.profile_id, v_paired_tx.user_id, v_paired_category_id, v_line_num,
        CASE WHEN v_bank_is_debit     THEN v_paired_amount ELSE NULL END,
        CASE WHEN NOT v_bank_is_debit THEN v_paired_amount ELSE NULL END,
        v_description
      );
    END IF;

    -- Validate balanced
    SELECT COALESCE(SUM(debit_amount), 0), COALESCE(SUM(credit_amount), 0)
    INTO v_total_debits, v_total_credits
    FROM journal_entry_lines WHERE journal_entry_id = v_je_id;

    IF ABS(v_total_debits - v_total_credits) > 0.01 THEN
      RAISE EXCEPTION 'Transfer journal entry is not balanced (debits: %, credits: %)',
        v_total_debits, v_total_credits;
    END IF;

    -- Link JE to both transactions and mark posted
    UPDATE transactions SET
      status = 'posted',
      journal_entry_id = v_je_id,
      current_journal_entry_id = v_je_id,
      original_journal_entry_id = v_je_id
    WHERE id = p_transaction_id;

    UPDATE transactions SET
      status = 'posted',
      journal_entry_id = v_je_id,
      current_journal_entry_id = v_je_id,
      original_journal_entry_id = v_je_id
    WHERE id = v_paired_tx.id;

    -- Audit logs for both sides
    INSERT INTO audit_logs (profile_id, user_id, actor_display_name, action, entity_type, entity_id, description, metadata)
    VALUES (
      v_tx.profile_id, COALESCE(v_actor_user_id, v_tx.user_id), v_actor_display_name,
      'post_transaction', 'transaction', p_transaction_id,
      v_entry_number || ': ' || v_description,
      jsonb_build_object('entry_number', v_entry_number, 'journal_entry_id', v_je_id, 'transaction_id', p_transaction_id, 'amount', v_tx.amount)
    );

    INSERT INTO audit_logs (profile_id, user_id, actor_display_name, action, entity_type, entity_id, description, metadata)
    VALUES (
      v_paired_tx.profile_id, COALESCE(v_actor_user_id, v_paired_tx.user_id), v_actor_display_name,
      'post_transaction', 'transaction', v_paired_tx.id,
      v_entry_number || ': ' || COALESCE(v_paired_tx.description, v_paired_tx.original_description, ''),
      jsonb_build_object('entry_number', v_entry_number, 'journal_entry_id', v_je_id, 'transaction_id', v_paired_tx.id, 'amount', v_paired_tx.amount, 'paired_with', p_transaction_id)
    );

  ELSIF COALESCE(v_tx.is_split, false) THEN
    -- Split transaction: bank line + split category lines
    v_line_num := v_line_num + 1;
    INSERT INTO journal_entry_lines (
      journal_entry_id, profile_id, user_id, account_id, line_number,
      debit_amount, credit_amount, description
    ) VALUES (
      v_je_id, v_tx.profile_id, v_tx.user_id, v_tx.bank_account_id, v_line_num,
      CASE WHEN v_bank_is_debit     THEN v_amount ELSE NULL END,
      CASE WHEN NOT v_bank_is_debit THEN v_amount ELSE NULL END,
      v_description
    );

    FOR v_split IN
      SELECT * FROM transaction_splits WHERE transaction_id = p_transaction_id ORDER BY created_at
    LOOP
      v_line_num := v_line_num + 1;
      INSERT INTO journal_entry_lines (
        journal_entry_id, profile_id, user_id, account_id, line_number,
        debit_amount, credit_amount, description
      ) VALUES (
        v_je_id, v_tx.profile_id, v_tx.user_id, v_split.category_account_id, v_line_num,
        CASE WHEN NOT v_bank_is_debit THEN ABS(v_split.amount) ELSE NULL END,
        CASE WHEN v_bank_is_debit     THEN ABS(v_split.amount) ELSE NULL END,
        COALESCE(v_split.description, v_description)
      );
    END LOOP;

    -- Validate balanced
    SELECT COALESCE(SUM(debit_amount), 0), COALESCE(SUM(credit_amount), 0)
    INTO v_total_debits, v_total_credits
    FROM journal_entry_lines WHERE journal_entry_id = v_je_id;

    IF ABS(v_total_debits - v_total_credits) > 0.01 THEN
      RAISE EXCEPTION 'Split journal entry is not balanced (debits: %, credits: %)',
        v_total_debits, v_total_credits;
    END IF;

    UPDATE transactions SET
      status = 'posted',
      journal_entry_id = v_je_id,
      current_journal_entry_id = v_je_id,
      original_journal_entry_id = v_je_id
    WHERE id = p_transaction_id;

    INSERT INTO audit_logs (profile_id, user_id, actor_display_name, action, entity_type, entity_id, description, metadata)
    VALUES (
      v_tx.profile_id, COALESCE(v_actor_user_id, v_tx.user_id), v_actor_display_name,
      'post_transaction', 'transaction', p_transaction_id,
      v_entry_number || ': ' || v_description,
      jsonb_build_object('entry_number', v_entry_number, 'journal_entry_id', v_je_id, 'transaction_id', p_transaction_id, 'amount', v_tx.amount)
    );

  ELSE
    -- Standard transaction: bank line + category line
    v_line_num := v_line_num + 1;
    INSERT INTO journal_entry_lines (
      journal_entry_id, profile_id, user_id, account_id, line_number,
      debit_amount, credit_amount, description
    ) VALUES (
      v_je_id, v_tx.profile_id, v_tx.user_id, v_tx.bank_account_id, v_line_num,
      CASE WHEN v_bank_is_debit     THEN v_amount ELSE NULL END,
      CASE WHEN NOT v_bank_is_debit THEN v_amount ELSE NULL END,
      v_description
    );

    v_category_id := v_tx.category_account_id;
    IF v_category_id IS NULL THEN
      SELECT id INTO v_suspense_id
      FROM user_chart_of_accounts
      WHERE profile_id = v_tx.profile_id AND account_number = 9999 AND is_system_account = true
      LIMIT 1;
      v_category_id := v_suspense_id;
    END IF;
    IF v_category_id IS NOT NULL THEN
      v_line_num := v_line_num + 1;
      INSERT INTO journal_entry_lines (
        journal_entry_id, profile_id, user_id, account_id, line_number,
        debit_amount, credit_amount, description
      ) VALUES (
        v_je_id, v_tx.profile_id, v_tx.user_id, v_category_id, v_line_num,
        CASE WHEN NOT v_bank_is_debit THEN v_amount ELSE NULL END,
        CASE WHEN v_bank_is_debit     THEN v_amount ELSE NULL END,
        v_description
      );
    END IF;

    -- Validate balanced
    SELECT COALESCE(SUM(debit_amount), 0), COALESCE(SUM(credit_amount), 0)
    INTO v_total_debits, v_total_credits
    FROM journal_entry_lines WHERE journal_entry_id = v_je_id;

    IF ABS(v_total_debits - v_total_credits) > 0.01 THEN
      RAISE EXCEPTION 'Journal entry is not balanced (debits: %, credits: %)',
        v_total_debits, v_total_credits;
    END IF;

    UPDATE transactions SET
      status = 'posted',
      journal_entry_id = v_je_id,
      current_journal_entry_id = v_je_id,
      original_journal_entry_id = v_je_id
    WHERE id = p_transaction_id;

    INSERT INTO audit_logs (profile_id, user_id, actor_display_name, action, entity_type, entity_id, description, metadata)
    VALUES (
      v_tx.profile_id, COALESCE(v_actor_user_id, v_tx.user_id), v_actor_display_name,
      'post_transaction', 'transaction', p_transaction_id,
      v_entry_number || ': ' || v_description,
      jsonb_build_object('entry_number', v_entry_number, 'journal_entry_id', v_je_id, 'transaction_id', p_transaction_id, 'amount', v_tx.amount)
    );
  END IF;

  PERFORM set_config('app.internal_status_write', 'false', true);
  PERFORM set_config('app.actor_user_id', '', true);
  PERFORM set_config('app.actor_display_name', '', true);

  RETURN jsonb_build_object('success', true, 'journal_entry_id', v_je_id, 'entry_number', v_entry_number);

EXCEPTION WHEN OTHERS THEN
  PERFORM set_config('app.internal_status_write', 'false', true);
  PERFORM set_config('app.actor_user_id', '', true);
  PERFORM set_config('app.actor_display_name', '', true);
  RAISE;
END;
$function$;

-- ============================================================
-- 5. Rewrite undo_posted_transaction — delete JE entirely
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

    -- Delete JE lines and JE entirely
    DELETE FROM journal_entry_lines WHERE journal_entry_id = v_je_id;
    DELETE FROM journal_entries WHERE id = v_je_id;

    -- Reset both transactions to pending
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

    -- Delete JE lines and JE entirely
    DELETE FROM journal_entry_lines WHERE journal_entry_id = v_je_id;
    DELETE FROM journal_entries WHERE id = v_je_id;

    -- Reset transaction to pending
    UPDATE transactions SET
      status = 'pending',
      journal_entry_id = NULL,
      current_journal_entry_id = NULL,
      original_journal_entry_id = NULL,
      updated_at = now()
    WHERE id = p_transaction_id;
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
-- 6. Rewrite pair_transfer_transactions — only set transaction fields
-- ============================================================
CREATE OR REPLACE FUNCTION public.pair_transfer_transactions(
  p_tx_id_1 uuid,
  p_tx_id_2 uuid
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  v_tx1 record;
  v_tx2 record;
BEGIN
  SELECT * INTO v_tx1 FROM transactions WHERE id = p_tx_id_1;
  SELECT * INTO v_tx2 FROM transactions WHERE id = p_tx_id_2;

  IF NOT FOUND OR v_tx1 IS NULL THEN
    RAISE EXCEPTION 'Transaction 1 not found';
  END IF;
  IF NOT FOUND OR v_tx2 IS NULL THEN
    RAISE EXCEPTION 'Transaction 2 not found';
  END IF;

  IF NOT has_profile_access(v_tx1.profile_id) OR NOT has_profile_access(v_tx2.profile_id) THEN
    RAISE EXCEPTION 'Access denied';
  END IF;

  IF v_tx1.status != 'pending' OR v_tx2.status != 'pending' THEN
    RAISE EXCEPTION 'Both transactions must be pending to pair';
  END IF;

  -- Set pairing fields on both transactions (no JE manipulation)
  UPDATE transactions SET
    paired_transfer_id = p_tx_id_2,
    is_transfer_pair = true,
    type = 'transfer'
  WHERE id = p_tx_id_1;

  UPDATE transactions SET
    paired_transfer_id = p_tx_id_1,
    is_transfer_pair = true,
    type = 'transfer'
  WHERE id = p_tx_id_2;

  RETURN jsonb_build_object('success', true, 'paired', true);
END;
$function$;

-- ============================================================
-- 7. Rewrite unpair_transfer_transactions — only clear transaction fields
-- ============================================================
CREATE OR REPLACE FUNCTION public.unpair_transfer_transactions(p_tx_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  v_tx record;
  v_paired_id uuid;
BEGIN
  SELECT * INTO v_tx FROM transactions WHERE id = p_tx_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Transaction not found';
  END IF;

  IF NOT has_profile_access(v_tx.profile_id) THEN
    RAISE EXCEPTION 'Access denied';
  END IF;

  v_paired_id := v_tx.paired_transfer_id;

  -- Clear pairing on primary (no JE restore needed)
  UPDATE transactions SET
    paired_transfer_id = NULL,
    is_transfer_pair = false,
    type = COALESCE(original_type, type)
  WHERE id = p_tx_id;

  -- Clear pairing on paired
  IF v_paired_id IS NOT NULL THEN
    UPDATE transactions SET
      paired_transfer_id = NULL,
      is_transfer_pair = false,
      type = COALESCE(original_type, type)
    WHERE id = v_paired_id;
  END IF;

  RETURN jsonb_build_object('success', true, 'unpaired', true);
END;
$function$;

-- ============================================================
-- 8. Rewrite apply_transfer_match — call simplified pairing
-- ============================================================
CREATE OR REPLACE FUNCTION public.apply_transfer_match(
  p_suggestion_id uuid,
  p_profile_id uuid
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  v_suggestion record;
BEGIN
  SELECT * INTO v_suggestion FROM transfer_match_suggestions
  WHERE id = p_suggestion_id AND profile_id = p_profile_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Transfer match suggestion not found';
  END IF;

  IF NOT has_profile_access(p_profile_id) THEN
    RAISE EXCEPTION 'Access denied';
  END IF;

  -- Pair the two transactions (no JE manipulation)
  PERFORM pair_transfer_transactions(v_suggestion.transaction_id_1, v_suggestion.transaction_id_2);

  -- Mark suggestion as applied
  UPDATE transfer_match_suggestions
  SET status = 'applied', updated_at = now()
  WHERE id = p_suggestion_id;

  RETURN jsonb_build_object('success', true);
END;
$function$;

-- ============================================================
-- 9. Rewrite reset_transactions_to_pending — no draft JE recreation
-- ============================================================
CREATE OR REPLACE FUNCTION public.reset_transactions_to_pending(p_profile_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  v_transactions_reset int := 0;
BEGIN
  IF NOT EXISTS (SELECT 1 FROM profiles WHERE id = p_profile_id) THEN
    RAISE EXCEPTION 'Profile not found';
  END IF;

  IF NOT has_profile_access(p_profile_id) THEN
    RAISE EXCEPTION 'Access denied';
  END IF;

  PERFORM set_config('app.internal_status_write', 'true', true);

  -- Delete transaction splits first (FK dependency)
  DELETE FROM transaction_splits
  WHERE transaction_id IN (
    SELECT id FROM transactions WHERE profile_id = p_profile_id
  );

  -- Reset all transactions to pending, clear all enrichment fields
  UPDATE transactions
  SET
    status                     = 'pending',
    journal_entry_id           = NULL,
    current_journal_entry_id   = NULL,
    original_journal_entry_id  = NULL,
    category_account_id        = NULL,
    contact_id                 = NULL,
    contact_manually_set       = false,
    applied_rule_id            = NULL,
    type                       = COALESCE(original_type, type),
    paired_transfer_id         = NULL,
    is_transfer_pair           = false
  WHERE profile_id = p_profile_id
    AND status IN ('posted', 'pending');
  GET DIAGNOSTICS v_transactions_reset = ROW_COUNT;

  -- Delete journal entry lines for non-opening-balance entries
  DELETE FROM journal_entry_lines
  WHERE profile_id = p_profile_id
    AND journal_entry_id IN (
      SELECT id FROM journal_entries
      WHERE profile_id = p_profile_id
        AND entry_type != 'opening_balance'
    );

  -- Delete all non-opening-balance journal entries
  DELETE FROM journal_entries
  WHERE profile_id = p_profile_id
    AND entry_type != 'opening_balance';

  -- Reset JE sequence
  DELETE FROM journal_entry_sequences
  WHERE profile_id = p_profile_id;

  -- Clear audit logs for this profile
  DELETE FROM audit_logs
  WHERE profile_id = p_profile_id;

  PERFORM set_config('app.internal_status_write', 'false', true);

  RETURN jsonb_build_object(
    'success', true,
    'transactions_reset', v_transactions_reset
  );

EXCEPTION WHEN OTHERS THEN
  PERFORM set_config('app.internal_status_write', 'false', true);
  RAISE;
END;
$function$;

-- ============================================================
-- 10. Re-grant execute permissions
-- ============================================================
GRANT EXECUTE ON FUNCTION rpc_post_transaction(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION undo_posted_transaction(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION pair_transfer_transactions(uuid, uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION unpair_transfer_transactions(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION apply_transfer_match(uuid, uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION reset_transactions_to_pending(uuid) TO authenticated;