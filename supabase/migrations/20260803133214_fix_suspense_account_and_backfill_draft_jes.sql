-- Fix seed function: use ON CONFLICT DO UPDATE to ensure system account flag is set
CREATE OR REPLACE FUNCTION public.seed_chart_of_accounts(p_profile_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
BEGIN
  -- Create chart of accounts from templates (exclude 9999, handled separately as system account)
  INSERT INTO user_chart_of_accounts (
    profile_id,
    account_number,
    template_account_number,
    account_type,
    account_detail,
    display_name,
    class,
    current_balance,
    is_active,
    is_user_created,
    icon,
    color,
    parent_account_id
  )
  SELECT
    p_profile_id,
    account_number,
    account_number,
    account_type,
    account_detail,
    display_name,
    class,
    0,
    false,
    false,
    icon,
    color,
    NULL
  FROM chart_of_accounts_templates
  WHERE account_number != 9999
  ORDER BY account_number;

  -- Seed Uncategorized Transactions system account (upsert to handle existing rows)
  INSERT INTO user_chart_of_accounts (
    profile_id, account_number, template_account_number, account_type, account_detail,
    display_name, class, current_balance, is_active, is_user_created, is_system_account, icon, color
  ) VALUES (
    p_profile_id, 9999, 9999, 'uncategorized', 'uncategorized',
    'Uncategorized Transactions', 'expense', 0, true, false, true, 'HelpCircle', '#94a3b8'
  )
  ON CONFLICT (profile_id, account_number) DO UPDATE SET
    is_system_account = true,
    display_name = 'Uncategorized Transactions',
    account_type = 'uncategorized',
    account_detail = 'uncategorized',
    is_active = true;
END;
$function$;

-- Repair existing profiles: mark account 9999 as system account
UPDATE user_chart_of_accounts
SET is_system_account = true,
    display_name = 'Uncategorized Transactions',
    account_type = 'uncategorized',
    account_detail = 'uncategorized',
    is_active = true
WHERE account_number = 9999;

-- Backfill draft JEs for orphaned pending transactions (those without a JE)
DO $$
DECLARE
  v_tx record;
  v_je_id uuid;
  v_entry_number text;
  v_bank_class text;
  v_suspense_id uuid;
  v_offset_account_id uuid;
  v_category_class text;
  v_bank_is_debit boolean;
  v_line_num integer;
  v_amount numeric;
BEGIN
  FOR v_tx IN
    SELECT t.* FROM transactions t
    WHERE t.journal_entry_id IS NULL
    AND t.status != 'voided'
    AND t.bank_account_id IS NOT NULL
  LOOP
    v_amount := ABS(COALESCE(v_tx.amount, 0));
    IF v_amount = 0 THEN CONTINUE; END IF;

    SELECT class INTO v_bank_class
    FROM user_chart_of_accounts WHERE id = v_tx.bank_account_id;
    IF v_bank_class IS NULL THEN CONTINUE; END IF;

    -- Find suspense account
    SELECT id INTO v_suspense_id
    FROM user_chart_of_accounts
    WHERE profile_id = v_tx.profile_id
      AND account_number = 9999
      AND is_system_account = true
    LIMIT 1;

    IF v_tx.category_account_id IS NOT NULL THEN
      v_offset_account_id := v_tx.category_account_id;
      SELECT class INTO v_category_class
      FROM user_chart_of_accounts WHERE id = v_tx.category_account_id;
    ELSIF v_suspense_id IS NOT NULL THEN
      v_offset_account_id := v_suspense_id;
      v_category_class := 'expense';
    ELSE
      CONTINUE;
    END IF;

    v_entry_number := get_next_je_number(v_tx.profile_id);
    v_bank_is_debit := get_je_debit_side_for_bank(v_bank_class, COALESCE(v_tx.type, 'expense'), v_tx.amount);

    INSERT INTO journal_entries (
      profile_id, user_id, entry_date, entry_number, description, entry_type, source, status
    ) VALUES (
      v_tx.profile_id, COALESCE(v_tx.user_id, v_tx.user_id),
      v_tx.date, v_entry_number,
      COALESCE(v_tx.description, v_tx.original_description, ''),
      CASE v_tx.type
        WHEN 'transfer' THEN 'transfer'
        WHEN 'income' THEN 'deposit'
        WHEN 'expense' THEN
          CASE v_bank_class
            WHEN 'liability' THEN 'charge'
            ELSE 'withdrawal'
          END
        ELSE 'adjustment'
      END,
      CASE
        WHEN v_tx.source = 'import' THEN 'import'
        WHEN v_tx.source = 'manual' THEN 'manual'
        ELSE 'system'
      END,
      'draft'
    )
    RETURNING id INTO v_je_id;

    v_line_num := 1;
    IF v_category_class IN ('expense', 'asset') THEN
      INSERT INTO journal_entry_lines (journal_entry_id, profile_id, user_id, account_id, line_number, debit_amount, description)
      VALUES (v_je_id, v_tx.profile_id, v_tx.user_id, v_offset_account_id, v_line_num, v_amount, COALESCE(v_tx.description, v_tx.original_description, ''));
    ELSE
      INSERT INTO journal_entry_lines (journal_entry_id, profile_id, user_id, account_id, line_number, credit_amount, description)
      VALUES (v_je_id, v_tx.profile_id, v_tx.user_id, v_offset_account_id, v_line_num, v_amount, COALESCE(v_tx.description, v_tx.original_description, ''));
    END IF;

    v_line_num := 2;
    IF v_bank_is_debit THEN
      INSERT INTO journal_entry_lines (journal_entry_id, profile_id, user_id, account_id, line_number, debit_amount, description)
      VALUES (v_je_id, v_tx.profile_id, v_tx.user_id, v_tx.bank_account_id, v_line_num, v_amount, COALESCE(v_tx.description, v_tx.original_description, ''));
    ELSE
      INSERT INTO journal_entry_lines (journal_entry_id, profile_id, user_id, account_id, line_number, credit_amount, description)
      VALUES (v_je_id, v_tx.profile_id, v_tx.user_id, v_tx.bank_account_id, v_line_num, v_amount, COALESCE(v_tx.description, v_tx.original_description, ''));
    END IF;

    UPDATE transactions SET
      journal_entry_id = v_je_id,
      current_journal_entry_id = v_je_id,
      original_journal_entry_id = COALESCE(v_tx.original_journal_entry_id, v_je_id)
    WHERE id = v_tx.id;
  END LOOP;
END $$;