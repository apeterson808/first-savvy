-- Fix: admin_push_coa_to_existing_users has ambiguous column reference
-- The RETURN TABLE(profile_id uuid, ...) column shadowed the table column
-- in the ON CONFLICT clause. Fix by renaming the output column.

DROP FUNCTION IF EXISTS admin_push_coa_to_existing_users();

CREATE OR REPLACE FUNCTION admin_push_coa_to_existing_users()
RETURNS TABLE (out_profile_id uuid, accounts_upserted integer)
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
        at.default_display_name,
        at.default_icon,
        at.default_color,
        at.account_number AS template_account_number,
        at.sub_order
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
        WHEN 'cogs' THEN 'expense'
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
        sub_account_order,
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
        COALESCE(r_template.default_icon, ''),
        COALESCE(r_template.default_color, ''),
        COALESCE(r_template.sub_order, 1),
        now(),
        now()
      )
      ON CONFLICT (profile_id, account_number, sub_account_order) DO UPDATE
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