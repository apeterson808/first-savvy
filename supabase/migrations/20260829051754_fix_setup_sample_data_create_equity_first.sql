/*
# Fix: Setup Sample Data — Create Opening Balance Equity Account First

## Problem
After the library-only model migration, `user_chart_of_accounts` starts empty
for every profile. The `setup_sample_data` function calls `activate_template_account`
which internally calls `create_opening_balance_journal_entry`, which requires
account 3000 (Opening Balance Equity) to already exist in `user_chart_of_accounts`.
Since the profile starts with zero accounts, the first `activate_template_account`
call with a non-zero balance fails because account 3000 doesn't exist yet.

## Fix
Update `setup_sample_data` to explicitly activate account 3000 (with zero balance)
before activating any accounts with opening balances. This ensures the equity
account exists in `user_chart_of_accounts` before `create_opening_balance_journal_entry`
is called.

## Changes
1. `setup_sample_data` — insert account 3000 activation at the beginning,
   before the checking/savings/credit card activations.
*/

CREATE OR REPLACE FUNCTION public.setup_sample_data(p_profile_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  v_user_id uuid := auth.uid();
  v_has_access boolean;
  v_equity_id uuid;
  v_checking_id uuid;
  v_savings_id uuid;
  v_credit_id uuid;
  v_opening_date date;
  v_count int;
  v_chk_sum numeric;
  v_sav_sum numeric;
  v_cc_sum numeric;
BEGIN
  IF current_setting('role') <> 'service_role' THEN
    IF v_user_id IS NULL THEN
      RAISE EXCEPTION 'User must be authenticated';
    END IF;

    SELECT EXISTS(
      SELECT 1 FROM profile_memberships
      WHERE profile_id = p_profile_id AND user_id = v_user_id
    ) INTO v_has_access;

    IF NOT v_has_access THEN
      RAISE EXCEPTION 'You do not have access to this profile';
    END IF;
  END IF;

  PERFORM set_config('app.sample_data_reset', 'true', true);

  DELETE FROM transaction_splits WHERE profile_id = p_profile_id;
  DELETE FROM transactions WHERE profile_id = p_profile_id;
  DELETE FROM journal_entry_lines WHERE profile_id = p_profile_id;
  DELETE FROM journal_entries WHERE profile_id = p_profile_id;
  DELETE FROM audit_logs WHERE profile_id = p_profile_id;

  -- Delete all asset/liability accounts for this profile (fresh start)
  DELETE FROM user_chart_of_accounts
  WHERE profile_id = p_profile_id
  AND class IN ('asset', 'liability');

  -- Reset equity account balance if it exists
  UPDATE user_chart_of_accounts
  SET current_balance = 0, bank_balance = 0
  WHERE profile_id = p_profile_id AND template_account_number = 3000;

  -- If account 3000 doesn't exist yet, create it with zero balance
  -- This must happen BEFORE activating accounts with opening balances,
  -- because create_opening_balance_journal_entry requires account 3000
  SELECT id INTO v_equity_id
  FROM user_chart_of_accounts
  WHERE profile_id = p_profile_id AND account_number = 3000
  LIMIT 1;

  IF v_equity_id IS NULL THEN
    v_equity_id := activate_template_account(
      p_profile_id, 3000,
      NULL, 0, NULL, NULL, NULL,
      NULL::smallint, NULL, NULL, NULL::uuid, 0
    );
  END IF;

  v_opening_date := date_trunc('month', CURRENT_DATE) - INTERVAL '1 day';

  -- Now activate the real accounts with opening balances
  v_checking_id := activate_template_account(
    p_profile_id, 1100,
    'Chase Checking', 5184.00, 'Chase', '1234', v_opening_date,
    NULL::smallint, 'Wallet', '#117ACA', NULL::uuid, 0.00
  );

  v_savings_id := activate_template_account(
    p_profile_id, 1100,
    'Chase Savings', 11800.00, 'Chase', '5678', v_opening_date,
    2::smallint, 'PiggyBank', '#0B7A3B', NULL::uuid, 0.00
  );

  v_credit_id := activate_template_account(
    p_profile_id, 2100,
    'Citi Credit Card', 2697.00, 'Citi', '9012', v_opening_date,
    NULL::smallint, 'CreditCard', '#003B70', NULL::uuid, 0.00
  );

  UPDATE user_chart_of_accounts SET credit_limit = 10000.00 WHERE id = v_credit_id;

  PERFORM import_demo_transactions(p_profile_id, v_checking_id,
    jsonb_build_array(
      jsonb_build_object('txn_date', CURRENT_DATE - 33, 'description', 'ACME CORP PAYROLL', 'amount', 3200.00, 'fitid', 'chk-lm-1'),
      jsonb_build_object('txn_date', CURRENT_DATE - 31, 'description', 'TRADER JOES', 'amount', -42.18, 'fitid', 'chk-lm-2'),
      jsonb_build_object('txn_date', CURRENT_DATE - 28, 'description', 'CITI CARD PAYMENT', 'amount', -850.00, 'fitid', 'chk-lm-3'),
      jsonb_build_object('txn_date', CURRENT_DATE - 25, 'description', 'TRANSFER TO SAVINGS', 'amount', -500.00, 'fitid', 'chk-lm-4'),
      jsonb_build_object('txn_date', CURRENT_DATE - 22, 'description', 'VERIZON WIRELESS', 'amount', -85.00, 'fitid', 'chk-lm-5'),
      jsonb_build_object('txn_date', CURRENT_DATE - 19, 'description', 'COSTCO WHOLESALE', 'amount', -156.32, 'fitid', 'chk-lm-6'),
      jsonb_build_object('txn_date', CURRENT_DATE - 17, 'description', 'ACME CORP PAYROLL', 'amount', 3200.00, 'fitid', 'chk-lm-7'),
      jsonb_build_object('txn_date', CURRENT_DATE - 14, 'description', 'CHEVRON GAS', 'amount', -48.75, 'fitid', 'chk-lm-8'),
      jsonb_build_object('txn_date', CURRENT_DATE - 10, 'description', 'COMED ELECTRIC BILL', 'amount', -124.50, 'fitid', 'chk-lm-9'),
      jsonb_build_object('txn_date', CURRENT_DATE - 6,  'description', 'AMAZON.COM PURCHASE', 'amount', -34.99, 'fitid', 'chk-lm-10'),
      jsonb_build_object('txn_date', CURRENT_DATE - 3,  'description', 'WHOLE FOODS MARKET', 'amount', -87.43, 'fitid', 'chk-lm-11'),
      jsonb_build_object('txn_date', CURRENT_DATE - 2,  'description', 'ACME CORP PAYROLL', 'amount', 3200.00, 'fitid', 'chk-tm-1'),
      jsonb_build_object('txn_date', CURRENT_DATE - 1,  'description', 'SHELL GAS STATION', 'amount', -52.10, 'fitid', 'chk-tm-2'),
      jsonb_build_object('txn_date', CURRENT_DATE,      'description', 'NETFLIX SUBSCRIPTION', 'amount', -15.49, 'fitid', 'chk-tm-3')
    )
  );

  PERFORM import_demo_transactions(p_profile_id, v_savings_id,
    jsonb_build_array(
      jsonb_build_object('txn_date', CURRENT_DATE - 25, 'description', 'TRANSFER FROM CHECKING', 'amount', 500.00, 'fitid', 'sav-lm-1'),
      jsonb_build_object('txn_date', CURRENT_DATE - 20, 'description', 'INTEREST PAYMENT', 'amount', 12.83, 'fitid', 'sav-lm-2'),
      jsonb_build_object('txn_date', CURRENT_DATE - 10, 'description', 'INTEREST PAYMENT', 'amount', 13.41, 'fitid', 'sav-lm-3'),
      jsonb_build_object('txn_date', CURRENT_DATE - 5,  'description', 'TRANSFER FROM CHECKING', 'amount', 500.00, 'fitid', 'sav-tm-1'),
      jsonb_build_object('txn_date', CURRENT_DATE - 2,  'description', 'INTEREST PAYMENT', 'amount', 14.76, 'fitid', 'sav-tm-2')
    )
  );

  PERFORM import_demo_transactions(p_profile_id, v_credit_id,
    jsonb_build_array(
      jsonb_build_object('txn_date', CURRENT_DATE - 32, 'description', 'APPLE STORE PURCHASE', 'amount', -129.99, 'fitid', 'cc-lm-1'),
      jsonb_build_object('txn_date', CURRENT_DATE - 29, 'description', 'DOORDASH DELIVERY', 'amount', -28.45, 'fitid', 'cc-lm-2'),
      jsonb_build_object('txn_date', CURRENT_DATE - 28, 'description', 'PAYMENT FROM CHECKING', 'amount', 850.00, 'fitid', 'cc-lm-3'),
      jsonb_build_object('txn_date', CURRENT_DATE - 24, 'description', 'AMAZON PRIME', 'amount', -14.99, 'fitid', 'cc-lm-4'),
      jsonb_build_object('txn_date', CURRENT_DATE - 20, 'description', 'OLIVE GARDEN', 'amount', -62.30, 'fitid', 'cc-lm-5'),
      jsonb_build_object('txn_date', CURRENT_DATE - 16, 'description', 'BEST BUY', 'amount', -89.99, 'fitid', 'cc-lm-6'),
      jsonb_build_object('txn_date', CURRENT_DATE - 12, 'description', 'MARRIOTT HOTEL', 'amount', -245.00, 'fitid', 'cc-lm-7'),
      jsonb_build_object('txn_date', CURRENT_DATE - 8,  'description', 'COSTCO GAS', 'amount', -52.40, 'fitid', 'cc-lm-8'),
      jsonb_build_object('txn_date', CURRENT_DATE - 4,  'description', 'PANERA BREAD', 'amount', -16.85, 'fitid', 'cc-lm-9'),
      jsonb_build_object('txn_date', CURRENT_DATE - 3,  'description', 'ADOBE CREATIVE CLOUD', 'amount', -54.99, 'fitid', 'cc-tm-1'),
      jsonb_build_object('txn_date', CURRENT_DATE - 1,  'description', 'TARGET ONLINE', 'amount', -43.21, 'fitid', 'cc-tm-2'),
      jsonb_build_object('txn_date', CURRENT_DATE,      'description', 'UBER EATS', 'amount', -22.18, 'fitid', 'cc-tm-3')
    )
  );

  SELECT COALESCE(sum(amount), 0) INTO v_chk_sum
  FROM transactions WHERE bank_account_id = v_checking_id;
  UPDATE user_chart_of_accounts SET bank_balance = 5184.00 + v_chk_sum
  WHERE id = v_checking_id;

  SELECT COALESCE(sum(amount), 0) INTO v_sav_sum
  FROM transactions WHERE bank_account_id = v_savings_id;
  UPDATE user_chart_of_accounts SET bank_balance = 11800.00 + v_sav_sum
  WHERE id = v_savings_id;

  SELECT COALESCE(sum(amount), 0) INTO v_cc_sum
  FROM transactions WHERE bank_account_id = v_credit_id;
  UPDATE user_chart_of_accounts SET bank_balance = -2697.00 + v_cc_sum
  WHERE id = v_credit_id;

  SELECT count(*) INTO v_count FROM transactions WHERE profile_id = p_profile_id;

  RETURN jsonb_build_object(
    'accounts_created', 4,
    'transactions_created', v_count,
    'checking_id', v_checking_id,
    'savings_id', v_savings_id,
    'credit_card_id', v_credit_id,
    'equity_id', v_equity_id
  );
END;
$function$;
