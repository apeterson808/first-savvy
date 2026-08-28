/*
# Consolidate and Clean Up Chart of Accounts Library

## Summary

This migration unifies the chart of accounts so that the same account number means the same
category regardless of whether you're in a personal or business profile (CPA best practice:
"unified chart of accounts across all entities"). It also removes orphaned root accounts that
have no templates, fixes the seed function to prevent duplicate system accounts, and wipes all
user chart-of-accounts data (development phase) so every profile starts clean with only the
two system accounts (3000 Opening Balance, 9999 Uncategorized Expense).

## Changes

### 1. Merge personal/business duplicate expense root accounts

Five pairs of personal/business root accounts are merged into single root accounts. The
business root accounts are deleted from `chart_of_accounts`, and their templates are moved
under the personal root account number. The root account's `entity_types` is expanded to
include all entity types. Template-level `entity_types` controls which sub-accounts appear
for personal vs business users.

Merges:
- 8200 Utilities (Business) -> 6100 Utilities & Bills
- 8350 Insurance (Business) -> 6400 Insurance
- 8650 Education & Training -> 6700 Education
- 8500 Business Travel -> 6900 Travel
- 8300 Meals & Entertainment -> 7000 Entertainment (renamed to "Meals & Entertainment")

### 2. Consolidate income section

- Expand 4200 Investment Income from personal-only to all entity types
- Delete orphaned income root accounts: 4270, 4280, 4290, 4310
- Add "Tax-Exempt Interest" as a template under 4250 Interest Income
- Add "Other Investment Income" as a template under 4200

### 3. Consolidate equity: Retained Earnings

- Merge 3900 Business Retained Earnings into 3500 Retained Earnings
- Expand 3500 entity_types to include sole_prop and partnership
- Move 3900's template under 3500
- Delete 3900

### 4. Delete orphaned expense root accounts

- Delete 9230 Penalties and Settlements (zero templates)
- Delete 9240 Other Miscellaneous Expense (zero templates)

### 5. Fix seed_chart_of_accounts function

- Add unique constraint on (profile_id, account_number, sub_account_order)
- Change ON CONFLICT from (id) to the new unique constraint so re-seeding
  updates existing accounts instead of creating duplicates.

### 6. Wipe and re-seed user data

- Temporarily disable the system account delete trigger
- Delete all rows from user_chart_of_accounts (development phase)
- Re-seed each profile with only system accounts 3000 and 9999
- Re-enable the trigger

### 7. Rename 7000 Entertainment to "Meals & Entertainment"

- Update default_display_name and sub_type to reflect merged content
*/

-- ============================================================================
-- STEP 1: Move business expense templates to personal root account numbers
--         and expand root account entity_types
-- ============================================================================

-- 1a. Move 8200 Utilities (Business) templates -> 6100 Utilities & Bills
UPDATE account_templates
SET account_number = 6100
WHERE account_number = 8200;

-- 1b. Move 8350 Insurance (Business) templates -> 6400 Insurance
UPDATE account_templates
SET account_number = 6400
WHERE account_number = 8350;

-- 1c. Move 8650 Education & Training templates -> 6700 Education
UPDATE account_templates
SET account_number = 6700
WHERE account_number = 8650;

-- 1d. Move 8500 Business Travel templates -> 6900 Travel
UPDATE account_templates
SET account_number = 6900
WHERE account_number = 8500;

-- 1e. Move 8300 Meals & Entertainment templates -> 7000 Entertainment
UPDATE account_templates
SET account_number = 7000
WHERE account_number = 8300;

-- 1f. Expand root account entity_types to include all entity types
UPDATE chart_of_accounts
SET entity_types = ARRAY['personal', 'sole_prop', 'partnership', 's_corp', 'c_corp']
WHERE account_number IN (6100, 6400, 6700, 6900, 7000);

-- 1g. Rename 7000 from "Entertainment" to "Meals & Entertainment"
UPDATE chart_of_accounts
SET default_display_name = 'Meals & Entertainment',
    sub_type = 'Meals & Entertainment'
WHERE account_number = 7000;

-- Update the root template name for 7000 to match
UPDATE account_templates
SET default_display_name = 'Meals & Entertainment'
WHERE account_number = 7000 AND sub_order = 1 AND default_display_name = 'Entertainment';

-- ============================================================================
-- STEP 2: Consolidate income section
-- ============================================================================

-- 2a. Expand 4200 Investment Income to all entity types
UPDATE chart_of_accounts
SET entity_types = ARRAY['personal', 'sole_prop', 'partnership', 's_corp', 'c_corp']
WHERE account_number = 4200;

-- 2b. Expand 4200's existing templates to all entity types
UPDATE account_templates
SET entity_types = ARRAY['personal', 'sole_prop', 'partnership', 's_corp', 'c_corp']
WHERE account_number = 4200;

-- 2c. Add "Tax-Exempt Interest" as a template under 4250 Interest Income
INSERT INTO account_templates (account_number, sub_order, default_display_name, tier, entity_types, default_icon, default_color, sort_order)
VALUES (4250, 2, 'Tax-Exempt Interest', 'library', ARRAY['personal', 'sole_prop', 'partnership', 's_corp', 'c_corp'], 'PiggyBank', '#AACC96', 0)
ON CONFLICT DO NOTHING;

-- 2d. Add "Other Investment Income" as a template under 4200 (replaces root 4310)
INSERT INTO account_templates (account_number, sub_order, default_display_name, tier, entity_types, default_icon, default_color, sort_order)
VALUES (4200, 10, 'Other Investment Income', 'library', ARRAY['personal', 'sole_prop', 'partnership', 's_corp', 'c_corp'], 'TrendingUp', '#AACC96', 0)
ON CONFLICT DO NOTHING;

-- 2e. Add "Dividend Income" as a template under 4200 for business entities
INSERT INTO account_templates (account_number, sub_order, default_display_name, tier, entity_types, default_icon, default_color, sort_order, notes)
VALUES (4200, 3, 'Dividend Income', 'library', ARRAY['sole_prop', 'partnership', 's_corp', 'c_corp'], 'TrendingUp', '#AACC96', 0, 'Business dividend income.')
ON CONFLICT DO NOTHING;

-- ============================================================================
-- STEP 3: Consolidate equity - merge 3900 into 3500
-- ============================================================================

-- 3a. Move 3900's template under 3500
UPDATE account_templates
SET account_number = 3500,
    default_display_name = 'Business Retained Earnings',
    entity_types = ARRAY['sole_prop', 'partnership']
WHERE account_number = 3900 AND default_display_name = 'Business Retained Earnings';

-- 3b. Expand 3500 Retained Earnings to include sole_prop and partnership
UPDATE chart_of_accounts
SET entity_types = ARRAY['sole_prop', 'partnership', 's_corp', 'c_corp']
WHERE account_number = 3500;

-- ============================================================================
-- STEP 4: Delete orphaned / merged root accounts from chart_of_accounts
-- ============================================================================

-- Temporarily disable the system account delete trigger on user_chart_of_accounts
ALTER TABLE user_chart_of_accounts DISABLE TRIGGER block_system_account_deletes;

-- Wipe all user_chart_of_accounts data (development phase)
DELETE FROM user_chart_of_accounts;

-- Delete merged business expense root accounts
DELETE FROM chart_of_accounts WHERE account_number = 8200;
DELETE FROM chart_of_accounts WHERE account_number = 8350;
DELETE FROM chart_of_accounts WHERE account_number = 8650;
DELETE FROM chart_of_accounts WHERE account_number = 8500;
DELETE FROM chart_of_accounts WHERE account_number = 8300;

-- Delete orphaned income root accounts
DELETE FROM chart_of_accounts WHERE account_number = 4270;
DELETE FROM chart_of_accounts WHERE account_number = 4280;
DELETE FROM chart_of_accounts WHERE account_number = 4290;
DELETE FROM chart_of_accounts WHERE account_number = 4310;

-- Delete merged equity root account
DELETE FROM chart_of_accounts WHERE account_number = 3900;

-- Delete orphaned expense root accounts
DELETE FROM chart_of_accounts WHERE account_number = 9230;
DELETE FROM chart_of_accounts WHERE account_number = 9240;

-- ============================================================================
-- STEP 5: Fix seed_chart_of_accounts function
-- ============================================================================

-- Add a unique constraint to prevent duplicate system accounts
CREATE UNIQUE INDEX IF NOT EXISTS ucoa_profile_account_sub_unique
ON user_chart_of_accounts (profile_id, account_number, sub_account_order);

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
    ON CONFLICT (profile_id, account_number, sub_account_order) DO UPDATE
    SET display_name = EXCLUDED.display_name,
        is_active = true,
        is_system_account = true,
        updated_at = now();
  END LOOP;
END;
$function$;

-- ============================================================================
-- STEP 6: Re-seed all profiles with system accounts
-- ============================================================================

DO $$
DECLARE
  r_profile record;
BEGIN
  FOR r_profile IN SELECT id FROM profiles LOOP
    PERFORM seed_chart_of_accounts(r_profile.id);
  END LOOP;
END $$;

-- Re-enable the system account delete trigger
ALTER TABLE user_chart_of_accounts ENABLE TRIGGER block_system_account_deletes;
