/*
# COA Phase 1 Fixes: Tax Line Corrections + CPA Review Flag

## 1. Fix 6400 sub-level partnership and c_corp tax lines
## 2. Add needs_cpa_review boolean to account_templates and chart_of_accounts
## 3. Mark all partnership, c_corp, and personal tax line values as needing CPA review
## 4. Update v_account_tax_lines to include needs_cpa_review
*/

-- ============================================================================
-- Add needs_cpa_review columns
-- ============================================================================
ALTER TABLE account_templates
  ADD COLUMN IF NOT EXISTS needs_cpa_review boolean DEFAULT false;

ALTER TABLE chart_of_accounts
  ADD COLUMN IF NOT EXISTS needs_cpa_review boolean DEFAULT false;

-- ============================================================================
-- Fix 6400 sub-level tax lines
-- ============================================================================

-- Salaries & Wages (sub_order 1): partnership Form 1065 Line 9; c_corp Form 1120 Line 13
UPDATE account_templates SET
  tax_line_mapping_partnership = 'Form 1065: Line 9',
  tax_line_mapping_c_corp = 'Form 1120: Line 13',
  needs_cpa_review = true,
  updated_at = now()
WHERE account_number = 6400 AND sub_order = 1;

-- Employer Payroll Taxes (sub_order 2): partnership Form 1065 Line 14; c_corp Form 1120 Line 17
UPDATE account_templates SET
  tax_line_mapping_partnership = 'Form 1065: Line 14',
  tax_line_mapping_c_corp = 'Form 1120: Line 17',
  needs_cpa_review = true,
  updated_at = now()
WHERE account_number = 6400 AND sub_order = 2;

-- Employee Benefits (sub_order 3): partnership Form 1065 Line 19; c_corp Form 1120: Line 24
UPDATE account_templates SET
  tax_line_mapping_partnership = 'Form 1065: Line 19',
  tax_line_mapping_c_corp = 'Form 1120: Line 24',
  needs_cpa_review = true,
  updated_at = now()
WHERE account_number = 6400 AND sub_order = 3;

-- Officer Compensation (sub_order 4): partnership blank; c_corp Form 1120 Line 12
UPDATE account_templates SET
  tax_line_mapping_partnership = null,
  tax_line_mapping_c_corp = 'Form 1120: Line 12',
  needs_cpa_review = true,
  updated_at = now()
WHERE account_number = 6400 AND sub_order = 4;

-- Employer Retirement Contributions (sub_order 5): partnership Form 1065 Line 18; c_corp Form 1120 Line 23
UPDATE account_templates SET
  tax_line_mapping_partnership = 'Form 1065: Line 18',
  tax_line_mapping_c_corp = 'Form 1120: Line 23',
  needs_cpa_review = true,
  updated_at = now()
WHERE account_number = 6400 AND sub_order = 5;

-- ============================================================================
-- Mark all existing partnership, c_corp, and personal tax line values as needing CPA review
-- On account_templates: any row with a non-null partnership, c_corp, or personal value
-- ============================================================================
UPDATE account_templates SET needs_cpa_review = true, updated_at = now()
  WHERE tax_line_mapping_partnership IS NOT NULL
     OR tax_line_mapping_c_corp IS NOT NULL
     OR tax_line_mapping_personal IS NOT NULL;

-- On chart_of_accounts: any row with a non-null partnership, c_corp, or personal value
UPDATE chart_of_accounts SET needs_cpa_review = true, updated_at = now()
  WHERE tax_line_mapping_partnership IS NOT NULL
     OR tax_line_mapping_c_corp IS NOT NULL
     OR tax_line_mapping_personal IS NOT NULL;

-- ============================================================================
-- Update v_account_tax_lines view to include needs_cpa_review
-- ============================================================================
CREATE OR REPLACE VIEW v_account_tax_lines AS
SELECT
  coa.account_number,
  at.sub_order,
  at.default_display_name AS sub_display_name,
  coa.default_display_name AS root_display_name,
  COALESCE(at.tax_line_mapping_sole_prop, coa.tax_line_mapping_sole_prop) AS tax_line_sole_prop,
  COALESCE(at.tax_line_mapping_s_corp, coa.tax_line_mapping_s_corp) AS tax_line_s_corp,
  COALESCE(at.tax_line_mapping_partnership, coa.tax_line_mapping_partnership) AS tax_line_partnership,
  COALESCE(at.tax_line_mapping_c_corp, coa.tax_line_mapping_c_corp) AS tax_line_c_corp,
  COALESCE(at.tax_line_mapping_personal, coa.tax_line_mapping_personal) AS tax_line_personal,
  at.deductible_pct,
  COALESCE(at.needs_cpa_review, false) OR COALESCE(coa.needs_cpa_review, false) AS needs_cpa_review,
  CASE
    WHEN at.tax_line_mapping_sole_prop IS NOT NULL
      OR at.tax_line_mapping_s_corp IS NOT NULL
      OR at.tax_line_mapping_partnership IS NOT NULL
      OR at.tax_line_mapping_c_corp IS NOT NULL
      OR at.tax_line_mapping_personal IS NOT NULL
    THEN true
    ELSE false
  END AS is_override
FROM chart_of_accounts coa
LEFT JOIN account_templates at ON at.account_number = coa.account_number
  AND at.status = 'current'
WHERE coa.status = 'current'
UNION ALL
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
  NULL::integer AS deductible_pct,
  COALESCE(coa.needs_cpa_review, false) AS needs_cpa_review,
  false AS is_override
FROM chart_of_accounts coa
WHERE NOT EXISTS (
  SELECT 1 FROM account_templates at2
  WHERE at2.account_number = coa.account_number
    AND at2.status = 'current'
)
AND coa.status = 'current';
