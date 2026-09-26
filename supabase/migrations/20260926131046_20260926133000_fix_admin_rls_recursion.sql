/*
# Fix recursive admin row-level security checks

1. Purpose
- Fix the "infinite recursion detected in policy for relation user_access_levels" error shown when an administrator saves chart-of-accounts changes.
- Keep administrator-only changes restricted to users whose access level is `admin`.

2. Security changes
- Add `public.is_current_user_admin()`, a narrowly scoped SECURITY DEFINER helper that checks the current signed-in user's access level without re-entering the `user_access_levels` row-level security policies.
- Restrict execution of the helper to signed-in users.
- Replace recursive admin policies on `user_access_levels`, `chart_of_accounts`, and `account_templates` with policies that use the helper.
- Remove permissive service policies on `chart_of_accounts` that allowed any signed-in user to insert, update, or delete master chart-of-accounts rows.

3. Data safety
- No tables, columns, or user data are deleted or changed by this migration.
- Existing read access remains unchanged.
*/

CREATE OR REPLACE FUNCTION public.is_current_user_admin()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.user_access_levels
    WHERE user_id = auth.uid()
      AND access_level = 'admin'
  );
$$;

REVOKE ALL ON FUNCTION public.is_current_user_admin() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.is_current_user_admin() TO authenticated;

DROP POLICY IF EXISTS "admin_read_access_levels" ON public.user_access_levels;
CREATE POLICY "admin_read_access_levels"
ON public.user_access_levels FOR SELECT
TO authenticated
USING (public.is_current_user_admin());

DROP POLICY IF EXISTS "admin_update_access_levels" ON public.user_access_levels;
CREATE POLICY "admin_update_access_levels"
ON public.user_access_levels FOR UPDATE
TO authenticated
USING (public.is_current_user_admin())
WITH CHECK (public.is_current_user_admin());

DROP POLICY IF EXISTS "admin_write_access_levels" ON public.user_access_levels;
CREATE POLICY "admin_write_access_levels"
ON public.user_access_levels FOR INSERT
TO authenticated
WITH CHECK (public.is_current_user_admin());

DROP POLICY IF EXISTS "admin_delete_chart_of_accounts" ON public.chart_of_accounts;
CREATE POLICY "admin_delete_chart_of_accounts"
ON public.chart_of_accounts FOR DELETE
TO authenticated
USING (public.is_current_user_admin());

DROP POLICY IF EXISTS "admin_insert_chart_of_accounts" ON public.chart_of_accounts;
CREATE POLICY "admin_insert_chart_of_accounts"
ON public.chart_of_accounts FOR INSERT
TO authenticated
WITH CHECK (public.is_current_user_admin());

DROP POLICY IF EXISTS "admin_update_chart_of_accounts" ON public.chart_of_accounts;
CREATE POLICY "admin_update_chart_of_accounts"
ON public.chart_of_accounts FOR UPDATE
TO authenticated
USING (public.is_current_user_admin())
WITH CHECK (public.is_current_user_admin());

DROP POLICY IF EXISTS "coa_delete_service" ON public.chart_of_accounts;
DROP POLICY IF EXISTS "coa_insert_service" ON public.chart_of_accounts;
DROP POLICY IF EXISTS "coa_update_service" ON public.chart_of_accounts;

DROP POLICY IF EXISTS "admin_delete_account_templates" ON public.account_templates;
CREATE POLICY "admin_delete_account_templates"
ON public.account_templates FOR DELETE
TO authenticated
USING (public.is_current_user_admin());

DROP POLICY IF EXISTS "admin_insert_account_templates" ON public.account_templates;
CREATE POLICY "admin_insert_account_templates"
ON public.account_templates FOR INSERT
TO authenticated
WITH CHECK (public.is_current_user_admin());

DROP POLICY IF EXISTS "admin_update_account_templates" ON public.account_templates;
CREATE POLICY "admin_update_account_templates"
ON public.account_templates FOR UPDATE
TO authenticated
USING (public.is_current_user_admin())
WITH CHECK (public.is_current_user_admin());