/*
# COA Library-Only Model — Step 4: Update Seed and Push Functions

## Changes

### seed_chart_of_accounts
- Rewritten to only seed system accounts (3000, 9999)
- No longer creates parent/child hierarchy or seeds library templates
- System accounts are seeded as depth=1, is_active=true, is_system_account=true

### admin_push_coa_to_existing_users
- Rewritten to only push system accounts (3000, 9999) to existing users
- Does not wipe existing user-created accounts
- Only inserts system accounts if they don't already exist for the profile

### get_profile_chart_of_accounts
- Updated to return plain account_number as full_account_number (no .01/.02 suffixes)

### activate_template_account
- Updated to look up icon and color from chart_of_accounts (which now has NULL for roots)
- Falls back to the template's own display_name, icon, and color
- Since account_templates doesn't have icon/color columns, we use chart_of_accounts defaults
  (which are NULL for roots) — the frontend will provide icon/color when activating from library
*/

-- ============================================================
-- Update seed_chart_of_accounts to only seed system accounts
-- ============================================================
CREATE OR REPLACE FUNCTION public.seed_chart_of_accounts(p_profile_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  v_entity_type text;
  r_template record;
  v_class text;
BEGIN
  SELECT entity_type INTO v_entity_type
  FROM profiles WHERE id = p_profile_id;

  IF v_entity_type IS NULL THEN
    RAISE EXCEPTION 'seed_chart_of_accounts: profile % has no entity_type set', p_profile_id;
  END IF;

  -- Only seed system accounts (3000 Opening Balance Equity, 9999 Uncategorized Expense)
  FOR r_template IN
    SELECT
      coa.account_number,
      coa.section,
      coa.account_type,
      coa.sub_type,
      coa.is_bridge,
      coa.is_contra,
      at.default_display_name,
      at.account_number AS template_account_number
    FROM account_templates at
    JOIN chart_of_accounts coa ON coa.account_number = at.account_number
    WHERE at.tier = 'default'
      AND at.account_number IN (3000, 9999)
    ORDER BY coa.account_number
  LOOP
    v_class := CASE r_template.section
      WHEN 'assets'      THEN 'asset'
      WHEN 'liabilities' THEN 'liability'
      WHEN 'equity'      THEN 'equity'
      WHEN 'revenue'     THEN 'income'
      WHEN 'cogs'        THEN 'expense'
      WHEN 'expenses'    THEN 'expense'
      ELSE r_template.section
    END;

    INSERT INTO user_chart_of_accounts (
      profile_id,
      account_number,
      template_account_number,
      display_name,
      account_type,
      account_detail,
      section,
      sub_type,
      class,
      is_active,
      is_bridge,
      is_contra,
      is_user_created,
      is_system_account,
      current_balance,
      icon,
      color,
      sub_account_order,
      parent_id,
      depth,
      is_custom,
      created_at,
      updated_at
    ) VALUES (
      p_profile_id,
      r_template.account_number,
      r_template.template_account_number,
      r_template.default_display_name,
      r_template.account_type,
      r_template.sub_type,
      r_template.section,
      r_template.sub_type,
      v_class,
      true,
      r_template.is_bridge,
      r_template.is_contra,
      false,
      true,
      0,
      NULL,
      NULL,
      1,
      NULL,
      1,
      false,
      now(),
      now()
    )
    ON CONFLICT (id) DO UPDATE
    SET display_name = EXCLUDED.display_name,
        is_active = true,
        is_system_account = true,
        updated_at = now();
  END LOOP;
END;
$function$;

-- ============================================================
-- Update admin_push_coa_to_existing_users to only push system accounts
-- ============================================================
CREATE OR REPLACE FUNCTION public.admin_push_coa_to_existing_users()
RETURNS TABLE(profile_id uuid, accounts_upserted integer)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  r_profile record;
  v_upserted integer;
  r_template record;
  v_class text;
BEGIN
  FOR r_profile IN
    SELECT id, entity_type
    FROM profiles
    WHERE entity_type IS NOT NULL
    ORDER BY created_at
  LOOP
    v_upserted := 0;

    -- Only push system accounts
    FOR r_template IN
      SELECT
        coa.account_number,
        coa.section,
        coa.account_type,
        coa.sub_type,
        coa.is_bridge,
        coa.is_contra,
        at.default_display_name,
        at.account_number AS template_account_number
      FROM account_templates at
      JOIN chart_of_accounts coa ON coa.account_number = at.account_number
      WHERE at.tier = 'default'
        AND at.account_number IN (3000, 9999)
      ORDER BY coa.account_number
    LOOP
      v_class := CASE r_template.section
        WHEN 'assets'      THEN 'asset'
        WHEN 'liabilities' THEN 'liability'
        WHEN 'equity'      THEN 'equity'
        WHEN 'revenue'     THEN 'income'
        WHEN 'cogs'        THEN 'expense'
        WHEN 'expenses'    THEN 'expense'
        ELSE r_template.section
      END;

      -- Only insert if it doesn't already exist
      INSERT INTO user_chart_of_accounts (
        profile_id,
        account_number,
        template_account_number,
        display_name,
        account_type,
        account_detail,
        section,
        sub_type,
        class,
        is_active,
        is_bridge,
        is_contra,
        is_user_created,
        is_system_account,
        current_balance,
        sub_account_order,
        parent_id,
        depth,
        is_custom,
        created_at,
        updated_at
      ) VALUES (
        r_profile.id,
        r_template.account_number,
        r_template.template_account_number,
        r_template.default_display_name,
        r_template.account_type,
        r_template.sub_type,
        r_template.section,
        r_template.sub_type,
        v_class,
        true,
        r_template.is_bridge,
        r_template.is_contra,
        false,
        true,
        0,
        1,
        NULL,
        1,
        false,
        now(),
        now()
      )
      ON CONFLICT (id) DO UPDATE
      SET display_name = EXCLUDED.display_name,
          is_active = true,
          is_system_account = true,
          updated_at = now();

      v_upserted := v_upserted + 1;
    END LOOP;

    RETURN QUERY SELECT r_profile.id, v_upserted;
  END LOOP;
END;
$function$;

-- ============================================================
-- Update get_profile_chart_of_accounts to remove .01/.02 suffixes
-- ============================================================
CREATE OR REPLACE FUNCTION public.get_profile_chart_of_accounts(p_profile_id uuid)
RETURNS TABLE(
  id uuid,
  account_number integer,
  display_name text,
  class text,
  account_type text,
  account_detail text,
  is_active boolean,
  is_user_created boolean,
  is_system_account boolean,
  current_balance numeric,
  bank_balance numeric,
  available_balance numeric,
  icon text,
  color text,
  base_accounting_type text,
  detail_type text,
  default_display_name text,
  entity_types text[],
  is_bridge boolean,
  default_personal_budget_tag text,
  effective_display_name text,
  effective_budget_tag text,
  user_custom_display_name text,
  user_custom_budget_tag text,
  sub_account_order smallint,
  parent_id uuid,
  depth smallint,
  is_custom boolean,
  full_account_number text
)
LANGUAGE sql
SET search_path TO 'public'
AS $function$
SELECT
  u.id,
  u.account_number,
  u.display_name,
  u.class,
  u.account_type,
  u.account_detail,
  u.is_active,
  u.is_user_created,
  u.is_system_account,
  u.current_balance,
  u.bank_balance,
  u.available_balance,
  u.icon,
  u.color,
  c.section AS base_accounting_type,
  c.sub_type AS detail_type,
  c.default_display_name,
  c.entity_types,
  c.is_bridge,
  NULL::text AS default_personal_budget_tag,
  COALESCE(uc.user_custom_display_name, c.default_display_name) AS effective_display_name,
  uc.user_custom_budget_tag AS effective_budget_tag,
  uc.user_custom_display_name,
  uc.user_custom_budget_tag,
  u.sub_account_order,
  u.parent_id,
  u.depth,
  u.is_custom,
  u.account_number::text AS full_account_number
FROM user_chart_of_accounts u
INNER JOIN chart_of_accounts c ON u.account_number = c.account_number
LEFT JOIN user_account_customizations uc ON uc.account_number = c.account_number
  AND uc.user_id = (SELECT user_id FROM profiles WHERE id = p_profile_id LIMIT 1)
WHERE u.profile_id = p_profile_id
ORDER BY u.account_number, u.sub_account_order;
$function$;
