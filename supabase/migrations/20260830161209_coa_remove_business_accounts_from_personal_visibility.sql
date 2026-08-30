-- Remove 'personal' from entity_types on business-only expense accounts
-- These remain visible to sole_prop, partnership, s_corp, c_corp only

-- 9200 Depreciation (root)
UPDATE chart_of_accounts
SET entity_types = ARRAY['sole_prop','partnership','s_corp','c_corp']::text[]
WHERE account_number = 9200;

-- 9200 Depreciation (template)
UPDATE account_templates
SET entity_types = ARRAY['sole_prop','partnership','s_corp','c_corp']::text[]
WHERE account_number = 9200;

-- 9210 Amortization (root)
UPDATE chart_of_accounts
SET entity_types = ARRAY['sole_prop','partnership','s_corp','c_corp']::text[]
WHERE account_number = 9210;

-- 9210 Amortization (template)
UPDATE account_templates
SET entity_types = ARRAY['sole_prop','partnership','s_corp','c_corp']::text[]
WHERE account_number = 9210;

-- 9220 Home Office Expense (root)
UPDATE chart_of_accounts
SET entity_types = ARRAY['sole_prop','partnership','s_corp','c_corp']::text[]
WHERE account_number = 9220;

-- 9220 Home Office Expense (templates - both sub-orders)
UPDATE account_templates
SET entity_types = ARRAY['sole_prop','partnership','s_corp','c_corp']::text[]
WHERE account_number = 9220;
