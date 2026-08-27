/*
# COA Library-Only Model — Step 3: Wipe Non-System User Accounts

## Changes
1. Delete all non-system user_chart_of_accounts rows
2. Keep only system accounts (account_number IN 3000, 9999) for each profile
3. This wipes 1,674 accounts across 27 profiles, preserving 54 system accounts

## Important
- This is a destructive operation requested by the user ("wipe and start fresh")
- Only system accounts remain — users will re-activate accounts from the library
- Transactions referencing deleted accounts will have their category_id set to NULL
  via the existing ON DELETE SET NULL foreign key
*/

-- Delete all non-system user accounts
DELETE FROM user_chart_of_accounts
WHERE is_system_account = false
   OR (account_number NOT IN (3000, 9999) AND is_system_account IS NULL);

-- Also clean up any orphaned parent_id references
UPDATE user_chart_of_accounts
SET parent_id = NULL
WHERE parent_id IS NOT NULL
  AND parent_id NOT IN (SELECT id FROM user_chart_of_accounts);
