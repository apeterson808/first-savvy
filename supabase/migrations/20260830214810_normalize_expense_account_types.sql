-- Normalize "Personal Expense" account_type to "Expense" so all expense accounts group together
UPDATE user_chart_of_accounts
SET account_type = 'Expense'
WHERE account_type = 'Personal Expense';