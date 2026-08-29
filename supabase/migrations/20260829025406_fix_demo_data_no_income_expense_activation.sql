/*
# Fix demo data: only import mock accounts and transactions

## Problem
The setup_sample_data_with_palette function was calling activate_template_account
for ALL 51 personal income/expense account numbers without a template_id. The
activate_template_account function, when called without a template_id, computes
the next available sub_account_order (MAX + 1) and creates a brand-new duplicate
row that doesn't correspond to any real template. This produced dozens of active
duplicate income/expense rows cluttering the Accounts list, none of which were
used by any demo transactions (all category_account_id values are null).

## Changes

### 1. Replace setup_sample_data_with_palette
- Removes the loop that activates ALL income/expense accounts.
- Now only calls setup_sample_data (3 bank accounts + 31 transactions) and
  applies the Base44 color palette to those 3 accounts.

### 2. Clean up duplicate rows
- Deletes user_chart_of_accounts rows for income/expense classes where the
  sub_account_order does NOT match any account_template sub_order for that
  account_number. These are the phantom duplicate rows created by the old
  demo loader. Runs across all profiles.

### 3. Fix reset_demo_data_for_profile
- After wiping transactions/budgets/rules, it now re-seeds the inactive
  account library via seed_chart_of_accounts so the user still has the full
  library available after clearing demo data.

### 4. Fix activate_template_account
- When called without a template_id and the account already has seeded
  inactive library sub-accounts, it now activates the first matching inactive
  sub-account (lowest sub_account_order) instead of creating a new duplicate
  row at an arbitrary sub-order.
- Only creates a new row if no existing inactive sub-account is found.

## Security
- All functions remain SECURITY DEFINER, authenticated-only execution.
- No RLS policy changes.
*/

-- =============================================================
-- 1. Replace setup_sample_data_with_palette (no income/expense activation)
-- =============================================================

CREATE OR REPLACE FUNCTION public.setup_sample_data_with_palette(p_profile_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = 'public'
AS $function$
DECLARE
  v_user_id uuid := auth.uid();
  v_result jsonb;
BEGIN
  IF current_setting('role') <> 'service_role' THEN
    IF v_user_id IS NULL THEN
      RAISE EXCEPTION 'User must be authenticated';
    END IF;

    IF NOT EXISTS (
      SELECT 1 FROM profile_memberships
      WHERE profile_id = p_profile_id AND user_id = v_user_id
    ) THEN
      RAISE EXCEPTION 'You do not have access to this profile';
    END IF;
  END IF;

  -- Run the base sample data (wipes + creates 3 bank accounts + 31 transactions)
  v_result := setup_sample_data(p_profile_id);

  -- Apply Base44 palette to the 3 bank accounts
  UPDATE user_chart_of_accounts
  SET icon = CASE display_name
    WHEN 'Chase Checking' THEN 'Wallet'
    WHEN 'Chase Savings' THEN 'PiggyBank'
    WHEN 'Citi Credit Card' THEN 'CreditCard'
  END,
  color = CASE display_name
    WHEN 'Chase Checking' THEN '#52A5CE'
    WHEN 'Chase Savings' THEN '#AACC96'
    WHEN 'Citi Credit Card' THEN '#F4BEAE'
  END
  WHERE profile_id = p_profile_id
    AND display_name IN ('Chase Checking', 'Chase Savings', 'Citi Credit Card');

  RETURN v_result;
END;
$function$;

REVOKE ALL ON FUNCTION public.setup_sample_data_with_palette(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.setup_sample_data_with_palette(uuid) TO authenticated;

-- =============================================================
-- 2. Clean up duplicate income/expense rows across all profiles
-- =============================================================
-- Delete rows where sub_account_order doesn't match any template sub_order.
-- These are phantom duplicates created by the old demo loader calling
-- activate_template_account without a template_id.

DELETE FROM user_chart_of_accounts u
WHERE u.class IN ('income', 'expense')
  AND NOT EXISTS (
    SELECT 1
    FROM account_templates at
    WHERE at.account_number = u.template_account_number
      AND at.sub_order = u.sub_account_order
  )
  AND NOT EXISTS (
    SELECT 1
    FROM user_chart_of_accounts u2
    WHERE u2.profile_id = u.profile_id
      AND u2.account_number = u.account_number
      AND u2.id <> u.id
      AND u2.is_user_created = true
  );

-- =============================================================
-- 3. Fix reset_demo_data_for_profile to preserve account library
-- =============================================================

CREATE OR REPLACE FUNCTION public.reset_demo_data_for_profile(p_profile_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = 'public'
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
  v_entity_type text;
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

  -- Delete ALL user chart of accounts entries
  DELETE FROM user_chart_of_accounts WHERE profile_id = p_profile_id;
  GET DIAGNOSTICS v_deleted_accounts = ROW_COUNT;

  -- Re-seed the inactive account library so the user still has
  -- the full library available after clearing demo data
  SELECT entity_type INTO v_entity_type FROM profiles WHERE id = p_profile_id;
  IF v_entity_type IS NOT NULL THEN
    PERFORM seed_chart_of_accounts(p_profile_id);
  END IF;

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

-- =============================================================
-- 4. Fix activate_template_account to avoid duplicate rows
-- =============================================================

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
SET search_path = 'public'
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
  v_existing_inactive_id uuid;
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

  IF p_custom_sub_order IS NOT NULL THEN
    v_next_sub_order := p_custom_sub_order;
  ELSE
    SELECT COALESCE(MAX(sub_account_order), 0) + 1 INTO v_next_sub_order
    FROM user_chart_of_accounts
    WHERE profile_id = p_profile_id AND template_account_number = p_template_account_number;
  END IF;

  v_bank_balance := COALESCE(p_bank_balance, COALESCE(p_initial_balance, 0));

  -- If no template_id and no custom sub_order specified, try to activate
  -- an existing inactive sub-account instead of creating a duplicate.
  IF p_template_id IS NULL AND p_custom_sub_order IS NULL THEN
    SELECT id INTO v_existing_inactive_id
    FROM user_chart_of_accounts
    WHERE profile_id = p_profile_id
      AND template_account_number = p_template_account_number
      AND is_active = false
    ORDER BY sub_account_order ASC
    LIMIT 1;

    IF v_existing_inactive_id IS NOT NULL THEN
      -- Activate the existing inactive sub-account
      UPDATE user_chart_of_accounts
      SET is_active = true,
          display_name = v_display_name,
          icon = COALESCE(v_icon, icon),
          color = COALESCE(v_color, color),
          current_balance = COALESCE(p_initial_balance, current_balance),
          bank_balance = CASE
            WHEN p_bank_balance IS NOT NULL THEN p_bank_balance
            ELSE bank_balance
          END,
          institution_name = COALESCE(p_institution_name, institution_name),
          account_number_last4 = COALESCE(p_account_number_last4, account_number_last4),
          updated_at = now()
      WHERE id = v_existing_inactive_id
      RETURNING id INTO v_account_id;
    ELSE
      -- No existing inactive sub-account found; create a new row
      INSERT INTO user_chart_of_accounts (
        profile_id, template_account_number, account_number,
        display_name, class, account_type, account_detail,
        icon, color, current_balance, bank_balance,
        institution_name, account_number_last4, is_active, is_user_created,
        sub_account_order, depth, is_custom,
        section, sub_type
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
        v_template.section, v_template.sub_type
      )
      ON CONFLICT (profile_id, account_number, sub_account_order) DO UPDATE SET
        is_active = true,
        display_name = EXCLUDED.display_name,
        icon = COALESCE(EXCLUDED.icon, user_chart_of_accounts.icon),
        color = COALESCE(EXCLUDED.color, user_chart_of_accounts.color),
        updated_at = now()
      RETURNING id INTO v_account_id;
    END IF;
  ELSE
    -- template_id or custom sub_order was specified; use the original insert path
    INSERT INTO user_chart_of_accounts (
      profile_id, template_account_number, account_number,
      display_name, class, account_type, account_detail,
      icon, color, current_balance, bank_balance,
      institution_name, account_number_last4, is_active, is_user_created,
      sub_account_order, depth, is_custom,
      section, sub_type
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
      v_template.section, v_template.sub_type
    )
    ON CONFLICT (profile_id, account_number, sub_account_order) DO UPDATE SET
      is_active = true,
      display_name = EXCLUDED.display_name,
      icon = COALESCE(EXCLUDED.icon, user_chart_of_accounts.icon),
      color = COALESCE(EXCLUDED.color, user_chart_of_accounts.color),
      updated_at = now()
    RETURNING id INTO v_account_id;
  END IF;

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
          section, sub_type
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
          v_equity_template.section, v_equity_template.sub_type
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
