UPDATE user_chart_of_accounts
SET is_system_account = true
WHERE account_number = 3000
  AND display_name = 'Opening Balance Equity'
  AND class = 'equity';
