
-- Seed account_templates: one default .01 template for every root account
-- Plus a small set of library templates for common multi-account scenarios

-- First, seed default templates for ALL root accounts
INSERT INTO account_templates (account_number, sub_order, tier, default_display_name, entity_types, sort_order)
SELECT
  account_number,
  1,
  'default',
  default_display_name,
  entity_types,
  0
FROM chart_of_accounts
ON CONFLICT (account_number, sub_order) DO NOTHING;

-- Now add library templates for common multi-account roots
-- Checking accounts
INSERT INTO account_templates (account_number, sub_order, tier, default_display_name, entity_types, sort_order)
SELECT 1100, 2, 'library', 'Joint Checking', entity_types, 1
FROM chart_of_accounts WHERE account_number = 1100
ON CONFLICT DO NOTHING;

INSERT INTO account_templates (account_number, sub_order, tier, default_display_name, entity_types, sort_order)
SELECT 1100, 3, 'library', 'Secondary Checking', entity_types, 2
FROM chart_of_accounts WHERE account_number = 1100
ON CONFLICT DO NOTHING;

-- Savings accounts
INSERT INTO account_templates (account_number, sub_order, tier, default_display_name, entity_types, sort_order)
SELECT 1150, 2, 'library', 'Emergency Fund', entity_types, 1
FROM chart_of_accounts WHERE account_number = 1150
ON CONFLICT DO NOTHING;

INSERT INTO account_templates (account_number, sub_order, tier, default_display_name, entity_types, sort_order)
SELECT 1150, 3, 'library', 'Vacation Fund', entity_types, 2
FROM chart_of_accounts WHERE account_number = 1150
ON CONFLICT DO NOTHING;

-- Credit cards
INSERT INTO account_templates (account_number, sub_order, tier, default_display_name, entity_types, sort_order)
SELECT 2000, 2, 'library', 'Secondary Credit Card', entity_types, 1
FROM chart_of_accounts WHERE account_number = 2000
ON CONFLICT DO NOTHING;

-- Retirement
INSERT INTO account_templates (account_number, sub_order, tier, default_display_name, entity_types, sort_order)
SELECT 1250, 2, 'library', 'Roth IRA', entity_types, 1
FROM chart_of_accounts WHERE account_number = 1250
ON CONFLICT DO NOTHING;

INSERT INTO account_templates (account_number, sub_order, tier, default_display_name, entity_types, sort_order)
SELECT 1250, 3, 'library', '401(k)', entity_types, 2
FROM chart_of_accounts WHERE account_number = 1250
ON CONFLICT DO NOTHING;

-- Mortgage
INSERT INTO account_templates (account_number, sub_order, tier, default_display_name, entity_types, sort_order)
SELECT 2100, 2, 'library', 'Second Mortgage', entity_types, 1
FROM chart_of_accounts WHERE account_number = 2100
ON CONFLICT DO NOTHING;

-- Business checking (for when business profiles are added)
INSERT INTO account_templates (account_number, sub_order, tier, default_display_name, entity_types, sort_order)
SELECT 1700, 2, 'library', 'Secondary Business Checking', entity_types, 1
FROM chart_of_accounts WHERE account_number = 1700
ON CONFLICT DO NOTHING;

-- Brokerage
INSERT INTO account_templates (account_number, sub_order, tier, default_display_name, entity_types, sort_order)
SELECT 1200, 2, 'library', 'Secondary Brokerage', entity_types, 1
FROM chart_of_accounts WHERE account_number = 1200
ON CONFLICT DO NOTHING;
