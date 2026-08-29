-- 1. Add is_register_account to chart_of_accounts (master templates)
ALTER TABLE chart_of_accounts
  ADD COLUMN IF NOT EXISTS is_register_account boolean DEFAULT false;

-- Set defaults: asset and liability sections are register accounts
UPDATE chart_of_accounts SET is_register_account = true WHERE section IN ('asset', 'liability');
-- Income, expense, cogs, equity are report accounts (false by default)

-- 2. Add is_register_account to user_chart_of_accounts
ALTER TABLE user_chart_of_accounts
  ADD COLUMN IF NOT EXISTS is_register_account boolean DEFAULT false;

-- Set defaults: existing asset and liability accounts are register accounts
UPDATE user_chart_of_accounts SET is_register_account = true WHERE class IN ('asset', 'liability');

-- 3. Update seed_chart_of_accounts to propagate is_register_account
CREATE OR REPLACE FUNCTION public.seed_chart_of_accounts(p_profile_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  v_entity_type text;
  r_template     record;
  v_class        text;
  v_is_active    boolean;
  v_is_register  boolean;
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
      coa.is_register_account,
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
      WHEN 'cogs' THEN 'expense'
      ELSE r_template.section
    END;

    v_is_active := (
      r_template.is_bridge = true
      OR r_template.account_number IN (3000, 9999)
    );

    v_is_register := COALESCE(r_template.is_register_account, false);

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
      is_register_account,
      is_user_created,
      is_system_account,
      current_balance,
      icon,
      color,
      sub_account_order,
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
      v_is_register,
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
        is_register_account     = EXCLUDED.is_register_account,
        template_account_number = EXCLUDED.template_account_number,
        icon                    = EXCLUDED.icon,
        color                   = EXCLUDED.color,
        updated_at              = now();
  END LOOP;
END;
$function$;

-- 4. Update admin_push_coa_to_existing_users to propagate is_register_account
CREATE OR REPLACE FUNCTION public.admin_push_coa_to_existing_users()
RETURNS TABLE(out_profile_id uuid, accounts_upserted integer)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  r_profile      record;
  v_upserted     integer;
  r_template     record;
  v_class        text;
  v_is_active    boolean;
  v_is_register  boolean;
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
        coa.is_register_account,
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

      v_is_register := COALESCE(r_template.is_register_account, false);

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
        is_register_account,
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
        v_is_register,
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
          is_register_account     = EXCLUDED.is_register_account,
          template_account_number = EXCLUDED.template_account_number,
          icon                    = EXCLUDED.icon,
          color                   = EXCLUDED.color,
          updated_at              = now();

      v_upserted := v_upserted + 1;
    END LOOP;

    RETURN QUERY SELECT r_profile.id, v_upserted;
  END LOOP;
END;
$function$;

-- 5. Create setup_sample_data_with_palette as a wrapper around setup_sample_data
CREATE OR REPLACE FUNCTION public.setup_sample_data_with_palette(p_profile_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
BEGIN
  RETURN public.setup_sample_data(p_profile_id);
END;
$function$;

-- 6. Update activate_template_account to propagate is_register_account
CREATE OR REPLACE FUNCTION public.activate_template_account(
  p_profile_id uuid,
  p_template_account_number integer,
  p_custom_display_name text DEFAULT NULL,
  p_initial_balance numeric DEFAULT NULL,
  p_institution_name text DEFAULT NULL,
  p_account_number_last4 text DEFAULT NULL,
  p_opening_balance_date date DEFAULT NULL,
  p_custom_sub_order smallint DEFAULT NULL,
  p_custom_icon text DEFAULT NULL,
  p_custom_color text DEFAULT NULL,
  p_template_id uuid DEFAULT NULL,
  p_bank_balance numeric DEFAULT NULL
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  v_account_id uuid;
  v_template RECORD;
  v_account_template RECORD;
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
  v_bank_balance numeric;
  v_existing_inactive_id uuid;
  v_is_register boolean;
BEGIN
  SELECT user_id INTO v_user_id FROM profiles WHERE id = p_profile_id;
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Profile % not found or has no user_id', p_profile_id;
  END IF;

  SELECT * INTO v_template FROM chart_of_accounts WHERE account_number = p_template_account_number;
  IF v_template IS NULL THEN
    RAISE EXCEPTION 'Master account % not found', p_template_account_number;
  END IF;

  SELECT * INTO v_account_template FROM account_templates WHERE id = p_template_id;

  v_display_name := COALESCE(
    p_custom_display_name,
    COALESCE(v_account_template.default_display_name, v_template.default_display_name)
  );

  v_icon := COALESCE(
    p_custom_icon,
    COALESCE(v_account_template.default_icon, v_template.default_icon)
  );

  v_color := COALESCE(
    p_custom_color,
    COALESCE(v_account_template.default_color, v_template.default_color)
  );

  v_is_register := COALESCE(v_template.is_register_account, false);

  IF p_template_id IS NOT NULL THEN
    SELECT sub_order INTO v_next_sub_order
    FROM account_templates
    WHERE id = p_template_id;
  ELSIF p_custom_sub_order IS NOT NULL THEN
    v_next_sub_order := p_custom_sub_order;
  ELSE
    SELECT COALESCE(MAX(sub_account_order), 0) + 1 INTO v_next_sub_order
    FROM user_chart_of_accounts
    WHERE profile_id = p_profile_id AND template_account_number = p_template_account_number;
  END IF;

  v_bank_balance := COALESCE(p_bank_balance, COALESCE(p_initial_balance, 0));

  IF p_template_id IS NULL AND p_custom_sub_order IS NULL THEN
    SELECT id INTO v_existing_inactive_id
    FROM user_chart_of_accounts
    WHERE profile_id = p_profile_id
    AND template_account_number = p_template_account_number
    AND is_active = false
    ORDER BY sub_account_order ASC
    LIMIT 1;

    IF v_existing_inactive_id IS NOT NULL THEN
      UPDATE user_chart_of_accounts
      SET is_active = true,
          display_name = v_display_name,
          icon = COALESCE(v_icon, icon),
          color = COALESCE(v_color, color),
          current_balance = COALESCE(p_initial_balance, current_balance),
          bank_balance = CASE
            WHEN p_bank_balance IS NOT NULL THEN p_bank_balance
            ELSE bank_balance
          END,
          is_register_account = v_is_register,
          institution_name = COALESCE(p_institution_name, institution_name),
          account_number_last4 = COALESCE(p_account_number_last4, account_number_last4),
          updated_at = now()
      WHERE id = v_existing_inactive_id
      RETURNING id INTO v_account_id;
    ELSE
      INSERT INTO user_chart_of_accounts (
        profile_id, template_account_number, account_number,
        display_name, class, account_type, account_detail,
        icon, color, current_balance, bank_balance,
        institution_name, account_number_last4, is_active, is_user_created,
        sub_account_order, depth, is_custom,
        section, sub_type, is_register_account
      ) VALUES (
        p_profile_id, v_template.account_number, v_template.account_number,
        v_display_name,
        CASE v_template.section
          WHEN 'assets' THEN 'asset'
          WHEN 'liabilities' THEN 'liability'
          WHEN 'revenue' THEN 'income'
          WHEN 'expenses' THEN 'expense'
          WHEN 'cogs' THEN 'expense'
          ELSE v_template.section
        END,
        v_template.account_type, v_template.sub_type,
        v_icon, v_color,
        COALESCE(p_initial_balance, 0), v_bank_balance,
        p_institution_name, p_account_number_last4, true, false,
        v_next_sub_order, 1, false,
        v_template.section, v_template.sub_type, v_is_register
      )
      ON CONFLICT (profile_id, account_number, sub_account_order) DO UPDATE SET
        is_active = true,
        display_name = EXCLUDED.display_name,
        icon = COALESCE(EXCLUDED.icon, user_chart_of_accounts.icon),
        color = COALESCE(EXCLUDED.color, user_chart_of_accounts.color),
        is_register_account = EXCLUDED.is_register_account,
        updated_at = now()
      RETURNING id INTO v_account_id;
    END IF;
  ELSE
    INSERT INTO user_chart_of_accounts (
      profile_id, template_account_number, account_number,
      display_name, class, account_type, account_detail,
      icon, color, current_balance, bank_balance,
      institution_name, account_number_last4, is_active, is_user_created,
      sub_account_order, depth, is_custom,
      section, sub_type, is_register_account
    ) VALUES (
      p_profile_id, v_template.account_number, v_template.account_number,
      v_display_name,
      CASE v_template.section
        WHEN 'assets' THEN 'asset'
        WHEN 'liabilities' THEN 'liability'
        WHEN 'revenue' THEN 'income'
        WHEN 'expenses' THEN 'expense'
        WHEN 'cogs' THEN 'expense'
        ELSE v_template.section
      END,
      v_template.account_type, v_template.sub_type,
      v_icon, v_color,
      COALESCE(p_initial_balance, 0), v_bank_balance,
      p_institution_name, p_account_number_last4, true, false,
      v_next_sub_order, 1, false,
      v_template.section, v_template.sub_type, v_is_register
    )
    ON CONFLICT (profile_id, account_number, sub_account_order) DO UPDATE SET
      is_active = true,
      display_name = EXCLUDED.display_name,
      icon = COALESCE(EXCLUDED.icon, user_chart_of_accounts.icon),
      color = COALESCE(EXCLUDED.color, user_chart_of_accounts.color),
      is_register_account = EXCLUDED.is_register_account,
      updated_at = now()
    RETURNING id INTO v_account_id;
  END IF;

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
          section, sub_type, is_register_account
        ) VALUES (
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
          NULL, NULL, 0, true, false,
          1, 1, false,
          v_equity_template.section, v_equity_template.sub_type,
          COALESCE(v_equity_template.is_register_account, false)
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
