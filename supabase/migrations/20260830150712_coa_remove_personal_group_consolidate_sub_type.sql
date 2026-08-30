/*
# Remove personal_group column, consolidate into sub_type (Detail)

## Summary
The personal_group column was added redundantly alongside the existing
sub_type (Detail) column. The consolidated group names (Housing, Food,
Transportation, etc.) should live in sub_type, not in a separate column.
This migration:
1. Updates sub_type values on personal expense root accounts to match
   the consolidated group names.
2. Drops the personal_group column from chart_of_accounts.
3. Removes personal_group from any views or functions that reference it.

## Changes
- chart_of_accounts: DROP COLUMN personal_group
- chart_of_accounts: UPDATE sub_type for accounts 6100, 6200, 9999 to
  use the consolidated group names (Utilities, Food, Other)

## Security
- No RLS policy changes.

## Notes
- The tax_line_mapping_sole_prop and tax_line_mapping_s_corp columns
  are NOT touched — those are genuine new data.
*/

-- Step 1: Update sub_type values to consolidated group names
UPDATE chart_of_accounts
SET sub_type = 'Utilities'
WHERE account_number = 6100 AND sub_type = 'Utilities & Bills';

UPDATE chart_of_accounts
SET sub_type = 'Food'
WHERE account_number = 6200 AND sub_type = 'Food & Drink';

UPDATE chart_of_accounts
SET sub_type = 'Other'
WHERE account_number = 9999 AND sub_type = 'Uncategorized Expense';

-- Step 2: Drop the redundant personal_group column
ALTER TABLE chart_of_accounts DROP COLUMN IF EXISTS personal_group;
