/*
# Rename IOUs to Money Owed for account 1850

## Description
Renames the personal template for account 1850 (sub_order 2) from "IOUs" to "Money Owed".
Also updates any existing user_chart_of_accounts entries that were created from this template
and still have the default display_name "IOUs".

## Changes
1. Update `account_templates` row: account_number=1850, sub_order=2
   - default_display_name: "IOUs" -> "Money Owed"
2. Update `user_chart_of_accounts` entries where account_number=1850, sub_account_order=2,
   and display_name='IOUs' (only those still using the default name, not user-customized ones)

## Notes
- Business templates (sub_order 1 "Accounts Receivable") are unchanged
- "Loans to Family & Friends" (sub_order 3) is unchanged
- Only updates user accounts that still have the exact default name, preserving any custom names
*/

-- Rename the personal template
UPDATE account_templates
SET default_display_name = 'Money Owed'
WHERE account_number = 1850
  AND sub_order = 2
  AND default_display_name = 'IOUs';

-- Update existing user accounts that still have the default name
UPDATE user_chart_of_accounts
SET display_name = 'Money Owed'
WHERE account_number = 1850
  AND sub_account_order = 2
  AND display_name = 'IOUs';
