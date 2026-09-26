/*
# COA Phase 1: Tax Line Corrections

## Summary
1a. Add tax_line_mapping_{partnership,c_corp,personal} to chart_of_accounts.
    Add all 5 tax_line_mapping columns + deductible_pct to account_templates.
    Create v_account_tax_lines view for sub-level-with-root-fallback resolution.
1b. Fix Form 1120-S tax lines on chart_of_accounts (root level).
1c. Fix Schedule C tax lines on chart_of_accounts (root level).
1d. Add 2 new payroll sub-templates + set sub-level tax lines on 6400.
1e. Add deductible_pct to 6300 meals sub-templates.
*/

-- ============================================================================
-- 1a: Add new tax line mapping columns
-- ============================================================================

-- chart_of_accounts: add partnership, c_corp, personal tax line mappings
ALTER TABLE chart_of_accounts
  ADD COLUMN IF NOT EXISTS tax_line_mapping_partnership text,
  ADD COLUMN IF NOT EXISTS tax_line_mapping_c_corp text,
  ADD COLUMN IF NOT EXISTS tax_line_mapping_personal text;

-- account_templates: add all 5 tax line mapping columns + deductible_pct
ALTER TABLE account_templates
  ADD COLUMN IF NOT EXISTS tax_line_mapping_sole_prop text,
  ADD COLUMN IF NOT EXISTS tax_line_mapping_s_corp text,
  ADD COLUMN IF NOT EXISTS tax_line_mapping_partnership text,
  ADD COLUMN IF NOT EXISTS tax_line_mapping_c_corp text,
  ADD COLUMN IF NOT EXISTS tax_line_mapping_personal text,
  ADD COLUMN IF NOT EXISTS deductible_pct integer;

-- ============================================================================
-- 1b: Fix Form 1120-S tax lines on chart_of_accounts
-- ============================================================================

-- Line 17 (Other deductions) -> Line 20 (Other expenses / additional line items)
UPDATE chart_of_accounts SET tax_line_mapping_s_corp = 'Form 1120-S: Line 20', updated_at = now()
  WHERE account_number IN (6100, 6200, 6250, 6500, 6550, 6650, 6700, 6800, 6850, 6950, 8100, 8999);

-- Line 19 -> Line 20
UPDATE chart_of_accounts SET tax_line_mapping_s_corp = 'Form 1120-S: Line 20', updated_at = now()
  WHERE account_number IN (6050, 6300, 6450);

-- Line 14 (Pension, profit-sharing) -> Line 20
UPDATE chart_of_accounts SET tax_line_mapping_s_corp = 'Form 1120-S: Line 20', updated_at = now()
  WHERE account_number = 6350;

-- Line 12 (Interest) -> Line 13 (Interest)
UPDATE chart_of_accounts SET tax_line_mapping_s_corp = 'Form 1120-S: Line 13', updated_at = now()
  WHERE account_number = 6750;

-- Line 16 (Bad debts) -> Line 10 (Bad debts)
UPDATE chart_of_accounts SET tax_line_mapping_s_corp = 'Form 1120-S: Line 10', updated_at = now()
  WHERE account_number = 6900;

-- Line 11 (Taxes and licenses) -> Line 12 (Taxes and licenses)
UPDATE chart_of_accounts SET tax_line_mapping_s_corp = 'Form 1120-S: Line 12', updated_at = now()
  WHERE account_number = 7050;

-- Line 13 (Depreciation) -> Line 14 (Depreciation)
UPDATE chart_of_accounts SET tax_line_mapping_s_corp = 'Form 1120-S: Line 14', updated_at = now()
  WHERE account_number = 8000;

-- Schedule K, Line 11a -> Schedule K, Line 12a
UPDATE chart_of_accounts SET tax_line_mapping_s_corp = 'Form 1120-S: Schedule K, Line 12a', updated_at = now()
  WHERE account_number = 7000;

-- Line 1a -> Line 1b
UPDATE chart_of_accounts SET tax_line_mapping_s_corp = 'Form 1120-S: Line 1b', updated_at = now()
  WHERE account_number = 4800;

-- ============================================================================
-- 1c: Fix Schedule C tax lines on chart_of_accounts
-- ============================================================================

-- Line 27b (Other expenses) -> Line 27a (Other expenses)
-- Includes 8100 (Amortization), NOT 8000 (Depreciation stays on Line 13)
UPDATE chart_of_accounts SET tax_line_mapping_sole_prop = 'Schedule C: Line 27a', updated_at = now()
  WHERE account_number IN (6650, 6700, 6800, 6850, 6950, 8100, 8999);

-- Line 10 (Bad debts) -> Line 27a (Part V)
UPDATE chart_of_accounts SET tax_line_mapping_sole_prop = 'Schedule C: Line 27a (Part V)', updated_at = now()
  WHERE account_number = 6900;

-- Line 1 -> Line 2 (Returns & allowances)
UPDATE chart_of_accounts SET tax_line_mapping_sole_prop = 'Schedule C: Line 2', updated_at = now()
  WHERE account_number = 4800;

-- 8000 Depreciation stays on Schedule C: Line 13 (no change needed)

-- ============================================================================
-- 1d: Add new payroll sub-templates + set sub-level tax lines on 6400
-- ============================================================================

-- Add Officer Compensation (sub_order 4) for s_corp and c_corp
INSERT INTO account_templates (account_number, sub_order, tier, default_display_name, entity_types, notes, sort_order, default_icon, default_color, status,
  tax_line_mapping_s_corp, tax_line_mapping_c_corp)
VALUES (6400, 4, 'library', 'Officer Compensation', ARRAY['s_corp','c_corp'],
  'Compensation paid to corporate officers. For S-corps, this goes on Form 1120-S Line 7.',
  3, 'Users', '#52A5CE', 'current',
  'Form 1120-S: Line 7', 'Form 1120: Line 12')
ON CONFLICT (account_number, sub_order) DO UPDATE
SET default_display_name = EXCLUDED.default_display_name,
    entity_types = EXCLUDED.entity_types,
    notes = EXCLUDED.notes,
    tax_line_mapping_s_corp = EXCLUDED.tax_line_mapping_s_corp,
    tax_line_mapping_c_corp = EXCLUDED.tax_line_mapping_c_corp,
    status = 'current',
    updated_at = now();

-- Add Employer Retirement Contributions (sub_order 5) for all business
INSERT INTO account_templates (account_number, sub_order, tier, default_display_name, entity_types, notes, sort_order, default_icon, default_color, status,
  tax_line_mapping_sole_prop, tax_line_mapping_s_corp, tax_line_mapping_partnership, tax_line_mapping_c_corp)
VALUES (6400, 5, 'library', 'Employer Retirement Contributions', ARRAY['sole_prop','partnership','s_corp','c_corp'],
  'Employer contributions to retirement plans (SEP, SIMPLE, 401(k) match). Schedule C: Line 19, Form 1120-S: Line 17.',
  4, 'Briefcase', '#52A5CE', 'current',
  'Schedule C: Line 19', 'Form 1120-S: Line 17', 'Form 1065: Line 19', 'Form 1120: Line 18')
ON CONFLICT (account_number, sub_order) DO UPDATE
SET default_display_name = EXCLUDED.default_display_name,
    entity_types = EXCLUDED.entity_types,
    notes = EXCLUDED.notes,
    tax_line_mapping_sole_prop = EXCLUDED.tax_line_mapping_sole_prop,
    tax_line_mapping_s_corp = EXCLUDED.tax_line_mapping_s_corp,
    tax_line_mapping_partnership = EXCLUDED.tax_line_mapping_partnership,
    tax_line_mapping_c_corp = EXCLUDED.tax_line_mapping_c_corp,
    status = 'current',
    updated_at = now();

-- Set sub-level tax lines on existing 6400 sub-templates
-- Salaries & Wages (sub_order 1): Schedule C Line 26, Form 1120-S Line 8
UPDATE account_templates SET
  tax_line_mapping_sole_prop = 'Schedule C: Line 26',
  tax_line_mapping_s_corp = 'Form 1120-S: Line 8',
  tax_line_mapping_partnership = 'Form 1065: Line 8',
  tax_line_mapping_c_corp = 'Form 1120: Line 13',
  updated_at = now()
WHERE account_number = 6400 AND sub_order = 1;

-- Employer Payroll Taxes (sub_order 2): Schedule C Line 23, Form 1120-S Line 12
UPDATE account_templates SET
  tax_line_mapping_sole_prop = 'Schedule C: Line 23',
  tax_line_mapping_s_corp = 'Form 1120-S: Line 12',
  tax_line_mapping_partnership = 'Form 1065: Line 12',
  tax_line_mapping_c_corp = 'Form 1120: Line 12',
  updated_at = now()
WHERE account_number = 6400 AND sub_order = 2;

-- Employee Benefits (sub_order 3): Schedule C Line 14, Form 1120-S Line 18
UPDATE account_templates SET
  tax_line_mapping_sole_prop = 'Schedule C: Line 14',
  tax_line_mapping_s_corp = 'Form 1120-S: Line 18',
  tax_line_mapping_partnership = 'Form 1065: Line 18',
  tax_line_mapping_c_corp = 'Form 1120: Line 18',
  updated_at = now()
WHERE account_number = 6400 AND sub_order = 3;

-- ============================================================================
-- 1e: Add deductible_pct to 6300 meals sub-templates
-- ============================================================================

UPDATE account_templates SET deductible_pct = 50, updated_at = now()
  WHERE account_number = 6300 AND sub_order = 1;

UPDATE account_templates SET deductible_pct = 0, updated_at = now()
  WHERE account_number = 6300 AND sub_order = 2;

UPDATE account_templates SET deductible_pct = 100, updated_at = now()
  WHERE account_number = 6300 AND sub_order = 3;

UPDATE account_templates SET deductible_pct = 0, updated_at = now()
  WHERE account_number = 6300 AND sub_order = 4;

-- ============================================================================
-- 1a (continued): Create v_account_tax_lines view
-- Resolves sub-level tax lines with root-level fallback.
-- For each (account_number, sub_order, entity_type), returns the most
-- specific tax line available: sub-level first, then root-level fallback.
-- ============================================================================

CREATE OR REPLACE VIEW v_account_tax_lines AS
SELECT
  coa.account_number,
  at.sub_order,
  at.default_display_name AS sub_display_name,
  coa.default_display_name AS root_display_name,
  -- Sole Prop: sub-level first, root fallback
  COALESCE(at.tax_line_mapping_sole_prop, coa.tax_line_mapping_sole_prop) AS tax_line_sole_prop,
  -- S-Corp
  COALESCE(at.tax_line_mapping_s_corp, coa.tax_line_mapping_s_corp) AS tax_line_s_corp,
  -- Partnership
  COALESCE(at.tax_line_mapping_partnership, coa.tax_line_mapping_partnership) AS tax_line_partnership,
  -- C-Corp
  COALESCE(at.tax_line_mapping_c_corp, coa.tax_line_mapping_c_corp) AS tax_line_c_corp,
  -- Personal
  COALESCE(at.tax_line_mapping_personal, coa.tax_line_mapping_personal) AS tax_line_personal,
  -- Deductible pct (sub-level only, NULL at root)
  at.deductible_pct
FROM chart_of_accounts coa
LEFT JOIN account_templates at ON at.account_number = coa.account_number
  AND at.status = 'current'
UNION ALL
-- Also include root-level entries with no sub-order (for accounts with no templates)
SELECT
  coa.account_number,
  NULL::integer AS sub_order,
  NULL::text AS sub_display_name,
  coa.default_display_name AS root_display_name,
  coa.tax_line_mapping_sole_prop AS tax_line_sole_prop,
  coa.tax_line_mapping_s_corp AS tax_line_s_corp,
  coa.tax_line_mapping_partnership AS tax_line_partnership,
  coa.tax_line_mapping_c_corp AS tax_line_c_corp,
  coa.tax_line_mapping_personal AS tax_line_personal,
  NULL::integer AS deductible_pct
FROM chart_of_accounts coa
WHERE NOT EXISTS (
  SELECT 1 FROM account_templates at2
  WHERE at2.account_number = coa.account_number
    AND at2.status = 'current'
)
AND coa.status = 'current';
