/*
# Chart of Accounts: Library-Only Model v2

## Purpose
Eliminates the per-profile duplication of inactive account template rows.
The master `chart_of_accounts` and `account_templates` tables serve as the
single shared library that all users read from. `user_chart_of_accounts`
now holds ONLY accounts that users have explicitly created for a specific
profile.

## Changes

### 1. Wipe all inactive, non-user-created rows from user_chart_of_accounts
Deletes every row where `is_active = false AND is_user_created = false` —
these are the 48 seeded template rows per profile that were never activated.
Also wipes all rows with `is_active = true AND is_user_created = false AND
current_balance = 0 AND bank_balance IS NULL AND institution_name IS NULL`
(remaining seeded rows that were auto-activated by the seed function but
never had real data attached — bridge accounts and system accounts 3000/9999).

### 2. Replace seed_chart_of_accounts with a no-op
The function is replaced with a simple no-op that does nothing. New profiles
start with zero accounts. Users create accounts on demand from the shared
master library. The frontend call in AddProfileSheet still works but has no
effect — no template rows are seeded.

### 3. Replace admin_push_coa_to_existing_users with a no-op
The admin push function is replaced with a no-op that returns an empty
result set. The master `chart_of_accounts` and `account_templates` tables
are the shared library — there is no per-user or per-profile push needed.

### 4. Update activate_template_account to always INSERT (not flip inactive)
Removes the logic that searches for an existing inactive row to flip to
active. Since inactive template rows no longer exist, the function always
inserts a new row into user_chart_of_accounts (or upserts on the unique
constraint if the same account_number + sub_account_order already exists
for this profile).

### 5. Update reset_demo_data_for_profile to stop re-seeding
Removes the call to seed_chart_of_accounts after wiping data. After reset,
the profile simply has zero accounts — the user can create new ones from
the library.

### 6. Update setup_sample_data to not rely on pre-seeded inactive rows
The setup_sample_data function previously deleted asset/liability rows and
then called activate_template_account which flipped inactive rows to
active. Now it simply calls activate_template_account which inserts new
rows. The DELETE is broadened to remove all asset/liability rows for the
profile (not just non-system ones) since we're starting fresh.

### 7. Update reset_financial_data_for_profile to not re-seed
This function already only deletes financial accounts (asset, liability,
equity) and preserves income/expense categories. No re-seeding call exists
in this function, so no change needed to the function itself. But we
should ensure it doesn't break — it already works correctly since it just
deletes rows and doesn't re-seed.

## Important Notes
1. The master `chart_of_accounts` and `account_templates` tables are
   unchanged — they remain the single shared library.
2. The `get_profile_chart_of_accounts` view function is unchanged — it
   already reads from `user_chart_of_accounts` joined with
   `chart_of_accounts`, so it will now return only created accounts.
3. The `getAccountTemplatesLibrary` API function is unchanged — it already
   reads from the master `chart_of_accounts` and `account_templates` tables.
4. The unique index `ucoa_profile_account_sub_unique` on
   `(profile_id, account_number, sub_account_order)` is preserved.
5. All RLS policies on `user_chart_of_accounts` are unchanged.
*/

-- =====================================================
-- 1. Wipe inactive/non-user-created template rows
-- =====================================================

-- Delete all inactive, non-user-created rows (the 48 seeded templates per profile)
DELETE FROM user_chart_of_accounts
WHERE is_active = false
AND is_user_created = false;

-- Delete remaining auto-activated seed rows that have no real account data
-- (bridge accounts and system accounts 3000/9999 that were auto-activated
-- by the seed function but never had real balances or institution info)
DELETE FROM user_chart_of_accounts
WHERE is_user_created = false
AND current_balance = 0
AND bank_balance IS NULL
AND institution_name IS NULL
AND account_number_last4 IS NULL
AND COALESCE(credit_limit, 0) = 0
AND COALESCE(original_amount, 0) = 0
AND COALESCE(purchase_price, 0) = 0;

-- =====================================================
-- 2. Replace seed_chart_of_accounts with a no-op
-- =====================================================

CREATE OR REPLACE FUNCTION public.seed_chart_of_accounts(p_profile_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
BEGIN
  -- No-op: The master chart_of_accounts and account_templates tables
  -- serve as the shared library. Profiles start with zero accounts
  -- and users create accounts on demand from the library.
  -- Kept for backward compatibility with existing frontend calls.
  NULL;
END;
$function$;

-- =====================================================
-- 3. Replace admin_push_coa_to_existing_users with a no-op
-- =====================================================

CREATE OR REPLACE FUNCTION public.admin_push_coa_to_existing_users()
RETURNS TABLE(out_profile_id uuid, accounts_upserted integer)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
BEGIN
  -- No-op: The master chart_of_accounts and account_templates tables
  -- are the shared library. No per-profile push is needed.
  -- Kept for backward compatibility with existing admin UI calls.
  RETURN QUERY SELECT NULL::uuid, 0 WHERE false;
END;
$function$;

-- =====================================================
-- 4. Update activate_template_account to always INSERT
-- =====================================================

CREATE OR REPLACE FUNCTION public.activate_template_account(
  p_profile_id uuid,
  p_template_account_number integer,
  p_custom_display_name text DEFAULT NULL,
  p_initial_balance numeric DEFAULT NULL,
  p_institution_name text DEFAULT NULL,
  p_account_number_last4 text DEFAULT NULL,
  p_opening_balance_date date DEFAULT NULL,
  p_custom_sub_order smallint DEFAULT NULL,
  p_custom_icon text DEFAULT NULL,
  p_custom_color text DEFAULT NULL,
  p_template_id uuid DEFAULT NULL,
  p_bank_balance numeric DEFAULT NULL
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  v_account_id uuid;
  v_template RECORD;
  v_account_template RECORD;
  v_account_class text;
  v_account_name text;
  v_opening_date date;
  v_equity_account_id uuid;
  v_equity_template RECORD;
  v_user_id uuid;
  v_next_sub_order smallint;
  v_display_name text;
  v_icon text;
  v_color text;
  v_bank_balance numeric;
  v_is_register boolean;
BEGIN
  SELECT user_id INTO v_user_id FROM profiles WHERE id = p_profile_id;
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Profile % not found or has no user_id', p_profile_id;
  END IF;

  SELECT * INTO v_template FROM chart_of_accounts WHERE account_number = p_template_account_number;
  IF v_template IS NULL THEN
    RAISE EXCEPTION 'Master account % not found', p_template_account_number;
  END IF;

  SELECT * INTO v_account_template FROM account_templates WHERE id = p_template_id;

  v_display_name := COALESCE(
    p_custom_display_name,
    COALESCE(v_account_template.default_display_name, v_template.default_display_name)
  );

  v_icon := COALESCE(
    p_custom_icon,
    COALESCE(v_account_template.default_icon, v_template.default_icon)
  );

  v_color := COALESCE(
    p_custom_color,
    COALESCE(v_account_template.default_color, v_template.default_color)
  );

  v_is_register := COALESCE(v_template.is_register_account, false);

  -- Determine sub_account_order
  IF p_template_id IS NOT NULL THEN
    SELECT sub_order INTO v_next_sub_order
    FROM account_templates
    WHERE id = p_template_id;
  ELSIF p_custom_sub_order IS NOT NULL THEN
    v_next_sub_order := p_custom_sub_order;
  ELSE
    SELECT COALESCE(MAX(sub_account_order), 0) + 1 INTO v_next_sub_order
    FROM user_chart_of_accounts
    WHERE profile_id = p_profile_id AND template_account_number = p_template_account_number;
  END IF;

  v_bank_balance := COALESCE(p_bank_balance, COALESCE(p_initial_balance, 0));

  -- Always INSERT a new row (or upsert on conflict)
  INSERT INTO user_chart_of_accounts (
    profile_id, template_account_number, account_number,
    display_name, class, account_type, account_detail,
    icon, color, current_balance, bank_balance,
    institution_name, account_number_last4, is_active, is_user_created,
    sub_account_order, depth, is_custom,
    section, sub_type, is_register_account
  ) VALUES (
    p_profile_id, v_template.account_number, v_template.account_number,
    v_display_name,
    CASE v_template.section
      WHEN 'assets' THEN 'asset'
      WHEN 'liabilities' THEN 'liability'
      WHEN 'revenue' THEN 'income'
      WHEN 'expenses' THEN 'expense'
      WHEN 'cogs' THEN 'expense'
      ELSE v_template.section
    END,
    v_template.account_type, v_template.sub_type,
    v_icon, v_color,
    COALESCE(p_initial_balance, 0), v_bank_balance,
    p_institution_name, p_account_number_last4, true, false,
    v_next_sub_order, 1, false,
    v_template.section, v_template.sub_type, v_is_register
  )
  ON CONFLICT (profile_id, account_number, sub_account_order) DO UPDATE SET
    is_active = true,
    display_name = EXCLUDED.display_name,
    icon = COALESCE(EXCLUDED.icon, user_chart_of_accounts.icon),
    color = COALESCE(EXCLUDED.color, user_chart_of_accounts.color),
    is_register_account = EXCLUDED.is_register_account,
    current_balance = COALESCE(EXCLUDED.current_balance, user_chart_of_accounts.current_balance),
    bank_balance = COALESCE(EXCLUDED.bank_balance, user_chart_of_accounts.bank_balance),
    institution_name = COALESCE(EXCLUDED.institution_name, user_chart_of_accounts.institution_name),
    account_number_last4 = COALESCE(EXCLUDED.account_number_last4, user_chart_of_accounts.account_number_last4),
    updated_at = now()
  RETURNING id INTO v_account_id;

  -- Create opening balance journal entry if needed
  SELECT class, display_name INTO v_account_class, v_account_name
  FROM user_chart_of_accounts WHERE id = v_account_id;

  IF p_initial_balance IS NOT NULL AND p_initial_balance != 0
    AND UPPER(v_account_class) IN ('ASSET', 'LIABILITY')
  THEN
    SELECT id INTO v_equity_account_id
    FROM user_chart_of_accounts
    WHERE profile_id = p_profile_id AND account_number = 3000 AND is_active = true;

    IF v_equity_account_id IS NULL THEN
      SELECT * INTO v_equity_template FROM chart_of_accounts WHERE account_number = 3000;
      IF v_equity_template IS NOT NULL THEN
        INSERT INTO user_chart_of_accounts (
          profile_id, template_account_number, account_number,
          display_name, class, account_type, account_detail,
          icon, color, current_balance, is_active, is_user_created,
          sub_account_order, depth, is_custom,
          section, sub_type, is_register_account
        ) VALUES (
          p_profile_id, v_equity_template.account_number, v_equity_template.account_number,
          v_equity_template.default_display_name,
          CASE v_equity_template.section
            WHEN 'assets' THEN 'asset'
            WHEN 'liabilities' THEN 'liability'
            WHEN 'revenue' THEN 'income'
            WHEN 'expenses' THEN 'expense'
            ELSE v_equity_template.section
          END,
          v_equity_template.account_type, v_equity_template.sub_type,
          NULL, NULL, 0, true, false,
          1, 1, false,
          v_equity_template.section, v_equity_template.sub_type,
          COALESCE(v_equity_template.is_register_account, false)
        )
        RETURNING id INTO v_equity_account_id;
      END IF;
    END IF;

    v_opening_date := COALESCE(p_opening_balance_date, CURRENT_DATE);
    PERFORM create_opening_balance_journal_entry(
      p_profile_id := p_profile_id,
      p_user_id := v_user_id,
      p_account_id := v_account_id,
      p_opening_balance := p_initial_balance,
      p_opening_date := v_opening_date,
      p_account_name := v_account_name,
      p_account_class := v_account_class
    );
  END IF;

  RETURN v_account_id;
END;
$function$;

-- =====================================================
-- 5. Update reset_demo_data_for_profile to stop re-seeding
-- =====================================================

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

  DELETE FROM transfer_match_suggestions WHERE profile_id = p_profile_id;
  DELETE FROM profile_match_notifications WHERE recipient_profile_id = p_profile_id;

  DELETE FROM transaction_splits
  WHERE transaction_id IN (SELECT id FROM transactions WHERE profile_id = p_profile_id);
  GET DIAGNOSTICS v_deleted_splits = ROW_COUNT;

  DELETE FROM transactions WHERE profile_id = p_profile_id;
  GET DIAGNOSTICS v_deleted_transactions = ROW_COUNT;

  DELETE FROM journal_entry_lines WHERE profile_id = p_profile_id;
  DELETE FROM journal_entries WHERE profile_id = p_profile_id;
  GET DIAGNOSTICS v_deleted_je = ROW_COUNT;

  DELETE FROM journal_entry_counters WHERE profile_id = p_profile_id;

  DELETE FROM budgets WHERE profile_id = p_profile_id;
  GET DIAGNOSTICS v_deleted_budgets = ROW_COUNT;

  DELETE FROM transaction_rules WHERE profile_id = p_profile_id;
  GET DIAGNOSTICS v_deleted_rules = ROW_COUNT;

  -- Delete ALL user chart of accounts entries (no re-seeding)
  DELETE FROM user_chart_of_accounts WHERE profile_id = p_profile_id;
  GET DIAGNOSTICS v_deleted_accounts = ROW_COUNT;

  -- No re-seeding — profile starts fresh with zero accounts

  RETURN jsonb_build_object(
    'deleted_accounts', v_deleted_accounts,
    'deleted_transactions', v_deleted_transactions,
    'deleted_journal_entries', v_deleted_je,
    'deleted_budgets', v_deleted_budgets,
    'deleted_splits', v_deleted_splits,
    'deleted_rules', v_deleted_rules
  );
END;
$function$;

-- =====================================================
-- 6. Update setup_sample_data for the new model
-- =====================================================

CREATE OR REPLACE FUNCTION public.setup_sample_data(p_profile_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  v_user_id uuid := auth.uid();
  v_has_access boolean;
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

  v_opening_date := date_trunc('month', CURRENT_DATE) - INTERVAL '1 day';

  -- activate_template_account now always INSERTs new rows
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
    'accounts_created', 3,
    'transactions_created', v_count,
    'checking_id', v_checking_id,
    'savings_id', v_savings_id,
    'credit_card_id', v_credit_id
  );
END;
$function$;
