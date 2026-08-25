/*
# Fix admin_push_coa_to_existing_users - class value mapping

## Problem
The master chart_of_accounts table uses base_accounting_type values:
Asset, Liability, Equity, Revenue, Expense, COGS

The user_chart_of_accounts.class column has a CHECK constraint that only allows:
asset, liability, equity, income, expense

When the push function does lower(base_accounting_type), it produces:
- "revenue" (rejected - constraint expects "income")
- "cogs" (rejected - not in allowed list at all)

This causes both the INSERT and UPDATE to fail with a constraint violation.

## Fix
Rewrite the function to map base_accounting_type to the correct class value:
- Asset -> asset
- Liability -> liability
- Equity -> equity
- Revenue -> income
- Expense -> expense
- COGS -> expense
*/

DROP FUNCTION IF EXISTS public.admin_push_coa_to_existing_users();

CREATE FUNCTION public.admin_push_coa_to_existing_users()
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_count integer := 0;
  v_profile_id uuid;
  v_class text;
BEGIN
  IF public.get_current_user_access_level() != 'admin' THEN
    RAISE EXCEPTION 'Access denied: admin only';
  END IF;

  FOR v_profile_id IN SELECT DISTINCT profile_id FROM user_chart_of_accounts LOOP
    -- Insert master accounts the user doesn't have yet
    INSERT INTO user_chart_of_accounts (
      profile_id, account_number, template_account_number,
      account_type, account_detail, display_name, class,
      current_balance, is_active, is_user_created, icon, color
    )
    SELECT
      v_profile_id, c.account_number, c.account_number,
      c.detail_type, c.detail_type, c.default_display_name,
      CASE c.base_accounting_type
        WHEN 'Asset' THEN 'asset'
        WHEN 'Liability' THEN 'liability'
        WHEN 'Equity' THEN 'equity'
        WHEN 'Revenue' THEN 'income'
        WHEN 'Expense' THEN 'expense'
        WHEN 'COGS' THEN 'expense'
        ELSE lower(c.base_accounting_type)
      END,
      0, false, false, null, null
    FROM chart_of_accounts c
    WHERE NOT EXISTS (
      SELECT 1 FROM user_chart_of_accounts uca
      WHERE uca.profile_id = v_profile_id
      AND uca.template_account_number = c.account_number
    )
    AND c.base_accounting_type IN ('Asset', 'Liability', 'Equity', 'Revenue', 'Expense', 'COGS');

    -- Update non-customized accounts to match master
    UPDATE user_chart_of_accounts uca
    SET display_name = c.default_display_name,
        class = CASE c.base_accounting_type
          WHEN 'Asset' THEN 'asset'
          WHEN 'Liability' THEN 'liability'
          WHEN 'Equity' THEN 'equity'
          WHEN 'Revenue' THEN 'income'
          WHEN 'Expense' THEN 'expense'
          WHEN 'COGS' THEN 'expense'
          ELSE lower(c.base_accounting_type)
        END,
        account_detail = c.detail_type
    FROM chart_of_accounts c
    WHERE uca.template_account_number = c.account_number
      AND uca.profile_id = v_profile_id
      AND uca.is_user_created = false;

    v_count := v_count + 1;
  END LOOP;

  RETURN v_count;
END;
$$;

GRANT EXECUTE ON FUNCTION public.admin_push_coa_to_existing_users() TO authenticated;
