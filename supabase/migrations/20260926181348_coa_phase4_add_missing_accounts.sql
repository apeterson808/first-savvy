-- Phase 4: Add missing accounts
-- System tables only. Never modify real user records. New templates are tier 'library' unless stated.

-- ============================================================
-- NEW ROOTS: chart_of_accounts + default account_templates
-- ============================================================

-- 7100 Commissions & Fees (expense)
INSERT INTO chart_of_accounts (account_number, section, account_type, sub_type, default_display_name, entity_types, status, notes, tax_line_mapping_sole_prop, tax_line_mapping_s_corp, tax_line_mapping_partnership, tax_line_mapping_c_corp, needs_cpa_review)
VALUES (7100, 'expense', 'Expense', 'Commissions & Fees', 'Commissions & Fees', ARRAY['sole_prop','partnership','s_corp','c_corp'], 'current',
  'Root category — ROLLUP ONLY. Referral fees, broker splits, and sales commissions paid.',
  'Schedule C: Line 10', 'Form 1120-S: Line 20', 'Form 1065: Line 10', 'Form 1120: Line 20', true);

INSERT INTO account_templates (account_number, sub_order, tier, default_display_name, entity_types, status, tax_line_mapping_sole_prop, tax_line_mapping_s_corp, tax_line_mapping_partnership, tax_line_mapping_c_corp, needs_cpa_review, notes)
VALUES (7100, 1, 'library', 'Commissions & Fees', ARRAY['sole_prop','partnership','s_corp','c_corp'], 'current',
  'Schedule C: Line 10', 'Form 1120-S: Line 20', 'Form 1065: Line 10', 'Form 1120: Line 20', true,
  'Referral fees, broker splits, and sales commissions paid.');

-- 7250 Rental Property Expenses (expense)
INSERT INTO chart_of_accounts (account_number, section, account_type, sub_type, default_display_name, entity_types, status, notes, needs_cpa_review)
VALUES (7250, 'expense', 'Expense', 'Rental Property Expenses', 'Rental Property Expenses', ARRAY['sole_prop','partnership','s_corp','c_corp'], 'current',
  'Root category — ROLLUP ONLY. Operating expenses for rental property.', true);

INSERT INTO account_templates (account_number, sub_order, tier, default_display_name, entity_types, status, needs_cpa_review, notes) VALUES
(7250, 1, 'library', 'Property Management', ARRAY['sole_prop','partnership','s_corp','c_corp'], 'current', true, 'Property management fees.'),
(7250, 2, 'library', 'Repairs', ARRAY['sole_prop','partnership','s_corp','c_corp'], 'current', true, 'Repairs and maintenance for rental property.'),
(7250, 3, 'library', 'Insurance', ARRAY['sole_prop','partnership','s_corp','c_corp'], 'current', true, 'Insurance for rental property.'),
(7250, 4, 'library', 'Property Taxes', ARRAY['sole_prop','partnership','s_corp','c_corp'], 'current', true, 'Property taxes for rental property.'),
(7250, 5, 'library', 'Mortgage Interest', ARRAY['sole_prop','partnership','s_corp','c_corp'], 'current', true, 'Mortgage interest for rental property.'),
(7250, 6, 'library', 'HOA', ARRAY['sole_prop','partnership','s_corp','c_corp'], 'current', true, 'HOA fees for rental property.'),
(7250, 7, 'library', 'Utilities', ARRAY['sole_prop','partnership','s_corp','c_corp'], 'current', true, 'Utilities for rental property.'),
(7250, 8, 'library', 'Supplies', ARRAY['sole_prop','partnership','s_corp','c_corp'], 'current', true, 'Supplies for rental property.');

-- 4650 Rental Income (Business) (income)
INSERT INTO chart_of_accounts (account_number, section, account_type, sub_type, default_display_name, entity_types, status, notes, needs_cpa_review)
VALUES (4650, 'income', 'Business Income', 'Rental Income', 'Rental Income', ARRAY['sole_prop','partnership','s_corp','c_corp'], 'current',
  'Rental income from business property.', true);

INSERT INTO account_templates (account_number, sub_order, tier, default_display_name, entity_types, status, needs_cpa_review)
VALUES (4650, 1, 'library', 'Rental Income', ARRAY['sole_prop','partnership','s_corp','c_corp'], 'current', true);

-- 4900 Other Income (Business) (income)
INSERT INTO chart_of_accounts (account_number, section, account_type, sub_type, default_display_name, entity_types, status, notes, needs_cpa_review)
VALUES (4900, 'income', 'Business Income', 'Other Income', 'Other Income', ARRAY['sole_prop','partnership','s_corp','c_corp'], 'current',
  'Root category — ROLLUP ONLY. Other business income not covered elsewhere.', true);

INSERT INTO account_templates (account_number, sub_order, tier, default_display_name, entity_types, status, needs_cpa_review) VALUES
(4900, 1, 'library', 'Interest Income', ARRAY['sole_prop','partnership','s_corp','c_corp'], 'current', true),
(4900, 2, 'library', 'Gain on Sale of Assets', ARRAY['sole_prop','partnership','s_corp','c_corp'], 'current', true),
(4900, 3, 'library', 'Other Income', ARRAY['sole_prop','partnership','s_corp','c_corp'], 'current', true);

-- 4999 Uncategorized Income (Business) (income)
INSERT INTO chart_of_accounts (account_number, section, account_type, sub_type, default_display_name, entity_types, status, notes)
VALUES (4999, 'income', 'Business Income', 'Uncategorized Income', 'Uncategorized Income', ARRAY['sole_prop','partnership','s_corp','c_corp'], 'current',
  'Catch-all for unmapped business income. Should trend to zero.');

INSERT INTO account_templates (account_number, sub_order, tier, default_display_name, entity_types, status)
VALUES (4999, 1, 'library', 'Uncategorized Income', ARRAY['sole_prop','partnership','s_corp','c_corp'], 'current');

-- 1920 Business Real Estate (asset)
INSERT INTO chart_of_accounts (account_number, section, account_type, sub_type, default_display_name, entity_types, status, notes)
VALUES (1920, 'asset', 'Fixed Asset', 'Business Real Estate', 'Business Real Estate', ARRAY['sole_prop','partnership','s_corp','c_corp'], 'current',
  'Root category — ROLLUP ONLY. Business real estate owned by the entity.');

INSERT INTO account_templates (account_number, sub_order, tier, default_display_name, entity_types, status, notes) VALUES
(1920, 1, 'library', 'Land', ARRAY['sole_prop','partnership','s_corp','c_corp'], 'current', 'Not depreciable.'),
(1920, 2, 'library', 'Buildings', ARRAY['sole_prop','partnership','s_corp','c_corp'], 'current', 'Depreciable over 39 years (commercial) or 27.5 years (residential).'),
(1920, 3, 'library', 'Improvements', ARRAY['sole_prop','partnership','s_corp','c_corp'], 'current', 'Depreciable improvements to land or buildings.');

-- 1985 Accumulated Amortization (asset, is_contra = true)
INSERT INTO chart_of_accounts (account_number, section, account_type, sub_type, default_display_name, entity_types, is_contra, status, notes)
VALUES (1985, 'asset', 'Intangible Asset', 'Accumulated Amortization', 'Accumulated Amortization', ARRAY['sole_prop','partnership','s_corp','c_corp'], true, 'current',
  'CONTRA-ASSET: Store as negative value. Pairs with 1980 (Intangible Assets) and 8100 (Amortization Expense).');

INSERT INTO account_templates (account_number, sub_order, tier, default_display_name, entity_types, status, notes)
VALUES (1985, 1, 'library', 'Accumulated Amortization', ARRAY['sole_prop','partnership','s_corp','c_corp'], 'current',
  'CONTRA-ASSET: Store as negative value. Pairs with 1980 and 8100.');

-- 9990 Rental Property Expenses (personal)
INSERT INTO chart_of_accounts (account_number, section, account_type, sub_type, default_display_name, entity_types, status, notes, needs_cpa_review)
VALUES (9990, 'expense', 'Personal Expense', 'Rental Property Expenses', 'Rental Property Expenses', ARRAY['personal'], 'current',
  'Root category — ROLLUP ONLY. Operating expenses for personal rental property.', true);

INSERT INTO account_templates (account_number, sub_order, tier, default_display_name, entity_types, status, needs_cpa_review) VALUES
(9990, 1, 'library', 'Mortgage Interest', ARRAY['personal'], 'current', true),
(9990, 2, 'library', 'Property Tax', ARRAY['personal'], 'current', true),
(9990, 3, 'library', 'Insurance', ARRAY['personal'], 'current', true),
(9990, 4, 'library', 'Repairs', ARRAY['personal'], 'current', true),
(9990, 5, 'library', 'Property Management', ARRAY['personal'], 'current', true),
(9990, 6, 'library', 'Utilities', ARRAY['personal'], 'current', true),
(9990, 7, 'library', 'HOA', ARRAY['personal'], 'current', true),
(9990, 8, 'library', 'Supplies', ARRAY['personal'], 'current', true);

-- ============================================================
-- BUSINESS SUBS / UPDATES
-- ============================================================

-- 1200 Brokerage: add all business entity types; add sub "Business Investment Account" (business only)
UPDATE chart_of_accounts
SET entity_types = ARRAY['personal','sole_prop','partnership','s_corp','c_corp'], updated_at = now()
WHERE account_number = 1200;

INSERT INTO account_templates (account_number, sub_order, tier, default_display_name, entity_types, status)
VALUES (1200, 3, 'library', 'Business Investment Account', ARRAY['sole_prop','partnership','s_corp','c_corp'], 'current')
ON CONFLICT DO NOTHING;

-- 1860: add sub "Loans to Owners" (partnership, s_corp, c_corp)
INSERT INTO account_templates (account_number, sub_order, tier, default_display_name, entity_types, status)
VALUES (1860, 2, 'library', 'Loans to Owners', ARRAY['partnership','s_corp','c_corp'], 'current')
ON CONFLICT DO NOTHING;

-- 2850: rename root to "Taxes Payable"; rename 2850.1 to "Sales Tax Payable"; add sub "Income Tax Payable"
UPDATE chart_of_accounts
SET default_display_name = 'Taxes Payable', sub_type = 'Taxes Payable', updated_at = now()
WHERE account_number = 2850;

UPDATE account_templates
SET default_display_name = 'Sales Tax Payable', updated_at = now()
WHERE account_number = 2850 AND sub_order = 1;

INSERT INTO account_templates (account_number, sub_order, tier, default_display_name, entity_types, status)
VALUES (2850, 2, 'library', 'Income Tax Payable', ARRAY['partnership','s_corp','c_corp'], 'current')
ON CONFLICT DO NOTHING;

-- 2950: add partnership to root; add sub "Due to Partners"
UPDATE chart_of_accounts
SET entity_types = ARRAY['partnership','s_corp','c_corp'], updated_at = now()
WHERE account_number = 2950;

INSERT INTO account_templates (account_number, sub_order, tier, default_display_name, entity_types, status)
VALUES (2950, 2, 'library', 'Due to Partners', ARRAY['partnership'], 'current')
ON CONFLICT DO NOTHING;

-- 6000: add sub "Business Gifts"
INSERT INTO account_templates (account_number, sub_order, tier, default_display_name, entity_types, status, notes)
VALUES (6000, 5, 'library', 'Business Gifts', ARRAY['sole_prop','partnership','s_corp','c_corp'], 'current',
  'Deduction limited to $25 per recipient per year.')
ON CONFLICT DO NOTHING;

-- 6150: add sub "Equipment Rental". Sch C Line 20a, 1120-S Line 11
INSERT INTO account_templates (account_number, sub_order, tier, default_display_name, entity_types, status, tax_line_mapping_sole_prop, tax_line_mapping_s_corp, needs_cpa_review)
VALUES (6150, 4, 'library', 'Equipment Rental', ARRAY['sole_prop','partnership','s_corp','c_corp'], 'current',
  'Schedule C: Line 20a', 'Form 1120-S: Line 11', true)
ON CONFLICT DO NOTHING;

-- 7050: add sub "Penalties & Fines", deductible_pct = 0
INSERT INTO account_templates (account_number, sub_order, tier, default_display_name, entity_types, status, deductible_pct, needs_cpa_review)
VALUES (7050, 3, 'library', 'Penalties & Fines', ARRAY['sole_prop','partnership','s_corp','c_corp'], 'current', 0, true)
ON CONFLICT DO NOTHING;

-- Update 1970 note: pairs with 1920 Buildings and Improvements (not Land) and 1950
UPDATE chart_of_accounts
SET notes = 'CONTRA-ASSET: Store as negative value; auto-subtracts from Equipment (1950) for net book value. Pairs with 1920 Buildings and Improvements (not Land) and 1950. Depreciation expense posts to 8000.',
    updated_at = now()
WHERE account_number = 1970;

UPDATE account_templates
SET notes = 'CONTRA-ASSET: Store as negative value; auto-subtracts from Equipment (1950) for net book value. Pairs with 1920 Buildings and Improvements (not Land) and 1950. Depreciation expense posts to 8000.',
    updated_at = now()
WHERE account_number = 1970 AND sub_order = 1;

-- ============================================================
-- PERSONAL SUBS
-- ============================================================

-- 7900: Bonuses & Commissions (sub_order 3)
INSERT INTO account_templates (account_number, sub_order, tier, default_display_name, entity_types, status)
VALUES (7900, 3, 'library', 'Bonuses & Commissions', ARRAY['personal'], 'current')
ON CONFLICT DO NOTHING;

-- 7930: Realized Capital Gains (sub_order 3)
INSERT INTO account_templates (account_number, sub_order, tier, default_display_name, entity_types, status)
VALUES (7930, 3, 'library', 'Realized Capital Gains', ARRAY['personal'], 'current')
ON CONFLICT DO NOTHING;

-- 7960: Social Security (sub_order 2)
INSERT INTO account_templates (account_number, sub_order, tier, default_display_name, entity_types, status)
VALUES (7960, 2, 'library', 'Social Security', ARRAY['personal'], 'current')
ON CONFLICT DO NOTHING;

-- 7970: Pension & Annuity (sub_order 2); Alimony / Child Support Received (sub_order 3); Gifts Received (sub_order 4)
INSERT INTO account_templates (account_number, sub_order, tier, default_display_name, entity_types, status) VALUES
(7970, 2, 'library', 'Pension & Annuity', ARRAY['personal'], 'current'),
(7970, 3, 'library', 'Alimony / Child Support Received', ARRAY['personal'], 'current'),
(7970, 4, 'library', 'Gifts Received', ARRAY['personal'], 'current')
ON CONFLICT DO NOTHING;

-- 9940: Life Insurance (sub_order 17); Disability Insurance (sub_order 18); Child Support / Alimony Paid (sub_order 19); Legal Fees (sub_order 20)
INSERT INTO account_templates (account_number, sub_order, tier, default_display_name, entity_types, status) VALUES
(9940, 17, 'library', 'Life Insurance', ARRAY['personal'], 'current'),
(9940, 18, 'library', 'Disability Insurance', ARRAY['personal'], 'current'),
(9940, 19, 'library', 'Child Support / Alimony Paid', ARRAY['personal'], 'current'),
(9940, 20, 'library', 'Legal Fees', ARRAY['personal'], 'current')
ON CONFLICT DO NOTHING;

-- 9900: Umbrella Insurance (sub_order 15)
INSERT INTO account_templates (account_number, sub_order, tier, default_display_name, entity_types, status)
VALUES (9900, 15, 'library', 'Umbrella Insurance', ARRAY['personal'], 'current')
ON CONFLICT DO NOTHING;

-- 2200: Buy Now Pay Later (sub_order 5)
INSERT INTO account_templates (account_number, sub_order, tier, default_display_name, entity_types, status)
VALUES (2200, 5, 'library', 'Buy Now Pay Later', ARRAY['personal'], 'current')
ON CONFLICT DO NOTHING;

-- 1250: SEP IRA (sub_order 5); Solo 401(k) (sub_order 6); 403(b) (sub_order 7)
INSERT INTO account_templates (account_number, sub_order, tier, default_display_name, entity_types, status) VALUES
(1250, 5, 'library', 'SEP IRA', ARRAY['personal'], 'current'),
(1250, 6, 'library', 'Solo 401(k)', ARRAY['personal'], 'current'),
(1250, 7, 'library', '403(b)', ARRAY['personal'], 'current')
ON CONFLICT DO NOTHING;

-- 9970: rename root to "Taxes & Fees"; add Credit Card Interest (sub_order 2); Loan Interest (sub_order 3); Bank Fees (sub_order 4); Late Fees (sub_order 5)
UPDATE chart_of_accounts
SET default_display_name = 'Taxes & Fees', sub_type = 'Taxes & Fees', updated_at = now()
WHERE account_number = 9970;

INSERT INTO account_templates (account_number, sub_order, tier, default_display_name, entity_types, status) VALUES
(9970, 2, 'library', 'Credit Card Interest', ARRAY['personal'], 'current'),
(9970, 3, 'library', 'Loan Interest', ARRAY['personal'], 'current'),
(9970, 4, 'library', 'Bank Fees', ARRAY['personal'], 'current'),
(9970, 5, 'library', 'Late Fees', ARRAY['personal'], 'current')
ON CONFLICT DO NOTHING;
