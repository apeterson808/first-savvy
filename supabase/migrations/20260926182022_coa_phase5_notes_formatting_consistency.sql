-- Phase 5: Notes, formatting, consistency
-- System tables only. Never modify real user records.

-- ============================================================
-- 5.1 Fix stale note references
-- ============================================================

-- 5100: 8900 -> 6800 (root + template)
UPDATE chart_of_accounts SET notes = 'Payment processing fees tied directly to a specific sale. Distinct from OPEX bank fees (6800).', updated_at = now() WHERE account_number = 5100;
UPDATE account_templates SET notes = null, updated_at = now() WHERE account_number = 5100 AND sub_order = 1;

-- 5350: 8450 -> 6450 (root + template)
UPDATE chart_of_accounts SET notes = 'Project subcontractors whose cost is directly tied to revenue delivery. Distinct from OPEX contractors (6450).', updated_at = now() WHERE account_number = 5350;
UPDATE account_templates SET notes = null, updated_at = now() WHERE account_number = 5350 AND sub_order = 1;

-- 6200: personal utilities 6100 -> 9900 (root note only)
UPDATE chart_of_accounts SET notes = 'Root category — ROLLUP ONLY. Electric, gas, water, and internet for the business location. Personal utilities post to 9900.', updated_at = now() WHERE account_number = 6200;

-- 6300: personal entertainment 7000 -> 9950 (root note only)
UPDATE chart_of_accounts SET notes = 'Root category — ROLLUP ONLY. Business meals and entertainment. Client meals 50% deductible; client entertainment 0% deductible; employer on-premises meals 0% deductible (OBBBA 2026). Personal entertainment posts to 9950.', updated_at = now() WHERE account_number = 6300;

-- 6350: personal insurance 6400 -> 9930/9940 (root note only)
UPDATE chart_of_accounts SET notes = 'Root category — ROLLUP ONLY. General liability, E&O, workers comp, business property, and cyber liability insurance. Personal insurance posts to 9930/9940.', updated_at = now() WHERE account_number = 6350;

-- 6500: personal travel 6900 -> 9950 (root note only)
UPDATE chart_of_accounts SET notes = 'Root category — ROLLUP ONLY. Airfare, hotels, and rental cars for business travel. Document business purpose for each trip. Personal travel posts to 9950.', updated_at = now() WHERE account_number = 6500;

-- 6550: personal vehicle 6300 -> 9920 (root note only)
UPDATE chart_of_accounts SET notes = 'Root category — ROLLUP ONLY. Business vehicle: fuel, insurance, maintenance, and lease. Track actual vs. standard mileage. Personal vehicle posts to 9920.', updated_at = now() WHERE account_number = 6550;

-- 6650: personal education 6700 -> 9940 (root note only)
UPDATE chart_of_accounts SET notes = 'Root category — ROLLUP ONLY. Employee training, professional development, certifications, and business courses. Personal education posts to 9940.', updated_at = now() WHERE account_number = 6650;

-- 9920: 8550 -> 6550 (root note only)
UPDATE chart_of_accounts SET notes = 'Root category — ROLLUP ONLY. Personal transportation. Sub-accounts: Gas & Fuel; Auto Insurance; Auto Loan Payment; Auto Maintenance; Registration & DMV; Rideshare; Public Transit; Parking; Tolls; Bike & Scooter. Business vehicle expenses post to 6550.', updated_at = now() WHERE account_number = 9920;

-- 9950: 8300/8500 -> 6300/6500 (root note only)
UPDATE chart_of_accounts SET notes = 'Root category — ROLLUP ONLY. Personal entertainment and travel. Sub-accounts: Entertainment; Events & Concerts; Streaming; Subscriptions; Travel; Hotels; Hobbies; Recreation; Gaming; Books; Digital Media; Outdoor & Camping. Business meals & entertainment post to 6300; business travel posts to 6500.', updated_at = now() WHERE account_number = 9950;

-- 6400: 8450 -> 6450 (root note only)
UPDATE chart_of_accounts SET notes = 'Root category — ROLLUP ONLY. W-2 wages and employer payroll taxes. Distinct from owner draws (3800) and contractors (6450).', updated_at = now() WHERE account_number = 6400;

-- 7920: remove "and business" (root note only)
UPDATE chart_of_accounts SET notes = 'Residential, commercial, and short-term rental income.', updated_at = now() WHERE account_number = 7920;

-- ============================================================
-- 5.2 9999.1: icon HelpCircle, color #9ca3af
-- ============================================================
UPDATE account_templates SET default_icon = 'HelpCircle', default_color = '#9ca3af', updated_at = now()
WHERE account_number = 9999 AND sub_order = 1;

-- ============================================================
-- 5.3 7970 note
-- ============================================================
UPDATE chart_of_accounts SET notes = 'Income that doesn''t fit another category, such as prizes, jury duty pay, or one-time payments.', updated_at = now()
WHERE account_number = 7970;

UPDATE account_templates SET notes = 'Income that doesn''t fit another category, such as prizes, jury duty pay, or one-time payments.', updated_at = now()
WHERE account_number = 7970 AND sub_order = 1;

-- ============================================================
-- 5.4 4800 account_type: 'Income' (stays contra). 1500.2 icon: Gem
-- ============================================================
UPDATE chart_of_accounts SET account_type = 'Income', updated_at = now()
WHERE account_number = 4800;

UPDATE account_templates SET default_icon = 'Gem', updated_at = now()
WHERE account_number = 1500 AND sub_order = 2;

-- ============================================================
-- 5.5 Remove em dashes from 6300.1 to 6300.4 display names (use colons or parentheses)
-- ============================================================
UPDATE account_templates SET default_display_name = 'Business Meals: Client (50% deductible)', updated_at = now()
WHERE account_number = 6300 AND sub_order = 1;

UPDATE account_templates SET default_display_name = 'Client Entertainment (0% deductible)', updated_at = now()
WHERE account_number = 6300 AND sub_order = 2;

UPDATE account_templates SET default_display_name = 'Company Events & Parties (100% deductible)', updated_at = now()
WHERE account_number = 6300 AND sub_order = 3;

UPDATE account_templates SET default_display_name = 'Employer Meals: On-Premises (0% deductible 2026)', updated_at = now()
WHERE account_number = 6300 AND sub_order = 4;

-- ============================================================
-- 5.6 Remove hardcoded rates, limits, and years from display names and notes
-- ============================================================

-- 6550 root note: remove mileage rate
UPDATE chart_of_accounts SET notes = 'Root category — ROLLUP ONLY. Business vehicle: fuel, insurance, maintenance, and lease. Track actual vs. standard mileage. Personal vehicle posts to 9920.', updated_at = now()
WHERE account_number = 6550;

-- 6550.1 template note: remove mileage rate
UPDATE account_templates SET notes = 'Business vehicle expenses. Track actual vs. standard mileage.', updated_at = now()
WHERE account_number = 6550 AND sub_order = 1;

-- 6300.1 display name: remove "50% deductible" from name (keep in note)
-- Already handled in 5.5 — display name is "Business Meals: Client (50% deductible)"
-- The plan says remove hardcoded rates from display names. Let's remove the deductible % from names.
UPDATE account_templates SET default_display_name = 'Business Meals: Client', updated_at = now()
WHERE account_number = 6300 AND sub_order = 1;

UPDATE account_templates SET default_display_name = 'Client Entertainment', updated_at = now()
WHERE account_number = 6300 AND sub_order = 2;

UPDATE account_templates SET default_display_name = 'Company Events & Parties', updated_at = now()
WHERE account_number = 6300 AND sub_order = 3;

UPDATE account_templates SET default_display_name = 'Employer Meals: On-Premises', updated_at = now()
WHERE account_number = 6300 AND sub_order = 4;

-- 6300.4 note: remove "Previously 50%" year reference
-- Will be set in 5.8 below

-- 8000 root: remove Section 179 limit from display name if present
-- Check: 8000 display_name is "Depreciation" — no hardcoded limit. No change needed.

-- ============================================================
-- 5.7 6450 note
-- ============================================================
UPDATE account_templates SET notes = '1099-NEC required for payments of $2,000 or more in 2026 and later (previously $600).', updated_at = now()
WHERE account_number = 6450 AND sub_order = 1;

-- ============================================================
-- 5.8 6300.4 note
-- ============================================================
UPDATE account_templates SET notes = 'Nondeductible starting 2026 under TCJA Section 274(o). OBBBA added narrow exceptions only.', updated_at = now()
WHERE account_number = 6300 AND sub_order = 4;
