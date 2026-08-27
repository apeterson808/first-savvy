/*
# Fix class column values in user_chart_of_accounts and push/seed functions

## Problem
The `admin_push_coa_to_existing_users()` and `seed_chart_of_accounts()` functions
set `class = m.section` from the master `chart_of_accounts` table. The master
section values are plural: 'assets', 'liabilities', 'equity', 'revenue',
'cogs', 'expenses'. But the frontend app filters by singular values:
'asset', 'liability', 'equity', 'income', 'expense'. The push function's
ON CONFLICT DO UPDATE overwrote existing correct singular class values with
plural ones, causing accounts to stop appearing in the app.

## Fix
1. Update existing user_chart_of_accounts.class values from plural to the
   singular forms the app expects (assets→asset, liabilities→liability,
   revenue→income, expenses→expense, cogs→expense).
2. Update both push and seed functions to map section→class correctly.

## Security
- No RLS changes.
- No data loss — only the class column is corrected.
*/
-- Fix existing data
UPDATE user_chart_of_accounts SET class = 'asset' WHERE class = 'assets';
UPDATE user_chart_of_accounts SET class = 'liability' WHERE class = 'liabilities';
UPDATE user_chart_of_accounts SET class = 'income' WHERE class = 'revenue';
UPDATE user_chart_of_accounts SET class = 'expense' WHERE class = 'expenses';
UPDATE user_chart_of_accounts SET class = 'expense' WHERE class = 'cogs';

-- Fix the push function to map section → class correctly
CREATE OR REPLACE FUNCTION public.admin_push_coa_to_existing_users()
RETURNS TABLE(p_profile_id uuid, p_profile_name text, p_profile_type text, p_accounts_seeded integer)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  v_profile RECORD;
  v_count integer;
  v_total_profiles integer := 0;
  v_total_accounts integer := 0;
BEGIN
  FOR v_profile IN
    SELECT p.id, p.display_name, p.profile_type
    FROM profiles p
    WHERE p.is_deleted = false
    ORDER BY p.display_name
  LOOP
    INSERT INTO user_chart_of_accounts (
      profile_id,
      template_account_number,
      account_number,
      display_name,
      class,
      account_type,
      account_detail,
      section,
      sub_type,
      is_bridge,
      is_active,
      is_user_created,
      is_system_account,
      current_balance,
      icon,
      color
    )
    SELECT
      v_profile.id,
      m.account_number,
      m.account_number,
      m.default_display_name,
      CASE m.section
        WHEN 'assets' THEN 'asset'
        WHEN 'liabilities' THEN 'liability'
        WHEN 'revenue' THEN 'income'
        WHEN 'expenses' THEN 'expense'
        WHEN 'cogs' THEN 'expense'
        ELSE m.section
      END,
      m.account_type,
      m.sub_type,
      m.section,
      m.sub_type,
      m.is_bridge,
      true,
      false,
      false,
      0,
      m.default_icon,
      m.default_color
    FROM chart_of_accounts m
    WHERE m.status = 'current'
    AND (
      CASE
        WHEN v_profile.profile_type IN ('personal', 'household', 'child', 'beginner') THEN
          m.visible_personal = true OR m.is_bridge = true
        WHEN v_profile.profile_type = 'business' THEN
          m.visible_business = true OR m.is_bridge = true
        ELSE
          m.visible_personal = true OR m.is_bridge = true
      END
    )
    ON CONFLICT (profile_id, account_number) DO UPDATE SET
      display_name = EXCLUDED.display_name,
      class = EXCLUDED.class,
      account_type = EXCLUDED.account_type,
      account_detail = EXCLUDED.account_detail,
      section = EXCLUDED.section,
      sub_type = EXCLUDED.sub_type,
      is_bridge = EXCLUDED.is_bridge,
      icon = EXCLUDED.icon,
      color = EXCLUDED.color,
      updated_at = now();

    GET DIAGNOSTICS v_count = ROW_COUNT;
    v_total_profiles := v_total_profiles + 1;
    v_total_accounts := v_total_accounts + v_count;

    p_profile_id := v_profile.id;
    p_profile_name := v_profile.display_name;
    p_profile_type := v_profile.profile_type;
    p_accounts_seeded := v_count;
    RETURN NEXT;
  END LOOP;

  RAISE NOTICE 'Pushed COA to % profiles, total % accounts', v_total_profiles, v_total_accounts;
END;
$function$;

-- Fix the seed function too
CREATE OR REPLACE FUNCTION public.seed_chart_of_accounts(p_profile_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  v_profile_type text;
  v_count integer;
BEGIN
  SELECT profile_type INTO v_profile_type
  FROM profiles
  WHERE id = p_profile_id;

  IF v_profile_type IS NULL THEN
    RAISE EXCEPTION 'Profile % not found', p_profile_id;
  END IF;

  INSERT INTO user_chart_of_accounts (
    profile_id,
    template_account_number,
    account_number,
    display_name,
    class,
    account_type,
    account_detail,
    section,
    sub_type,
    is_bridge,
    is_active,
    is_user_created,
    is_system_account,
    current_balance,
    icon,
    color
  )
  SELECT
    p_profile_id,
    m.account_number,
    m.account_number,
    m.default_display_name,
    CASE m.section
      WHEN 'assets' THEN 'asset'
      WHEN 'liabilities' THEN 'liability'
      WHEN 'revenue' THEN 'income'
      WHEN 'expenses' THEN 'expense'
      WHEN 'cogs' THEN 'expense'
      ELSE m.section
    END,
    m.account_type,
    m.sub_type,
    m.section,
    m.sub_type,
    m.is_bridge,
    true,
    false,
    false,
    0,
    m.default_icon,
    m.default_color
  FROM chart_of_accounts m
  WHERE m.status = 'current'
  AND (
    CASE
      WHEN v_profile_type IN ('personal', 'household', 'child', 'beginner') THEN
        m.visible_personal = true OR m.is_bridge = true
      WHEN v_profile_type = 'business' THEN
        m.visible_business = true OR m.is_bridge = true
      ELSE
        m.visible_personal = true OR m.is_bridge = true
    END
  )
  ON CONFLICT DO NOTHING;

  GET DIAGNOSTICS v_count = ROW_COUNT;
  RAISE NOTICE 'Seeded % accounts for profile % (type: %)', v_count, p_profile_id, v_profile_type;
END;
$function$;
