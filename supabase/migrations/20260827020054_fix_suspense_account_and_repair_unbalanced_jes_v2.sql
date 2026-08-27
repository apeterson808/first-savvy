-- Fix 1: Mark the suspense account as system account
UPDATE user_chart_of_accounts
SET is_system_account = true
WHERE account_number = 9999
AND display_name = 'Uncategorized Expense Pool';

-- Fix 2: Repair all unbalanced draft JEs for pending transactions
-- These JEs have only the bank line — we need to add the offsetting suspense line.
DO $$
DECLARE
  v_je record;
  v_suspense_id uuid;
  v_bank_class text;
  v_tx_type text;
  v_tx_amount numeric;
  v_bank_is_debit boolean;
  v_profile_id uuid;
  v_user_id uuid;
  v_description text;
  v_next_line_num integer;
BEGIN
  SELECT id INTO v_suspense_id
  FROM user_chart_of_accounts
  WHERE account_number = 9999
  AND is_system_account = true
  LIMIT 1;

  IF v_suspense_id IS NULL THEN
    RAISE NOTICE 'No suspense account found, skipping repair';
    RETURN;
  END IF;

  FOR v_je IN
    SELECT je.id, je.profile_id, je.description,
      t.type, t.amount, t.bank_account_id, t.user_id
    FROM journal_entries je
    JOIN transactions t ON t.current_journal_entry_id = je.id
    WHERE je.status = 'draft'
    AND t.status = 'pending'
    AND (
      SELECT COALESCE(SUM(debit_amount), 0) - COALESCE(SUM(credit_amount), 0)
      FROM journal_entry_lines WHERE journal_entry_id = je.id
    ) != 0
  LOOP
    v_profile_id := v_je.profile_id;
    v_user_id := v_je.user_id;
    v_tx_type := v_je.type;
    v_tx_amount := ABS(v_je.amount);
    v_description := v_je.description;

    SELECT class INTO v_bank_class
    FROM user_chart_of_accounts WHERE id = v_je.bank_account_id;

    v_bank_is_debit := get_je_debit_side_for_bank(v_bank_class, COALESCE(v_tx_type, 'expense'), v_je.amount);

    IF NOT EXISTS (
      SELECT 1 FROM journal_entry_lines
      WHERE journal_entry_id = v_je.id AND account_id = v_suspense_id
    ) THEN
      -- Get next available line number
      SELECT COALESCE(MAX(line_number), 0) + 1 INTO v_next_line_num
      FROM journal_entry_lines WHERE journal_entry_id = v_je.id;

      IF v_bank_is_debit THEN
        INSERT INTO journal_entry_lines (
          journal_entry_id, profile_id, user_id, account_id, line_number,
          credit_amount, description
        ) VALUES (
          v_je.id, v_profile_id, COALESCE(v_user_id, '00000000-0000-0000-0000-000000000000'::uuid),
          v_suspense_id, v_next_line_num,
          v_tx_amount, v_description
        );
      ELSE
        INSERT INTO journal_entry_lines (
          journal_entry_id, profile_id, user_id, account_id, line_number,
          debit_amount, description
        ) VALUES (
          v_je.id, v_profile_id, COALESCE(v_user_id, '00000000-0000-0000-0000-000000000000'::uuid),
          v_suspense_id, v_next_line_num,
          v_tx_amount, v_description
        );
      END IF;
    END IF;
  END LOOP;
END $$;
