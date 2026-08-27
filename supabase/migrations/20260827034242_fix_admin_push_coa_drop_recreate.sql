/*
# Fix admin push COA function - drop and recreate with non-conflicting output names

The previous version's RETURNS TABLE column names conflicted with INSERT column
names inside the function body, causing "column reference is ambiguous" errors.
Drop and recreate with prefixed output names (p_profile_id, etc.) to avoid
the collision. The frontend only counts rows, so column names don't matter.
*/
DROP FUNCTION IF EXISTS public.admin_push_coa_to_existing_users();

CREATE FUNCTION public.admin_push_coa_to_existing_users()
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
      m.section,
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
