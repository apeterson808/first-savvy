-- Rename "Reimbursables" to "Reimbursable" (singular) for account 1850 sub_order 2

-- 1. Update the account template
UPDATE account_templates
SET default_display_name = 'Reimbursable'
WHERE account_number = 1850
  AND sub_order = 2
  AND default_display_name = 'Reimbursables';

-- 2. Update existing user accounts that still show "Reimbursables"
UPDATE user_chart_of_accounts
SET display_name = 'Reimbursable'
WHERE account_number = 1850
  AND sub_account_order = 2
  AND display_name = 'Reimbursables';
