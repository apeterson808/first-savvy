-- Revert the 8000-8999 range back to "Other Expense" — those are business/tax accounts, not personal expenses
UPDATE chart_of_accounts
SET account_type = 'Other Expense'
WHERE account_type = 'Personal Expense'
  AND account_number BETWEEN 8000 AND 8999;

UPDATE user_chart_of_accounts
SET account_type = 'Other Expense'
WHERE account_type = 'Personal Expense'
  AND account_number BETWEEN 8000 AND 8999;
