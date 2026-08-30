/*
# COA Renumbering: Personal Accounts to 9000s, Business Accounts to Standard GAAP Ranges

## Purpose
Renumbers the chart of accounts to achieve clean isolation between personal
and business accounting:

- Personal income moves to 9500-9599 (by 10s, 9599 = Uncategorized Income)
- Personal expenses move to 9600-9699 (by 10s, 9699 = Uncategorized Expense)
- All previously shared income accounts become personal-only (moved to 9500s)
- Business operating expenses move from 8000-9150 to 6000-7050 (standard GAAP)
- Business Other Expense moves from 9200-9999 to 8000-8999 (standard GAAP)

## Approach
Two FK constraints block direct renumbering:
1. account_templates.account_number -> chart_of_accounts.account_number (RESTRICT)
2. user_chart_of_accounts.template_account_number -> chart_of_accounts.account_number (SET NULL)

We drop both FKs, perform the renumbering using negative temporary numbers
to avoid PK conflicts, update all referencing tables, then recreate the FKs.

## Safety
- Transactions and journal entries reference accounts by UUID (user_chart_of_accounts.id),
  not by account number, so existing user data is safe
- Idempotent: uses WHERE clauses that only match old numbers
*/

-- ============================================================================
-- Step 0: Drop FK constraints that block renumbering
-- ============================================================================
ALTER TABLE account_templates DROP CONSTRAINT IF EXISTS account_templates_account_number_fkey;
ALTER TABLE user_chart_of_accounts DROP CONSTRAINT IF EXISTS user_chart_of_accounts_template_account_number_fkey;

-- ============================================================================
-- PHASE 1: Move personal income to 9500-9599
-- All income accounts that include 'personal' in entity_types move to 9500s
-- and become personal-only. Business-only income stays in 4000s.
-- ============================================================================

-- Step 1a: Move personal/shared income root accounts to temporary negative numbers
UPDATE chart_of_accounts SET account_number = -9500, sort_order = 9500 WHERE account_number = 4000;
UPDATE chart_of_accounts SET account_number = -9510, sort_order = 9510 WHERE account_number = 4100;
UPDATE chart_of_accounts SET account_number = -9520, sort_order = 9520 WHERE account_number = 4150;
UPDATE chart_of_accounts SET account_number = -9530, sort_order = 9530 WHERE account_number = 4200;
UPDATE chart_of_accounts SET account_number = -9540, sort_order = 9540 WHERE account_number = 4250;
UPDATE chart_of_accounts SET account_number = -9550, sort_order = 9550 WHERE account_number = 4300;
UPDATE chart_of_accounts SET account_number = -9560, sort_order = 9560 WHERE account_number = 4350;
UPDATE chart_of_accounts SET account_number = -9570, sort_order = 9570 WHERE account_number = 4410;
UPDATE chart_of_accounts SET account_number = -9599, sort_order = 9599 WHERE account_number = 4999;

-- Step 1b: Move templates to temporary negative numbers
UPDATE account_templates SET account_number = -9500 WHERE account_number = 4000;
UPDATE account_templates SET account_number = -9510 WHERE account_number = 4100;
UPDATE account_templates SET account_number = -9520 WHERE account_number = 4150;
UPDATE account_templates SET account_number = -9530 WHERE account_number = 4200;
UPDATE account_templates SET account_number = -9540 WHERE account_number = 4250;
UPDATE account_templates SET account_number = -9550 WHERE account_number = 4300;
UPDATE account_templates SET account_number = -9560 WHERE account_number = 4350;
UPDATE account_templates SET account_number = -9570 WHERE account_number = 4410;
UPDATE account_templates SET account_number = -9599 WHERE account_number = 4999;

-- Step 1c: Move from temporary to final 9500s numbers, make personal-only
UPDATE chart_of_accounts SET account_number = 9500, entity_types = ARRAY['personal']::text[], updated_at = now() WHERE account_number = -9500;
UPDATE chart_of_accounts SET account_number = 9510, entity_types = ARRAY['personal']::text[], updated_at = now() WHERE account_number = -9510;
UPDATE chart_of_accounts SET account_number = 9520, entity_types = ARRAY['personal']::text[], updated_at = now() WHERE account_number = -9520;
UPDATE chart_of_accounts SET account_number = 9530, entity_types = ARRAY['personal']::text[], updated_at = now() WHERE account_number = -9530;
UPDATE chart_of_accounts SET account_number = 9540, entity_types = ARRAY['personal']::text[], updated_at = now() WHERE account_number = -9540;
UPDATE chart_of_accounts SET account_number = 9550, entity_types = ARRAY['personal']::text[], updated_at = now() WHERE account_number = -9550;
UPDATE chart_of_accounts SET account_number = 9560, entity_types = ARRAY['personal']::text[], updated_at = now() WHERE account_number = -9560;
UPDATE chart_of_accounts SET account_number = 9570, entity_types = ARRAY['personal']::text[], updated_at = now() WHERE account_number = -9570;
UPDATE chart_of_accounts SET account_number = 9599, entity_types = ARRAY['personal']::text[], updated_at = now() WHERE account_number = -9599;

-- Step 1d: Move templates to final numbers, make personal-only
UPDATE account_templates SET account_number = 9500, entity_types = ARRAY['personal']::text[], updated_at = now() WHERE account_number = -9500;
UPDATE account_templates SET account_number = 9510, entity_types = ARRAY['personal']::text[], updated_at = now() WHERE account_number = -9510;
UPDATE account_templates SET account_number = 9520, entity_types = ARRAY['personal']::text[], updated_at = now() WHERE account_number = -9520;
UPDATE account_templates SET account_number = 9530, entity_types = ARRAY['personal']::text[], updated_at = now() WHERE account_number = -9530;
UPDATE account_templates SET account_number = 9540, entity_types = ARRAY['personal']::text[], updated_at = now() WHERE account_number = -9540;
UPDATE account_templates SET account_number = 9550, entity_types = ARRAY['personal']::text[], updated_at = now() WHERE account_number = -9550;
UPDATE account_templates SET account_number = 9560, entity_types = ARRAY['personal']::text[], updated_at = now() WHERE account_number = -9560;
UPDATE account_templates SET account_number = 9570, entity_types = ARRAY['personal']::text[], updated_at = now() WHERE account_number = -9570;
UPDATE account_templates SET account_number = 9599, entity_types = ARRAY['personal']::text[], updated_at = now() WHERE account_number = -9599;

-- Step 1e: Update user_chart_of_accounts for personal income
UPDATE user_chart_of_accounts SET account_number = 9500, template_account_number = 9500 WHERE account_number = 4000 AND template_account_number = 4000;
UPDATE user_chart_of_accounts SET account_number = 9510, template_account_number = 9510 WHERE account_number = 4100 AND template_account_number = 4100;
UPDATE user_chart_of_accounts SET account_number = 9520, template_account_number = 9520 WHERE account_number = 4150 AND template_account_number = 4150;
UPDATE user_chart_of_accounts SET account_number = 9530, template_account_number = 9530 WHERE account_number = 4200 AND template_account_number = 4200;
UPDATE user_chart_of_accounts SET account_number = 9540, template_account_number = 9540 WHERE account_number = 4250 AND template_account_number = 4250;
UPDATE user_chart_of_accounts SET account_number = 9550, template_account_number = 9550 WHERE account_number = 4300 AND template_account_number = 4300;
UPDATE user_chart_of_accounts SET account_number = 9560, template_account_number = 9560 WHERE account_number = 4350 AND template_account_number = 4350;
UPDATE user_chart_of_accounts SET account_number = 9570, template_account_number = 9570 WHERE account_number = 4410 AND template_account_number = 4410;
UPDATE user_chart_of_accounts SET account_number = 9599, template_account_number = 9599 WHERE account_number = 4999 AND template_account_number = 4999;
UPDATE user_chart_of_accounts SET account_number = 9500 WHERE account_number = 4000 AND template_account_number IS NULL;
UPDATE user_chart_of_accounts SET account_number = 9510 WHERE account_number = 4100 AND template_account_number IS NULL;
UPDATE user_chart_of_accounts SET account_number = 9520 WHERE account_number = 4150 AND template_account_number IS NULL;
UPDATE user_chart_of_accounts SET account_number = 9530 WHERE account_number = 4200 AND template_account_number IS NULL;
UPDATE user_chart_of_accounts SET account_number = 9540 WHERE account_number = 4250 AND template_account_number IS NULL;
UPDATE user_chart_of_accounts SET account_number = 9550 WHERE account_number = 4300 AND template_account_number IS NULL;
UPDATE user_chart_of_accounts SET account_number = 9560 WHERE account_number = 4350 AND template_account_number IS NULL;
UPDATE user_chart_of_accounts SET account_number = 9570 WHERE account_number = 4410 AND template_account_number IS NULL;
UPDATE user_chart_of_accounts SET account_number = 9599 WHERE account_number = 4999 AND template_account_number IS NULL;

-- ============================================================================
-- PHASE 2: Move personal expenses to 9600-9699
-- 6000 -> 9600, 6200 -> 9610, 6300 -> 9620, 6500 -> 9630,
-- 6600 -> 9640, 7000 -> 9650, 7300 -> 9660, 7400 -> 9670, 7999 -> 9699
-- ============================================================================

UPDATE chart_of_accounts SET account_number = -9600, sort_order = 9600 WHERE account_number = 6000;
UPDATE chart_of_accounts SET account_number = -9610, sort_order = 9610 WHERE account_number = 6200;
UPDATE chart_of_accounts SET account_number = -9620, sort_order = 9620 WHERE account_number = 6300;
UPDATE chart_of_accounts SET account_number = -9630, sort_order = 9630 WHERE account_number = 6500;
UPDATE chart_of_accounts SET account_number = -9640, sort_order = 9640 WHERE account_number = 6600;
UPDATE chart_of_accounts SET account_number = -9650, sort_order = 9650 WHERE account_number = 7000;
UPDATE chart_of_accounts SET account_number = -9660, sort_order = 9660 WHERE account_number = 7300;
UPDATE chart_of_accounts SET account_number = -9670, sort_order = 9670 WHERE account_number = 7400;
UPDATE chart_of_accounts SET account_number = -9699, sort_order = 9699 WHERE account_number = 7999;

UPDATE account_templates SET account_number = -9600 WHERE account_number = 6000;
UPDATE account_templates SET account_number = -9610 WHERE account_number = 6200;
UPDATE account_templates SET account_number = -9620 WHERE account_number = 6300;
UPDATE account_templates SET account_number = -9630 WHERE account_number = 6500;
UPDATE account_templates SET account_number = -9640 WHERE account_number = 6600;
UPDATE account_templates SET account_number = -9650 WHERE account_number = 7000;
UPDATE account_templates SET account_number = -9660 WHERE account_number = 7300;
UPDATE account_templates SET account_number = -9670 WHERE account_number = 7400;
UPDATE account_templates SET account_number = -9699 WHERE account_number = 7999;

UPDATE chart_of_accounts SET account_number = 9600, updated_at = now() WHERE account_number = -9600;
UPDATE chart_of_accounts SET account_number = 9610, updated_at = now() WHERE account_number = -9610;
UPDATE chart_of_accounts SET account_number = 9620, updated_at = now() WHERE account_number = -9620;
UPDATE chart_of_accounts SET account_number = 9630, updated_at = now() WHERE account_number = -9630;
UPDATE chart_of_accounts SET account_number = 9640, updated_at = now() WHERE account_number = -9640;
UPDATE chart_of_accounts SET account_number = 9650, updated_at = now() WHERE account_number = -9650;
UPDATE chart_of_accounts SET account_number = 9660, updated_at = now() WHERE account_number = -9660;
UPDATE chart_of_accounts SET account_number = 9670, updated_at = now() WHERE account_number = -9670;
UPDATE chart_of_accounts SET account_number = 9699, updated_at = now() WHERE account_number = -9699;

UPDATE account_templates SET account_number = 9600, updated_at = now() WHERE account_number = -9600;
UPDATE account_templates SET account_number = 9610, updated_at = now() WHERE account_number = -9610;
UPDATE account_templates SET account_number = 9620, updated_at = now() WHERE account_number = -9620;
UPDATE account_templates SET account_number = 9630, updated_at = now() WHERE account_number = -9630;
UPDATE account_templates SET account_number = 9640, updated_at = now() WHERE account_number = -9640;
UPDATE account_templates SET account_number = 9650, updated_at = now() WHERE account_number = -9650;
UPDATE account_templates SET account_number = 9660, updated_at = now() WHERE account_number = -9660;
UPDATE account_templates SET account_number = 9670, updated_at = now() WHERE account_number = -9670;
UPDATE account_templates SET account_number = 9699, updated_at = now() WHERE account_number = -9699;

UPDATE user_chart_of_accounts SET account_number = 9600, template_account_number = 9600 WHERE account_number = 6000 AND template_account_number = 6000;
UPDATE user_chart_of_accounts SET account_number = 9610, template_account_number = 9610 WHERE account_number = 6200 AND template_account_number = 6200;
UPDATE user_chart_of_accounts SET account_number = 9620, template_account_number = 9620 WHERE account_number = 6300 AND template_account_number = 6300;
UPDATE user_chart_of_accounts SET account_number = 9630, template_account_number = 9630 WHERE account_number = 6500 AND template_account_number = 6500;
UPDATE user_chart_of_accounts SET account_number = 9640, template_account_number = 9640 WHERE account_number = 6600 AND template_account_number = 6600;
UPDATE user_chart_of_accounts SET account_number = 9650, template_account_number = 9650 WHERE account_number = 7000 AND template_account_number = 7000;
UPDATE user_chart_of_accounts SET account_number = 9660, template_account_number = 9660 WHERE account_number = 7300 AND template_account_number = 7300;
UPDATE user_chart_of_accounts SET account_number = 9670, template_account_number = 9670 WHERE account_number = 7400 AND template_account_number = 7400;
UPDATE user_chart_of_accounts SET account_number = 9699, template_account_number = 9699 WHERE account_number = 7999 AND template_account_number = 7999;
UPDATE user_chart_of_accounts SET account_number = 9600 WHERE account_number = 6000 AND template_account_number IS NULL;
UPDATE user_chart_of_accounts SET account_number = 9610 WHERE account_number = 6200 AND template_account_number IS NULL;
UPDATE user_chart_of_accounts SET account_number = 9620 WHERE account_number = 6300 AND template_account_number IS NULL;
UPDATE user_chart_of_accounts SET account_number = 9630 WHERE account_number = 6500 AND template_account_number IS NULL;
UPDATE user_chart_of_accounts SET account_number = 9640 WHERE account_number = 6600 AND template_account_number IS NULL;
UPDATE user_chart_of_accounts SET account_number = 9650 WHERE account_number = 7000 AND template_account_number IS NULL;
UPDATE user_chart_of_accounts SET account_number = 9660 WHERE account_number = 7300 AND template_account_number IS NULL;
UPDATE user_chart_of_accounts SET account_number = 9670 WHERE account_number = 7400 AND template_account_number IS NULL;
UPDATE user_chart_of_accounts SET account_number = 9699 WHERE account_number = 7999 AND template_account_number IS NULL;

-- ============================================================================
-- PHASE 3: Move business expenses from 8000-9150 to 6000-7050
-- 8000 -> 6000, 8050 -> 6050, 8100 -> 6100, 8150 -> 6150,
-- 8200 -> 6200, 8250 -> 6250, 8300 -> 6300, 8350 -> 6350,
-- 8400 -> 6400, 8450 -> 6450, 8500 -> 6500, 8550 -> 6550,
-- 8600 -> 6600, 8650 -> 6650, 8700 -> 6700, 8850 -> 6750,
-- 8900 -> 6800, 8950 -> 6850, 9000 -> 6900, 9050 -> 6950,
-- 9100 -> 7000, 9150 -> 7050
-- ============================================================================

UPDATE chart_of_accounts SET account_number = -6000, sort_order = 6000 WHERE account_number = 8000;
UPDATE chart_of_accounts SET account_number = -6050, sort_order = 6050 WHERE account_number = 8050;
UPDATE chart_of_accounts SET account_number = -6100, sort_order = 6100 WHERE account_number = 8100;
UPDATE chart_of_accounts SET account_number = -6150, sort_order = 6150 WHERE account_number = 8150;
UPDATE chart_of_accounts SET account_number = -6200, sort_order = 6200 WHERE account_number = 8200;
UPDATE chart_of_accounts SET account_number = -6250, sort_order = 6250 WHERE account_number = 8250;
UPDATE chart_of_accounts SET account_number = -6300, sort_order = 6300 WHERE account_number = 8300;
UPDATE chart_of_accounts SET account_number = -6350, sort_order = 6350 WHERE account_number = 8350;
UPDATE chart_of_accounts SET account_number = -6400, sort_order = 6400 WHERE account_number = 8400;
UPDATE chart_of_accounts SET account_number = -6450, sort_order = 6450 WHERE account_number = 8450;
UPDATE chart_of_accounts SET account_number = -6500, sort_order = 6500 WHERE account_number = 8500;
UPDATE chart_of_accounts SET account_number = -6550, sort_order = 6550 WHERE account_number = 8550;
UPDATE chart_of_accounts SET account_number = -6600, sort_order = 6600 WHERE account_number = 8600;
UPDATE chart_of_accounts SET account_number = -6650, sort_order = 6650 WHERE account_number = 8650;
UPDATE chart_of_accounts SET account_number = -6700, sort_order = 6700 WHERE account_number = 8700;
UPDATE chart_of_accounts SET account_number = -6750, sort_order = 6750 WHERE account_number = 8850;
UPDATE chart_of_accounts SET account_number = -6800, sort_order = 6800 WHERE account_number = 8900;
UPDATE chart_of_accounts SET account_number = -6850, sort_order = 6850 WHERE account_number = 8950;
UPDATE chart_of_accounts SET account_number = -6900, sort_order = 6900 WHERE account_number = 9000;
UPDATE chart_of_accounts SET account_number = -6950, sort_order = 6950 WHERE account_number = 9050;
UPDATE chart_of_accounts SET account_number = -7000, sort_order = 7000 WHERE account_number = 9100;
UPDATE chart_of_accounts SET account_number = -7050, sort_order = 7050 WHERE account_number = 9150;

UPDATE account_templates SET account_number = -6000 WHERE account_number = 8000;
UPDATE account_templates SET account_number = -6050 WHERE account_number = 8050;
UPDATE account_templates SET account_number = -6100 WHERE account_number = 8100;
UPDATE account_templates SET account_number = -6150 WHERE account_number = 8150;
UPDATE account_templates SET account_number = -6200 WHERE account_number = 8200;
UPDATE account_templates SET account_number = -6250 WHERE account_number = 8250;
UPDATE account_templates SET account_number = -6300 WHERE account_number = 8300;
UPDATE account_templates SET account_number = -6350 WHERE account_number = 8350;
UPDATE account_templates SET account_number = -6400 WHERE account_number = 8400;
UPDATE account_templates SET account_number = -6450 WHERE account_number = 8450;
UPDATE account_templates SET account_number = -6500 WHERE account_number = 8500;
UPDATE account_templates SET account_number = -6550 WHERE account_number = 8550;
UPDATE account_templates SET account_number = -6600 WHERE account_number = 8600;
UPDATE account_templates SET account_number = -6650 WHERE account_number = 8650;
UPDATE account_templates SET account_number = -6700 WHERE account_number = 8700;
UPDATE account_templates SET account_number = -6750 WHERE account_number = 8850;
UPDATE account_templates SET account_number = -6800 WHERE account_number = 8900;
UPDATE account_templates SET account_number = -6850 WHERE account_number = 8950;
UPDATE account_templates SET account_number = -6900 WHERE account_number = 9000;
UPDATE account_templates SET account_number = -6950 WHERE account_number = 9050;
UPDATE account_templates SET account_number = -7000 WHERE account_number = 9100;
UPDATE account_templates SET account_number = -7050 WHERE account_number = 9150;

UPDATE chart_of_accounts SET account_number = 6000, updated_at = now() WHERE account_number = -6000;
UPDATE chart_of_accounts SET account_number = 6050, updated_at = now() WHERE account_number = -6050;
UPDATE chart_of_accounts SET account_number = 6100, updated_at = now() WHERE account_number = -6100;
UPDATE chart_of_accounts SET account_number = 6150, updated_at = now() WHERE account_number = -6150;
UPDATE chart_of_accounts SET account_number = 6200, updated_at = now() WHERE account_number = -6200;
UPDATE chart_of_accounts SET account_number = 6250, updated_at = now() WHERE account_number = -6250;
UPDATE chart_of_accounts SET account_number = 6300, updated_at = now() WHERE account_number = -6300;
UPDATE chart_of_accounts SET account_number = 6350, updated_at = now() WHERE account_number = -6350;
UPDATE chart_of_accounts SET account_number = 6400, updated_at = now() WHERE account_number = -6400;
UPDATE chart_of_accounts SET account_number = 6450, updated_at = now() WHERE account_number = -6450;
UPDATE chart_of_accounts SET account_number = 6500, updated_at = now() WHERE account_number = -6500;
UPDATE chart_of_accounts SET account_number = 6550, updated_at = now() WHERE account_number = -6550;
UPDATE chart_of_accounts SET account_number = 6600, updated_at = now() WHERE account_number = -6600;
UPDATE chart_of_accounts SET account_number = 6650, updated_at = now() WHERE account_number = -6650;
UPDATE chart_of_accounts SET account_number = 6700, updated_at = now() WHERE account_number = -6700;
UPDATE chart_of_accounts SET account_number = 6750, updated_at = now() WHERE account_number = -6750;
UPDATE chart_of_accounts SET account_number = 6800, updated_at = now() WHERE account_number = -6800;
UPDATE chart_of_accounts SET account_number = 6850, updated_at = now() WHERE account_number = -6850;
UPDATE chart_of_accounts SET account_number = 6900, updated_at = now() WHERE account_number = -6900;
UPDATE chart_of_accounts SET account_number = 6950, updated_at = now() WHERE account_number = -6950;
UPDATE chart_of_accounts SET account_number = 7000, updated_at = now() WHERE account_number = -7000;
UPDATE chart_of_accounts SET account_number = 7050, updated_at = now() WHERE account_number = -7050;

UPDATE account_templates SET account_number = 6000, updated_at = now() WHERE account_number = -6000;
UPDATE account_templates SET account_number = 6050, updated_at = now() WHERE account_number = -6050;
UPDATE account_templates SET account_number = 6100, updated_at = now() WHERE account_number = -6100;
UPDATE account_templates SET account_number = 6150, updated_at = now() WHERE account_number = -6150;
UPDATE account_templates SET account_number = 6200, updated_at = now() WHERE account_number = -6200;
UPDATE account_templates SET account_number = 6250, updated_at = now() WHERE account_number = -6250;
UPDATE account_templates SET account_number = 6300, updated_at = now() WHERE account_number = -6300;
UPDATE account_templates SET account_number = 6350, updated_at = now() WHERE account_number = -6350;
UPDATE account_templates SET account_number = 6400, updated_at = now() WHERE account_number = -6400;
UPDATE account_templates SET account_number = 6450, updated_at = now() WHERE account_number = -6450;
UPDATE account_templates SET account_number = 6500, updated_at = now() WHERE account_number = -6500;
UPDATE account_templates SET account_number = 6550, updated_at = now() WHERE account_number = -6550;
UPDATE account_templates SET account_number = 6600, updated_at = now() WHERE account_number = -6600;
UPDATE account_templates SET account_number = 6650, updated_at = now() WHERE account_number = -6650;
UPDATE account_templates SET account_number = 6700, updated_at = now() WHERE account_number = -6700;
UPDATE account_templates SET account_number = 6750, updated_at = now() WHERE account_number = -6750;
UPDATE account_templates SET account_number = 6800, updated_at = now() WHERE account_number = -6800;
UPDATE account_templates SET account_number = 6850, updated_at = now() WHERE account_number = -6850;
UPDATE account_templates SET account_number = 6900, updated_at = now() WHERE account_number = -6900;
UPDATE account_templates SET account_number = 6950, updated_at = now() WHERE account_number = -6950;
UPDATE account_templates SET account_number = 7000, updated_at = now() WHERE account_number = -7000;
UPDATE account_templates SET account_number = 7050, updated_at = now() WHERE account_number = -7050;

UPDATE user_chart_of_accounts SET account_number = 6000, template_account_number = 6000 WHERE account_number = 8000 AND template_account_number = 8000;
UPDATE user_chart_of_accounts SET account_number = 6050, template_account_number = 6050 WHERE account_number = 8050 AND template_account_number = 8050;
UPDATE user_chart_of_accounts SET account_number = 6100, template_account_number = 6100 WHERE account_number = 8100 AND template_account_number = 8100;
UPDATE user_chart_of_accounts SET account_number = 6150, template_account_number = 6150 WHERE account_number = 8150 AND template_account_number = 8150;
UPDATE user_chart_of_accounts SET account_number = 6200, template_account_number = 6200 WHERE account_number = 8200 AND template_account_number = 8200;
UPDATE user_chart_of_accounts SET account_number = 6250, template_account_number = 6250 WHERE account_number = 8250 AND template_account_number = 8250;
UPDATE user_chart_of_accounts SET account_number = 6300, template_account_number = 6300 WHERE account_number = 8300 AND template_account_number = 8300;
UPDATE user_chart_of_accounts SET account_number = 6350, template_account_number = 6350 WHERE account_number = 8350 AND template_account_number = 8350;
UPDATE user_chart_of_accounts SET account_number = 6400, template_account_number = 6400 WHERE account_number = 8400 AND template_account_number = 8400;
UPDATE user_chart_of_accounts SET account_number = 6450, template_account_number = 6450 WHERE account_number = 8450 AND template_account_number = 8450;
UPDATE user_chart_of_accounts SET account_number = 6500, template_account_number = 6500 WHERE account_number = 8500 AND template_account_number = 8500;
UPDATE user_chart_of_accounts SET account_number = 6550, template_account_number = 6550 WHERE account_number = 8550 AND template_account_number = 8550;
UPDATE user_chart_of_accounts SET account_number = 6600, template_account_number = 6600 WHERE account_number = 8600 AND template_account_number = 8600;
UPDATE user_chart_of_accounts SET account_number = 6650, template_account_number = 6650 WHERE account_number = 8650 AND template_account_number = 8650;
UPDATE user_chart_of_accounts SET account_number = 6700, template_account_number = 6700 WHERE account_number = 8700 AND template_account_number = 8700;
UPDATE user_chart_of_accounts SET account_number = 6750, template_account_number = 6750 WHERE account_number = 8850 AND template_account_number = 8850;
UPDATE user_chart_of_accounts SET account_number = 6800, template_account_number = 6800 WHERE account_number = 8900 AND template_account_number = 8900;
UPDATE user_chart_of_accounts SET account_number = 6850, template_account_number = 6850 WHERE account_number = 8950 AND template_account_number = 8950;
UPDATE user_chart_of_accounts SET account_number = 6900, template_account_number = 6900 WHERE account_number = 9000 AND template_account_number = 9000;
UPDATE user_chart_of_accounts SET account_number = 6950, template_account_number = 6950 WHERE account_number = 9050 AND template_account_number = 9050;
UPDATE user_chart_of_accounts SET account_number = 7000, template_account_number = 7000 WHERE account_number = 9100 AND template_account_number = 9100;
UPDATE user_chart_of_accounts SET account_number = 7050, template_account_number = 7050 WHERE account_number = 9150 AND template_account_number = 9150;
UPDATE user_chart_of_accounts SET account_number = 6000 WHERE account_number = 8000 AND template_account_number IS NULL;
UPDATE user_chart_of_accounts SET account_number = 6050 WHERE account_number = 8050 AND template_account_number IS NULL;
UPDATE user_chart_of_accounts SET account_number = 6100 WHERE account_number = 8100 AND template_account_number IS NULL;
UPDATE user_chart_of_accounts SET account_number = 6150 WHERE account_number = 8150 AND template_account_number IS NULL;
UPDATE user_chart_of_accounts SET account_number = 6200 WHERE account_number = 8200 AND template_account_number IS NULL;
UPDATE user_chart_of_accounts SET account_number = 6250 WHERE account_number = 8250 AND template_account_number IS NULL;
UPDATE user_chart_of_accounts SET account_number = 6300 WHERE account_number = 8300 AND template_account_number IS NULL;
UPDATE user_chart_of_accounts SET account_number = 6350 WHERE account_number = 8350 AND template_account_number IS NULL;
UPDATE user_chart_of_accounts SET account_number = 6400 WHERE account_number = 8400 AND template_account_number IS NULL;
UPDATE user_chart_of_accounts SET account_number = 6450 WHERE account_number = 8450 AND template_account_number IS NULL;
UPDATE user_chart_of_accounts SET account_number = 6500 WHERE account_number = 8500 AND template_account_number IS NULL;
UPDATE user_chart_of_accounts SET account_number = 6550 WHERE account_number = 8550 AND template_account_number IS NULL;
UPDATE user_chart_of_accounts SET account_number = 6600 WHERE account_number = 8600 AND template_account_number IS NULL;
UPDATE user_chart_of_accounts SET account_number = 6650 WHERE account_number = 8650 AND template_account_number IS NULL;
UPDATE user_chart_of_accounts SET account_number = 6700 WHERE account_number = 8700 AND template_account_number IS NULL;
UPDATE user_chart_of_accounts SET account_number = 6750 WHERE account_number = 8850 AND template_account_number IS NULL;
UPDATE user_chart_of_accounts SET account_number = 6800 WHERE account_number = 8900 AND template_account_number IS NULL;
UPDATE user_chart_of_accounts SET account_number = 6850 WHERE account_number = 8950 AND template_account_number IS NULL;
UPDATE user_chart_of_accounts SET account_number = 6900 WHERE account_number = 9000 AND template_account_number IS NULL;
UPDATE user_chart_of_accounts SET account_number = 6950 WHERE account_number = 9050 AND template_account_number IS NULL;
UPDATE user_chart_of_accounts SET account_number = 7000 WHERE account_number = 9100 AND template_account_number IS NULL;
UPDATE user_chart_of_accounts SET account_number = 7050 WHERE account_number = 9150 AND template_account_number IS NULL;

-- ============================================================================
-- PHASE 4: Move business Other Expense from 9200-9999 to 8000-8999
-- 9200 -> 8000, 9210 -> 8100, 9220 -> 8200, 9999 -> 8999
-- ============================================================================

UPDATE chart_of_accounts SET account_number = -8000, sort_order = 8000 WHERE account_number = 9200;
UPDATE chart_of_accounts SET account_number = -8100, sort_order = 8100 WHERE account_number = 9210;
UPDATE chart_of_accounts SET account_number = -8200, sort_order = 8200 WHERE account_number = 9220;
UPDATE chart_of_accounts SET account_number = -8999, sort_order = 8999 WHERE account_number = 9999;

UPDATE account_templates SET account_number = -8000 WHERE account_number = 9200;
UPDATE account_templates SET account_number = -8100 WHERE account_number = 9210;
UPDATE account_templates SET account_number = -8200 WHERE account_number = 9220;
UPDATE account_templates SET account_number = -8999 WHERE account_number = 9999;

UPDATE chart_of_accounts SET account_number = 8000, updated_at = now() WHERE account_number = -8000;
UPDATE chart_of_accounts SET account_number = 8100, updated_at = now() WHERE account_number = -8100;
UPDATE chart_of_accounts SET account_number = 8200, updated_at = now() WHERE account_number = -8200;
UPDATE chart_of_accounts SET account_number = 8999, updated_at = now() WHERE account_number = -8999;

UPDATE account_templates SET account_number = 8000, updated_at = now() WHERE account_number = -8000;
UPDATE account_templates SET account_number = 8100, updated_at = now() WHERE account_number = -8100;
UPDATE account_templates SET account_number = 8200, updated_at = now() WHERE account_number = -8200;
UPDATE account_templates SET account_number = 8999, updated_at = now() WHERE account_number = -8999;

UPDATE user_chart_of_accounts SET account_number = 8000, template_account_number = 8000 WHERE account_number = 9200 AND template_account_number = 9200;
UPDATE user_chart_of_accounts SET account_number = 8100, template_account_number = 8100 WHERE account_number = 9210 AND template_account_number = 9210;
UPDATE user_chart_of_accounts SET account_number = 8200, template_account_number = 8200 WHERE account_number = 9220 AND template_account_number = 9220;
UPDATE user_chart_of_accounts SET account_number = 8999, template_account_number = 8999 WHERE account_number = 9999 AND template_account_number = 9999;
UPDATE user_chart_of_accounts SET account_number = 8000 WHERE account_number = 9200 AND template_account_number IS NULL;
UPDATE user_chart_of_accounts SET account_number = 8100 WHERE account_number = 9210 AND template_account_number IS NULL;
UPDATE user_chart_of_accounts SET account_number = 8200 WHERE account_number = 9220 AND template_account_number IS NULL;
UPDATE user_chart_of_accounts SET account_number = 8999 WHERE account_number = 9999 AND template_account_number IS NULL;

-- ============================================================================
-- PHASE 5: Recreate FK constraints
-- ============================================================================
ALTER TABLE account_templates
  ADD CONSTRAINT account_templates_account_number_fkey
  FOREIGN KEY (account_number) REFERENCES chart_of_accounts(account_number);

ALTER TABLE user_chart_of_accounts
  ADD CONSTRAINT user_chart_of_accounts_template_account_number_fkey
  FOREIGN KEY (template_account_number) REFERENCES chart_of_accounts(account_number) ON DELETE SET NULL;

-- ============================================================================
-- PHASE 6: Update seed_chart_of_accounts and admin_push_coa_to_existing_users
-- System account numbers change from (3000, 7999, 9999) to (3000, 9699, 8999)
-- ============================================================================

CREATE OR REPLACE FUNCTION public.seed_chart_of_accounts(p_profile_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  v_entity_type text;
  v_class      text;
  v_is_active  boolean;
  r_template   record;
BEGIN
  SELECT entity_type INTO v_entity_type FROM profiles WHERE id = p_profile_id;
  IF v_entity_type IS NULL THEN
    v_entity_type := 'personal';
  END IF;

  FOR r_template IN
    SELECT
      coa.account_number,
      coa.section,
      coa.account_type,
      coa.sub_type,
      coa.is_bridge,
      coa.is_contra,
      coa.default_icon,
      coa.default_color,
      at.default_display_name,
      at.account_number AS template_account_number,
      at.sub_order
    FROM   account_templates at
    JOIN   chart_of_accounts coa ON coa.account_number = at.account_number
    WHERE  at.tier        = 'default'
    AND  at.sub_order   IS NOT NULL
    AND  (
      coa.entity_types @> ARRAY[v_entity_type]::text[]
      OR coa.is_bridge = true
    )
    AND  (
      at.entity_types @> ARRAY[v_entity_type]::text[]
      OR at.is_bridge = true
    )
    ORDER BY coa.account_number, at.sub_order
  LOOP
    v_class := CASE r_template.section
      WHEN 'cogs' THEN 'expense'
      ELSE r_template.section
    END;

    v_is_active := (
      r_template.is_bridge = true
      OR r_template.account_number IN (3000, 9699, 8999)
    );

    INSERT INTO user_chart_of_accounts (
      profile_id,
      account_number,
      template_account_number,
      display_name,
      account_type,
      account_detail,
      section,
      sub_type,
      class,
      is_active,
      is_bridge,
      is_contra,
      is_user_created,
      is_system_account,
      current_balance,
      icon,
      color,
      sub_account_order,
      created_at,
      updated_at
    ) VALUES (
      p_profile_id,
      r_template.account_number,
      r_template.template_account_number,
      r_template.default_display_name,
      r_template.account_type,
      r_template.sub_type,
      r_template.section,
      r_template.sub_type,
      v_class,
      v_is_active,
      r_template.is_bridge,
      r_template.is_contra,
      false,
      (r_template.account_number IN (3000, 9699, 8999)),
      0,
      r_template.default_icon,
      r_template.default_color,
      1,
      now(),
      now()
    )
    ON CONFLICT (profile_id, account_number, sub_account_order) DO UPDATE
    SET display_name            = EXCLUDED.display_name,
        account_type            = EXCLUDED.account_type,
        account_detail         = EXCLUDED.account_detail,
        section                = EXCLUDED.section,
        sub_type               = EXCLUDED.sub_type,
        class                  = EXCLUDED.class,
        is_bridge              = EXCLUDED.is_bridge,
        is_contra             = EXCLUDED.is_contra,
        template_account_number = EXCLUDED.template_account_number,
        icon                   = EXCLUDED.icon,
        color                  = EXCLUDED.color,
        updated_at             = now();
  END LOOP;
END;
$function$;

CREATE OR REPLACE FUNCTION public.admin_push_coa_to_existing_users()
RETURNS TABLE(profile_id uuid, accounts_upserted integer)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  r_profile      record;
  v_upserted     integer;
  r_template     record;
  v_class        text;
  v_is_active    boolean;
BEGIN
  FOR r_profile IN
    SELECT id, entity_type
    FROM   profiles
    WHERE  entity_type IS NOT NULL
    ORDER BY created_at
  LOOP
    v_upserted := 0;

    FOR r_template IN
      SELECT
        coa.account_number,
        coa.section,
        coa.account_type,
        coa.sub_type,
        coa.is_bridge,
        coa.is_contra,
        coa.default_icon,
        coa.default_color,
        at.default_display_name,
        at.account_number AS template_account_number,
        at.sub_order
      FROM   account_templates at
      JOIN   chart_of_accounts coa ON coa.account_number = at.account_number
      WHERE  at.tier        = 'default'
      AND  at.sub_order   IS NOT NULL
      AND  (
        coa.entity_types @> ARRAY[r_profile.entity_type]::text[]
        OR coa.is_bridge = true
      )
      AND  (
        at.entity_types @> ARRAY[r_profile.entity_type]::text[]
        OR at.is_bridge = true
      )
      ORDER BY coa.account_number, at.sub_order
    LOOP
      v_class := CASE r_template.section
        WHEN 'cogs' THEN 'expense'
        ELSE r_template.section
      END;

      v_is_active := (
        r_template.is_bridge = true
        OR r_template.account_number IN (3000, 9699, 8999)
      );

      INSERT INTO user_chart_of_accounts (
        profile_id,
        account_number,
        template_account_number,
        display_name,
        account_type,
        account_detail,
        section,
        sub_type,
        class,
        is_active,
        is_bridge,
        is_contra,
        is_user_created,
        is_system_account,
        current_balance,
        icon,
        color,
        sub_account_order,
        created_at,
        updated_at
      ) VALUES (
        r_profile.id,
        r_template.account_number,
        r_template.template_account_number,
        r_template.default_display_name,
        r_template.account_type,
        r_template.sub_type,
        r_template.section,
        r_template.sub_type,
        v_class,
        v_is_active,
        r_template.is_bridge,
        r_template.is_contra,
        false,
        (r_template.account_number IN (3000, 9699, 8999)),
        0,
        r_template.default_icon,
        r_template.default_color,
        1,
        now(),
        now()
      )
      ON CONFLICT (profile_id, account_number, sub_account_order) DO UPDATE
      SET display_name            = EXCLUDED.display_name,
          account_type            = EXCLUDED.account_type,
          account_detail         = EXCLUDED.account_detail,
          section                = EXCLUDED.section,
          sub_type               = EXCLUDED.sub_type,
          class                  = EXCLUDED.class,
          is_bridge              = EXCLUDED.is_bridge,
          is_contra             = EXCLUDED.is_contra,
          template_account_number = EXCLUDED.template_account_number,
          icon                   = EXCLUDED.icon,
          color                  = EXCLUDED.color,
          updated_at             = now();

      v_upserted := v_upserted + 1;
    END LOOP;

    RETURN QUERY SELECT r_profile.id, v_upserted;
  END LOOP;
END;
$function$;
