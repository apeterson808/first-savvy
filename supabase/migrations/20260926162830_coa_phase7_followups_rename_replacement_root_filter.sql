/*
# COA Phase 7 Follow-ups: Rename, Replacement, Root Status Filter

## Changes

### 1. Rename 9940.11 "Hair & Salon" to "Personal Care & Salon"
- Updates display name and note to cover hair, nails, and grooming.
- This replaces the retired 9940.9 "Personal Care" sub-template.

### 2. Create new "SBA Loan" sub under 2860 Notes Payable
- New template at 2860 sub_order 2, same entity_types as retired 2900.2
  (sole_prop, partnership, s_corp, c_corp).
- Same icon/color as the retired 2900.2 (CreditCard, #C0392B).

### 3. Update seed_chart_of_accounts to exclude retired root accounts
- Adds `AND coa.status = 'current'` to the root filter in the seed function.
- Currently no root accounts have status='retired', but this ensures
  future root retirements are respected by seeding.

### 4. Update admin_push_coa_to_existing_users to exclude retired root accounts
- Same `AND coa.status = 'current'` filter added to the push function.
*/

-- ============================================================================
-- Step 1: Rename 9940.11 and update note
-- ============================================================================
UPDATE account_templates
  SET default_display_name = 'Personal Care & Salon',
      notes = 'Haircuts, styling, nails, barber, salon services, and personal grooming.',
      updated_at = now()
  WHERE account_number = 9940 AND sub_order = 11;

-- ============================================================================
-- Step 2: Create new SBA Loan sub under 2860
-- ============================================================================
INSERT INTO account_templates (account_number, sub_order, tier, default_display_name, entity_types, notes, sort_order, default_icon, default_color, status)
VALUES (2860, 2, 'library', 'SBA Loan', ARRAY['sole_prop','partnership','s_corp','c_corp'], 'Small Business Administration loan payable.', 1, 'CreditCard', '#C0392B', 'current')
ON CONFLICT (account_number, sub_order) DO UPDATE
SET default_display_name = EXCLUDED.default_display_name,
    entity_types = EXCLUDED.entity_types,
    notes = EXCLUDED.notes,
    default_icon = EXCLUDED.default_icon,
    default_color = EXCLUDED.default_color,
    status = 'current',
    updated_at = now();

-- ============================================================================
-- Step 3: Update seed_chart_of_accounts to exclude retired root accounts
-- ============================================================================
CREATE OR REPLACE FUNCTION public.seed_chart_of_accounts(p_profile_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  v_entity_type text;
  v_class      text;
  v_is_active  boolean;
  r_template   record;
BEGIN
  SELECT entity_type INTO v_entity_type FROM profiles WHERE id = p_profile_id;
  IF v_entity_type IS NULL THEN
    v_entity_type := 'personal';
  END IF;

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
      at.account_number AS template_account_number,
      at.sub_order
    FROM   account_templates at
    JOIN   chart_of_accounts coa ON coa.account_number = at.account_number
    WHERE  at.tier        = 'default'
    AND  at.sub_order   IS NOT NULL
    AND  at.status      = 'current'
    AND  coa.status     = 'current'
    AND  (
      coa.entity_types @> ARRAY[v_entity_type]::text[]
      OR coa.is_bridge = true
    )
    AND  (
      at.entity_types @> ARRAY[v_entity_type]::text[]
      OR at.is_bridge = true
    )
    ORDER BY coa.account_number, at.sub_order
  LOOP
    v_class := CASE r_template.section
      WHEN 'cogs' THEN 'expense'
      ELSE r_template.section
    END;

    v_is_active := (
      r_template.is_bridge = true
      OR r_template.account_number IN (3000, 9999, 8999)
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
      (r_template.account_number IN (3000, 9999, 8999)),
      0,
      r_template.default_icon,
      r_template.default_color,
      1,
      now(),
      now()
    )
    ON CONFLICT (profile_id, account_number, sub_account_order) DO UPDATE
    SET display_name            = EXCLUDED.display_name,
        account_type            = EXCLUDED.account_type,
        account_detail         = EXCLUDED.account_detail,
        section                = EXCLUDED.section,
        sub_type               = EXCLUDED.sub_type,
        class                  = EXCLUDED.class,
        is_bridge              = EXCLUDED.is_bridge,
        is_contra             = EXCLUDED.is_contra,
        template_account_number = EXCLUDED.template_account_number,
        icon                   = EXCLUDED.icon,
        color                  = EXCLUDED.color,
        updated_at             = now();
  END LOOP;
END;
$function$;

-- ============================================================================
-- Step 4: Update admin_push_coa_to_existing_users to exclude retired root accounts
-- ============================================================================
CREATE OR REPLACE FUNCTION public.admin_push_coa_to_existing_users()
RETURNS TABLE(profile_id uuid, accounts_upserted integer)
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
        at.account_number AS template_account_number,
        at.sub_order
      FROM   account_templates at
      JOIN   chart_of_accounts coa ON coa.account_number = at.account_number
      WHERE  at.tier        = 'default'
      AND  at.sub_order   IS NOT NULL
      AND  at.status      = 'current'
      AND  coa.status     = 'current'
      AND  (
        coa.entity_types @> ARRAY[r_profile.entity_type]::text[]
        OR coa.is_bridge = true
      )
      AND  (
        at.entity_types @> ARRAY[r_profile.entity_type]::text[]
        OR at.is_bridge = true
      )
      ORDER BY coa.account_number, at.sub_order
    LOOP
      v_class := CASE r_template.section
        WHEN 'cogs' THEN 'expense'
        ELSE r_template.section
      END;

      v_is_active := (
        r_template.is_bridge = true
        OR r_template.account_number IN (3000, 9999, 8999)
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
        (r_template.account_number IN (3000, 9999, 8999)),
        0,
        r_template.default_icon,
        r_template.default_color,
        1,
        now(),
        now()
      )
      ON CONFLICT (profile_id, account_number, sub_account_order) DO UPDATE
      SET display_name            = EXCLUDED.display_name,
          account_type            = EXCLUDED.account_type,
          account_detail         = EXCLUDED.account_detail,
          section                = EXCLUDED.section,
          sub_type               = EXCLUDED.sub_type,
          class                  = EXCLUDED.class,
          is_bridge              = EXCLUDED.is_bridge,
          is_contra             = EXCLUDED.is_contra,
          template_account_number = EXCLUDED.template_account_number,
          icon                   = EXCLUDED.icon,
          color                  = EXCLUDED.color,
          updated_at             = now();

      v_upserted := v_upserted + 1;
    END LOOP;

    RETURN QUERY SELECT r_profile.id, v_upserted;
  END LOOP;
END;
$function$;
