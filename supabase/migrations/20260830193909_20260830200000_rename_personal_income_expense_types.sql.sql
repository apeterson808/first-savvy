-- Rename personal account types from "Other Income"/"Other Expense" to "Personal Income"/"Personal Expense"
-- Personal income accounts are in the 7900-7999 range, personal expense accounts in 8000-9999 range

-- Update the library/template table
UPDATE chart_of_accounts
SET account_type = 'Personal Income'
WHERE account_type = 'Other Income'
  AND account_number BETWEEN 7900 AND 7999;

UPDATE chart_of_accounts
SET account_type = 'Personal Expense'
WHERE account_type = 'Other Expense'
  AND account_number BETWEEN 8000 AND 9999;

-- Update existing user accounts
UPDATE user_chart_of_accounts
SET account_type = 'Personal Income'
WHERE account_type = 'Other Income'
  AND account_number BETWEEN 7900 AND 7999;

UPDATE user_chart_of_accounts
SET account_type = 'Personal Expense'
WHERE account_type = 'Other Expense'
  AND account_number BETWEEN 8000 AND 9999;
