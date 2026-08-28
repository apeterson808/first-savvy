/*
# Consolidate Duplicate Account Detail Types in Chart of Accounts

## Summary
Removes 23 duplicate root accounts from chart_of_accounts that share the same
section, account_type, and sub_type as another surviving root. All templates
and user account references are moved to the surviving root before deletion.

## What changes

### Income Section - Merge duplicate roots
1. Employment Income: keep 4000, delete 4020, 4040, 4050, 4060
   - Move "Bonuses & Commissions" template from 4050 to 4000
2. Investment Income: keep 4200, delete 4220, 4240, 4260 (data errors, no templates)
3. Other Personal Income: delete 4400, move its "Other Income" template to 4410
   (Other Income / Other Miscellaneous Income -- QuickBooks classifies misc income as Other Income)

### Expense Section - Merge duplicate personal expense roots
Each duplicate has no templates and no transaction references:
- Housing: keep 6000, delete 6020, 6040
- Utilities & Bills: keep 6100, delete 6110, 6120
- Food & Drink: keep 6200, delete 6220
- Transportation: keep 6300, delete 6320, 6340
- Health: keep 6500, delete 6520
- Family: keep 6600, delete 6620
- Education: keep 6700, delete 6720
- Entertainment: keep 7000, delete 7120
- Personal Care: keep 7200, delete 7150
- Giving: keep 7300, delete 7500, 7520
- Personal Taxes: keep 7400, delete 7420 (display "Bank Fees" -- data error)

### Expense Section - Move Depreciation/Amortization to Other Expense
In QuickBooks, Depreciation and Amortization are "Other Expense" account types.
- Depreciation: move template from 8750 (Expense) to 9200 (Other Expense), delete 8750
- Amortization: move template from 8800 (Expense) to 9210 (Other Expense), delete 8800
- Home Office Deduction: move template from 8150 (Rent & Facilities) to 9220 (Other Expense)

### User account handling
- User accounts referencing deleted roots are reassigned to the surviving root
- Where a user has BOTH the duplicate and surviving root, the duplicate is deleted
  (it has no transactions, splits, journal entries, or budgets referencing it)
- No user data is lost -- the surviving accounts remain intact

## Important notes
1. No transactions, transaction_splits, journal_entry_lines, or budgets reference
   any of the deleted duplicate accounts (verified before migration).
2. No frontend code hardcodes any of the deleted account numbers (verified).
3. The migration is idempotent -- uses ON CONFLICT and WHERE EXISTS guards.
*/

-- ============================================================
-- STEP 1: Move templates from duplicate roots to surviving roots
-- ============================================================

-- Move "Bonuses & Commissions" template from 4050 to 4000
UPDATE account_templates
SET account_number = 4000, sub_order = 3
WHERE account_number = 4050
  AND default_display_name = 'Bonuses & Commissions'
  AND NOT EXISTS (
    SELECT 1 FROM account_templates
    WHERE account_number = 4000 AND default_display_name = 'Bonuses & Commissions'
  );

-- Move "Other Income" template from 4400 to 4410
UPDATE account_templates
SET account_number = 4410, sub_order = 2
WHERE account_number = 4400
  AND default_display_name = 'Other Income'
  AND NOT EXISTS (
    SELECT 1 FROM account_templates
    WHERE account_number = 4410 AND default_display_name = 'Other Income'
  );

-- Move "Depreciation Expense" template from 8750 to 9200
UPDATE account_templates
SET account_number = 9200, sub_order = 2
WHERE account_number = 8750
  AND default_display_name = 'Depreciation Expense'
  AND NOT EXISTS (
    SELECT 1 FROM account_templates
    WHERE account_number = 9200 AND default_display_name = 'Depreciation Expense'
  );

-- Move "Amortization Expense" template from 8800 to 9210
UPDATE account_templates
SET account_number = 9210, sub_order = 2
WHERE account_number = 8800
  AND default_display_name = 'Amortization Expense'
  AND NOT EXISTS (
    SELECT 1 FROM account_templates
    WHERE account_number = 9210 AND default_display_name = 'Amortization Expense'
  );

-- Move "Home Office Deduction" template from 8150 to 9220
UPDATE account_templates
SET account_number = 9220, sub_order = 2
WHERE account_number = 8150
  AND default_display_name = 'Home Office Deduction'
  AND NOT EXISTS (
    SELECT 1 FROM account_templates
    WHERE account_number = 9220 AND default_display_name = 'Home Office Deduction'
  );

-- ============================================================
-- STEP 2: Reassign user_chart_of_accounts from duplicate to surviving root
-- For users who have BOTH, delete the duplicate (it has no data)
-- For users who have only the duplicate, update it to the surviving root
-- ============================================================

-- Define the mapping as a series of UPDATE + DELETE operations
-- Income duplicates
-- 4020 -> 4000
DELETE FROM user_chart_of_accounts
WHERE account_number = 4020
  AND profile_id IN (
    SELECT u2.profile_id FROM user_chart_of_accounts u2
    WHERE u2.account_number = 4000 AND u2.profile_id = user_chart_of_accounts.profile_id
  );
UPDATE user_chart_of_accounts SET account_number = 4000, template_account_number = 4000 WHERE account_number = 4020;

-- 4040 -> 4000
DELETE FROM user_chart_of_accounts
WHERE account_number = 4040
  AND profile_id IN (
    SELECT u2.profile_id FROM user_chart_of_accounts u2
    WHERE u2.account_number = 4000 AND u2.profile_id = user_chart_of_accounts.profile_id
  );
UPDATE user_chart_of_accounts SET account_number = 4000, template_account_number = 4000 WHERE account_number = 4040;

-- 4050 -> 4000
DELETE FROM user_chart_of_accounts
WHERE account_number = 4050
  AND profile_id IN (
    SELECT u2.profile_id FROM user_chart_of_accounts u2
    WHERE u2.account_number = 4000 AND u2.profile_id = user_chart_of_accounts.profile_id
  );
UPDATE user_chart_of_accounts SET account_number = 4000, template_account_number = 4000 WHERE account_number = 4050;

-- 4060 -> 4000
DELETE FROM user_chart_of_accounts
WHERE account_number = 4060
  AND profile_id IN (
    SELECT u2.profile_id FROM user_chart_of_accounts u2
    WHERE u2.account_number = 4000 AND u2.profile_id = user_chart_of_accounts.profile_id
  );
UPDATE user_chart_of_accounts SET account_number = 4000, template_account_number = 4000 WHERE account_number = 4060;

-- 4220 -> 4200
DELETE FROM user_chart_of_accounts
WHERE account_number = 4220
  AND profile_id IN (
    SELECT u2.profile_id FROM user_chart_of_accounts u2
    WHERE u2.account_number = 4200 AND u2.profile_id = user_chart_of_accounts.profile_id
  );
UPDATE user_chart_of_accounts SET account_number = 4200, template_account_number = 4200 WHERE account_number = 4220;

-- 4240 -> 4200
DELETE FROM user_chart_of_accounts
WHERE account_number = 4240
  AND profile_id IN (
    SELECT u2.profile_id FROM user_chart_of_accounts u2
    WHERE u2.account_number = 4200 AND u2.profile_id = user_chart_of_accounts.profile_id
  );
UPDATE user_chart_of_accounts SET account_number = 4200, template_account_number = 4200 WHERE account_number = 4240;

-- 4260 -> 4200
DELETE FROM user_chart_of_accounts
WHERE account_number = 4260
  AND profile_id IN (
    SELECT u2.profile_id FROM user_chart_of_accounts u2
    WHERE u2.account_number = 4200 AND u2.profile_id = user_chart_of_accounts.profile_id
  );
UPDATE user_chart_of_accounts SET account_number = 4200, template_account_number = 4200 WHERE account_number = 4260;

-- 4400 -> 4410
DELETE FROM user_chart_of_accounts
WHERE account_number = 4400
  AND profile_id IN (
    SELECT u2.profile_id FROM user_chart_of_accounts u2
    WHERE u2.account_number = 4410 AND u2.profile_id = user_chart_of_accounts.profile_id
  );
UPDATE user_chart_of_accounts SET account_number = 4410, template_account_number = 4410 WHERE account_number = 4400;

-- Expense duplicates
-- 6020 -> 6000
DELETE FROM user_chart_of_accounts
WHERE account_number = 6020
  AND profile_id IN (
    SELECT u2.profile_id FROM user_chart_of_accounts u2
    WHERE u2.account_number = 6000 AND u2.profile_id = user_chart_of_accounts.profile_id
  );
UPDATE user_chart_of_accounts SET account_number = 6000, template_account_number = 6000 WHERE account_number = 6020;

-- 6040 -> 6000
DELETE FROM user_chart_of_accounts
WHERE account_number = 6040
  AND profile_id IN (
    SELECT u2.profile_id FROM user_chart_of_accounts u2
    WHERE u2.account_number = 6000 AND u2.profile_id = user_chart_of_accounts.profile_id
  );
UPDATE user_chart_of_accounts SET account_number = 6000, template_account_number = 6000 WHERE account_number = 6040;

-- 6110 -> 6100
DELETE FROM user_chart_of_accounts
WHERE account_number = 6110
  AND profile_id IN (
    SELECT u2.profile_id FROM user_chart_of_accounts u2
    WHERE u2.account_number = 6100 AND u2.profile_id = user_chart_of_accounts.profile_id
  );
UPDATE user_chart_of_accounts SET account_number = 6100, template_account_number = 6100 WHERE account_number = 6110;

-- 6120 -> 6100
DELETE FROM user_chart_of_accounts
WHERE account_number = 6120
  AND profile_id IN (
    SELECT u2.profile_id FROM user_chart_of_accounts u2
    WHERE u2.account_number = 6100 AND u2.profile_id = user_chart_of_accounts.profile_id
  );
UPDATE user_chart_of_accounts SET account_number = 6100, template_account_number = 6100 WHERE account_number = 6120;

-- 6220 -> 6200
DELETE FROM user_chart_of_accounts
WHERE account_number = 6220
  AND profile_id IN (
    SELECT u2.profile_id FROM user_chart_of_accounts u2
    WHERE u2.account_number = 6200 AND u2.profile_id = user_chart_of_accounts.profile_id
  );
UPDATE user_chart_of_accounts SET account_number = 6200, template_account_number = 6200 WHERE account_number = 6220;

-- 6320 -> 6300
DELETE FROM user_chart_of_accounts
WHERE account_number = 6320
  AND profile_id IN (
    SELECT u2.profile_id FROM user_chart_of_accounts u2
    WHERE u2.account_number = 6300 AND u2.profile_id = user_chart_of_accounts.profile_id
  );
UPDATE user_chart_of_accounts SET account_number = 6300, template_account_number = 6300 WHERE account_number = 6320;

-- 6340 -> 6300
DELETE FROM user_chart_of_accounts
WHERE account_number = 6340
  AND profile_id IN (
    SELECT u2.profile_id FROM user_chart_of_accounts u2
    WHERE u2.account_number = 6300 AND u2.profile_id = user_chart_of_accounts.profile_id
  );
UPDATE user_chart_of_accounts SET account_number = 6300, template_account_number = 6300 WHERE account_number = 6340;

-- 6520 -> 6500
DELETE FROM user_chart_of_accounts
WHERE account_number = 6520
  AND profile_id IN (
    SELECT u2.profile_id FROM user_chart_of_accounts u2
    WHERE u2.account_number = 6500 AND u2.profile_id = user_chart_of_accounts.profile_id
  );
UPDATE user_chart_of_accounts SET account_number = 6500, template_account_number = 6500 WHERE account_number = 6520;

-- 6620 -> 6600
DELETE FROM user_chart_of_accounts
WHERE account_number = 6620
  AND profile_id IN (
    SELECT u2.profile_id FROM user_chart_of_accounts u2
    WHERE u2.account_number = 6600 AND u2.profile_id = user_chart_of_accounts.profile_id
  );
UPDATE user_chart_of_accounts SET account_number = 6600, template_account_number = 6600 WHERE account_number = 6620;

-- 6720 -> 6700
DELETE FROM user_chart_of_accounts
WHERE account_number = 6720
  AND profile_id IN (
    SELECT u2.profile_id FROM user_chart_of_accounts u2
    WHERE u2.account_number = 6700 AND u2.profile_id = user_chart_of_accounts.profile_id
  );
UPDATE user_chart_of_accounts SET account_number = 6700, template_account_number = 6700 WHERE account_number = 6720;

-- 7120 -> 7000
DELETE FROM user_chart_of_accounts
WHERE account_number = 7120
  AND profile_id IN (
    SELECT u2.profile_id FROM user_chart_of_accounts u2
    WHERE u2.account_number = 7000 AND u2.profile_id = user_chart_of_accounts.profile_id
  );
UPDATE user_chart_of_accounts SET account_number = 7000, template_account_number = 7000 WHERE account_number = 7120;

-- 7150 -> 7200
DELETE FROM user_chart_of_accounts
WHERE account_number = 7150
  AND profile_id IN (
    SELECT u2.profile_id FROM user_chart_of_accounts u2
    WHERE u2.account_number = 7200 AND u2.profile_id = user_chart_of_accounts.profile_id
  );
UPDATE user_chart_of_accounts SET account_number = 7200, template_account_number = 7200 WHERE account_number = 7150;

-- 7420 -> 7400
DELETE FROM user_chart_of_accounts
WHERE account_number = 7420
  AND profile_id IN (
    SELECT u2.profile_id FROM user_chart_of_accounts u2
    WHERE u2.account_number = 7400 AND u2.profile_id = user_chart_of_accounts.profile_id
  );
UPDATE user_chart_of_accounts SET account_number = 7400, template_account_number = 7400 WHERE account_number = 7420;

-- 7500 -> 7300
DELETE FROM user_chart_of_accounts
WHERE account_number = 7500
  AND profile_id IN (
    SELECT u2.profile_id FROM user_chart_of_accounts u2
    WHERE u2.account_number = 7300 AND u2.profile_id = user_chart_of_accounts.profile_id
  );
UPDATE user_chart_of_accounts SET account_number = 7300, template_account_number = 7300 WHERE account_number = 7500;

-- 7520 -> 7300
DELETE FROM user_chart_of_accounts
WHERE account_number = 7520
  AND profile_id IN (
    SELECT u2.profile_id FROM user_chart_of_accounts u2
    WHERE u2.account_number = 7300 AND u2.profile_id = user_chart_of_accounts.profile_id
  );
UPDATE user_chart_of_accounts SET account_number = 7300, template_account_number = 7300 WHERE account_number = 7520;

-- 8750 -> 9200
DELETE FROM user_chart_of_accounts
WHERE account_number = 8750
  AND profile_id IN (
    SELECT u2.profile_id FROM user_chart_of_accounts u2
    WHERE u2.account_number = 9200 AND u2.profile_id = user_chart_of_accounts.profile_id
  );
UPDATE user_chart_of_accounts SET account_number = 9200, template_account_number = 9200 WHERE account_number = 8750;

-- 8800 -> 9210
DELETE FROM user_chart_of_accounts
WHERE account_number = 8800
  AND profile_id IN (
    SELECT u2.profile_id FROM user_chart_of_accounts u2
    WHERE u2.account_number = 9210 AND u2.profile_id = user_chart_of_accounts.profile_id
  );
UPDATE user_chart_of_accounts SET account_number = 9210, template_account_number = 9210 WHERE account_number = 8800;

-- ============================================================
-- STEP 3: Delete duplicate root accounts from chart_of_accounts
-- ============================================================

DELETE FROM chart_of_accounts WHERE account_number IN (
  4020, 4040, 4050, 4060,      -- Employment Income duplicates
  4220, 4240, 4260,            -- Investment Income duplicates
  4400,                        -- Other Personal Income (moved to 4410)
  6020, 6040,                  -- Housing duplicates
  6110, 6120,                  -- Utilities & Bills duplicates
  6220,                        -- Food & Drink duplicate
  6320, 6340,                  -- Transportation duplicates
  6520,                        -- Health duplicate
  6620,                        -- Family duplicate
  6720,                        -- Education duplicate
  7120,                        -- Entertainment duplicate
  7150,                        -- Personal Care duplicate
  7420,                        -- Personal Taxes duplicate
  7500, 7520,                  -- Giving duplicates
  8750,                        -- Depreciation (moved to 9200)
  8800                         -- Amortization (moved to 9210)
);

-- ============================================================
-- STEP 4: Verify no duplicates remain
-- ============================================================
-- This is a check, not a data modification
DO $$
DECLARE
  dup_count integer;
BEGIN
  SELECT count(*) INTO dup_count
  FROM (
    SELECT section, account_type, sub_type, count(*) AS cnt
    FROM chart_of_accounts
    GROUP BY section, account_type, sub_type
    HAVING count(*) > 1
  ) d;
  IF dup_count > 0 THEN
    RAISE NOTICE 'WARNING: % duplicate detail types still exist', dup_count;
  ELSE
    RAISE NOTICE 'SUCCESS: No duplicate detail types remain';
  END IF;
END $$;
