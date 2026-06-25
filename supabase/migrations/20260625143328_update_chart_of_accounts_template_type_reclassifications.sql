-- Reclassify Healthcare from discretionary_expenses to variable_expenses
UPDATE chart_of_accounts_templates
SET account_type = 'variable_expenses'
WHERE account_number IN (6500, 6520);

-- Reclassify Taxes from discretionary_expenses to variable_expenses
UPDATE chart_of_accounts_templates
SET account_type = 'variable_expenses'
WHERE account_number = 9000;

-- Move Gifts Received from passive_income to new non_taxable_other type
UPDATE chart_of_accounts_templates
SET account_type = 'non_taxable_other',
    account_detail = 'non_taxable_other'
WHERE account_number = 4240;
