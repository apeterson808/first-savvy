/*
# COA v4 Master Migration - Step 2: Rebuild Seed and Push Functions

## What this does
1. Drops and recreates seed_chart_of_accounts() to use entity_types[] array filtering
   instead of the removed visible_personal/visible_business columns
2. Drops and recreates admin_push_coa_to_existing_users() with the same fix
3. Both functions now pull icon/color from chart_of_accounts.default_icon/default_color
4. Both functions set is_system_account = true only for accounts 3000 and 9999
5. Both functions use template_account_number (integer FK) instead of template_id (UUID)

## Modified Functions
- seed_chart_of_accounts(uuid) - seeds user accounts for a single profile
- admin_push_coa_to_existing_users() - upserts v4 templates to all profiles with entity_type

## Important Notes
1. Bridge accounts (3700, 3800) and system accounts (3000, 9999) are seeded as active
2. All other accounts start inactive; users activate what they need
3. ON CONFLICT preserves user's is_active and is_system_account choices
4. account_detail is mapped from coa.sub_type (e.g. "Checking", "Food & Drink")
*/

-- =============================================================
-- STEP 4: Fix seed_chart_of_accounts()
-- =============================================================

DROP FUNCTION IF EXISTS seed_chart_of_accounts(uuid);

CREATE OR REPLACE FUNCTION seed_chart_of_accounts(p_profile_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_entity_type text;
  r_template     record;
  v_class        text;
  v_is_active    boolean;
BEGIN
  SELECT entity_type
  INTO   v_entity_type
  FROM   profiles
  WHERE  id = p_profile_id;

  IF v_entity_type IS NULL THEN
    RAISE EXCEPTION 'seed_chart_of_accounts: profile % has no entity_type set', p_profile_id;
  END IF;

  DELETE FROM user_chart_of_accounts WHERE profile_id = p_profile_id;

  FOR r_template IN
    SELECT
      coa.account_number,
      coa.section,
      coa.account_type,
      coa.sub_type,
      coa.is_bridge,
      coa.is_contra,
      coa.default_icon,
      coa.default_color,
      at.default_display_name,
      at.account_number AS template_account_number
    FROM   account_templates at
    JOIN   chart_of_accounts coa ON coa.account_number = at.account_number
    WHERE  at.tier        = 'default'
      AND  at.sub_order   IS NOT NULL
      AND  (
             coa.entity_types @> ARRAY[v_entity_type]::text[]
             OR coa.is_bridge = true
           )
      AND  (
             at.entity_types @> ARRAY[v_entity_type]::text[]
             OR coa.is_bridge = true
           )
    ORDER BY coa.account_number, at.sub_order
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

    v_is_active := (
      r_template.is_bridge = true
      OR r_template.account_number IN (3000, 9999)
    );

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
      v_is_active,
      r_template.is_bridge,
      r_template.is_contra,
      false,
      (r_template.account_number IN (3000, 9999)),
      0,
      r_template.default_icon,
      r_template.default_color,
      now(),
      now()
    )
    ON CONFLICT (profile_id, account_number) DO UPDATE
      SET display_name            = EXCLUDED.display_name,
          account_type            = EXCLUDED.account_type,
          account_detail          = EXCLUDED.account_detail,
          section                 = EXCLUDED.section,
          sub_type                = EXCLUDED.sub_type,
          class                   = EXCLUDED.class,
          is_bridge               = EXCLUDED.is_bridge,
          is_contra               = EXCLUDED.is_contra,
          template_account_number = EXCLUDED.template_account_number,
          icon                    = EXCLUDED.icon,
          color                   = EXCLUDED.color,
          updated_at              = now();
  END LOOP;
END;
$$;

GRANT EXECUTE ON FUNCTION seed_chart_of_accounts(uuid) TO authenticated;

-- =============================================================
-- STEP 5: Fix admin_push_coa_to_existing_users()
-- =============================================================

DROP FUNCTION IF EXISTS admin_push_coa_to_existing_users();

CREATE OR REPLACE FUNCTION admin_push_coa_to_existing_users()
RETURNS TABLE (profile_id uuid, accounts_upserted integer)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  r_profile      record;
  v_upserted     integer;
  r_template     record;
  v_class        text;
  v_is_active    boolean;
BEGIN
  FOR r_profile IN
    SELECT id, entity_type
    FROM   profiles
    WHERE  entity_type IS NOT NULL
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
        coa.default_icon,
        coa.default_color,
        at.default_display_name,
        at.account_number AS template_account_number
      FROM   account_templates at
      JOIN   chart_of_accounts coa ON coa.account_number = at.account_number
      WHERE  at.tier        = 'default'
        AND  at.sub_order   IS NOT NULL
        AND  (
               coa.entity_types @> ARRAY[r_profile.entity_type]::text[]
               OR coa.is_bridge = true
             )
        AND  (
               at.entity_types @> ARRAY[r_profile.entity_type]::text[]
               OR coa.is_bridge = true
             )
      ORDER BY coa.account_number, at.sub_order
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

      v_is_active := (
        r_template.is_bridge = true
        OR r_template.account_number IN (3000, 9999)
      );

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
        v_is_active,
        r_template.is_bridge,
        r_template.is_contra,
        false,
        (r_template.account_number IN (3000, 9999)),
        0,
        r_template.default_icon,
        r_template.default_color,
        now(),
        now()
      )
      ON CONFLICT (profile_id, account_number) DO UPDATE
        SET display_name            = EXCLUDED.display_name,
            account_type            = EXCLUDED.account_type,
            account_detail          = EXCLUDED.account_detail,
            section                 = EXCLUDED.section,
            sub_type                = EXCLUDED.sub_type,
            class                   = EXCLUDED.class,
            is_bridge               = EXCLUDED.is_bridge,
            is_contra               = EXCLUDED.is_contra,
            template_account_number = EXCLUDED.template_account_number,
            icon                    = EXCLUDED.icon,
            color                   = EXCLUDED.color,
            updated_at              = now();

      v_upserted := v_upserted + 1;
    END LOOP;

    RETURN QUERY SELECT r_profile.id, v_upserted;
  END LOOP;
END;
$$;

GRANT EXECUTE ON FUNCTION admin_push_coa_to_existing_users() TO authenticated;