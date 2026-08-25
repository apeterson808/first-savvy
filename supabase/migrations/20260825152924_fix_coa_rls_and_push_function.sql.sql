/*
# Fix Chart of Accounts RLS and Push Function

## Changes
1. Add SELECT policy on chart_of_accounts for authenticated users (was missing, causing empty account page).
2. Drop and recreate admin_push_coa_to_existing_users to use new master table instead of deleted chart_of_accounts_templates.
*/

-- 1. Add SELECT policy on chart_of_accounts for authenticated users
DROP POLICY IF EXISTS "select_chart_of_accounts" ON chart_of_accounts;
CREATE POLICY "select_chart_of_accounts" ON chart_of_accounts
  FOR SELECT TO authenticated USING (true);

GRANT SELECT ON chart_of_accounts TO authenticated;

-- 2. Drop and recreate admin_push_coa_to_existing_users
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
BEGIN
  IF public.get_current_user_access_level() != 'admin' THEN
    RAISE EXCEPTION 'Access denied: admin only';
  END IF;

  FOR v_profile_id IN SELECT DISTINCT profile_id FROM user_chart_of_accounts LOOP
    INSERT INTO user_chart_of_accounts (
      profile_id, account_number, template_account_number,
      account_type, account_detail, display_name, class,
      current_balance, is_active, is_user_created, icon, color
    )
    SELECT
      v_profile_id, c.account_number, c.account_number,
      c.detail_type, c.detail_type, c.default_display_name,
      lower(c.base_accounting_type),
      0, false, false, null, null
    FROM chart_of_accounts c
    WHERE NOT EXISTS (
      SELECT 1 FROM user_chart_of_accounts uca
      WHERE uca.profile_id = v_profile_id
      AND uca.template_account_number = c.account_number
    );

    UPDATE user_chart_of_accounts uca
    SET display_name = c.default_display_name,
        class = lower(c.base_accounting_type),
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
