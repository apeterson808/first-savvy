/*
# Fix PayPal income JE and make rebuild logic robust

## Problem
The "PAYPAL TRANSFER FREELANCE" income transaction ($450) has no category,
so it uses the suspense account (Uncategorized Expense Pool, class=expense).
The rebuild script put the suspense on the DEBIT side (because it's expense class)
and the bank on the DEBIT side (because it's income to an asset account).
Both debits = unbalanced.

## Root Cause
The offset (category/suspense) line direction should ALWAYS be the opposite
of the bank line direction. The current code determines the offset direction
independently based on the account class, which can put both on the same side.

## Fix
1. Fix the specific PayPal JE by rebuilding its lines with the correct logic.
2. The correct logic is simple: bank is debit → offset is credit, and vice versa.
   This is always correct for double-entry bookkeeping.
*/

DO $$
DECLARE
  v_tx record;
  v_je_id uuid;
  v_bank_class text;
  v_suspense_id uuid;
  v_offset_account_id uuid;
  v_bank_is_debit boolean;
  v_amount numeric;
  v_profile_id uuid;
  v_user_id uuid;
  v_description text;
BEGIN
  -- Rebuild ALL pending draft JEs with the correct logic:
  -- offset line is ALWAYS the opposite of the bank line.

  FOR v_tx IN
    SELECT t.id, t.profile_id, t.user_id, t.amount, t.type,
           t.category_account_id, t.bank_account_id, t.description,
           t.original_description,
           COALESCE(t.current_journal_entry_id, t.journal_entry_id) as je_id
    FROM transactions t
    JOIN journal_entries je ON je.id = COALESCE(t.current_journal_entry_id, t.journal_entry_id)
    WHERE t.status = 'pending'
      AND je.status = 'draft'
  LOOP
    v_je_id := v_tx.je_id;
    v_profile_id := v_tx.profile_id;
    v_user_id := v_tx.user_id;
    v_amount := ABS(COALESCE(v_tx.amount, 0));
    v_description := COALESCE(v_tx.description, v_tx.original_description, '');

    IF v_amount = 0 THEN
      CONTINUE;
    END IF;

    SELECT class INTO v_bank_class
    FROM user_chart_of_accounts WHERE id = v_tx.bank_account_id;

    SELECT id INTO v_suspense_id
    FROM user_chart_of_accounts
    WHERE profile_id = v_profile_id
      AND account_number = 9999
      AND is_system_account = true
    LIMIT 1;

    IF v_tx.category_account_id IS NOT NULL THEN
      v_offset_account_id := v_tx.category_account_id;
    ELSIF v_suspense_id IS NOT NULL THEN
      v_offset_account_id := v_suspense_id;
    ELSE
      CONTINUE;
    END IF;

    -- Bank direction using the fixed function
    v_bank_is_debit := get_je_debit_side_for_bank(v_bank_class, COALESCE(v_tx.type, 'expense'), v_tx.amount);

    -- Delete ALL existing lines
    DELETE FROM journal_entry_lines WHERE journal_entry_id = v_je_id;

    -- Line 1: Offset (category/suspense) — ALWAYS opposite of bank
    IF v_bank_is_debit THEN
      -- Bank is debit, so offset is credit
      INSERT INTO journal_entry_lines (
        journal_entry_id, profile_id, user_id, account_id, line_number,
        credit_amount, description
      ) VALUES (
        v_je_id, v_profile_id, COALESCE(v_user_id, '00000000-0000-0000-0000-000000000000'::uuid),
        v_offset_account_id, 1, v_amount, v_description
      );
    ELSE
      -- Bank is credit, so offset is debit
      INSERT INTO journal_entry_lines (
        journal_entry_id, profile_id, user_id, account_id, line_number,
        debit_amount, description
      ) VALUES (
        v_je_id, v_profile_id, COALESCE(v_user_id, '00000000-0000-0000-0000-000000000000'::uuid),
        v_offset_account_id, 1, v_amount, v_description
      );
    END IF;

    -- Line 2: Bank side
    IF v_bank_is_debit THEN
      INSERT INTO journal_entry_lines (
        journal_entry_id, profile_id, user_id, account_id, line_number,
        debit_amount, description
      ) VALUES (
        v_je_id, v_profile_id, COALESCE(v_user_id, '00000000-0000-0000-0000-000000000000'::uuid),
        v_tx.bank_account_id, 2, v_amount, v_description
      );
    ELSE
      INSERT INTO journal_entry_lines (
        journal_entry_id, profile_id, user_id, account_id, line_number,
        credit_amount, description
      ) VALUES (
        v_je_id, v_profile_id, COALESCE(v_user_id, '00000000-0000-0000-0000-000000000000'::uuid),
        v_tx.bank_account_id, 2, v_amount, v_description
      );
    END IF;
  END LOOP;
END $$;
