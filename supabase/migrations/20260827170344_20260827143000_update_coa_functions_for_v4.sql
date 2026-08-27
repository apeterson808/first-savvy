
-- Drop old functions first since return types changed
DROP FUNCTION IF EXISTS get_profile_chart_of_accounts(uuid);
DROP FUNCTION IF EXISTS activate_template_account(uuid, integer, text, numeric, text, text, date);
DROP FUNCTION IF EXISTS admin_push_coa_to_existing_users();

-- Recreate get_profile_chart_of_accounts with entity_types and new columns
CREATE OR REPLACE FUNCTION get_profile_chart_of_accounts(p_profile_id uuid)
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
  CASE
    WHEN u.sub_account_order IS NOT NULL AND u.sub_account_order > 0
    THEN u.account_number::text || '.' || lpad(u.sub_account_order::text, 2, '0')
    ELSE u.account_number::text
  END AS full_account_number
FROM user_chart_of_accounts u
INNER JOIN chart_of_accounts c ON u.account_number = c.account_number
LEFT JOIN user_account_customizations uc ON uc.account_number = c.account_number AND uc.user_id = (
  SELECT user_id FROM profiles WHERE id = p_profile_id LIMIT 1
)
WHERE u.profile_id = p_profile_id
ORDER BY u.account_number, u.sub_account_order;
$function$;

-- Recreate activate_template_account with sub_account_order support
CREATE OR REPLACE FUNCTION activate_template_account(
  p_profile_id uuid,
  p_template_account_number integer,
  p_custom_display_name text DEFAULT NULL,
  p_initial_balance numeric DEFAULT NULL,
  p_institution_name text DEFAULT NULL,
  p_account_number_last4 text DEFAULT NULL,
  p_opening_balance_date date DEFAULT NULL,
  p_custom_sub_order smallint DEFAULT NULL
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  v_account_id uuid;
  v_template RECORD;
  v_account_class text;
  v_account_name text;
  v_opening_date date;
  v_equity_account_id uuid;
  v_equity_template RECORD;
  v_user_id uuid;
  v_next_sub_order smallint;
BEGIN
  SELECT user_id INTO v_user_id FROM profiles WHERE id = p_profile_id;
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Profile % not found or has no user_id', p_profile_id;
  END IF;

  SELECT * INTO v_template FROM chart_of_accounts WHERE account_number = p_template_account_number;
  IF v_template IS NULL THEN
    RAISE EXCEPTION 'Master account % not found', p_template_account_number;
  END IF;

  IF p_custom_sub_order IS NOT NULL THEN
    v_next_sub_order := p_custom_sub_order;
  ELSE
    SELECT COALESCE(MAX(sub_account_order), 0) + 1 INTO v_next_sub_order
    FROM user_chart_of_accounts
    WHERE profile_id = p_profile_id AND template_account_number = p_template_account_number;
  END IF;

  INSERT INTO user_chart_of_accounts (
    profile_id, template_account_number, account_number,
    display_name, class, account_type, account_detail,
    icon, color, current_balance, bank_balance,
    institution_name, account_number_last4, is_active, is_user_created,
    sub_account_order, depth, is_custom
  )
  VALUES (
    p_profile_id, v_template.account_number, v_template.account_number,
    COALESCE(p_custom_display_name, v_template.default_display_name),
    CASE v_template.section
      WHEN 'assets' THEN 'asset'
      WHEN 'liabilities' THEN 'liability'
      WHEN 'revenue' THEN 'income'
      WHEN 'expenses' THEN 'expense'
      WHEN 'cogs' THEN 'expense'
      ELSE v_template.section
    END,
    v_template.account_type, v_template.sub_type,
    v_template.default_icon, v_template.default_color,
    COALESCE(p_initial_balance, 0), COALESCE(p_initial_balance, 0),
    p_institution_name, p_account_number_last4, true, false,
    v_next_sub_order, 1, false
  )
  RETURNING id INTO v_account_id;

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
          sub_account_order, depth, is_custom
        )
        VALUES (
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
          v_equity_template.default_icon, v_equity_template.default_color, 0, true, false,
          1, 1, false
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

-- Recreate admin_push_coa_to_existing_users with entity_types
CREATE OR REPLACE FUNCTION admin_push_coa_to_existing_users()
RETURNS TABLE(p_profile_id uuid, p_profile_name text, p_profile_type text, p_accounts_updated integer)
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
    UPDATE user_chart_of_accounts u
    SET
      display_name = COALESCE(NULLIF(u.display_name, u.display_name), m.default_display_name),
      account_type = m.account_type,
      account_detail = m.sub_type,
      icon = COALESCE(u.icon, m.default_icon),
      color = COALESCE(u.color, m.default_color)
    FROM chart_of_accounts m
    WHERE u.profile_id = v_profile.id
    AND u.account_number = m.account_number
    AND u.is_user_created = false;

    GET DIAGNOSTICS v_count = ROW_COUNT;
    v_total_profiles := v_total_profiles + 1;
    v_total_accounts := v_total_accounts + v_count;

    p_profile_id := v_profile.id;
    p_profile_name := v_profile.display_name;
    p_profile_type := v_profile.profile_type;
    p_accounts_updated := v_count;
    RETURN NEXT;
  END LOOP;

  RAISE NOTICE 'Pushed COA updates to % profiles, total % accounts updated', v_total_profiles, v_total_accounts;
END;
$function$;

GRANT EXECUTE ON FUNCTION get_profile_chart_of_accounts(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION activate_template_account(uuid, integer, text, numeric, text, text, date, smallint) TO authenticated;
GRANT EXECUTE ON FUNCTION admin_push_coa_to_existing_users() TO authenticated;
