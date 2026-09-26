-- Add tax line mappings for personal and business accounts

-- ============================================================
-- PERSONAL INCOME ROOTS
-- ============================================================
UPDATE chart_of_accounts SET tax_line_mapping_personal = 'Form 1040: Line 1a' WHERE account_number = 7900;
UPDATE chart_of_accounts SET tax_line_mapping_personal = 'Schedule 1: Line 3' WHERE account_number = 7910;
UPDATE chart_of_accounts SET tax_line_mapping_personal = 'Schedule E: Line 26' WHERE account_number = 7920;
UPDATE chart_of_accounts SET tax_line_mapping_personal = 'Form 1040: Line 3a' WHERE account_number = 7930;
UPDATE chart_of_accounts SET tax_line_mapping_personal = 'Form 1040: Line 2b' WHERE account_number = 7940;
UPDATE chart_of_accounts SET tax_line_mapping_personal = 'Schedule E: Line 26' WHERE account_number = 7950;
UPDATE chart_of_accounts SET tax_line_mapping_personal = 'Schedule 1: Line 7' WHERE account_number = 7960;
UPDATE chart_of_accounts SET tax_line_mapping_personal = 'Schedule 1: Line 8' WHERE account_number = 7970;

-- ============================================================
-- PERSONAL INCOME TEMPLATES
-- ============================================================
UPDATE account_templates SET tax_line_mapping_personal = 'Form 1040: Line 1a' WHERE account_number = 7900 AND sub_order = 1;
UPDATE account_templates SET tax_line_mapping_personal = 'Form 1040: Line 1a' WHERE account_number = 7900 AND sub_order = 2;
UPDATE account_templates SET tax_line_mapping_personal = 'Form 1040: Line 1a' WHERE account_number = 7900 AND sub_order = 3;

UPDATE account_templates SET tax_line_mapping_personal = 'Schedule 1: Line 3' WHERE account_number = 7910 AND sub_order = 1;
UPDATE account_templates SET tax_line_mapping_personal = 'Schedule 1: Line 3' WHERE account_number = 7910 AND sub_order = 2;

UPDATE account_templates SET tax_line_mapping_personal = 'Schedule E: Line 26' WHERE account_number = 7920 AND sub_order = 1;
UPDATE account_templates SET tax_line_mapping_personal = 'Schedule E: Line 26' WHERE account_number = 7920 AND sub_order = 2;

UPDATE account_templates SET tax_line_mapping_personal = 'Form 1040: Line 3a' WHERE account_number = 7930 AND sub_order = 1;
UPDATE account_templates SET tax_line_mapping_personal = 'Form 1040: Line 7' WHERE account_number = 7930 AND sub_order = 2;
UPDATE account_templates SET tax_line_mapping_personal = 'Form 1040: Line 7' WHERE account_number = 7930 AND sub_order = 3;

UPDATE account_templates SET tax_line_mapping_personal = 'Form 1040: Line 2b' WHERE account_number = 7940 AND sub_order = 1;

UPDATE account_templates SET tax_line_mapping_personal = 'Schedule E: Line 26' WHERE account_number = 7950 AND sub_order = 1;
UPDATE account_templates SET tax_line_mapping_personal = 'Schedule 1: Line 3' WHERE account_number = 7950 AND sub_order = 2;

UPDATE account_templates SET tax_line_mapping_personal = 'Schedule 1: Line 7' WHERE account_number = 7960 AND sub_order = 1;
UPDATE account_templates SET tax_line_mapping_personal = 'Form 1040: Line 6a' WHERE account_number = 7960 AND sub_order = 2;

UPDATE account_templates SET tax_line_mapping_personal = 'Schedule 1: Line 8' WHERE account_number = 7970 AND sub_order = 1;
UPDATE account_templates SET tax_line_mapping_personal = 'Form 1040: Line 5b' WHERE account_number = 7970 AND sub_order = 2;
UPDATE account_templates SET tax_line_mapping_personal = 'Schedule 1: Line 2a' WHERE account_number = 7970 AND sub_order = 3;
-- 7970.4 Gifts Received: not taxable, leave blank

-- ============================================================
-- PERSONAL EXPENSE ROOTS (deductible categories only)
-- ============================================================
UPDATE chart_of_accounts SET tax_line_mapping_personal = 'Schedule A: Line 1' WHERE account_number = 9930;
UPDATE chart_of_accounts SET tax_line_mapping_personal = 'Schedule A: Line 11' WHERE account_number = 9960;
UPDATE chart_of_accounts SET tax_line_mapping_personal = 'Schedule E: Line 12' WHERE account_number = 9990;

-- ============================================================
-- PERSONAL EXPENSE TEMPLATES (deductible items only)
-- ============================================================
-- Housing: mortgage interest and property tax are deductible
UPDATE account_templates SET tax_line_mapping_personal = 'Schedule A: Line 8a' WHERE account_number = 9900 AND sub_order = 2;
UPDATE account_templates SET tax_line_mapping_personal = 'Schedule A: Line 5c' WHERE account_number = 9900 AND sub_order = 3;

-- Transportation: vehicle registration if value-based
UPDATE account_templates SET tax_line_mapping_personal = 'Schedule A: Line 5c' WHERE account_number = 9920 AND sub_order = 5;

-- Health: medical expenses (7.5% AGI floor)
UPDATE account_templates SET tax_line_mapping_personal = 'Schedule A: Line 1' WHERE account_number = 9930 AND sub_order = 1;
UPDATE account_templates SET tax_line_mapping_personal = 'Schedule A: Line 1' WHERE account_number = 9930 AND sub_order = 2;
UPDATE account_templates SET tax_line_mapping_personal = 'Schedule A: Line 1' WHERE account_number = 9930 AND sub_order = 3;
UPDATE account_templates SET tax_line_mapping_personal = 'Schedule A: Line 1' WHERE account_number = 9930 AND sub_order = 4;
UPDATE account_templates SET tax_line_mapping_personal = 'Schedule A: Line 1' WHERE account_number = 9930 AND sub_order = 5;
UPDATE account_templates SET tax_line_mapping_personal = 'Schedule A: Line 1' WHERE account_number = 9930 AND sub_order = 6;
UPDATE account_templates SET tax_line_mapping_personal = 'Schedule A: Line 1' WHERE account_number = 9930 AND sub_order = 7;
-- 9930.8 Fitness & Gym: not deductible, leave blank

-- Giving: charitable donations and religious giving
UPDATE account_templates SET tax_line_mapping_personal = 'Schedule A: Line 11' WHERE account_number = 9960 AND sub_order = 2;
UPDATE account_templates SET tax_line_mapping_personal = 'Schedule A: Line 11' WHERE account_number = 9960 AND sub_order = 3;
-- 9960.1 Gifts: personal gifts, not deductible
-- 9960.4 Tips & Gratuities: not deductible

-- Taxes: state/local income tax
UPDATE account_templates SET tax_line_mapping_personal = 'Schedule A: Line 5a' WHERE account_number = 9970 AND sub_order = 1;

-- Rental Property Expenses (personal): Schedule E lines
UPDATE account_templates SET tax_line_mapping_personal = 'Schedule E: Line 12' WHERE account_number = 9990 AND sub_order = 1;
UPDATE account_templates SET tax_line_mapping_personal = 'Schedule E: Line 16' WHERE account_number = 9990 AND sub_order = 2;
UPDATE account_templates SET tax_line_mapping_personal = 'Schedule E: Line 17' WHERE account_number = 9990 AND sub_order = 3;
UPDATE account_templates SET tax_line_mapping_personal = 'Schedule E: Line 13' WHERE account_number = 9990 AND sub_order = 4;
UPDATE account_templates SET tax_line_mapping_personal = 'Schedule E: Line 11' WHERE account_number = 9990 AND sub_order = 5;
UPDATE account_templates SET tax_line_mapping_personal = 'Schedule E: Line 9' WHERE account_number = 9990 AND sub_order = 6;
UPDATE account_templates SET tax_line_mapping_personal = 'Schedule E: Line 19' WHERE account_number = 9990 AND sub_order = 7;
UPDATE account_templates SET tax_line_mapping_personal = 'Schedule E: Line 15' WHERE account_number = 9990 AND sub_order = 8;

-- ============================================================
-- BUSINESS INCOME ACCOUNTS MISSING MAPPINGS
-- ============================================================
UPDATE chart_of_accounts SET
  tax_line_mapping_sole_prop = 'Schedule C: Line 1',
  tax_line_mapping_s_corp = 'Form 1120-S: Line 1a'
WHERE account_number = 4650;

UPDATE chart_of_accounts SET
  tax_line_mapping_sole_prop = 'Schedule C: Line 6',
  tax_line_mapping_s_corp = 'Form 1120-S: Line 4'
WHERE account_number = 4900;

-- ============================================================
-- BUSINESS RENTAL PROPERTY EXPENSES (7250)
-- ============================================================
UPDATE chart_of_accounts SET
  tax_line_mapping_sole_prop = 'Schedule C: Line 27a',
  tax_line_mapping_s_corp = 'Form 1120-S: Line 18'
WHERE account_number = 7250;

UPDATE account_templates SET tax_line_mapping_sole_prop = 'Schedule C: Line 27a', tax_line_mapping_s_corp = 'Form 1120-S: Line 18' WHERE account_number = 7250 AND sub_order = 1;
UPDATE account_templates SET tax_line_mapping_sole_prop = 'Schedule C: Line 27a', tax_line_mapping_s_corp = 'Form 1120-S: Line 9' WHERE account_number = 7250 AND sub_order = 2;
UPDATE account_templates SET tax_line_mapping_sole_prop = 'Schedule C: Line 23', tax_line_mapping_s_corp = 'Form 1120-S: Line 12' WHERE account_number = 7250 AND sub_order = 3;
UPDATE account_templates SET tax_line_mapping_sole_prop = 'Schedule C: Line 23', tax_line_mapping_s_corp = 'Form 1120-S: Line 12' WHERE account_number = 7250 AND sub_order = 4;
UPDATE account_templates SET tax_line_mapping_sole_prop = 'Schedule C: Line 16a', tax_line_mapping_s_corp = 'Form 1120-S: Line 13' WHERE account_number = 7250 AND sub_order = 5;
UPDATE account_templates SET tax_line_mapping_sole_prop = 'Schedule C: Line 27a', tax_line_mapping_s_corp = 'Form 1120-S: Line 18' WHERE account_number = 7250 AND sub_order = 6;
UPDATE account_templates SET tax_line_mapping_sole_prop = 'Schedule C: Line 25', tax_line_mapping_s_corp = 'Form 1120-S: Line 18' WHERE account_number = 7250 AND sub_order = 7;
UPDATE account_templates SET tax_line_mapping_sole_prop = 'Schedule C: Line 22', tax_line_mapping_s_corp = 'Form 1120-S: Line 18' WHERE account_number = 7250 AND sub_order = 8;
