-- Insert remaining missing account numbers referenced by chart_of_accounts_templates
-- but absent from chart_of_accounts, causing FK violations during auto-provisioning.

INSERT INTO chart_of_accounts (account_number, section, account_type, sub_type, default_display_name, is_bridge, status, sort_order, is_contra)
VALUES
  (4020, 'revenue', 'Income', 'Employment Income',  'Bonus',          false, 'current', 4020, false),
  (4040, 'revenue', 'Income', 'Employment Income',  'Commission',     false, 'current', 4040, false),
  (4060, 'revenue', 'Income', 'Employment Income',  'Side Income',     false, 'current', 4060, false),
  (4220, 'revenue', 'Income', 'Investment Income',  'Rental Income',   false, 'current', 4220, false),
  (4240, 'revenue', 'Income', 'Investment Income',  'Gifts Received',  false, 'current', 4240, false),
  (4260, 'revenue', 'Income', 'Investment Income',  'Other Income',    false, 'current', 4260, false),
  (7500, 'expenses', 'Expense', 'Giving',           'Giving',          false, 'current', 7500, false)
ON CONFLICT (account_number) DO NOTHING;
