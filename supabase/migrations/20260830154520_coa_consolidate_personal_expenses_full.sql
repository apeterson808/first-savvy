/*
# Consolidate personal expenses: 12 roots → 8 roots with thorough sub-accounts

## Summary
Reduces the personal expense root categories from 12 to 8 by merging
related categories together, then rebuilds each surviving root with a
comprehensive sub-account library. Since there are no existing users,
the consolidated roots and their templates are hard-deleted (not
deactivated) to keep the schema clean.

## Roots being DELETED (hard delete)
1. 6100 — Utilities & Bills  → merged into 6000 (Housing & Utilities)
2. 6400 — Insurance          → already inactive, now hard-deleted
3. 6700 — Education           → merged into 6600 (Family & Lifestyle)
4. 6800 — Shopping            → merged into 6600 (Family & Lifestyle)
5. 6900 — Travel               → merged into 7000 (Entertainment & Travel)
6. 7100 — Pets                → already inactive, now hard-deleted
7. 7200 — Personal Care       → already inactive, now hard-deleted

## Surviving roots (8)
1. 6000 — Housing & Utilities
2. 6200 — Food & Drink
3. 6300 — Transportation
4. 6500 — Health & Wellness
5. 6600 — Family & Lifestyle
6. 7000 — Entertainment & Travel
7. 7300 — Giving
8. 7400 — Personal Taxes

## Changes per surviving root

### 6000 — Housing & Utilities (renamed from "Housing")
Sub-accounts (7):
  1. Rent / Mortgage
  2. Property Tax
  3. Homeowners / Renters Insurance
  4. Home Maintenance & HOA
  5. Home Improvement
  6. Electric / Gas / Water
  7. Phone & Internet

### 6200 — Food & Drink (unchanged name)
Sub-accounts (6):
  1. Groceries
  2. Dining Out
  3. Fast Food
  4. Coffee & Drinks
  5. Alcohol
  6. Meal Delivery

### 6300 — Transportation (unchanged name)
Sub-accounts (7):
  1. Gas & Fuel
  2. Auto Insurance
  3. Car Payment
  4. Maintenance & Registration
  5. Rideshare & Transit
  6. Parking
  7. Tolls

### 6500 — Health & Wellness (renamed from "Health")
Sub-accounts (6):
  1. Health Insurance
  2. Medical & Doctor
  3. Dental & Vision
  4. Pharmacy
  5. Therapy & Mental Health
  6. Fitness & Gym

### 6600 — Family & Lifestyle (renamed from "Family")
Sub-accounts (7):
  1. Kids & Childcare
  2. Education & School
  3. Pet Care
  4. Personal Care & Wellness
  5. Clothing & Apparel
  6. Electronics
  7. Home Goods

### 7000 — Entertainment & Travel (renamed from "Entertainment")
Sub-accounts (6):
  1. Entertainment
  2. Streaming & Subscriptions
  3. Travel & Hotels
  4. Hobbies & Recreation
  5. Gaming
  6. Books & Media

### 7300 — Giving (unchanged name)
Sub-accounts (3):
  1. Gifts
  2. Charitable Donations
  3. Religious Giving

### 7400 — Personal Taxes (unchanged name)
Sub-accounts (1):
  1. Income Taxes

## Security
- No RLS policy changes.

## Notes
- No user_chart_of_accounts rows reference any of the deleted accounts.
- No stored functions reference the deleted account numbers.
- The setup_sample_data function only activates accounts 3000, 1100, 2000 — unaffected.
- Old templates under deleted roots are removed; new templates use ON CONFLICT DO NOTHING for idempotency.
*/

-- =====================================================================
-- STEP 1: Delete templates for all consolidated/deleted roots
-- =====================================================================
DELETE FROM account_templates
WHERE account_number IN (6100, 6400, 6700, 6800, 6900, 7100, 7200);

-- =====================================================================
-- STEP 2: Delete the consolidated root accounts from chart_of_accounts
-- =====================================================================
DELETE FROM chart_of_accounts
WHERE account_number IN (6100, 6400, 6700, 6800, 6900, 7100, 7200);

-- =====================================================================
-- STEP 3: Delete existing templates for surviving roots (we'll re-seed)
-- =====================================================================
DELETE FROM account_templates
WHERE account_number IN (6000, 6200, 6300, 6500, 6600, 7000, 7300, 7400);

-- =====================================================================
-- STEP 4: Update surviving root account names and notes
-- =====================================================================

UPDATE chart_of_accounts
SET default_display_name = 'Housing & Utilities',
    sub_type = 'Housing & Utilities',
    notes = 'Root category — ROLLUP ONLY, no transactions post here. Sub-accounts: Rent / Mortgage; Property Tax; Homeowners / Renters Insurance; Home Maintenance & HOA; Home Improvement; Electric / Gas / Water; Phone & Internet.'
WHERE account_number = 6000;

UPDATE chart_of_accounts
SET notes = 'Root category — ROLLUP ONLY. Sub-accounts: Groceries; Dining Out; Fast Food; Coffee & Drinks; Alcohol; Meal Delivery.'
WHERE account_number = 6200;

UPDATE chart_of_accounts
SET notes = 'Root category — ROLLUP ONLY. Personal transportation. Sub-accounts: Gas & Fuel; Auto Insurance; Car Payment; Maintenance & Registration; Rideshare & Transit; Parking; Tolls. Business vehicle expenses post to 8550.'
WHERE account_number = 6300;

UPDATE chart_of_accounts
SET default_display_name = 'Health & Wellness',
    sub_type = 'Health & Wellness',
    notes = 'Root category — ROLLUP ONLY. Sub-accounts: Health Insurance; Medical & Doctor; Dental & Vision; Pharmacy; Therapy & Mental Health; Fitness & Gym.'
WHERE account_number = 6500;

UPDATE chart_of_accounts
SET default_display_name = 'Family & Lifestyle',
    sub_type = 'Family & Lifestyle',
    notes = 'Root category — ROLLUP ONLY. Sub-accounts: Kids & Childcare; Education & School; Pet Care; Personal Care & Wellness; Clothing & Apparel; Electronics; Home Goods.'
WHERE account_number = 6600;

UPDATE chart_of_accounts
SET default_display_name = 'Entertainment & Travel',
    sub_type = 'Entertainment & Travel',
    notes = 'Root category — ROLLUP ONLY. Personal entertainment and travel. Sub-accounts: Entertainment; Streaming & Subscriptions; Travel & Hotels; Hobbies & Recreation; Gaming; Books & Media. Business meals & entertainment post to 8300; business travel posts to 8500.'
WHERE account_number = 7000;

UPDATE chart_of_accounts
SET notes = 'Root category — ROLLUP ONLY. Sub-accounts: Gifts; Charitable Donations; Religious Giving.'
WHERE account_number = 7300;

UPDATE chart_of_accounts
SET notes = 'Root category — ROLLUP ONLY. Sub-accounts: Income Taxes (federal, state, quarterly estimated).'
WHERE account_number = 7400;

-- =====================================================================
-- STEP 5: Re-seed sub-account templates for all surviving roots
-- =====================================================================

-- 6000 — Housing & Utilities
INSERT INTO account_templates (account_number, sub_order, tier, default_display_name, entity_types, notes, sort_order)
VALUES
  (6000, 1, 'library', 'Rent / Mortgage', ARRAY['personal'], 'Monthly rent or mortgage payment.', 0),
  (6000, 2, 'library', 'Property Tax', ARRAY['personal'], 'Property tax payments.', 1),
  (6000, 3, 'library', 'Homeowners / Renters Insurance', ARRAY['personal'], 'Home and renters insurance premiums.', 2),
  (6000, 4, 'library', 'Home Maintenance & HOA', ARRAY['personal'], 'Repairs, upkeep, and HOA fees.', 3),
  (6000, 5, 'library', 'Home Improvement', ARRAY['personal'], 'Renovations, furniture, decor.', 4),
  (6000, 6, 'library', 'Electric / Gas / Water', ARRAY['personal'], 'Electric, gas, water, and trash.', 5),
  (6000, 7, 'library', 'Phone & Internet', ARRAY['personal'], 'Mobile phone and internet bills.', 6)
ON CONFLICT (account_number, sub_order) DO NOTHING;

-- 6200 — Food & Drink
INSERT INTO account_templates (account_number, sub_order, tier, default_display_name, entity_types, notes, sort_order)
VALUES
  (6200, 1, 'library', 'Groceries', ARRAY['personal'], 'Supermarket and grocery store purchases.', 0),
  (6200, 2, 'library', 'Dining Out', ARRAY['personal'], 'Restaurants and sit-down meals.', 1),
  (6200, 3, 'library', 'Fast Food', ARRAY['personal'], 'Fast food and takeout.', 2),
  (6200, 4, 'library', 'Coffee & Drinks', ARRAY['personal'], 'Coffee shops, bars, and beverages.', 3),
  (6200, 5, 'library', 'Alcohol', ARRAY['personal'], 'Liquor store and alcohol purchases.', 4),
  (6200, 6, 'library', 'Meal Delivery', ARRAY['personal'], 'Meal kits and food delivery services.', 5)
ON CONFLICT (account_number, sub_order) DO NOTHING;

-- 6300 — Transportation
INSERT INTO account_templates (account_number, sub_order, tier, default_display_name, entity_types, notes, sort_order)
VALUES
  (6300, 1, 'library', 'Gas & Fuel', ARRAY['personal'], 'Gasoline and fuel purchases.', 0),
  (6300, 2, 'library', 'Auto Insurance', ARRAY['personal'], 'Car insurance premiums.', 1),
  (6300, 3, 'library', 'Car Payment', ARRAY['personal'], 'Auto loan payments.', 2),
  (6300, 4, 'library', 'Maintenance & Registration', ARRAY['personal'], 'Oil changes, repairs, registration, and DMV fees.', 3),
  (6300, 5, 'library', 'Rideshare & Transit', ARRAY['personal'], 'Uber, Lyft, bus, train, and subway.', 4),
  (6300, 6, 'library', 'Parking', ARRAY['personal'], 'Parking fees and garages.', 5),
  (6300, 7, 'library', 'Tolls', ARRAY['personal'], 'Highway and bridge tolls.', 6)
ON CONFLICT (account_number, sub_order) DO NOTHING;

-- 6500 — Health & Wellness
INSERT INTO account_templates (account_number, sub_order, tier, default_display_name, entity_types, notes, sort_order)
VALUES
  (6500, 1, 'library', 'Health Insurance', ARRAY['personal'], 'Health insurance premiums.', 0),
  (6500, 2, 'library', 'Medical & Doctor', ARRAY['personal'], 'Doctor visits, copays, and medical procedures.', 1),
  (6500, 3, 'library', 'Dental & Vision', ARRAY['personal'], 'Dental and vision care.', 2),
  (6500, 4, 'library', 'Pharmacy', ARRAY['personal'], 'Prescriptions and over-the-counter medicine.', 3),
  (6500, 5, 'library', 'Therapy & Mental Health', ARRAY['personal'], 'Therapy, counseling, and mental health services.', 4),
  (6500, 6, 'library', 'Fitness & Gym', ARRAY['personal'], 'Gym memberships and fitness classes.', 5)
ON CONFLICT (account_number, sub_order) DO NOTHING;

-- 6600 — Family & Lifestyle
INSERT INTO account_templates (account_number, sub_order, tier, default_display_name, entity_types, notes, sort_order)
VALUES
  (6600, 1, 'library', 'Kids & Childcare', ARRAY['personal'], 'Daycare, after-school, babysitting.', 0),
  (6600, 2, 'library', 'Education & School', ARRAY['personal'], 'Tuition, school supplies, and education costs.', 1),
  (6600, 3, 'library', 'Pet Care', ARRAY['personal'], 'Pet food, vet, grooming, supplies.', 2),
  (6600, 4, 'library', 'Personal Care & Wellness', ARRAY['personal'], 'Hair, nails, spa, wellness products.', 3),
  (6600, 5, 'library', 'Clothing & Apparel', ARRAY['personal'], 'Clothing, shoes, and accessories.', 4),
  (6600, 6, 'library', 'Electronics', ARRAY['personal'], 'Phones, computers, and gadgets.', 5),
  (6600, 7, 'library', 'Home Goods', ARRAY['personal'], 'Household items, kitchenware, and decor.', 6)
ON CONFLICT (account_number, sub_order) DO NOTHING;

-- 7000 — Entertainment & Travel
INSERT INTO account_templates (account_number, sub_order, tier, default_display_name, entity_types, notes, sort_order)
VALUES
  (7000, 1, 'library', 'Entertainment', ARRAY['personal'], 'Movies, concerts, sporting events.', 0),
  (7000, 2, 'library', 'Streaming & Subscriptions', ARRAY['personal'], 'Netflix, Spotify, Apple TV+, and other subscriptions.', 1),
  (7000, 3, 'library', 'Travel & Hotels', ARRAY['personal'], 'Flights, hotels, and vacation expenses.', 2),
  (7000, 4, 'library', 'Hobbies & Recreation', ARRAY['personal'], 'Sports, outdoor activities, and hobbies.', 3),
  (7000, 5, 'library', 'Gaming', ARRAY['personal'], 'Video games, consoles, and in-game purchases.', 4),
  (7000, 6, 'library', 'Books & Media', ARRAY['personal'], 'Books, audiobooks, and digital media.', 5)
ON CONFLICT (account_number, sub_order) DO NOTHING;

-- 7300 — Giving
INSERT INTO account_templates (account_number, sub_order, tier, default_display_name, entity_types, notes, sort_order)
VALUES
  (7300, 1, 'library', 'Gifts', ARRAY['personal'], 'Birthday, holiday, and personal gifts.', 0),
  (7300, 2, 'library', 'Charitable Donations', ARRAY['personal'], 'Donations to charities and nonprofits.', 1),
  (7300, 3, 'library', 'Religious Giving', ARRAY['personal'], 'Tithes, offerings, and religious contributions.', 2)
ON CONFLICT (account_number, sub_order) DO NOTHING;

-- 7400 — Personal Taxes
INSERT INTO account_templates (account_number, sub_order, tier, default_display_name, entity_types, notes, sort_order)
VALUES
  (7400, 1, 'library', 'Income Taxes', ARRAY['personal'], 'Federal, state, and quarterly estimated tax payments.', 0)
ON CONFLICT (account_number, sub_order) DO NOTHING;
