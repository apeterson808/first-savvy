/*
# Fix admin push COA to existing users

## Problem
The `admin_push_coa_to_existing_users()` function tried to DELETE all rows from
`user_chart_of_accounts` for each profile and then re-INSERT from the master
`chart_of_accounts`. The DELETE silently failed because multiple tables
(transactions, budgets, journal_entry_lines, transaction_rules,
transaction_splits) have foreign key references to `user_chart_of_accounts.id`.
As a result, existing users never received updated icons, colors, or any
other template changes.

## Fix
Rewrite the function to use an UPSERT strategy instead of DELETE + INSERT:
- For each profile, INSERT master COA rows into `user_chart_of_accounts`.
- ON CONFLICT (profile_id, account_number) DO UPDATE — update display_name,
  class, account_type, section, sub_type, is_bridge, icon, and color in place.
- This preserves the existing `id` column so all foreign key references
  (transactions, budgets, journal entries, rules, splits) remain intact.
- User-created accounts (is_user_created = true) are never touched because
  they won't match any master template account_number.
- The `is_active`, `is_system_account`, `current_balance`, and other
  user-specific columns are preserved on existing accounts.

## Security
- Function remains SECURITY DEFINER with search_path = 'public'.
- No changes to RLS policies.
- No data is lost — the function now updates in-place rather than deleting.
*/
CREATE OR REPLACE FUNCTION public.admin_push_coa_to_existing_users()
RETURNS TABLE(profile_id uuid, profile_name text, profile_type text, accounts_seeded integer)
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
    SELECT id, display_name, profile_type
    FROM profiles
    WHERE is_deleted = false
    ORDER BY display_name
  LOOP
    -- Upsert master COA into each profile's user_chart_of_accounts.
    -- ON CONFLICT updates existing rows in-place so FK references from
    -- transactions, budgets, journal entries, etc. are preserved.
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

    profile_id := v_profile.id;
    profile_name := v_profile.display_name;
    profile_type := v_profile.profile_type;
    accounts_seeded := v_count;
    RETURN NEXT;
  END LOOP;

  RAISE NOTICE 'Pushed COA to % profiles, total % accounts', v_total_profiles, v_total_accounts;
END;
$function$;
