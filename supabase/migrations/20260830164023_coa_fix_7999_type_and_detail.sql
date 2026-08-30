/*
# Fix 7999 Account Type and Detail

## Purpose
Account 7999 was created with account_type="Other Expense" and sub_type="Uncategorized Expense".
It should match the pattern of all other personal expense root accounts, which use
account_type="Expense" and sub_type as the detail name. This migration corrects 7999 to:
  - account_type = "Expense"
  - sub_type = "Other Expense"
  - default_display_name = "Other Expense"
The single sub-account template stays "Uncategorized Expense".

## Tables Affected
- chart_of_accounts: UPDATE row 7999
- account_templates: no change needed (template display name "Uncategorized Expense" is correct)
*/

UPDATE chart_of_accounts
SET account_type = 'Expense',
    sub_type = 'Other Expense',
    default_display_name = 'Other Expense',
    updated_at = now()
WHERE account_number = 7999;
