/*
# Replace non_taxable_other account type with is_non_taxable toggle

## Summary
Removes the `non_taxable_other` account type entirely from both the templates
table and user accounts. Adds a new `is_non_taxable` boolean column to both
tables so any income category can be individually marked as non-taxable,
matching how QuickBooks handles non-taxable income (as a per-account flag,
not a separate account type).

## Changes

### 1. New columns
- `chart_of_accounts_templates.is_non_taxable` (boolean, default false)
- `user_chart_of_accounts.is_non_taxable` (boolean, default false)

### 2. Reclassify non_taxable_other → passive_income
- Template account 4240 (Gifts Received): account_type and account_detail
  changed from `non_taxable_other` to `passive_income`.
- All user accounts with account_type `non_taxable_other`: account_type and
  account_detail changed to `passive_income`.

### 3. Set the non-taxable flag on reclassified accounts
- Template account 4240: is_non_taxable set to true.
- All user accounts that were `non_taxable_other`: is_non_taxable set to true.

### 4. Backfill
- All other income accounts get is_non_taxable = false (via column default).

### Important notes
1. No data is lost — the non-taxable meaning is preserved via the new flag.
2. No destructive column drops — `non_taxable_other` was never a constrained
   enum value, so reclassifying is a simple UPDATE.
3. The seed_chart_of_accounts function already copies all columns from
   templates, so new profiles will automatically get is_non_taxable = true
   for Gifts Received and false for everything else.
*/

-- 1. Add is_non_taxable column to templates
ALTER TABLE chart_of_accounts_templates
  ADD COLUMN IF NOT EXISTS is_non_taxable boolean NOT NULL DEFAULT false;

-- 2. Add is_non_taxable column to user accounts
ALTER TABLE user_chart_of_accounts
  ADD COLUMN IF NOT EXISTS is_non_taxable boolean NOT NULL DEFAULT false;

-- 3. Reclassify template account 4240 (Gifts Received) from non_taxable_other to passive_income
UPDATE chart_of_accounts_templates
SET account_type = 'passive_income',
    account_detail = 'passive_income',
    is_non_taxable = true
WHERE account_type = 'non_taxable_other'
  AND account_number = 4240;

-- 4. Reclassify any remaining template rows with non_taxable_other (safety net)
UPDATE chart_of_accounts_templates
SET account_type = 'passive_income',
    account_detail = 'passive_income',
    is_non_taxable = true
WHERE account_type = 'non_taxable_other';

-- 5. Reclassify user accounts from non_taxable_other to passive_income
UPDATE user_chart_of_accounts
SET account_type = 'passive_income',
    account_detail = 'passive_income',
    is_non_taxable = true
WHERE account_type = 'non_taxable_other';
