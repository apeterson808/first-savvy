/*
# COA Phase 7: Retired Status for Account Templates

## Purpose
Adds a `status` column to `account_templates` so individual sub-templates can be
"retired" — hidden from the library and excluded from seeding, while existing
user copies keep working unchanged. Also normalizes the 4 root accounts that
still have `status='active'` to `status='current'`.

## Changes

### 1. account_templates: new `status` column
- Adds `status text NOT NULL DEFAULT 'current'` to `account_templates`.
- All existing templates get 'current' by default.

### 2. Normalize root account statuses
- Updates `chart_of_accounts` SET `status='current'` WHERE `status='active'`.
- Affects 4 accounts: 7970, 8000, 8100, 8200.

### 3. Retire 5 sub-templates
Marks the following sub-templates as `status='retired'`:
- 9900.15  Utilities (overlaps with individual utility subs)
- 9940.9   Personal Care (merged with 9940.11 Hair & Salon)
- 1250.1   Retirement Account (redundant next to 401k/Roth/Traditional IRA)
- 6550.2   Mileage Log (fully retired — hardcoded rate, replaced by 6550.1)
- 2900.2   SBA Loan (replaced by new sub under 2860; old template retired)

### 4. Update seed_chart_of_accounts
- Adds `AND at.status = 'current'` to the template query so retired templates
  are excluded from seeding for new profiles.

### 5. Update admin_push_coa_to_existing_users
- Same filter added so retired templates are not pushed to existing users.

### 6. Update getAccountTemplatesLibrary (frontend API)
- Filters out templates with status='retired' in the library response.

## Notes
- Existing user copies in `user_chart_of_accounts` are NOT affected. They keep
  their current state, names, and functionality.
- The `status` column on `account_templates` is separate from the `status`
  column on `chart_of_accounts` (root-level). Root accounts use 'current';
  sub-templates can be 'current' or 'retired'.
- 9999.1 (Uncategorized Expense) stays tier='default' and status='current' —
  it must continue seeding.
*/

-- ============================================================================
-- Step 1: Add status column to account_templates
-- ============================================================================
ALTER TABLE account_templates
  ADD COLUMN IF NOT EXISTS status text NOT NULL DEFAULT 'current';

-- ============================================================================
-- Step 2: Normalize root account statuses from 'active' to 'current'
-- ============================================================================
UPDATE chart_of_accounts SET status = 'current' WHERE status = 'active';

-- ============================================================================
-- Step 3: Retire 5 sub-templates
-- ============================================================================
UPDATE account_templates SET status = 'retired', updated_at = now()
  WHERE account_number = 9900 AND sub_order = 15;

UPDATE account_templates SET status = 'retired', updated_at = now()
  WHERE account_number = 9940 AND sub_order = 9;

UPDATE account_templates SET status = 'retired', updated_at = now()
  WHERE account_number = 1250 AND sub_order = 1;

UPDATE account_templates SET status = 'retired', updated_at = now()
  WHERE account_number = 6550 AND sub_order = 2;

UPDATE account_templates SET status = 'retired', updated_at = now()
  WHERE account_number = 2900 AND sub_order = 2;

-- ============================================================================
-- Step 4: Update seed_chart_of_accounts to exclude retired templates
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
-- Step 5: Update admin_push_coa_to_existing_users to exclude retired templates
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
