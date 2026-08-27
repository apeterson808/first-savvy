-- Fix: When a transfer pair shares a single journal entry (the normal case
-- after pair_transfer_transactions absorbs the secondary JE), the post and
-- undo functions must handle the shared-JE case correctly.
--
-- Bug: rpc_post_transaction posts the shared JE, then checks if the paired
-- JE is NOT in ('locked','voided','posted') — but it IS 'posted' (just set),
-- so the paired transaction never gets marked posted.
--
-- Bug: undo_posted_transaction only undoes the paired side if its status is
-- 'posted', but when only one side was posted (due to the bug above), the
-- paired side stays 'pending' and is skipped, leaving the shared JE demoted
-- while the posted transaction loses its JE reference.

-- ============================================================
-- 1. Fix rpc_post_transaction — handle shared JE
-- ============================================================
CREATE OR REPLACE FUNCTION public.rpc_post_transaction(p_transaction_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  v_transaction record;
  v_paired_tx record;
  v_je_id uuid;
  v_paired_je_id uuid;
  v_je record;
  v_paired_je record;
  v_bank_class text;
  v_suspense_id uuid;
  v_has_suspense boolean;
  v_total_debits numeric;
  v_total_credits numeric;
  v_actor_user_id uuid;
  v_actor_display_name text;
BEGIN
  SELECT * INTO v_transaction FROM transactions WHERE id = p_transaction_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Transaction not found: %', p_transaction_id;
  END IF;

  IF NOT has_profile_access(v_transaction.profile_id) THEN
    RAISE EXCEPTION 'Access denied';
  END IF;

  IF v_transaction.status = 'voided' THEN
    RAISE EXCEPTION 'Cannot post a voided transaction';
  END IF;

  IF v_transaction.status = 'posted' THEN
    RAISE EXCEPTION 'Transaction is already posted';
  END IF;

  -- Get bank account class
  SELECT class INTO v_bank_class
  FROM user_chart_of_accounts WHERE id = v_transaction.bank_account_id;

  -- Category required (except transfers/paired)
  IF v_transaction.type NOT IN ('transfer', 'credit_card_payment')
  AND v_transaction.paired_transfer_id IS NULL
  AND COALESCE(v_transaction.is_transfer_pair, false) = false
  AND v_transaction.is_split = false
  AND v_transaction.category_account_id IS NULL THEN
    IF v_transaction.type = 'income' AND v_bank_class = 'liability' THEN
      RAISE EXCEPTION 'Cannot post credit card payment: must be categorized or marked as a transfer first';
    ELSE
      RAISE EXCEPTION 'Cannot post transaction: category is required';
    END IF;
  END IF;

  -- Find the JE to promote
  v_je_id := COALESCE(v_transaction.current_journal_entry_id, v_transaction.journal_entry_id);

  IF v_je_id IS NULL THEN
    RAISE EXCEPTION 'Transaction has no journal entry. This should not happen — contact support.';
  END IF;

  SELECT * INTO v_je FROM journal_entries WHERE id = v_je_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Journal entry not found for transaction';
  END IF;

  IF v_je.status = 'locked' THEN
    RAISE EXCEPTION 'Cannot post transaction: the accounting period is locked';
  END IF;

  IF v_je.status = 'voided' THEN
    RAISE EXCEPTION 'Cannot post transaction: journal entry is voided';
  END IF;

  -- Check that no suspense (Uncategorized) line remains
  SELECT id INTO v_suspense_id
  FROM user_chart_of_accounts
  WHERE profile_id = v_transaction.profile_id
  AND account_number = 9999
  AND is_system_account = true
  LIMIT 1;

  IF v_suspense_id IS NOT NULL THEN
    SELECT EXISTS(
      SELECT 1 FROM journal_entry_lines
      WHERE journal_entry_id = v_je_id AND account_id = v_suspense_id
    ) INTO v_has_suspense;

    IF v_has_suspense AND NOT v_transaction.is_split THEN
      RAISE EXCEPTION 'Cannot post transaction: category is required. Assign a category before posting.';
    END IF;
  END IF;

  -- Validate JE is balanced
  SELECT
    COALESCE(SUM(debit_amount), 0),
    COALESCE(SUM(credit_amount), 0)
  INTO v_total_debits, v_total_credits
  FROM journal_entry_lines
  WHERE journal_entry_id = v_je_id;

  IF ABS(v_total_debits - v_total_credits) > 0.01 THEN
    RAISE EXCEPTION 'Journal entry is not balanced (debits: %, credits: %)',
    v_total_debits, v_total_credits;
  END IF;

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

  -- Promote primary JE to posted
  UPDATE journal_entries
  SET
    status = 'posted',
    posted_at = now(),
    posted_by = v_actor_user_id
  WHERE id = v_je_id;

  -- Set primary transaction to posted
  UPDATE transactions
  SET status = 'posted'
  WHERE id = p_transaction_id
  RETURNING * INTO v_transaction;

  -- Audit log for primary transaction
  INSERT INTO audit_logs (
    profile_id, user_id, actor_display_name, action, entity_type, entity_id,
    description, metadata
  ) VALUES (
    v_transaction.profile_id,
    COALESCE(v_actor_user_id, v_transaction.user_id),
    v_actor_display_name,
    'post_transaction',
    'transaction',
    p_transaction_id,
    v_je.entry_number || ': ' || COALESCE(v_transaction.description, v_transaction.original_description, ''),
    jsonb_build_object(
      'entry_number', v_je.entry_number,
      'journal_entry_id', v_je_id,
      'transaction_id', p_transaction_id,
      'amount', v_transaction.amount
    )
  );

  -- ============================================================
  -- Atomic paired transfer posting
  -- ============================================================
  IF v_transaction.paired_transfer_id IS NOT NULL THEN
    SELECT * INTO v_paired_tx FROM transactions WHERE id = v_transaction.paired_transfer_id;

    IF FOUND AND v_paired_tx.status = 'pending' THEN
      v_paired_je_id := COALESCE(v_paired_tx.current_journal_entry_id, v_paired_tx.journal_entry_id);

      IF v_paired_je_id IS NOT NULL THEN
        -- Shared JE case: both transactions point to the same JE.
        -- The JE was already promoted to 'posted' above, so just mark
        -- the paired transaction as posted and write its audit log.
        IF v_paired_je_id = v_je_id THEN
          UPDATE transactions
          SET status = 'posted'
          WHERE id = v_paired_tx.id;

          INSERT INTO audit_logs (
            profile_id, user_id, actor_display_name, action, entity_type, entity_id,
            description, metadata
          ) VALUES (
            v_paired_tx.profile_id,
            COALESCE(v_actor_user_id, v_paired_tx.user_id),
            v_actor_display_name,
            'post_transaction',
            'transaction',
            v_paired_tx.id,
            v_je.entry_number || ': ' || COALESCE(v_paired_tx.description, v_paired_tx.original_description, ''),
            jsonb_build_object(
              'entry_number', v_je.entry_number,
              'journal_entry_id', v_paired_je_id,
              'transaction_id', v_paired_tx.id,
              'amount', v_paired_tx.amount,
              'paired_with', p_transaction_id
            )
          );
        ELSE
          -- Separate JE case: validate and promote the paired JE
          SELECT * INTO v_paired_je FROM journal_entries WHERE id = v_paired_je_id;

          IF FOUND AND v_paired_je.status NOT IN ('locked', 'voided', 'posted') THEN
            -- Validate paired JE is balanced
            SELECT
              COALESCE(SUM(debit_amount), 0),
              COALESCE(SUM(credit_amount), 0)
            INTO v_total_debits, v_total_credits
            FROM journal_entry_lines
            WHERE journal_entry_id = v_paired_je_id;

            IF ABS(v_total_debits - v_total_credits) > 0.01 THEN
              RAISE EXCEPTION 'Paired transfer journal entry is not balanced (debits: %, credits: %)',
              v_total_debits, v_total_credits;
            END IF;

            -- Promote paired JE to posted
            UPDATE journal_entries
            SET
              status = 'posted',
              posted_at = now(),
              posted_by = v_actor_user_id
            WHERE id = v_paired_je_id;

            -- Set paired transaction to posted
            UPDATE transactions
            SET status = 'posted'
            WHERE id = v_paired_tx.id;

            -- Audit log for paired transaction
            INSERT INTO audit_logs (
              profile_id, user_id, actor_display_name, action, entity_type, entity_id,
              description, metadata
            ) VALUES (
              v_paired_tx.profile_id,
              COALESCE(v_actor_user_id, v_paired_tx.user_id),
              v_actor_display_name,
              'post_transaction',
              'transaction',
              v_paired_tx.id,
              v_paired_je.entry_number || ': ' || COALESCE(v_paired_tx.description, v_paired_tx.original_description, ''),
              jsonb_build_object(
                'entry_number', v_paired_je.entry_number,
                'journal_entry_id', v_paired_je_id,
                'transaction_id', v_paired_tx.id,
                'amount', v_paired_tx.amount,
                'paired_with', p_transaction_id
              )
            );
          END IF;
        END IF;
      END IF;
    END IF;
  END IF;

  PERFORM set_config('app.internal_status_write', 'false', true);
  PERFORM set_config('app.actor_user_id', '', true);
  PERFORM set_config('app.actor_display_name', '', true);

  RETURN to_jsonb(v_transaction);

EXCEPTION WHEN OTHERS THEN
  PERFORM set_config('app.internal_status_write', 'false', true);
  PERFORM set_config('app.actor_user_id', '', true);
  PERFORM set_config('app.actor_display_name', '', true);
  RAISE;
END;
$function$;

-- ============================================================
-- 2. Fix undo_posted_transaction — handle shared JE and
--    already-pending paired side
-- ============================================================
CREATE OR REPLACE FUNCTION public.undo_posted_transaction(p_transaction_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  v_user_id          uuid;
  v_profile_id       uuid;
  v_transaction_status text;
  v_transaction_date date;
  v_journal_entry_id uuid;
  v_entry_number     text;
  v_entry_type       text;
  v_entry_description text;
  v_actor_display_name text;
  v_lines_json       jsonb;
  v_suspense_id      uuid;
  v_bank_account_id  uuid;
  v_bank_class       text;
  v_tx_type          text;
  v_tx_amount        numeric;
  v_bank_is_debit    boolean;

  v_paired_id        uuid;
  v_paired_status    text;
  v_paired_je_id     uuid;
  v_paired_je_status text;
  v_paired_date      date;
  v_paired_entry_number text;
  v_paired_entry_type text;
  v_paired_entry_description text;
  v_paired_lines_json jsonb;
  v_paired_bank_account_id uuid;
  v_paired_tx_type   text;
  v_paired_tx_amount numeric;
  v_paired_bank_is_debit boolean;
  v_paired_bank_class text;
BEGIN
  v_user_id := auth.uid();

  IF v_user_id IS NULL THEN
    RETURN jsonb_build_object('success', false, 'error', 'Not authenticated');
  END IF;

  SELECT
    t.status,
    t.date,
    t.current_journal_entry_id,
    t.profile_id,
    t.bank_account_id,
    t.type,
    t.amount,
    t.paired_transfer_id
  INTO
    v_transaction_status,
    v_transaction_date,
    v_journal_entry_id,
    v_profile_id,
    v_bank_account_id,
    v_tx_type,
    v_tx_amount,
    v_paired_id
  FROM transactions t
  WHERE t.id = p_transaction_id
  AND has_profile_access(t.profile_id);

  IF NOT FOUND THEN
    RETURN jsonb_build_object('success', false, 'error', 'Transaction not found or access denied');
  END IF;

  IF v_transaction_status != 'posted' THEN
    RETURN jsonb_build_object('success', false, 'error', 'Transaction is not posted');
  END IF;

  IF v_journal_entry_id IS NULL THEN
    RETURN jsonb_build_object('success', false, 'error', 'No journal entry found for this transaction');
  END IF;

  SELECT entry_number, entry_type, description
  INTO v_entry_number, v_entry_type, v_entry_description
  FROM journal_entries
  WHERE id = v_journal_entry_id;

  -- Capture all journal entry lines for the audit log before demoting
  SELECT jsonb_agg(jsonb_build_object(
    'account_id', jel.account_id,
    'debit_amount', jel.debit_amount,
    'credit_amount', jel.credit_amount,
    'line_number', jel.line_number
  ) ORDER BY jel.line_number)
  INTO v_lines_json
  FROM journal_entry_lines jel
  WHERE jel.journal_entry_id = v_journal_entry_id;

  SELECT COALESCE(
    NULLIF(TRIM(COALESCE(display_name, '')), ''),
    NULLIF(TRIM(COALESCE(first_name, '') || ' ' || COALESCE(last_name, '')), '')
  )
  INTO v_actor_display_name
  FROM user_settings
  WHERE id = v_user_id;

  -- Write audit log BEFORE making any changes
  INSERT INTO audit_logs (
    profile_id,
    user_id,
    actor_display_name,
    action,
    entity_type,
    entity_id,
    description,
    metadata
  ) VALUES (
    v_profile_id,
    v_user_id,
    v_actor_display_name,
    'undo_transaction',
    'transaction',
    p_transaction_id,
    'Undid posting of ' || v_entry_number ||
    CASE WHEN v_entry_description IS NOT NULL AND v_entry_description != ''
    THEN ': ' || v_entry_description
    ELSE ''
    END,
    jsonb_build_object(
      'entry_number',      v_entry_number,
      'entry_type',        v_entry_type,
      'entry_description', v_entry_description,
      'transaction_date',  v_transaction_date,
      'journal_entry_id',  v_journal_entry_id,
      'transaction_id',    p_transaction_id,
      'lines',             COALESCE(v_lines_json, '[]'::jsonb)
    )
  );

  PERFORM set_config('app.internal_status_write', 'true', true);

  -- Demote primary transaction back to pending
  UPDATE transactions
  SET
    status                    = 'pending',
    current_journal_entry_id  = NULL,
    original_journal_entry_id = NULL,
    updated_at                = now()
  WHERE id = p_transaction_id
  AND profile_id = v_profile_id;

  -- Demote primary journal entry back to draft
  UPDATE journal_entries
  SET
    status     = 'draft',
    posted_at  = NULL,
    posted_by  = NULL,
    updated_at = now()
  WHERE id = v_journal_entry_id
  AND profile_id = v_profile_id;

  -- Restore suspense line if primary transaction had no category
  SELECT id INTO v_suspense_id
  FROM user_chart_of_accounts
  WHERE profile_id = v_profile_id
  AND account_number = 9999
  AND is_system_account = true
  LIMIT 1;

  IF v_suspense_id IS NOT NULL AND v_bank_account_id IS NOT NULL THEN
    IF NOT EXISTS (
      SELECT 1 FROM transactions
      WHERE id = p_transaction_id AND category_account_id IS NOT NULL
    ) THEN
      v_bank_is_debit := get_je_debit_side_for_bank(
        (SELECT class FROM user_chart_of_accounts WHERE id = v_bank_account_id),
        COALESCE(v_tx_type, 'expense'),
        v_tx_amount
      );

      DELETE FROM journal_entry_lines
      WHERE journal_entry_id = v_journal_entry_id
      AND account_id != v_bank_account_id;

      INSERT INTO journal_entry_lines (
        journal_entry_id, profile_id, user_id, account_id, line_number,
        debit_amount, credit_amount, description
      ) SELECT
        v_journal_entry_id,
        v_profile_id,
        v_user_id,
        v_suspense_id,
        1,
        CASE WHEN NOT v_bank_is_debit THEN ABS(v_tx_amount) ELSE NULL END,
        CASE WHEN v_bank_is_debit     THEN ABS(v_tx_amount) ELSE NULL END,
        v_entry_description;
    END IF;
  END IF;

  -- ============================================================
  -- Atomic paired transfer undo
  -- ============================================================
  IF v_paired_id IS NOT NULL THEN
    SELECT
      t.status,
      t.current_journal_entry_id,
      t.journal_entry_id,
      t.date,
      t.bank_account_id,
      t.type,
      t.amount
    INTO
      v_paired_status,
      v_paired_je_id,
      v_paired_je_id,
      v_paired_date,
      v_paired_bank_account_id,
      v_paired_tx_type,
      v_paired_tx_amount
    FROM transactions t
    WHERE t.id = v_paired_id
    AND has_profile_access(t.profile_id);

    IF FOUND THEN
      -- Use journal_entry_id as fallback if current_journal_entry_id is NULL
      IF v_paired_je_id IS NULL THEN
        SELECT journal_entry_id INTO v_paired_je_id
        FROM transactions WHERE id = v_paired_id;
      END IF;

      -- Shared JE case: both transactions point to the same JE.
      -- The JE was already demoted above, so just mark the paired
      -- transaction as pending (if not already) and write its audit log.
      IF v_paired_je_id = v_journal_entry_id THEN
        IF v_paired_status != 'pending' THEN
          UPDATE transactions
          SET
            status                    = 'pending',
            current_journal_entry_id  = NULL,
            original_journal_entry_id = NULL,
            updated_at                = now()
          WHERE id = v_paired_id;
        END IF;

        -- Audit log for paired transaction
        INSERT INTO audit_logs (
          profile_id,
          user_id,
          actor_display_name,
          action,
          entity_type,
          entity_id,
          description,
          metadata
        ) VALUES (
          v_profile_id,
          v_user_id,
          v_actor_display_name,
          'undo_transaction',
          'transaction',
          v_paired_id,
          'Undid posting of ' || v_entry_number ||
          CASE WHEN v_entry_description IS NOT NULL AND v_entry_description != ''
          THEN ': ' || v_entry_description
          ELSE ''
          END,
          jsonb_build_object(
            'entry_number',      v_entry_number,
            'entry_type',        v_entry_type,
            'entry_description', v_entry_description,
            'transaction_date',  v_paired_date,
            'journal_entry_id',  v_journal_entry_id,
            'transaction_id',    v_paired_id,
            'lines',             COALESCE(v_lines_json, '[]'::jsonb),
            'paired_with',       p_transaction_id
          )
        );
      ELSE
        -- Separate JE case: only undo if the paired side is posted
        IF v_paired_status = 'posted' AND v_paired_je_id IS NOT NULL THEN
          SELECT status, entry_number, entry_type, description
          INTO v_paired_je_status, v_paired_entry_number, v_paired_entry_type, v_paired_entry_description
          FROM journal_entries
          WHERE id = v_paired_je_id;

          IF v_paired_je_status = 'posted' THEN
            -- Capture paired JE lines for audit
            SELECT jsonb_agg(jsonb_build_object(
              'account_id', jel.account_id,
              'debit_amount', jel.debit_amount,
              'credit_amount', jel.credit_amount,
              'line_number', jel.line_number
            ) ORDER BY jel.line_number)
            INTO v_paired_lines_json
            FROM journal_entry_lines jel
            WHERE jel.journal_entry_id = v_paired_je_id;

            -- Audit log for paired transaction
            INSERT INTO audit_logs (
              profile_id,
              user_id,
              actor_display_name,
              action,
              entity_type,
              entity_id,
              description,
              metadata
            ) VALUES (
              v_profile_id,
              v_user_id,
              v_actor_display_name,
              'undo_transaction',
              'transaction',
              v_paired_id,
              'Undid posting of ' || v_paired_entry_number ||
              CASE WHEN v_paired_entry_description IS NOT NULL AND v_paired_entry_description != ''
              THEN ': ' || v_paired_entry_description
              ELSE ''
              END,
              jsonb_build_object(
                'entry_number',      v_paired_entry_number,
                'entry_type',        v_paired_entry_type,
                'entry_description', v_paired_entry_description,
                'transaction_date',  v_paired_date,
                'journal_entry_id',  v_paired_je_id,
                'transaction_id',    v_paired_id,
                'lines',             COALESCE(v_paired_lines_json, '[]'::jsonb),
                'paired_with',       p_transaction_id
              )
            );

            -- Demote paired transaction
            UPDATE transactions
            SET
              status                    = 'pending',
              current_journal_entry_id  = NULL,
              original_journal_entry_id = NULL,
              updated_at                = now()
            WHERE id = v_paired_id;

            -- Demote paired JE
            UPDATE journal_entries
            SET
              status     = 'draft',
              posted_at  = NULL,
              posted_by  = NULL,
              updated_at = now()
            WHERE id = v_paired_je_id;

            -- Restore suspense line for paired transaction if no category
            IF v_suspense_id IS NOT NULL AND v_paired_bank_account_id IS NOT NULL THEN
              IF NOT EXISTS (
                SELECT 1 FROM transactions
                WHERE id = v_paired_id AND category_account_id IS NOT NULL
              ) THEN
                SELECT class INTO v_paired_bank_class
                FROM user_chart_of_accounts WHERE id = v_paired_bank_account_id;

                v_paired_bank_is_debit := get_je_debit_side_for_bank(
                  v_paired_bank_class,
                  COALESCE(v_paired_tx_type, 'expense'),
                  v_paired_tx_amount
                );

                DELETE FROM journal_entry_lines
                WHERE journal_entry_id = v_paired_je_id
                AND account_id != v_paired_bank_account_id;

                INSERT INTO journal_entry_lines (
                  journal_entry_id, profile_id, user_id, account_id, line_number,
                  debit_amount, credit_amount, description
                ) SELECT
                  v_paired_je_id,
                  v_profile_id,
                  v_user_id,
                  v_suspense_id,
                  1,
                  CASE WHEN NOT v_paired_bank_is_debit THEN ABS(v_paired_tx_amount) ELSE NULL END,
                  CASE WHEN v_paired_bank_is_debit     THEN ABS(v_paired_tx_amount) ELSE NULL END,
                  v_paired_entry_description;
              END IF;
            END IF;
          END IF;
        END IF;
      END IF;
    END IF;
  END IF;

  PERFORM set_config('app.internal_status_write', 'false', true);

  RETURN jsonb_build_object(
    'success',      true,
    'entry_number', v_entry_number,
    'message',      'Transaction moved back to pending'
  );
END;
$function$;
