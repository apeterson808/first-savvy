/*
# Fix get_je_debit_side_for_bank and repair all pending draft JEs

## Problem
The function `get_je_debit_side_for_bank` returns `true` (debit) for expense
transactions from asset (checking/savings) accounts. This is wrong: when you
spend money from a checking account, the bank account should be CREDITED
(money out), not debited. This caused every expense-from-asset JE to have
two debit lines and zero credit lines — unbalanced — so `rpc_post_transaction`
correctly rejected them with "Journal entry is not balanced."

## Fix
1. Change `get_je_debit_side_for_bank` so that for asset/bank accounts:
   - income  → debit  (money in)  ✓
   - expense → credit (money out) ← was debit (bug)
   - transfer → credit (money out, source side)
   - credit_card_payment → credit (money out)
   The old logic `(p_transaction_type = 'income' OR p_amount > 0)` always
   returned true for positive amounts regardless of type. The new logic
   is simply `p_transaction_type = 'income'`.

2. Rebuild all JE lines for pending transactions with draft JEs so they
   use the corrected direction. This deletes and recreates the lines
   for each affected JE.

## Safety
- Only touches pending transactions (status = 'pending') with draft JEs.
- Posted transactions are not modified.
- The function change is safe to re-run (CREATE OR REPLACE).
*/

-- ============================================================
-- 1. Fix get_je_debit_side_for_bank
-- ============================================================
CREATE OR REPLACE FUNCTION public.get_je_debit_side_for_bank(
  p_account_class text,
  p_transaction_type text,
  p_amount numeric
)
RETURNS boolean
LANGUAGE plpgsql
IMMUTABLE
SET search_path TO 'public'
AS $function$
BEGIN
  CASE p_account_class
    WHEN 'asset', 'bank' THEN
      -- Income/deposit: money IN → debit bank
      -- Expense/transfer/payment: money OUT → credit bank
      RETURN p_transaction_type = 'income';
    WHEN 'liability' THEN
      -- Payment (paying off card): debit liability (reduces balance)
      -- Charge (buying on card): credit liability (increases balance)
      RETURN (p_transaction_type = 'income' OR p_transaction_type = 'payment');
    ELSE
      RETURN p_amount > 0;
  END CASE;
END;
$function$;

-- ============================================================
-- 2. Rebuild JE lines for ALL pending transactions with draft JEs
--    This fixes both the direction bug and any orphaned/duplicate lines
--    from previous repair attempts.
-- ============================================================
DO $$
DECLARE
  v_tx record;
  v_je_id uuid;
  v_bank_class text;
  v_category_class text;
  v_suspense_id uuid;
  v_offset_account_id uuid;
  v_bank_is_debit boolean;
  v_amount numeric;
  v_profile_id uuid;
  v_user_id uuid;
  v_description text;
BEGIN
  -- Find suspense accounts for each profile (is_system_account = true, account_number = 9999)
  -- We process each pending transaction individually.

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

    -- Skip zero-amount transactions
    IF v_amount = 0 THEN
      CONTINUE;
    END IF;

    -- Get bank account class
    SELECT class INTO v_bank_class
    FROM user_chart_of_accounts WHERE id = v_tx.bank_account_id;

    -- Get suspense account for this profile
    SELECT id INTO v_suspense_id
    FROM user_chart_of_accounts
    WHERE profile_id = v_profile_id
      AND account_number = 9999
      AND is_system_account = true
    LIMIT 1;

    -- Determine offset account
    IF v_tx.category_account_id IS NOT NULL THEN
      v_offset_account_id := v_tx.category_account_id;
      SELECT class INTO v_category_class
      FROM user_chart_of_accounts WHERE id = v_tx.category_account_id;
    ELSIF v_suspense_id IS NOT NULL THEN
      v_offset_account_id := v_suspense_id;
      v_category_class := 'expense';
    ELSE
      -- No category and no suspense — skip (can't create balanced JE)
      CONTINUE;
    END IF;

    -- Determine bank line direction using the FIXED function
    v_bank_is_debit := get_je_debit_side_for_bank(v_bank_class, COALESCE(v_tx.type, 'expense'), v_tx.amount);

    -- Delete ALL existing JE lines for this JE
    DELETE FROM journal_entry_lines WHERE journal_entry_id = v_je_id;

    -- Line 1: Category / suspense side
    IF v_category_class IN ('expense', 'asset') THEN
      INSERT INTO journal_entry_lines (
        journal_entry_id, profile_id, user_id, account_id, line_number,
        debit_amount, description
      ) VALUES (
        v_je_id, v_profile_id, COALESCE(v_user_id, '00000000-0000-0000-0000-000000000000'::uuid),
        v_offset_account_id, 1, v_amount, v_description
      );
    ELSE
      INSERT INTO journal_entry_lines (
        journal_entry_id, profile_id, user_id, account_id, line_number,
        credit_amount, description
      ) VALUES (
        v_je_id, v_profile_id, COALESCE(v_user_id, '00000000-0000-0000-0000-000000000000'::uuid),
        v_offset_account_id, 1, v_amount, v_description
      );
    END IF;

    -- Line 2: Bank side (opposite of category)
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
