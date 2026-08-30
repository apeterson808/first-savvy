/*
# COA: Renumber Personal Income to 7900s, Personal Expenses to 9900s

## Purpose
Moves personal income from 9500–9599 to 7900–7999 and personal expenses
from 9600–9699 to 9900–9999. Changes account_type on these accounts to
"Other Income" and "Other Expense" respectively for closer QuickBooks
alignment. Adds a dedicated Personal Taxes root (9970) separated from
Giving (9960).

## Mapping
Income (all personal-only):
  9500 -> 7900  Employment Income
  9510 -> 7910  Self-Employment Income
  9520 -> 7920  Rental Income
  9530 -> 7930  Investment Income
  9540 -> 7940  Interest Income
  9550 -> 7950  Royalties & Affiliates
  9560 -> 7960  Government Benefits
  9570 -> 7970  Other Miscellaneous Income
  9599 -> 7999  Uncategorized Income

Expenses (all personal-only):
  9600 -> 9900  Housing & Utilities
  9610 -> 9910  Food & Drink
  9620 -> 9920  Transportation
  9630 -> 9930  Health & Wellness
  9640 -> 9940  Family & Lifestyle
  9650 -> 9950  Entertainment & Travel
  9660 -> 9960  Giving
  9670 -> 9970  Personal Taxes
  9699 -> 9999  Other Expense (catch-all)

## Approach
Two FK constraints block direct renumbering:
1. account_templates.account_number -> chart_of_accounts.account_number (RESTRICT)
2. user_chart_of_accounts.template_account_number -> chart_of_accounts(account_number) ON DELETE SET NULL

We drop both FKs, renumber using negative temporary numbers to avoid PK
conflicts, update all referencing tables, then recreate the FKs.

## Safety
- Transactions reference accounts by UUID (user_chart_of_accounts.id),
  not by account number, so existing user data is safe.
- Idempotent: WHERE clauses only match old numbers.
*/

-- ============================================================================
-- Step 0: Drop FK constraints that block renumbering
-- ============================================================================
ALTER TABLE account_templates DROP CONSTRAINT IF EXISTS account_templates_account_number_fkey;
ALTER TABLE user_chart_of_accounts DROP CONSTRAINT IF EXISTS user_chart_of_accounts_template_account_number_fkey;

-- ============================================================================
-- PHASE 1: Renumber personal income 9500-9599 -> 7900-7999
-- ============================================================================

-- Step 1a: Move root accounts to temporary negative numbers
UPDATE chart_of_accounts SET account_number = -7900, sort_order = 7900 WHERE account_number = 9500;
UPDATE chart_of_accounts SET account_number = -7910, sort_order = 7910 WHERE account_number = 9510;
UPDATE chart_of_accounts SET account_number = -7920, sort_order = 7920 WHERE account_number = 9520;
UPDATE chart_of_accounts SET account_number = -7930, sort_order = 7930 WHERE account_number = 9530;
UPDATE chart_of_accounts SET account_number = -7940, sort_order = 7940 WHERE account_number = 9540;
UPDATE chart_of_accounts SET account_number = -7950, sort_order = 7950 WHERE account_number = 9550;
UPDATE chart_of_accounts SET account_number = -7960, sort_order = 7960 WHERE account_number = 9560;
UPDATE chart_of_accounts SET account_number = -7970, sort_order = 7970 WHERE account_number = 9570;
UPDATE chart_of_accounts SET account_number = -7999, sort_order = 7999 WHERE account_number = 9599;

-- Step 1b: Move templates to temporary negative numbers
UPDATE account_templates SET account_number = -7900 WHERE account_number = 9500;
UPDATE account_templates SET account_number = -7910 WHERE account_number = 9510;
UPDATE account_templates SET account_number = -7920 WHERE account_number = 9520;
UPDATE account_templates SET account_number = -7930 WHERE account_number = 9530;
UPDATE account_templates SET account_number = -7940 WHERE account_number = 9540;
UPDATE account_templates SET account_number = -7950 WHERE account_number = 9550;
UPDATE account_templates SET account_number = -7960 WHERE account_number = 9560;
UPDATE account_templates SET account_number = -7970 WHERE account_number = 9570;
UPDATE account_templates SET account_number = -7999 WHERE account_number = 9599;

-- Step 1c: Move to final 7900s numbers and set account_type = 'Other Income'
UPDATE chart_of_accounts
  SET account_number = 7900, account_type = 'Other Income', updated_at = now()
  WHERE account_number = -7900;
UPDATE chart_of_accounts
  SET account_number = 7910, account_type = 'Other Income', updated_at = now()
  WHERE account_number = -7910;
UPDATE chart_of_accounts
  SET account_number = 7920, account_type = 'Other Income', updated_at = now()
  WHERE account_number = -7920;
UPDATE chart_of_accounts
  SET account_number = 7930, account_type = 'Other Income', updated_at = now()
  WHERE account_number = -7930;
UPDATE chart_of_accounts
  SET account_number = 7940, account_type = 'Other Income', updated_at = now()
  WHERE account_number = -7940;
UPDATE chart_of_accounts
  SET account_number = 7950, account_type = 'Other Income', updated_at = now()
  WHERE account_number = -7950;
UPDATE chart_of_accounts
  SET account_number = 7960, account_type = 'Other Income', updated_at = now()
  WHERE account_number = -7960;
UPDATE chart_of_accounts
  SET account_number = 7970, account_type = 'Other Income', updated_at = now()
  WHERE account_number = -7970;
UPDATE chart_of_accounts
  SET account_number = 7999, account_type = 'Other Income', updated_at = now()
  WHERE account_number = -7999;

-- Step 1d: Move templates to final numbers
UPDATE account_templates SET account_number = 7900, updated_at = now() WHERE account_number = -7900;
UPDATE account_templates SET account_number = 7910, updated_at = now() WHERE account_number = -7910;
UPDATE account_templates SET account_number = 7920, updated_at = now() WHERE account_number = -7920;
UPDATE account_templates SET account_number = 7930, updated_at = now() WHERE account_number = -7930;
UPDATE account_templates SET account_number = 7940, updated_at = now() WHERE account_number = -7940;
UPDATE account_templates SET account_number = 7950, updated_at = now() WHERE account_number = -7950;
UPDATE account_templates SET account_number = 7960, updated_at = now() WHERE account_number = -7960;
UPDATE account_templates SET account_number = 7970, updated_at = now() WHERE account_number = -7970;
UPDATE account_templates SET account_number = 7999, updated_at = now() WHERE account_number = -7999;

-- Step 1e: Update user_chart_of_accounts for personal income
UPDATE user_chart_of_accounts SET account_number = 7900, template_account_number = 7900 WHERE account_number = 9500 AND template_account_number = 9500;
UPDATE user_chart_of_accounts SET account_number = 7910, template_account_number = 7910 WHERE account_number = 9510 AND template_account_number = 9510;
UPDATE user_chart_of_accounts SET account_number = 7920, template_account_number = 7920 WHERE account_number = 9520 AND template_account_number = 9520;
UPDATE user_chart_of_accounts SET account_number = 7930, template_account_number = 7930 WHERE account_number = 9530 AND template_account_number = 9530;
UPDATE user_chart_of_accounts SET account_number = 7940, template_account_number = 7940 WHERE account_number = 9540 AND template_account_number = 9540;
UPDATE user_chart_of_accounts SET account_number = 7950, template_account_number = 7950 WHERE account_number = 9550 AND template_account_number = 9550;
UPDATE user_chart_of_accounts SET account_number = 7960, template_account_number = 7960 WHERE account_number = 9560 AND template_account_number = 9560;
UPDATE user_chart_of_accounts SET account_number = 7970, template_account_number = 7970 WHERE account_number = 9570 AND template_account_number = 9570;
UPDATE user_chart_of_accounts SET account_number = 7999, template_account_number = 7999 WHERE account_number = 9599 AND template_account_number = 9599;
UPDATE user_chart_of_accounts SET account_number = 7900 WHERE account_number = 9500 AND template_account_number IS NULL;
UPDATE user_chart_of_accounts SET account_number = 7910 WHERE account_number = 9510 AND template_account_number IS NULL;
UPDATE user_chart_of_accounts SET account_number = 7920 WHERE account_number = 9520 AND template_account_number IS NULL;
UPDATE user_chart_of_accounts SET account_number = 7930 WHERE account_number = 9530 AND template_account_number IS NULL;
UPDATE user_chart_of_accounts SET account_number = 7940 WHERE account_number = 9540 AND template_account_number IS NULL;
UPDATE user_chart_of_accounts SET account_number = 7950 WHERE account_number = 9550 AND template_account_number IS NULL;
UPDATE user_chart_of_accounts SET account_number = 7960 WHERE account_number = 9560 AND template_account_number IS NULL;
UPDATE user_chart_of_accounts SET account_number = 7970 WHERE account_number = 9570 AND template_account_number IS NULL;
UPDATE user_chart_of_accounts SET account_number = 7999 WHERE account_number = 9599 AND template_account_number IS NULL;

-- Also update account_type on user_chart_of_accounts rows for these accounts
UPDATE user_chart_of_accounts SET account_type = 'Other Income', updated_at = now()
  WHERE account_number IN (7900,7910,7920,7930,7940,7950,7960,7970,7999)
  AND account_type = 'Income';

-- ============================================================================
-- PHASE 2: Renumber personal expenses 9600-9699 -> 9900-9999
-- ============================================================================

-- Step 2a: Move root accounts to temporary negative numbers
UPDATE chart_of_accounts SET account_number = -9900, sort_order = 9900 WHERE account_number = 9600;
UPDATE chart_of_accounts SET account_number = -9910, sort_order = 9910 WHERE account_number = 9610;
UPDATE chart_of_accounts SET account_number = -9920, sort_order = 9920 WHERE account_number = 9620;
UPDATE chart_of_accounts SET account_number = -9930, sort_order = 9930 WHERE account_number = 9630;
UPDATE chart_of_accounts SET account_number = -9940, sort_order = 9940 WHERE account_number = 9640;
UPDATE chart_of_accounts SET account_number = -9950, sort_order = 9950 WHERE account_number = 9650;
UPDATE chart_of_accounts SET account_number = -9960, sort_order = 9960 WHERE account_number = 9660;
UPDATE chart_of_accounts SET account_number = -9970, sort_order = 9970 WHERE account_number = 9670;
UPDATE chart_of_accounts SET account_number = -9999, sort_order = 9999 WHERE account_number = 9699;

-- Step 2b: Move templates to temporary negative numbers
UPDATE account_templates SET account_number = -9900 WHERE account_number = 9600;
UPDATE account_templates SET account_number = -9910 WHERE account_number = 9610;
UPDATE account_templates SET account_number = -9920 WHERE account_number = 9620;
UPDATE account_templates SET account_number = -9930 WHERE account_number = 9630;
UPDATE account_templates SET account_number = -9940 WHERE account_number = 9640;
UPDATE account_templates SET account_number = -9950 WHERE account_number = 9650;
UPDATE account_templates SET account_number = -9960 WHERE account_number = 9660;
UPDATE account_templates SET account_number = -9970 WHERE account_number = 9670;
UPDATE account_templates SET account_number = -9999 WHERE account_number = 9699;

-- Step 2c: Move to final 9900s numbers and set account_type = 'Other Expense'
UPDATE chart_of_accounts
  SET account_number = 9900, account_type = 'Other Expense', updated_at = now()
  WHERE account_number = -9900;
UPDATE chart_of_accounts
  SET account_number = 9910, account_type = 'Other Expense', updated_at = now()
  WHERE account_number = -9910;
UPDATE chart_of_accounts
  SET account_number = 9920, account_type = 'Other Expense', updated_at = now()
  WHERE account_number = -9920;
UPDATE chart_of_accounts
  SET account_number = 9930, account_type = 'Other Expense', updated_at = now()
  WHERE account_number = -9930;
UPDATE chart_of_accounts
  SET account_number = 9940, account_type = 'Other Expense', updated_at = now()
  WHERE account_number = -9940;
UPDATE chart_of_accounts
  SET account_number = 9950, account_type = 'Other Expense', updated_at = now()
  WHERE account_number = -9950;
UPDATE chart_of_accounts
  SET account_number = 9960, account_type = 'Other Expense', updated_at = now()
  WHERE account_number = -9960;
UPDATE chart_of_accounts
  SET account_number = 9970, account_type = 'Other Expense', updated_at = now()
  WHERE account_number = -9970;
UPDATE chart_of_accounts
  SET account_number = 9999, account_type = 'Other Expense', updated_at = now()
  WHERE account_number = -9999;

-- Step 2d: Move templates to final numbers
UPDATE account_templates SET account_number = 9900, updated_at = now() WHERE account_number = -9900;
UPDATE account_templates SET account_number = 9910, updated_at = now() WHERE account_number = -9910;
UPDATE account_templates SET account_number = 9920, updated_at = now() WHERE account_number = -9920;
UPDATE account_templates SET account_number = 9930, updated_at = now() WHERE account_number = -9930;
UPDATE account_templates SET account_number = 9940, updated_at = now() WHERE account_number = -9940;
UPDATE account_templates SET account_number = 9950, updated_at = now() WHERE account_number = -9950;
UPDATE account_templates SET account_number = 9960, updated_at = now() WHERE account_number = -9960;
UPDATE account_templates SET account_number = 9970, updated_at = now() WHERE account_number = -9970;
UPDATE account_templates SET account_number = 9999, updated_at = now() WHERE account_number = -9999;

-- Step 2e: Update user_chart_of_accounts for personal expenses
UPDATE user_chart_of_accounts SET account_number = 9900, template_account_number = 9900 WHERE account_number = 9600 AND template_account_number = 9600;
UPDATE user_chart_of_accounts SET account_number = 9910, template_account_number = 9910 WHERE account_number = 9610 AND template_account_number = 9610;
UPDATE user_chart_of_accounts SET account_number = 9920, template_account_number = 9920 WHERE account_number = 9620 AND template_account_number = 9620;
UPDATE user_chart_of_accounts SET account_number = 9930, template_account_number = 9930 WHERE account_number = 9630 AND template_account_number = 9630;
UPDATE user_chart_of_accounts SET account_number = 9940, template_account_number = 9940 WHERE account_number = 9640 AND template_account_number = 9640;
UPDATE user_chart_of_accounts SET account_number = 9950, template_account_number = 9950 WHERE account_number = 9650 AND template_account_number = 9650;
UPDATE user_chart_of_accounts SET account_number = 9960, template_account_number = 9960 WHERE account_number = 9660 AND template_account_number = 9660;
UPDATE user_chart_of_accounts SET account_number = 9970, template_account_number = 9970 WHERE account_number = 9670 AND template_account_number = 9670;
UPDATE user_chart_of_accounts SET account_number = 9999, template_account_number = 9999 WHERE account_number = 9699 AND template_account_number = 9699;
UPDATE user_chart_of_accounts SET account_number = 9900 WHERE account_number = 9600 AND template_account_number IS NULL;
UPDATE user_chart_of_accounts SET account_number = 9910 WHERE account_number = 9610 AND template_account_number IS NULL;
UPDATE user_chart_of_accounts SET account_number = 9920 WHERE account_number = 9620 AND template_account_number IS NULL;
UPDATE user_chart_of_accounts SET account_number = 9930 WHERE account_number = 9630 AND template_account_number IS NULL;
UPDATE user_chart_of_accounts SET account_number = 9940 WHERE account_number = 9640 AND template_account_number IS NULL;
UPDATE user_chart_of_accounts SET account_number = 9950 WHERE account_number = 9650 AND template_account_number IS NULL;
UPDATE user_chart_of_accounts SET account_number = 9960 WHERE account_number = 9660 AND template_account_number IS NULL;
UPDATE user_chart_of_accounts SET account_number = 9970 WHERE account_number = 9670 AND template_account_number IS NULL;
UPDATE user_chart_of_accounts SET account_number = 9999 WHERE account_number = 9699 AND template_account_number IS NULL;

-- Also update account_type on user_chart_of_accounts rows for these accounts
UPDATE user_chart_of_accounts SET account_type = 'Other Expense', updated_at = now()
  WHERE account_number IN (9900,9910,9920,9930,9940,9950,9960,9970,9999)
  AND account_type = 'Expense';

-- ============================================================================
-- PHASE 3: Recreate FK constraints
-- ============================================================================
ALTER TABLE account_templates
  ADD CONSTRAINT account_templates_account_number_fkey
  FOREIGN KEY (account_number) REFERENCES chart_of_accounts(account_number);

ALTER TABLE user_chart_of_accounts
  ADD CONSTRAINT user_chart_of_accounts_template_account_number_fkey
  FOREIGN KEY (template_account_number) REFERENCES chart_of_accounts(account_number) ON DELETE SET NULL;

-- ============================================================================
-- PHASE 4: Update seed_chart_of_accounts and admin_push_coa_to_existing_users
-- System account numbers change from (3000, 9699, 8999) to (3000, 9999, 8999)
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