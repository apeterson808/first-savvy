-- ============================================================
-- A. DROP needs_cpa_review ENTIRELY
-- ============================================================
DROP VIEW IF EXISTS v_account_tax_lines;
ALTER TABLE chart_of_accounts DROP COLUMN IF EXISTS needs_cpa_review;
ALTER TABLE account_templates DROP COLUMN IF EXISTS needs_cpa_review;

-- Recreate view without needs_cpa_review
CREATE OR REPLACE VIEW v_account_tax_lines AS
SELECT coa.account_number,
    at.sub_order,
    at.default_display_name AS sub_display_name,
    coa.default_display_name AS root_display_name,
    COALESCE(at.tax_line_mapping_sole_prop, coa.tax_line_mapping_sole_prop) AS tax_line_sole_prop,
    COALESCE(at.tax_line_mapping_s_corp, coa.tax_line_mapping_s_corp) AS tax_line_s_corp,
    COALESCE(at.tax_line_mapping_partnership, coa.tax_line_mapping_partnership) AS tax_line_partnership,
    COALESCE(at.tax_line_mapping_c_corp, coa.tax_line_mapping_c_corp) AS tax_line_c_corp,
    COALESCE(at.tax_line_mapping_personal, coa.tax_line_mapping_personal) AS tax_line_personal,
    at.deductible_pct,
    (at.tax_line_mapping_sole_prop IS NOT NULL) AS is_override_sole_prop,
    (at.tax_line_mapping_s_corp IS NOT NULL) AS is_override_s_corp,
    (at.tax_line_mapping_partnership IS NOT NULL) AS is_override_partnership,
    (at.tax_line_mapping_c_corp IS NOT NULL) AS is_override_c_corp,
    (at.tax_line_mapping_personal IS NOT NULL) AS is_override_personal
FROM (chart_of_accounts coa
    LEFT JOIN account_templates at ON (((at.account_number = coa.account_number) AND (at.status = 'current'::text))))
WHERE (coa.status = 'current'::text)
UNION ALL
SELECT coa.account_number,
    NULL::integer AS sub_order,
    NULL::text AS sub_display_name,
    coa.default_display_name AS root_display_name,
    coa.tax_line_mapping_sole_prop AS tax_line_sole_prop,
    coa.tax_line_mapping_s_corp AS tax_line_s_corp,
    coa.tax_line_mapping_partnership AS tax_line_partnership,
    coa.tax_line_mapping_c_corp AS tax_line_c_corp,
    coa.tax_line_mapping_personal AS tax_line_personal,
    NULL::integer AS deductible_pct,
    false AS is_override_sole_prop,
    false AS is_override_s_corp,
    false AS is_override_partnership,
    false AS is_override_c_corp,
    false AS is_override_personal
FROM chart_of_accounts coa
WHERE ((NOT (EXISTS (SELECT 1
        FROM account_templates at2
        WHERE ((at2.account_number = coa.account_number) AND (at2.status = 'current'::text))))) AND (coa.status = 'current'::text));

-- ============================================================
-- B. STRUCTURE
-- ============================================================

-- B.1: Rename 9900.2 to "Mortgage Interest" with updated note
UPDATE account_templates SET
  default_display_name = 'Mortgage Interest',
  notes = 'Interest portion only. Escrowed property tax posts to 9900.3 and homeowners insurance to 9900.4. Principal is a transfer to the mortgage liability.'
WHERE account_number = 9900 AND sub_order = 2;

-- B.2: Rename 9970.1 to "Federal Income Tax"
UPDATE account_templates SET
  default_display_name = 'Federal Income Tax'
WHERE account_number = 9970 AND sub_order = 1;

-- B.3: Add "State & Local Income Tax" under 9970 at sub_order 6
INSERT INTO account_templates (account_number, sub_order, default_display_name, entity_types, status, tier, default_icon, default_color, tax_line_mapping_personal, notes)
SELECT 9970, 6, 'State & Local Income Tax', entity_types, 'current', 'library', default_icon, default_color,
  'Schedule A: Line 5a (State and local income taxes)', NULL
FROM account_templates
WHERE account_number = 9970 AND sub_order = 1
LIMIT 1;

-- ============================================================
-- C. CLEAR ROOT-LEVEL PERSONAL TAX LINES
-- ============================================================
UPDATE chart_of_accounts SET tax_line_mapping_personal = NULL WHERE account_number = 7900;
UPDATE chart_of_accounts SET tax_line_mapping_personal = NULL WHERE account_number = 7910;
UPDATE chart_of_accounts SET tax_line_mapping_personal = NULL WHERE account_number = 7920;
UPDATE chart_of_accounts SET tax_line_mapping_personal = NULL WHERE account_number = 7930;
UPDATE chart_of_accounts SET tax_line_mapping_personal = NULL WHERE account_number = 7940;
UPDATE chart_of_accounts SET tax_line_mapping_personal = NULL WHERE account_number = 7950;
UPDATE chart_of_accounts SET tax_line_mapping_personal = NULL WHERE account_number = 7960;
UPDATE chart_of_accounts SET tax_line_mapping_personal = NULL WHERE account_number = 7970;
UPDATE chart_of_accounts SET tax_line_mapping_personal = NULL WHERE account_number = 9930;
UPDATE chart_of_accounts SET tax_line_mapping_personal = NULL WHERE account_number = 9960;
UPDATE chart_of_accounts SET tax_line_mapping_personal = NULL WHERE account_number = 9990;

-- ============================================================
-- D. PERSONAL TAX LINES (subs)
-- ============================================================

-- Personal income subs
UPDATE account_templates SET tax_line_mapping_personal = 'Form 1040: Line 1a (Wages)' WHERE account_number = 7900 AND sub_order IN (1, 2, 3);
UPDATE account_templates SET tax_line_mapping_personal = 'Schedule C: Line 1 (Gross receipts)' WHERE account_number = 7910 AND sub_order IN (1, 2);
UPDATE account_templates SET tax_line_mapping_personal = 'Schedule C: Line 1 (Gross receipts)' WHERE account_number = 7950 AND sub_order = 2;
UPDATE account_templates SET tax_line_mapping_personal = 'Schedule E: Line 3 (Rents received)' WHERE account_number = 7920 AND sub_order IN (1, 2);
UPDATE account_templates SET tax_line_mapping_personal = 'Form 1040: Line 3b (Ordinary dividends)' WHERE account_number = 7930 AND sub_order = 1;
UPDATE account_templates SET tax_line_mapping_personal = 'Form 1040: Line 7 (Capital gain or loss)' WHERE account_number = 7930 AND sub_order IN (2, 3);
UPDATE account_templates SET tax_line_mapping_personal = 'Form 1040: Line 2b (Taxable interest)' WHERE account_number = 7940 AND sub_order = 1;
UPDATE account_templates SET tax_line_mapping_personal = 'Schedule E: Line 4 (Royalties received)' WHERE account_number = 7950 AND sub_order = 1;
UPDATE account_templates SET tax_line_mapping_personal = 'Schedule 1: Line 7 (Unemployment compensation)' WHERE account_number = 7960 AND sub_order = 1;
UPDATE account_templates SET tax_line_mapping_personal = 'Form 1040: Line 6a (Social Security)' WHERE account_number = 7960 AND sub_order = 2;

-- Personal expense subs - medical
UPDATE account_templates SET tax_line_mapping_personal = 'Schedule A: Line 1 (Medical and dental)' WHERE account_number = 9930 AND sub_order IN (1, 2, 3, 4, 5, 6, 7);

-- Housing
UPDATE account_templates SET tax_line_mapping_personal = 'Schedule A: Line 8a (Home mortgage interest)' WHERE account_number = 9900 AND sub_order = 2;
UPDATE account_templates SET tax_line_mapping_personal = 'Schedule A: Line 5b (Real estate taxes)' WHERE account_number = 9900 AND sub_order = 3;

-- Transportation
UPDATE account_templates SET tax_line_mapping_personal = 'Schedule A: Line 5c (Personal property taxes)' WHERE account_number = 9920 AND sub_order = 5;
UPDATE account_templates SET tax_line_mapping_personal = 'Schedule 1-A (Car loan interest)' WHERE account_number = 9920 AND sub_order = 3;

-- Taxes
UPDATE account_templates SET tax_line_mapping_personal = 'Form 1040: Line 26 (Estimated tax payments)' WHERE account_number = 9970 AND sub_order = 1;
-- 9970.6 State & Local Income Tax already set in INSERT above

-- Giving
UPDATE account_templates SET tax_line_mapping_personal = 'Schedule A: Line 11 (Gifts by cash or check)' WHERE account_number = 9960 AND sub_order IN (2, 3);

-- Family
UPDATE account_templates SET tax_line_mapping_personal = 'Form 2441 (Child and dependent care credit)' WHERE account_number = 9940 AND sub_order = 1;
UPDATE account_templates SET tax_line_mapping_personal = 'Form 8863 (Education credits)' WHERE account_number = 9940 AND sub_order = 4;

-- Rental property expenses (9990)
UPDATE account_templates SET tax_line_mapping_personal = 'Schedule E: Line 12' WHERE account_number = 9990 AND sub_order = 1;
UPDATE account_templates SET tax_line_mapping_personal = 'Schedule E: Line 16' WHERE account_number = 9990 AND sub_order = 2;
UPDATE account_templates SET tax_line_mapping_personal = 'Schedule E: Line 9' WHERE account_number = 9990 AND sub_order = 3;
UPDATE account_templates SET tax_line_mapping_personal = 'Schedule E: Line 14' WHERE account_number = 9990 AND sub_order = 4;
UPDATE account_templates SET tax_line_mapping_personal = 'Schedule E: Line 11' WHERE account_number = 9990 AND sub_order = 5;
UPDATE account_templates SET tax_line_mapping_personal = 'Schedule E: Line 17' WHERE account_number = 9990 AND sub_order = 6;
UPDATE account_templates SET tax_line_mapping_personal = 'Schedule E: Line 19 (Other)' WHERE account_number = 9990 AND sub_order = 7;
UPDATE account_templates SET tax_line_mapping_personal = 'Schedule E: Line 15' WHERE account_number = 9990 AND sub_order = 8;