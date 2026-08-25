/*
# Create Admin Panel System with Four Access Levels

## Summary
Creates a secure admin panel system with four user access levels: no_access, free, subscription, admin.
Seeds the two specified admin accounts. Adds helper functions for access-level checks,
user management (list, update level, soft-disable via no_access), and sign-in enforcement.
Also adds functions for chart-of-accounts template management and system health metrics.

## New Tables
- `user_access_levels`: Stores each user's access level. Separate from user_settings
  so users cannot change their own access level. Columns:
  - `user_id` (uuid, PK, references auth.users ON DELETE CASCADE)
  - `access_level` (text, NOT NULL, CHECK constraint: no_access | free | subscription | admin)
  - `updated_at` (timestamptz, default now())
  - `updated_by` (uuid, nullable, tracks which admin made the change)

## Security
- RLS enabled on user_access_levels. Only admins can SELECT, INSERT, UPDATE.
- All management functions are SECURITY DEFINER with admin verification.
- Sign-in enforcement via a function the frontend calls on auth state change.

## Important Notes
1. All existing auth.users are seeded as 'free' automatically.
2. The two admin accounts are seeded as 'admin'.
3. The get_current_user_access_level() function is callable by authenticated users
   so the frontend can determine what UI to show.
4. Admin management functions verify the caller is an admin before performing any action.
*/

-- ============================================================
-- 1. Create user_access_levels table
-- ============================================================
CREATE TABLE IF NOT EXISTS user_access_levels (
  user_id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  access_level text NOT NULL DEFAULT 'free'
    CHECK (access_level IN ('no_access', 'free', 'subscription', 'admin')),
  updated_at timestamptz DEFAULT now(),
  updated_by uuid
);

ALTER TABLE user_access_levels ENABLE ROW LEVEL SECURITY;

-- Only admins can read the table
DROP POLICY IF EXISTS "admin_read_access_levels" ON user_access_levels;
CREATE POLICY "admin_read_access_levels"
  ON user_access_levels FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM user_access_levels ual
      WHERE ual.user_id = auth.uid() AND ual.access_level = 'admin'
    )
  );

-- Only admins can insert/update
DROP POLICY IF EXISTS "admin_write_access_levels" ON user_access_levels;
CREATE POLICY "admin_write_access_levels"
  ON user_access_levels FOR INSERT
  TO authenticated
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM user_access_levels ual
      WHERE ual.user_id = auth.uid() AND ual.access_level = 'admin'
    )
  );

DROP POLICY IF EXISTS "admin_update_access_levels" ON user_access_levels;
CREATE POLICY "admin_update_access_levels"
  ON user_access_levels FOR UPDATE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM user_access_levels ual
      WHERE ual.user_id = auth.uid() AND ual.access_level = 'admin'
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM user_access_levels ual
      WHERE ual.user_id = auth.uid() AND ual.access_level = 'admin'
    )
  );

-- ============================================================
-- 2. Seed all existing users as 'free', then set admins
-- ============================================================
INSERT INTO user_access_levels (user_id, access_level)
SELECT id, 'free' FROM auth.users
ON CONFLICT (user_id) DO NOTHING;

-- Set the two admin accounts
UPDATE user_access_levels
SET access_level = 'admin', updated_at = now()
WHERE user_id IN (
  '63ce77df-c1b4-41c5-938c-10ffb5b14c8c',  -- petersonandrew@hotmail.com
  '3ed27664-76eb-42f9-883a-e56461d9a698'   -- andrew@heoverme.com
);

-- If those users somehow weren't in the table yet, insert them
INSERT INTO user_access_levels (user_id, access_level)
VALUES
  ('63ce77df-c1b4-41c5-938c-10ffb5b14c8c', 'admin'),
  ('3ed27664-76eb-42f9-883a-e56461d9a698', 'admin')
ON CONFLICT (user_id) DO UPDATE SET access_level = 'admin', updated_at = now();

-- ============================================================
-- 3. Helper function: get current user's access level
-- Callable by any authenticated user so the frontend can
-- decide what UI to show (e.g., the Admin button).
-- ============================================================
CREATE OR REPLACE FUNCTION public.get_current_user_access_level()
RETURNS text
LANGUAGE sql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
  SELECT access_level FROM user_access_levels WHERE user_id = auth.uid();
$$;

-- ============================================================
-- 4. Admin function: list all users with access levels
-- Returns user id, email, access level, last sign-in, created date
-- ============================================================
CREATE OR REPLACE FUNCTION public.admin_list_users()
RETURNS TABLE (
  id uuid,
  email text,
  access_level text,
  last_sign_in_at timestamptz,
  created_at timestamptz,
  display_name text,
  first_name text,
  last_name text
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
BEGIN
  IF public.get_current_user_access_level() != 'admin' THEN
    RAISE EXCEPTION 'Access denied: admin only';
  END IF;

  RETURN QUERY
  SELECT
    u.id,
    u.email,
    COALESCE(ual.access_level, 'free') as access_level,
    u.last_sign_in_at,
    u.created_at,
    COALESCE(us.display_name, us.full_name, split_part(u.email, '@', 1)) as display_name,
    us.first_name,
    us.last_name
  FROM auth.users u
  LEFT JOIN user_access_levels ual ON ual.user_id = u.id
  LEFT JOIN user_settings us ON us.id = u.id
  ORDER BY u.created_at DESC;
END;
$function$;

-- ============================================================
-- 5. Admin function: update a user's access level
-- ============================================================
CREATE OR REPLACE FUNCTION public.admin_update_user_access_level(
  p_target_user_id uuid,
  p_new_level text
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
BEGIN
  IF public.get_current_user_access_level() != 'admin' THEN
    RAISE EXCEPTION 'Access denied: admin only';
  END IF;

  IF p_new_level NOT IN ('no_access', 'free', 'subscription', 'admin') THEN
    RAISE EXCEPTION 'Invalid access level: %', p_new_level;
  END IF;

  -- Prevent admin from removing their own admin access (lockout protection)
  IF p_target_user_id = auth.uid() AND p_new_level != 'admin' THEN
    RAISE EXCEPTION 'You cannot remove your own admin access';
  END IF;

  INSERT INTO user_access_levels (user_id, access_level, updated_at, updated_by)
  VALUES (p_target_user_id, p_new_level, now(), auth.uid())
  ON CONFLICT (user_id) DO UPDATE
  SET access_level = EXCLUDED.access_level,
      updated_at = now(),
      updated_by = auth.uid();
END;
$function$;

-- ============================================================
-- 6. Admin function: get user count stats
-- ============================================================
CREATE OR REPLACE FUNCTION public.admin_get_user_stats()
RETURNS TABLE (
  total_users bigint,
  active_last_30_days bigint,
  new_this_month bigint,
  no_access_count bigint,
  free_count bigint,
  subscription_count bigint,
  admin_count bigint
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
BEGIN
  IF public.get_current_user_access_level() != 'admin' THEN
    RAISE EXCEPTION 'Access denied: admin only';
  END IF;

  RETURN QUERY
  SELECT
    COUNT(DISTINCT u.id)::bigint as total_users,
    COUNT(DISTINCT u.id) FILTER (WHERE u.last_sign_in_at > now() - interval '30 days')::bigint as active_last_30_days,
    COUNT(DISTINCT u.id) FILTER (WHERE u.created_at > date_trunc('month', now()))::bigint as new_this_month,
    COUNT(DISTINCT ual.user_id) FILTER (WHERE ual.access_level = 'no_access')::bigint as no_access_count,
    COUNT(DISTINCT ual.user_id) FILTER (WHERE ual.access_level = 'free')::bigint as free_count,
    COUNT(DISTINCT ual.user_id) FILTER (WHERE ual.access_level = 'subscription')::bigint as subscription_count,
    COUNT(DISTINCT ual.user_id) FILTER (WHERE ual.access_level = 'admin')::bigint as admin_count
  FROM auth.users u
  LEFT JOIN user_access_levels ual ON ual.user_id = u.id;
END;
$function$;

-- ============================================================
-- 7. Admin function: get system health row counts
-- ============================================================
CREATE OR REPLACE FUNCTION public.admin_get_system_health()
RETURNS TABLE (
  table_name text,
  row_count bigint
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
BEGIN
  IF public.get_current_user_access_level() != 'admin' THEN
    RAISE EXCEPTION 'Access denied: admin only';
  END IF;

  RETURN QUERY EXECUTE $query$
    SELECT t.tablename::text, c.reltuples::bigint
    FROM pg_tables t
    JOIN pg_class c ON c.relname = t.tablename
    WHERE t.schemaname = 'public'
      AND t.tablename IN (
        'transactions', 'journal_entries', 'profiles', 'tasks',
        'rewards', 'child_profiles', 'contacts', 'budgets',
        'user_chart_of_accounts', 'vault_items', 'calendar_events',
        'meal_plan_entries', 'trip_star_awards', 'reward_redemptions',
        'user_settings', 'user_access_levels'
      )
    ORDER BY c.reltuples DESC;
  $query$;
END;
$function$;

-- ============================================================
-- 8. Admin function: update chart of accounts template
-- Can update display_name, account_type, account_detail, class
-- for an existing template account, or insert a new one.
-- ============================================================
CREATE OR REPLACE FUNCTION public.admin_update_coa_template(
  p_account_number integer,
  p_display_name text,
  p_account_type text,
  p_account_detail text,
  p_class text,
  p_icon text DEFAULT 'Circle',
  p_color text DEFAULT '#64748b'
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
BEGIN
  IF public.get_current_user_access_level() != 'admin' THEN
    RAISE EXCEPTION 'Access denied: admin only';
  END IF;

  INSERT INTO chart_of_accounts_templates (
    account_number, account_type, account_detail, display_name, class, icon, color
  )
  VALUES (
    p_account_number, p_account_type, p_account_detail, p_display_name, p_class, p_icon, p_color
  )
  ON CONFLICT (account_number) DO UPDATE
  SET display_name = EXCLUDED.display_name,
      account_type = EXCLUDED.account_type,
      account_detail = EXCLUDED.account_detail,
      class = EXCLUDED.class,
      icon = EXCLUDED.icon,
      color = EXCLUDED.color;
END;
$function$;

-- ============================================================
-- 9. Admin function: delete a chart of accounts template entry
-- ============================================================
CREATE OR REPLACE FUNCTION public.admin_delete_coa_template(
  p_account_number integer
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
BEGIN
  IF public.get_current_user_access_level() != 'admin' THEN
    RAISE EXCEPTION 'Access denied: admin only';
  END IF;

  DELETE FROM chart_of_accounts_templates WHERE account_number = p_account_number;
END;
$function$;

-- ============================================================
-- 10. Admin function: push template updates to existing users
-- Adds new template accounts to users who don't have them yet.
-- Updates display_name/type/detail/class for accounts users
-- haven't customized (is_user_created = false).
-- Never deletes or overwrites user-customized accounts.
-- ============================================================
CREATE OR REPLACE FUNCTION public.admin_push_coa_to_existing_users()
RETURNS TABLE (profiles_updated bigint)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  v_count bigint := 0;
  v_profile record;
BEGIN
  IF public.get_current_user_access_level() != 'admin' THEN
    RAISE EXCEPTION 'Access denied: admin only';
  END IF;

  FOR v_profile IN SELECT DISTINCT profile_id FROM user_chart_of_accounts LOOP
    -- Insert template accounts the user doesn't have yet
    INSERT INTO user_chart_of_accounts (
      profile_id, account_number, template_account_number,
      account_type, account_detail, display_name, class,
      current_balance, is_active, is_user_created, icon, color
    )
    SELECT
      v_profile.profile_id, t.account_number, t.account_number,
      t.account_type, t.account_detail, t.display_name, t.class,
      0, false, false, t.icon, t.color
    FROM chart_of_accounts_templates t
    WHERE NOT EXISTS (
      SELECT 1 FROM user_chart_of_accounts uca
      WHERE uca.profile_id = v_profile.profile_id
        AND uca.template_account_number = t.account_number
    );

    -- Update non-customized accounts to match template
    UPDATE user_chart_of_accounts uca
    SET display_name = t.display_name,
        account_type = t.account_type,
        account_detail = t.account_detail,
        class = t.class
    FROM chart_of_accounts_templates t
    WHERE uca.template_account_number = t.account_number
      AND uca.profile_id = v_profile.profile_id
      AND uca.is_user_created = false;

    v_count := v_count + 1;
  END LOOP;

  RETURN QUERY SELECT v_count;
END;
$function$;

-- ============================================================
-- 11. Grant execute on the public helper to authenticated
-- ============================================================
GRANT EXECUTE ON FUNCTION public.get_current_user_access_level() TO authenticated;
GRANT EXECUTE ON FUNCTION public.admin_list_users() TO authenticated;
GRANT EXECUTE ON FUNCTION public.admin_update_user_access_level(uuid, text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.admin_get_user_stats() TO authenticated;
GRANT EXECUTE ON FUNCTION public.admin_get_system_health() TO authenticated;
GRANT EXECUTE ON FUNCTION public.admin_update_coa_template(integer, text, text, text, text, text, text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.admin_delete_coa_template(integer) TO authenticated;
GRANT EXECUTE ON FUNCTION public.admin_push_coa_to_existing_users() TO authenticated;
