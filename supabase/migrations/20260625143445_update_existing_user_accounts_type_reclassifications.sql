-- Reclassify Healthcare accounts from discretionary_expenses to variable_expenses
UPDATE user_chart_of_accounts
SET account_type = 'variable_expenses'
WHERE template_account_number IN (6500, 6520);

-- Reclassify Taxes from discretionary_expenses to variable_expenses
UPDATE user_chart_of_accounts
SET account_type = 'variable_expenses'
WHERE template_account_number = 9000;

-- Move Gifts Received from passive_income to non_taxable_other
UPDATE user_chart_of_accounts
SET account_type = 'non_taxable_other',
    account_detail = 'non_taxable_other'
WHERE template_account_number = 4240;
