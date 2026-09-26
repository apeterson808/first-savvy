-- Replace single is_override with per-column override flags
DROP VIEW IF EXISTS v_account_tax_lines;

CREATE VIEW v_account_tax_lines AS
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
    COALESCE(at.needs_cpa_review, false) OR COALESCE(coa.needs_cpa_review, false) AS needs_cpa_review,
    at.tax_line_mapping_sole_prop IS NOT NULL AS is_override_sole_prop,
    at.tax_line_mapping_s_corp IS NOT NULL AS is_override_s_corp,
    at.tax_line_mapping_partnership IS NOT NULL AS is_override_partnership,
    at.tax_line_mapping_c_corp IS NOT NULL AS is_override_c_corp,
    at.tax_line_mapping_personal IS NOT NULL AS is_override_personal
FROM chart_of_accounts coa
    LEFT JOIN account_templates at ON at.account_number = coa.account_number AND at.status = 'current'
WHERE coa.status = 'current'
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
    COALESCE(coa.needs_cpa_review, false) AS needs_cpa_review,
    false AS is_override_sole_prop,
    false AS is_override_s_corp,
    false AS is_override_partnership,
    false AS is_override_c_corp,
    false AS is_override_personal
FROM chart_of_accounts coa
WHERE NOT (EXISTS (
    SELECT 1 FROM account_templates at2
    WHERE at2.account_number = coa.account_number AND at2.status = 'current'
)) AND coa.status = 'current';
