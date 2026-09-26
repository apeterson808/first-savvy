-- ============================================================
-- FORMAT FIXES (personal tax line)
-- ============================================================
UPDATE account_templates SET tax_line_mapping_personal = 'Form 1040: Line 6a (Social Security benefits)' WHERE account_number = 7960 AND sub_order = 2;
UPDATE account_templates SET tax_line_mapping_personal = 'Schedule 1: Line 8z (Other income)' WHERE account_number = 7970 AND sub_order = 1;
UPDATE account_templates SET tax_line_mapping_personal = 'Form 1040: Line 5b (Pensions and annuities)' WHERE account_number = 7970 AND sub_order = 2;
UPDATE account_templates SET tax_line_mapping_personal = 'Schedule 1: Line 2a (Alimony received)' WHERE account_number = 7970 AND sub_order = 3;

-- ============================================================
-- E. BUSINESS: RENTALS AND OTHER INCOME
-- ============================================================

-- E.1: 4650 root — clear all tax lines
UPDATE chart_of_accounts SET
  tax_line_mapping_sole_prop = NULL,
  tax_line_mapping_s_corp = NULL,
  tax_line_mapping_partnership = NULL,
  tax_line_mapping_c_corp = NULL,
  tax_line_mapping_personal = NULL
WHERE account_number = 4650;

-- E.2: 4650.1 — Rental Income sub
UPDATE account_templates SET
  tax_line_mapping_sole_prop = 'Schedule E: Line 3 (Rents received)',
  tax_line_mapping_s_corp = 'Form 8825: Line 2a (Gross rents)',
  tax_line_mapping_partnership = 'Form 8825: Line 2a (Gross rents)',
  tax_line_mapping_c_corp = 'Form 1120: Line 6 (Gross rents)'
WHERE account_number = 4650 AND sub_order = 1;

-- E.3: 7250 root — clear all tax lines
UPDATE chart_of_accounts SET
  tax_line_mapping_sole_prop = NULL,
  tax_line_mapping_s_corp = NULL,
  tax_line_mapping_partnership = NULL,
  tax_line_mapping_c_corp = NULL,
  tax_line_mapping_personal = NULL
WHERE account_number = 7250;

-- E.4: 7250 subs — set sole_prop / s_corp+partnership / c_corp
-- .1 Property Management
UPDATE account_templates SET
  tax_line_mapping_sole_prop = 'Schedule E: Line 11',
  tax_line_mapping_s_corp = 'Form 8825: Line 17 (Other)',
  tax_line_mapping_partnership = 'Form 8825: Line 17 (Other)',
  tax_line_mapping_c_corp = 'Form 1120: Line 26'
WHERE account_number = 7250 AND sub_order = 1;

-- .2 Repairs
UPDATE account_templates SET
  tax_line_mapping_sole_prop = 'Schedule E: Line 14',
  tax_line_mapping_s_corp = 'Form 8825: Line 11',
  tax_line_mapping_partnership = 'Form 8825: Line 11',
  tax_line_mapping_c_corp = 'Form 1120: Line 14'
WHERE account_number = 7250 AND sub_order = 2;

-- .3 Insurance
UPDATE account_templates SET
  tax_line_mapping_sole_prop = 'Schedule E: Line 9',
  tax_line_mapping_s_corp = 'Form 8825: Line 7',
  tax_line_mapping_partnership = 'Form 8825: Line 7',
  tax_line_mapping_c_corp = 'Form 1120: Line 26'
WHERE account_number = 7250 AND sub_order = 3;

-- .4 Property Taxes
UPDATE account_templates SET
  tax_line_mapping_sole_prop = 'Schedule E: Line 16',
  tax_line_mapping_s_corp = 'Form 8825: Line 10',
  tax_line_mapping_partnership = 'Form 8825: Line 10',
  tax_line_mapping_c_corp = 'Form 1120: Line 17'
WHERE account_number = 7250 AND sub_order = 4;

-- .5 Mortgage Interest
UPDATE account_templates SET
  tax_line_mapping_sole_prop = 'Schedule E: Line 12',
  tax_line_mapping_s_corp = 'Form 8825: Line 8',
  tax_line_mapping_partnership = 'Form 8825: Line 8',
  tax_line_mapping_c_corp = 'Form 1120: Line 18'
WHERE account_number = 7250 AND sub_order = 5;

-- .6 HOA
UPDATE account_templates SET
  tax_line_mapping_sole_prop = 'Schedule E: Line 19 (Other)',
  tax_line_mapping_s_corp = 'Form 8825: Line 17 (Other)',
  tax_line_mapping_partnership = 'Form 8825: Line 17 (Other)',
  tax_line_mapping_c_corp = 'Form 1120: Line 26'
WHERE account_number = 7250 AND sub_order = 6;

-- .7 Utilities
UPDATE account_templates SET
  tax_line_mapping_sole_prop = 'Schedule E: Line 17',
  tax_line_mapping_s_corp = 'Form 8825: Line 12',
  tax_line_mapping_partnership = 'Form 8825: Line 12',
  tax_line_mapping_c_corp = 'Form 1120: Line 26'
WHERE account_number = 7250 AND sub_order = 7;

-- .8 Supplies
UPDATE account_templates SET
  tax_line_mapping_sole_prop = 'Schedule E: Line 15',
  tax_line_mapping_s_corp = 'Form 8825: Line 17 (Other)',
  tax_line_mapping_partnership = 'Form 8825: Line 17 (Other)',
  tax_line_mapping_c_corp = 'Form 1120: Line 26'
WHERE account_number = 7250 AND sub_order = 8;

-- E.5: 4900 root — clear all tax lines
UPDATE chart_of_accounts SET
  tax_line_mapping_sole_prop = NULL,
  tax_line_mapping_s_corp = NULL,
  tax_line_mapping_partnership = NULL,
  tax_line_mapping_c_corp = NULL,
  tax_line_mapping_personal = NULL
WHERE account_number = 4900;

-- E.6: 4900 subs
-- .1 Interest Income
UPDATE account_templates SET
  tax_line_mapping_sole_prop = 'Form 1040: Line 2b',
  tax_line_mapping_s_corp = 'Form 1120-S: Schedule K, Line 4',
  tax_line_mapping_partnership = 'Form 1065: Schedule K, Line 5',
  tax_line_mapping_c_corp = 'Form 1120: Line 5'
WHERE account_number = 4900 AND sub_order = 1;

-- .2 Gain on Sale of Assets
UPDATE account_templates SET
  tax_line_mapping_sole_prop = 'Form 4797',
  tax_line_mapping_s_corp = 'Form 1120-S: Line 4 (Form 4797)',
  tax_line_mapping_partnership = 'Form 1065: Line 6 (Form 4797)',
  tax_line_mapping_c_corp = 'Form 1120: Line 9 (Form 4797)'
WHERE account_number = 4900 AND sub_order = 2;

-- .3 Other Income
UPDATE account_templates SET
  tax_line_mapping_sole_prop = 'Schedule C: Line 6',
  tax_line_mapping_s_corp = 'Form 1120-S: Line 5',
  tax_line_mapping_partnership = 'Form 1065: Line 7',
  tax_line_mapping_c_corp = 'Form 1120: Line 10'
WHERE account_number = 4900 AND sub_order = 3;

-- E.7: 7050.3 Penalties & Fines — "Not deductible" in all four business columns
UPDATE account_templates SET
  tax_line_mapping_sole_prop = 'Not deductible',
  tax_line_mapping_s_corp = 'Not deductible',
  tax_line_mapping_partnership = 'Not deductible',
  tax_line_mapping_c_corp = 'Not deductible'
WHERE account_number = 7050 AND sub_order = 3;

-- ============================================================
-- F. PARTNERSHIP AND C-CORP COLUMNS (root level)
-- ============================================================

-- 4700, 4750, 4850: 1065 Line 1a / 1120 Line 1a
UPDATE chart_of_accounts SET tax_line_mapping_partnership = 'Form 1065: Line 1a', tax_line_mapping_c_corp = 'Form 1120: Line 1a' WHERE account_number IN (4700, 4750, 4850);

-- 4800: 1065 Line 1b / 1120 Line 1b
UPDATE chart_of_accounts SET tax_line_mapping_partnership = 'Form 1065: Line 1b', tax_line_mapping_c_corp = 'Form 1120: Line 1b' WHERE account_number = 4800;

-- 5000, 5100, 5200, 5300, 5350, 5400: 1065 Line 2 / 1120 Line 2
UPDATE chart_of_accounts SET tax_line_mapping_partnership = 'Form 1065: Line 2', tax_line_mapping_c_corp = 'Form 1120: Line 2' WHERE account_number IN (5000, 5100, 5200, 5300, 5350, 5400);

-- 6000: 1065 Line 21 / 1120 Line 22
UPDATE chart_of_accounts SET tax_line_mapping_partnership = 'Form 1065: Line 21', tax_line_mapping_c_corp = 'Form 1120: Line 22' WHERE account_number = 6000;

-- 6050, 6100, 6200, 6250, 6300, 6350, 6450, 6500, 6550, 6650, 6700, 6800, 6850, 6950, 7100, 8100, 8999: 1065 Line 21 / 1120 Line 26
UPDATE chart_of_accounts SET tax_line_mapping_partnership = 'Form 1065: Line 21', tax_line_mapping_c_corp = 'Form 1120: Line 26' WHERE account_number IN (6050, 6100, 6200, 6250, 6300, 6350, 6450, 6500, 6550, 6650, 6700, 6800, 6850, 6950, 7100, 8100, 8999);

-- 6150: 1065 Line 13 / 1120 Line 16
UPDATE chart_of_accounts SET tax_line_mapping_partnership = 'Form 1065: Line 13', tax_line_mapping_c_corp = 'Form 1120: Line 16' WHERE account_number = 6150;

-- 6150.4 and 6550.3: 1065 Line 13 / 1120 Line 16
UPDATE account_templates SET tax_line_mapping_partnership = 'Form 1065: Line 13', tax_line_mapping_c_corp = 'Form 1120: Line 16' WHERE account_number = 6150 AND sub_order = 4;
UPDATE account_templates SET tax_line_mapping_partnership = 'Form 1065: Line 13', tax_line_mapping_c_corp = 'Form 1120: Line 16' WHERE account_number = 6550 AND sub_order = 3;

-- 6400: 1065 Line 9 / 1120 Line 13
UPDATE chart_of_accounts SET tax_line_mapping_partnership = 'Form 1065: Line 9', tax_line_mapping_c_corp = 'Form 1120: Line 13' WHERE account_number = 6400;

-- 6600: 1065 Line 11 / 1120 Line 14
UPDATE chart_of_accounts SET tax_line_mapping_partnership = 'Form 1065: Line 11', tax_line_mapping_c_corp = 'Form 1120: Line 14' WHERE account_number = 6600;

-- 6750: 1065 Line 15 / 1120 Line 18
UPDATE chart_of_accounts SET tax_line_mapping_partnership = 'Form 1065: Line 15', tax_line_mapping_c_corp = 'Form 1120: Line 18' WHERE account_number = 6750;

-- 6900: 1065 Line 12 / 1120 Line 15
UPDATE chart_of_accounts SET tax_line_mapping_partnership = 'Form 1065: Line 12', tax_line_mapping_c_corp = 'Form 1120: Line 15' WHERE account_number = 6900;

-- 7000: 1065 "Form 1065: Schedule K: Line 13a" / 1120 Line 19
UPDATE chart_of_accounts SET tax_line_mapping_partnership = 'Form 1065: Schedule K: Line 13a', tax_line_mapping_c_corp = 'Form 1120: Line 19' WHERE account_number = 7000;

-- 7050: 1065 Line 14 / 1120 Line 17
UPDATE chart_of_accounts SET tax_line_mapping_partnership = 'Form 1065: Line 14', tax_line_mapping_c_corp = 'Form 1120: Line 17' WHERE account_number = 7050;

-- 8000: 1065 Line 16a / 1120 Line 20
UPDATE chart_of_accounts SET tax_line_mapping_partnership = 'Form 1065: Line 16a', tax_line_mapping_c_corp = 'Form 1120: Line 20' WHERE account_number = 8000;

-- ============================================================
-- G. NOTES
-- ============================================================
UPDATE account_templates SET notes = 'Deductible only for loans on new personal-use vehicles bought after 2024, for tax years 2025 through 2028. Principal is a transfer to the liability account.' WHERE account_number = 9920 AND sub_order = 3;
UPDATE account_templates SET notes = 'Only the value-based portion of registration fees, in states that charge one.' WHERE account_number = 9920 AND sub_order = 5;
UPDATE account_templates SET notes = 'Deductible on Schedule A if itemizing. Starting 2026, non-itemizers can also deduct cash gifts to public charities up to an annual cap.' WHERE account_number = 9960 AND sub_order IN (2, 3);
UPDATE account_templates SET notes = 'College tuition only; K-12 costs don''t qualify.' WHERE account_number = 9940 AND sub_order = 4;
UPDATE account_templates SET notes = 'Student loan interest may be deductible (Schedule 1). Other personal loan interest is not.' WHERE account_number = 9970 AND sub_order = 3;
UPDATE account_templates SET notes = 'Alimony under divorce agreements made before 2019 may be deductible. Child support is not.' WHERE account_number = 9940 AND sub_order = 19;
UPDATE account_templates SET notes = 'Only alimony under agreements made before 2019 is taxable. Child support is not.' WHERE account_number = 7970 AND sub_order = 3;
UPDATE account_templates SET notes = 'Not taxable to the recipient.' WHERE account_number = 7970 AND sub_order = 4;
UPDATE account_templates SET notes = 'Unemployment is taxable; most disability and stimulus payments are not. Tax refunds post as a negative amount against 9970, not as income.' WHERE account_number = 7960 AND sub_order = 1;