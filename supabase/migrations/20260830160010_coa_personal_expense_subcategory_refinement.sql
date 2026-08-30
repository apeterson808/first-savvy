/*
# Personal Expense Subcategory Refinement

## Summary
Splits combined subcategories into individual items, adds research-driven
new subcategories, and assigns icons + colors from the app's palette to every
root and subaccount template.

## Color Palette (from ColorPicker.jsx CUSTOM_COLOR_PALETTE)
Tea Green #AACC96, Forest #25533F, Peach Frost #F4BEAE, Blueberry #52A5CE,
Bubblegum #FF7BAC, Dry Earth #876029, Grape Juice #6D1F42, Lilacs #D3B6D3,
Butter Yellow #EFCE7B, Iced Blue #B8CEE8, Blood Orange #EF6F3C, Olive Green #AFAB23,
Soft Teal #5B9EA6, Terracotta #E8857A, Plum #5D3A5D, Sage #8BA888,
Dusty Rose #C08081, Slate #7B8A8E, Muted Gold #C9A961

## Root Color Assignments
6000 Housing & Utilities    → Forest #25533F
6200 Food & Drink           → Blood Orange #EF6F3C
6300 Transportation         → Dry Earth #876029
6500 Health & Wellness       → Bubblegum #FF7BAC
6600 Family & Lifestyle      → Blueberry #52A5CE
7000 Entertainment & Travel   → Grape Juice #6D1F42
7300 Giving                   → Sage #8BA888
7400 Personal Taxes           → Slate #7B8A8E
*/

-- =====================================================================
-- STEP 1: Wipe all existing personal expense templates
-- =====================================================================
DELETE FROM account_templates
WHERE account_number IN (6000, 6200, 6300, 6500, 6600, 7000, 7300, 7400);

-- =====================================================================
-- STEP 2: Update root accounts with icons, colors, names, notes
-- =====================================================================

UPDATE chart_of_accounts
SET default_display_name = 'Housing & Utilities',
    sub_type = 'Housing & Utilities',
    default_icon = 'Home',
    default_color = '#25533F',
    notes = 'Root category — ROLLUP ONLY. Sub-accounts: Rent; Mortgage; Property Tax; Homeowners Insurance; Renters Insurance; Home Maintenance; HOA Fees; Home Improvement; Lawn & Garden; Electric; Gas; Water & Trash; Phone; Internet.'
WHERE account_number = 6000;

UPDATE chart_of_accounts
SET default_display_name = 'Food & Drink',
    sub_type = 'Food & Drink',
    default_icon = 'Utensils',
    default_color = '#EF6F3C',
    notes = 'Root category — ROLLUP ONLY. Sub-accounts: Groceries; Snacks & Convenience; Dining Out; Fast Food; Coffee; Bars & Drinks; Alcohol; Meal Delivery.'
WHERE account_number = 6200;

UPDATE chart_of_accounts
SET default_display_name = 'Transportation',
    sub_type = 'Transportation',
    default_icon = 'Car',
    default_color = '#876029',
    notes = 'Root category — ROLLUP ONLY. Personal transportation. Sub-accounts: Gas & Fuel; Auto Insurance; Auto Loan Payment; Auto Maintenance; Registration & DMV; Rideshare; Public Transit; Parking; Tolls; Bike & Scooter. Business vehicle expenses post to 8550.'
WHERE account_number = 6300;

UPDATE chart_of_accounts
SET default_display_name = 'Health & Wellness',
    sub_type = 'Health & Wellness',
    default_icon = 'Heart',
    default_color = '#FF7BAC',
    notes = 'Root category — ROLLUP ONLY. Sub-accounts: Health Insurance; Medical & Doctor; Dental; Vision; Pharmacy; Therapy & Mental Health; Chiropractor & Alternative; Fitness & Gym.'
WHERE account_number = 6500;

UPDATE chart_of_accounts
SET default_display_name = 'Family & Lifestyle',
    sub_type = 'Family & Lifestyle',
    default_icon = 'Baby',
    default_color = '#52A5CE',
    notes = 'Root category — ROLLUP ONLY. Sub-accounts: Childcare; Kids; Allowances; Education; School Supplies; Pet Care; Pet Insurance; Vet Bills; Personal Care; Wellness & Spa; Hair & Salon; Clothing; Shoes & Accessories; Electronics; Home Goods.'
WHERE account_number = 6600;

UPDATE chart_of_accounts
SET default_display_name = 'Entertainment & Travel',
    sub_type = 'Entertainment & Travel',
    default_icon = 'Sparkles',
    default_color = '#6D1F42',
    notes = 'Root category — ROLLUP ONLY. Personal entertainment and travel. Sub-accounts: Entertainment; Events & Concerts; Streaming; Subscriptions; Travel; Hotels; Hobbies; Recreation; Gaming; Books; Digital Media; Outdoor & Camping. Business meals & entertainment post to 8300; business travel posts to 8500.'
WHERE account_number = 7000;

UPDATE chart_of_accounts
SET default_display_name = 'Giving',
    sub_type = 'Giving',
    default_icon = 'Gift',
    default_color = '#8BA888',
    notes = 'Root category — ROLLUP ONLY. Sub-accounts: Gifts; Charitable Donations; Religious Giving; Tips & Gratuities.'
WHERE account_number = 7300;

UPDATE chart_of_accounts
SET default_display_name = 'Personal Taxes',
    sub_type = 'Personal Taxes',
    default_icon = 'Landmark',
    default_color = '#7B8A8E',
    notes = 'Root category — ROLLUP ONLY. Sub-accounts: Income Taxes.'
WHERE account_number = 7400;

-- =====================================================================
-- STEP 3: Re-seed sub-account templates with icons + colors
-- =====================================================================

-- 6000 — Housing & Utilities (Forest #25533F family)
INSERT INTO account_templates (account_number, sub_order, tier, default_display_name, entity_types, notes, sort_order, default_icon, default_color)
VALUES
  (6000, 1,  'library', 'Rent',                 ARRAY['personal'], 'Monthly rent payment.', 0,  'Home',         '#25533F'),
  (6000, 2,  'library', 'Mortgage',             ARRAY['personal'], 'Mortgage principal and interest.', 1,  'Home',         '#25533F'),
  (6000, 3,  'library', 'Property Tax',         ARRAY['personal'], 'Property tax payments.', 2,  'Receipt',      '#25533F'),
  (6000, 4,  'library', 'Homeowners Insurance', ARRAY['personal'], 'Home insurance premiums.', 3,  'Shield',       '#25533F'),
  (6000, 5,  'library', 'Renters Insurance',    ARRAY['personal'], 'Renters insurance premiums.', 4,  'Shield',       '#25533F'),
  (6000, 6,  'library', 'Home Maintenance',     ARRAY['personal'], 'Repairs and upkeep.', 5,  'Wrench',       '#25533F'),
  (6000, 7,  'library', 'HOA Fees',             ARRAY['personal'], 'Homeowners association dues.', 6,  'Building',     '#25533F'),
  (6000, 8,  'library', 'Home Improvement',     ARRAY['personal'], 'Renovations and upgrades.', 7,  'PaintRoller',  '#25533F'),
  (6000, 9,  'library', 'Lawn & Garden',        ARRAY['personal'], 'Landscaping, gardening, yard supplies.', 8,  'Trees',        '#25533F'),
  (6000, 10, 'library', 'Electric',             ARRAY['personal'], 'Electricity bill.', 9,  'Zap',          '#25533F'),
  (6000, 11, 'library', 'Gas',                  ARRAY['personal'], 'Natural gas bill.', 10, 'Flame',        '#25533F'),
  (6000, 12, 'library', 'Water & Trash',         ARRAY['personal'], 'Water, sewer, and trash collection.', 11, 'Droplet',      '#25533F'),
  (6000, 13, 'library', 'Phone',                ARRAY['personal'], 'Mobile phone bill.', 12, 'Phone',        '#25533F'),
  (6000, 14, 'library', 'Internet',             ARRAY['personal'], 'Internet and broadband.', 13, 'Wifi',         '#25533F')
ON CONFLICT (account_number, sub_order) DO NOTHING;

-- 6200 — Food & Drink (Blood Orange #EF6F3C family)
INSERT INTO account_templates (account_number, sub_order, tier, default_display_name, entity_types, notes, sort_order, default_icon, default_color)
VALUES
  (6200, 1,  'library', 'Groceries',            ARRAY['personal'], 'Supermarket and grocery store purchases.', 0,  'ShoppingCart', '#EF6F3C'),
  (6200, 2,  'library', 'Snacks & Convenience', ARRAY['personal'], 'Convenience stores and gas station snacks.', 1,  'Apple',        '#EF6F3C'),
  (6200, 3,  'library', 'Dining Out',            ARRAY['personal'], 'Restaurants and sit-down meals.', 2,  'Utensils',     '#EF6F3C'),
  (6200, 4,  'library', 'Fast Food',             ARRAY['personal'], 'Fast food and takeout.', 3,  'Pizza',        '#EF6F3C'),
  (6200, 5,  'library', 'Coffee',               ARRAY['personal'], 'Coffee shops and cafes.', 4,  'Coffee',       '#EF6F3C'),
  (6200, 6,  'library', 'Bars & Drinks',         ARRAY['personal'], 'Bars, pubs, and nightlife.', 5,  'Wine',         '#EF6F3C'),
  (6200, 7,  'library', 'Alcohol',              ARRAY['personal'], 'Liquor store and alcohol purchases.', 6,  'Beer',         '#EF6F3C'),
  (6200, 8,  'library', 'Meal Delivery',         ARRAY['personal'], 'Meal kits and food delivery services.', 7,  'Bike',         '#EF6F3C')
ON CONFLICT (account_number, sub_order) DO NOTHING;

-- 6300 — Transportation (Dry Earth #876029 family)
INSERT INTO account_templates (account_number, sub_order, tier, default_display_name, entity_types, notes, sort_order, default_icon, default_color)
VALUES
  (6300, 1,  'library', 'Gas & Fuel',           ARRAY['personal'], 'Gasoline and fuel purchases.', 0,  'Fuel',         '#876029'),
  (6300, 2,  'library', 'Auto Insurance',        ARRAY['personal'], 'Car insurance premiums.', 1,  'Shield',       '#876029'),
  (6300, 3,  'library', 'Auto Loan Payment',     ARRAY['personal'], 'Auto loan monthly payment.', 2,  'CreditCard',   '#876029'),
  (6300, 4,  'library', 'Auto Maintenance',      ARRAY['personal'], 'Oil changes, repairs, tires.', 3,  'Wrench',       '#876029'),
  (6300, 5,  'library', 'Registration & DMV',    ARRAY['personal'], 'Registration and DMV fees.', 4,  'FileText',     '#876029'),
  (6300, 6,  'library', 'Rideshare',             ARRAY['personal'], 'Uber, Lyft, and taxi rides.', 5,  'Car',          '#876029'),
  (6300, 7,  'library', 'Public Transit',         ARRAY['personal'], 'Bus, subway, train, and ferry.', 6,  'Bus',          '#876029'),
  (6300, 8,  'library', 'Parking',               ARRAY['personal'], 'Parking fees and garages.', 7,  'Circle',       '#876029'),
  (6300, 9,  'library', 'Tolls',                 ARRAY['personal'], 'Highway and bridge tolls.', 8,  'Receipt',      '#876029'),
  (6300, 10, 'library', 'Bike & Scooter',        ARRAY['personal'], 'Bicycle and e-scooter sharing.', 9,  'Bike',         '#876029')
ON CONFLICT (account_number, sub_order) DO NOTHING;

-- 6500 — Health & Wellness (Bubblegum #FF7BAC family)
INSERT INTO account_templates (account_number, sub_order, tier, default_display_name, entity_types, notes, sort_order, default_icon, default_color)
VALUES
  (6500, 1,  'library', 'Health Insurance',        ARRAY['personal'], 'Health insurance premiums.', 0,  'Shield',       '#FF7BAC'),
  (6500, 2,  'library', 'Medical & Doctor',         ARRAY['personal'], 'Doctor visits, copays, and medical procedures.', 1,  'Stethoscope',  '#FF7BAC'),
  (6500, 3,  'library', 'Dental',                  ARRAY['personal'], 'Dental care and procedures.', 2,  'Tooth',        '#FF7BAC'),
  (6500, 4,  'library', 'Vision',                  ARRAY['personal'], 'Eye exams, glasses, and contacts.', 3,  'Glasses',      '#FF7BAC'),
  (6500, 5,  'library', 'Pharmacy',                ARRAY['personal'], 'Prescriptions and over-the-counter medicine.', 4,  'Pill',         '#FF7BAC'),
  (6500, 6,  'library', 'Therapy & Mental Health', ARRAY['personal'], 'Therapy, counseling, and mental health services.', 5,  'Heart',        '#FF7BAC'),
  (6500, 7,  'library', 'Chiropractor & Alternative', ARRAY['personal'], 'Chiropractic, acupuncture, and alternative medicine.', 6,  'Activity',     '#FF7BAC'),
  (6500, 8,  'library', 'Fitness & Gym',           ARRAY['personal'], 'Gym memberships and fitness classes.', 7,  'Dumbbell',     '#FF7BAC')
ON CONFLICT (account_number, sub_order) DO NOTHING;

-- 6600 — Family & Lifestyle (Blueberry #52A5CE family)
INSERT INTO account_templates (account_number, sub_order, tier, default_display_name, entity_types, notes, sort_order, default_icon, default_color)
VALUES
  (6600, 1,  'library', 'Childcare',           ARRAY['personal'], 'Daycare, after-school, and babysitting.', 0,  'Baby',         '#52A5CE'),
  (6600, 2,  'library', 'Kids',                ARRAY['personal'], 'Kids activities and general expenses.', 1,  'Baby',         '#52A5CE'),
  (6600, 3,  'library', 'Allowances',           ARRAY['personal'], 'Kids allowance and pocket money.', 2,  'Wallet',       '#52A5CE'),
  (6600, 4,  'library', 'Education',            ARRAY['personal'], 'Tuition and education costs.', 3,  'GraduationCap','#52A5CE'),
  (6600, 5,  'library', 'School Supplies',      ARRAY['personal'], 'School supplies and materials.', 4,  'Book',         '#52A5CE'),
  (6600, 6,  'library', 'Pet Care',             ARRAY['personal'], 'Pet food, grooming, and supplies.', 5,  'PawPrint',     '#52A5CE'),
  (6600, 7,  'library', 'Pet Insurance',        ARRAY['personal'], 'Pet insurance premiums.', 6,  'Shield',       '#52A5CE'),
  (6600, 8,  'library', 'Vet Bills',            ARRAY['personal'], 'Veterinary visits and procedures.', 7,  'PawPrint',     '#52A5CE'),
  (6600, 9,  'library', 'Personal Care',        ARRAY['personal'], 'Hair, nails, and personal grooming.', 8,  'Scissors',     '#52A5CE'),
  (6600, 10, 'library', 'Wellness & Spa',       ARRAY['personal'], 'Spa, massage, and wellness services.', 9,  'Flower2',      '#52A5CE'),
  (6600, 11, 'library', 'Hair & Salon',         ARRAY['personal'], 'Haircuts and salon services.', 10, 'Scissors',     '#52A5CE'),
  (6600, 12, 'library', 'Clothing',             ARRAY['personal'], 'Clothing and apparel.', 11, 'Shirt',        '#52A5CE'),
  (6600, 13, 'library', 'Shoes & Accessories',  ARRAY['personal'], 'Shoes, bags, and accessories.', 12, 'Watch',        '#52A5CE'),
  (6600, 14, 'library', 'Electronics',           ARRAY['personal'], 'Phones, computers, and gadgets.', 13, 'Laptop',       '#52A5CE'),
  (6600, 15, 'library', 'Home Goods',            ARRAY['personal'], 'Household items, kitchenware, and decor.', 14, 'Sofa',         '#52A5CE')
ON CONFLICT (account_number, sub_order) DO NOTHING;

-- 7000 — Entertainment & Travel (Grape Juice #6D1F42 family)
INSERT INTO account_templates (account_number, sub_order, tier, default_display_name, entity_types, notes, sort_order, default_icon, default_color)
VALUES
  (7000, 1,  'library', 'Entertainment',        ARRAY['personal'], 'Movies, concerts, sporting events.', 0,  'Sparkles',     '#6D1F42'),
  (7000, 2,  'library', 'Events & Concerts',    ARRAY['personal'], 'Concert and event tickets.', 1,  'Ticket',       '#6D1F42'),
  (7000, 3,  'library', 'Streaming',            ARRAY['personal'], 'Netflix, Spotify, Apple TV+, and other streaming.', 2,  'Tv',           '#6D1F42'),
  (7000, 4,  'library', 'Subscriptions',        ARRAY['personal'], 'Recurring app and service subscriptions.', 3,  'Package',      '#6D1F42'),
  (7000, 5,  'library', 'Travel',               ARRAY['personal'], 'Flights and vacation transportation.', 4,  'Plane',        '#6D1F42'),
  (7000, 6,  'library', 'Hotels',               ARRAY['personal'], 'Hotel and accommodation expenses.', 5,  'Hotel',        '#6D1F42'),
  (7000, 7,  'library', 'Hobbies',              ARRAY['personal'], 'Hobby supplies and activities.', 6,  'Star',         '#6D1F42'),
  (7000, 8,  'library', 'Recreation',           ARRAY['personal'], 'Sports and recreational activities.', 7,  'Mountain',     '#6D1F42'),
  (7000, 9,  'library', 'Gaming',               ARRAY['personal'], 'Video games, consoles, and in-game purchases.', 8,  'Gamepad',      '#6D1F42'),
  (7000, 10, 'library', 'Books',                ARRAY['personal'], 'Books, audiobooks, and magazines.', 9,  'Book',         '#6D1F42'),
  (7000, 11, 'library', 'Digital Media',        ARRAY['personal'], 'Digital downloads and media purchases.', 10, 'Headphones',   '#6D1F42'),
  (7000, 12, 'library', 'Outdoor & Camping',    ARRAY['personal'], 'Camping, hiking, and outdoor gear.', 11, 'Tent',         '#6D1F42')
ON CONFLICT (account_number, sub_order) DO NOTHING;

-- 7300 — Giving (Sage #8BA888 family)
INSERT INTO account_templates (account_number, sub_order, tier, default_display_name, entity_types, notes, sort_order, default_icon, default_color)
VALUES
  (7300, 1, 'library', 'Gifts',              ARRAY['personal'], 'Birthday, holiday, and personal gifts.', 0, 'Gift',         '#8BA888'),
  (7300, 2, 'library', 'Charitable Donations', ARRAY['personal'], 'Donations to charities and nonprofits.', 1, 'HandHeart',    '#8BA888'),
  (7300, 3, 'library', 'Religious Giving',    ARRAY['personal'], 'Tithes, offerings, and religious contributions.', 2, 'HandHeart',    '#8BA888'),
  (7300, 4, 'library', 'Tips & Gratuities',   ARRAY['personal'], 'Tips for services and gratuities.', 3, 'CircleDollarSign', '#8BA888')
ON CONFLICT (account_number, sub_order) DO NOTHING;

-- 7400 — Personal Taxes (Slate #7B8A8E family)
INSERT INTO account_templates (account_number, sub_order, tier, default_display_name, entity_types, notes, sort_order, default_icon, default_color)
VALUES
  (7400, 1, 'library', 'Income Taxes', ARRAY['personal'], 'Federal, state, and quarterly estimated tax payments.', 0, 'Landmark', '#7B8A8E')
ON CONFLICT (account_number, sub_order) DO NOTHING;
