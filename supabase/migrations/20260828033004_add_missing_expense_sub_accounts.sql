-- Insert missing expense sub-account numbers into chart_of_accounts
-- These are referenced by chart_of_accounts_templates but were missing,
-- causing a foreign key violation when auto-provisioning accounts for new users.

INSERT INTO chart_of_accounts (account_number, section, account_type, sub_type, default_display_name, is_bridge, status, sort_order, is_contra)
VALUES
  (6020, 'expenses', 'Expense', 'Housing',          'Home Maintenance',     false, 'current', 6020, false),
  (6040, 'expenses', 'Expense', 'Housing',          'HOA Fees',              false, 'current', 6040, false),
  (6110, 'expenses', 'Expense', 'Utilities & Bills','Internet',              false, 'current', 6110, false),
  (6120, 'expenses', 'Expense', 'Utilities & Bills','Phone',                 false, 'current', 6120, false),
  (6220, 'expenses', 'Expense', 'Food & Drink',     'Dining Out',            false, 'current', 6220, false),
  (6320, 'expenses', 'Expense', 'Transportation',   'Gas & Fuel',            false, 'current', 6320, false),
  (6340, 'expenses', 'Expense', 'Transportation',   'Vehicle Maintenance',   false, 'current', 6340, false),
  (6520, 'expenses', 'Expense', 'Health',           'Medical Expenses',      false, 'current', 6520, false),
  (6620, 'expenses', 'Expense', 'Family',           'Childcare',             false, 'current', 6620, false),
  (6720, 'expenses', 'Expense', 'Education',        'Tuition',               false, 'current', 6720, false),
  (7120, 'expenses', 'Expense', 'Entertainment',    'Entertainment',         false, 'current', 7120, false),
  (7150, 'expenses', 'Expense', 'Personal Care',    'Personal Care',         false, 'current', 7150, false),
  (7420, 'expenses', 'Expense', 'Personal Taxes',   'Bank Fees',             false, 'current', 7420, false),
  (7520, 'expenses', 'Expense', 'Giving',           'Donations',             false, 'current', 7520, false)
ON CONFLICT (account_number) DO NOTHING;
