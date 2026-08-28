/*
# Update SQL functions and existing user accounts for singular sections
*/

-- 1. Update existing user account section values to singular
UPDATE user_chart_of_accounts SET section = 'asset'    WHERE section = 'assets';
UPDATE user_chart_of_accounts SET section = 'liability' WHERE section = 'liabilities';
UPDATE user_chart_of_accounts SET section = 'income'   WHERE section = 'revenue';
UPDATE user_chart_of_accounts SET section = 'expense'  WHERE section = 'expenses';

-- 2. Drop and recreate admin_push_coa_to_existing_users (return type change)
DROP FUNCTION IF EXISTS admin_push_coa_to_existing_users();

-- 3. Update activate_template_account function
CREATE OR REPLACE FUNCTION activate_template_account(
  p_profile_id uuid,
  p_template_account_number integer,
  p_custom_display_name text DEFAULT NULL,
  p_initial_balance numeric DEFAULT NULL,
  p_institution_name text DEFAULT NULL,
  p_account_number_last4 text DEFAULT NULL,
  p_opening_balance_date date DEFAULT NULL,
  p_custom_sub_order smallint DEFAULT NULL,
  p_custom_icon text DEFAULT NULL,
  p_custom_color text DEFAULT NULL
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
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
  v_display_name text;
  v_icon text;
  v_color text;
BEGIN
  SELECT user_id INTO v_user_id FROM profiles WHERE id = p_profile_id;
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Profile % not found or has no user_id', p_profile_id;
  END IF;

  SELECT * INTO v_template FROM chart_of_accounts WHERE account_number = p_template_account_number;
  IF v_template IS NULL THEN
    RAISE EXCEPTION 'Master account % not found', p_template_account_number;
  END IF;

  v_display_name := COALESCE(p_custom_display_name, v_template.default_display_name);
  v_icon := COALESCE(p_custom_icon, v_template.default_icon);
  v_color := COALESCE(p_custom_color, v_template.default_color);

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
    sub_account_order, depth, is_custom,
    section, sub_type
  ) VALUES (
    p_profile_id, v_template.account_number, v_template.account_number,
    v_display_name,
    CASE v_template.section
      WHEN 'cogs' THEN 'expense'
      ELSE v_template.section
    END,
    v_template.account_type, v_template.sub_type,
    v_icon, v_color,
    COALESCE(p_initial_balance, 0), COALESCE(p_initial_balance, 0),
    p_institution_name, p_account_number_last4, true, false,
    v_next_sub_order, 1, false,
    v_template.section, v_template.sub_type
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
          sub_account_order, depth, is_custom,
          section, sub_type
        ) VALUES (
          p_profile_id, v_equity_template.account_number, v_equity_template.account_number,
          v_equity_template.default_display_name,
          CASE v_equity_template.section
            WHEN 'cogs' THEN 'expense'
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
$$;

-- 4. Recreate admin_push_coa_to_existing_users
CREATE OR REPLACE FUNCTION admin_push_coa_to_existing_users()
RETURNS TABLE(profile_id uuid, upserted_count integer)
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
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
        WHEN 'cogs' THEN 'expense'
        ELSE r_template.section
      END;

      INSERT INTO user_chart_of_accounts (
        profile_id, account_number, template_account_number,
        display_name, account_type, account_detail, section, sub_type,
        class, is_active, is_bridge, is_contra, is_user_created, is_system_account,
        current_balance, sub_account_order, parent_id, depth, is_custom,
        created_at, updated_at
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
$$;

-- 5. Update seed_chart_of_accounts function
CREATE OR REPLACE FUNCTION seed_chart_of_accounts(p_profile_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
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
      WHEN 'cogs' THEN 'expense'
      ELSE r_template.section
    END;

    INSERT INTO user_chart_of_accounts (
      profile_id, account_number, template_account_number,
      display_name, account_type, account_detail, section, sub_type,
      class, is_active, is_bridge, is_contra, is_user_created, is_system_account,
      current_balance, icon, color, sub_account_order, parent_id, depth, is_custom,
      created_at, updated_at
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
$$;
