/*
# Add Beyond Monthly Savings to Demo Data

## What This Does

When a user loads sample data from the Settings > Demo Data tab, the system now
also sets up the Beyond Monthly savings system so they can immediately explore
how it works — instead of seeing an empty "Choose your savings account" screen.

After creating the 3 bank accounts and 31 transactions, the function now:

1. **Activates 3 expense category accounts** to link savings buckets to:
   - Travel (template 7000)
   - Vehicle Maintenance (template 6340)
   - Giving / Gifts (template 7500)

2. **Calls savings_setup** with the Chase Savings account and a $10,000
   emergency fund target. Since the savings account has ~$12,841 after
   demo transactions, this puts $10,000 in Emergency core and ~$2,841
   in surplus.

3. **Creates 3 sample savings buckets**:
   - Vacation Fund — recurring, $2,400 total, $200/mo, due in 12 months
   - Auto Maintenance — ongoing, $100/mo, no cap
   - Holiday Gifts — recurring, $600 total, $50/mo, due in 12 months

4. **Seeds each bucket with an initial deposit** so they show meaningful
   balances immediately:
   - Vacation Fund: $800 (partway to $2,400)
   - Auto Maintenance: $300
   - Holiday Gifts: $150 (partway to $600)

5. Runs savings_recalculate_balances to sync cached balances.

## Updated Functions

- `setup_sample_data(p_profile_id)` — now also wipes savings tables, activates
  expense accounts, calls savings_setup, creates buckets, seeds deposits.
- `reset_demo_data_for_profile(p_profile_id)` — now also wipes savings tables
  (savings_bucket_entries, savings_buckets, savings_config) on reset.

## Security

No new tables or policies. All functions remain SECURITY DEFINER with existing
EXECUTE grants. No RLS changes.
*/

-- ============================================================
-- 1. Update setup_sample_data to include savings setup
-- ============================================================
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
  v_travel_id uuid;
  v_auto_maint_id uuid;
  v_giving_id uuid;
  v_month text := to_char(now(), 'YYYY-MM');
  v_setup_result json;
  v_bucket_id uuid;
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

  -- Full wipe
  DELETE FROM transfer_match_suggestions WHERE profile_id = p_profile_id;
  DELETE FROM profile_match_notifications WHERE recipient_profile_id = p_profile_id;

  DELETE FROM transaction_splits WHERE profile_id = p_profile_id;
  DELETE FROM transactions WHERE profile_id = p_profile_id;
  DELETE FROM journal_entry_lines WHERE profile_id = p_profile_id;
  DELETE FROM journal_entries WHERE profile_id = p_profile_id;
  DELETE FROM journal_entry_counters WHERE profile_id = p_profile_id;
  DELETE FROM audit_logs WHERE profile_id = p_profile_id;

  DELETE FROM budgets WHERE profile_id = p_profile_id;
  DELETE FROM transaction_rules WHERE profile_id = p_profile_id;

  -- Wipe savings data
  DELETE FROM savings_bucket_entries WHERE profile_id = p_profile_id;
  DELETE FROM savings_buckets WHERE profile_id = p_profile_id;
  DELETE FROM savings_config WHERE profile_id = p_profile_id;

  DELETE FROM user_chart_of_accounts WHERE profile_id = p_profile_id;

  -- Create equity account (3000) fresh
  v_equity_id := activate_template_account(
    p_profile_id, 3000,
    NULL::text, 0::numeric, NULL::text, NULL::text, NULL::date,
    NULL::smallint, NULL::text, NULL::text, NULL::uuid, 0::numeric
  );

  v_opening_date := date_trunc('month', CURRENT_DATE) - INTERVAL '1 day';

  -- Activate the three bank accounts with opening balances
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
    p_profile_id, 2000,
    'Citi Credit Card', 2697.00, 'Citi', '9012', v_opening_date,
    NULL::smallint, 'CreditCard', '#003B70', NULL::uuid, 0.00
  );

  UPDATE user_chart_of_accounts SET credit_limit = 10000.00 WHERE id = v_credit_id;

  -- Chase Checking transactions (14)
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
      jsonb_build_object('txn_date', CURRENT_DATE - 3,  'description', 'WHOLE FOODS MARKET', 'amount', -87.43, 'fitid', 'chk-lm-12'),
      jsonb_build_object('txn_date', CURRENT_DATE - 2,  'description', 'ACME CORP PAYROLL', 'amount', 3200.00, 'fitid', 'chk-tm-1'),
      jsonb_build_object('txn_date', CURRENT_DATE - 1,  'description', 'SHELL GAS STATION', 'amount', -52.10, 'fitid', 'chk-tm-2'),
      jsonb_build_object('txn_date', CURRENT_DATE,      'description', 'NETFLIX SUBSCRIPTION', 'amount', -15.49, 'fitid', 'chk-tm-3')
    )
  );

  -- Chase Savings transactions (5)
  PERFORM import_demo_transactions(p_profile_id, v_savings_id,
    jsonb_build_array(
      jsonb_build_object('txn_date', CURRENT_DATE - 25, 'description', 'TRANSFER FROM CHECKING', 'amount', 500.00, 'fitid', 'sav-lm-1'),
      jsonb_build_object('txn_date', CURRENT_DATE - 20, 'description', 'INTEREST PAYMENT', 'amount', 12.83, 'fitid', 'sav-lm-2'),
      jsonb_build_object('txn_date', CURRENT_DATE - 10, 'description', 'INTEREST PAYMENT', 'amount', 13.41, 'fitid', 'sav-lm-3'),
      jsonb_build_object('txn_date', CURRENT_DATE - 5,  'description', 'TRANSFER FROM CHECKING', 'amount', 500.00, 'fitid', 'sav-tm-1'),
      jsonb_build_object('txn_date', CURRENT_DATE - 2,  'description', 'INTEREST PAYMENT', 'amount', 14.76, 'fitid', 'sav-tm-2')
    )
  );

  -- Citi Credit Card transactions (12)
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

  -- Recalculate bank balances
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

  -- Credit card is a liability: bank_balance is negative (you owe)
  UPDATE user_chart_of_accounts SET bank_balance = -2697.00 + v_cc_sum
  WHERE id = v_credit_id;

  -- ============================================================
  -- Beyond Monthly Savings Setup
  -- ============================================================

  -- Activate 3 expense category accounts to link buckets to
  v_travel_id := activate_template_account(
    p_profile_id, 7000,
    NULL::text, NULL::numeric, NULL::text, NULL::text, NULL::date,
    NULL::smallint, NULL::text, NULL::text, NULL::uuid, NULL::numeric
  );

  v_auto_maint_id := activate_template_account(
    p_profile_id, 6340,
    NULL::text, NULL::numeric, NULL::text, NULL::text, NULL::date,
    NULL::smallint, NULL::text, NULL::text, NULL::uuid, NULL::numeric
  );

  v_giving_id := activate_template_account(
    p_profile_id, 7500,
    NULL::text, NULL::numeric, NULL::text, NULL::text, NULL::date,
    NULL::smallint, NULL::text, NULL::text, NULL::uuid, NULL::numeric
  );

  -- Call savings_setup: reads current_balance from Chase Savings server-side
  -- Balance is ~$12,841 (11800 + 1041 in deposits/interest)
  -- Emergency target = $10,000 → $10,000 in core, ~$2,841 in surplus
  v_setup_result := savings_setup(p_profile_id, v_savings_id, 10000.00, 0);

  -- Create 3 sample savings buckets
  INSERT INTO savings_buckets (profile_id, linked_expense_account_id, name, bucket_type, full_amount, monthly_amount, cadence_months, next_due_date, sort_order)
  VALUES
    (p_profile_id, v_travel_id, 'Vacation Fund', 'recurring', 2400.00, 200.00, 12, CURRENT_DATE + INTERVAL '12 months', 1),
    (p_profile_id, v_auto_maint_id, 'Auto Maintenance', 'ongoing', NULL::numeric, 100.00, NULL::integer, NULL::date, 2),
    (p_profile_id, v_giving_id, 'Holiday Gifts', 'recurring', 600.00, 50.00, 12, CURRENT_DATE + INTERVAL '12 months', 3);

  -- Seed each bucket with an initial deposit so they show meaningful balances
  -- (savings_setup only seeds Emergency core + surplus; bucket deposits are separate)
  INSERT INTO savings_bucket_entries (profile_id, bucket_id, entry_type, amount, period_month)
  SELECT p_profile_id, id, 'deposit', init_amount, v_month
  FROM (VALUES
    ('Vacation Fund'::text, 800.00::numeric),
    ('Auto Maintenance'::text, 300.00::numeric),
    ('Holiday Gifts'::text, 150.00::numeric)
  ) AS v(name, init_amount)
  JOIN savings_buckets sb ON sb.profile_id = p_profile_id AND sb.name = v.name;

  -- Sync cached balances
  PERFORM savings_recalculate_balances(p_profile_id);

  -- Count total transactions created
  SELECT count(*) INTO v_count FROM transactions WHERE profile_id = p_profile_id;

  RETURN jsonb_build_object(
    'accounts_created', 3,
    'transactions_created', v_count,
    'savings_buckets_created', 3
  );
END;
$function$;

-- ============================================================
-- 2. Update reset_demo_data_for_profile to also wipe savings
-- ============================================================
CREATE OR REPLACE FUNCTION public.reset_demo_data_for_profile(p_profile_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  v_user_id uuid := auth.uid();
  v_has_access boolean;
  v_deleted_accounts int := 0;
  v_deleted_transactions int := 0;
  v_deleted_je int := 0;
  v_deleted_budgets int := 0;
  v_deleted_splits int := 0;
  v_deleted_rules int := 0;
  v_deleted_contacts int := 0;
BEGIN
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

  PERFORM set_config('app.internal_status_write', 'true', true);

  -- Delete transfer match suggestions
  DELETE FROM transfer_match_suggestions WHERE profile_id = p_profile_id;

  -- Delete match notifications for this profile
  DELETE FROM profile_match_notifications WHERE recipient_profile_id = p_profile_id;

  -- Delete transaction splits
  DELETE FROM transaction_splits
  WHERE transaction_id IN (SELECT id FROM transactions WHERE profile_id = p_profile_id);
  GET DIAGNOSTICS v_deleted_splits = ROW_COUNT;

  -- Delete all transactions
  DELETE FROM transactions WHERE profile_id = p_profile_id;
  GET DIAGNOSTICS v_deleted_transactions = ROW_COUNT;

  -- Delete all journal entry lines and entries
  DELETE FROM journal_entry_lines WHERE profile_id = p_profile_id;
  DELETE FROM journal_entries WHERE profile_id = p_profile_id;
  GET DIAGNOSTICS v_deleted_je = ROW_COUNT;

  DELETE FROM journal_entry_counters WHERE profile_id = p_profile_id;

  -- Delete all budgets
  DELETE FROM budgets WHERE profile_id = p_profile_id;
  GET DIAGNOSTICS v_deleted_budgets = ROW_COUNT;

  -- Delete transaction rules
  DELETE FROM transaction_rules WHERE profile_id = p_profile_id;
  GET DIAGNOSTICS v_deleted_rules = ROW_COUNT;

  -- Delete contacts
  DELETE FROM contacts WHERE profile_id = p_profile_id;
  GET DIAGNOSTICS v_deleted_contacts = ROW_COUNT;

  -- Wipe savings data
  DELETE FROM savings_bucket_entries WHERE profile_id = p_profile_id;
  DELETE FROM savings_buckets WHERE profile_id = p_profile_id;
  DELETE FROM savings_config WHERE profile_id = p_profile_id;

  -- Delete ALL user chart of accounts (asset, liability, equity, income, expense)
  DELETE FROM user_chart_of_accounts WHERE profile_id = p_profile_id;
  GET DIAGNOSTICS v_deleted_accounts = ROW_COUNT;

  RETURN jsonb_build_object(
    'deleted_accounts', v_deleted_accounts,
    'deleted_transactions', v_deleted_transactions,
    'deleted_journal_entries', v_deleted_je,
    'deleted_budgets', v_deleted_budgets,
    'deleted_splits', v_deleted_splits,
    'deleted_rules', v_deleted_rules,
    'deleted_contacts', v_deleted_contacts
  );
END;
$function$;
