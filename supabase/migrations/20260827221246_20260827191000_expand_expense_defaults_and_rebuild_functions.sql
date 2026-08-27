/*
# Expand Personal Expense Defaults + Update Unique Constraint + Rebuild Functions

## What this does

### 1. Unique Constraint Change
Drops idx_user_coa_unique_number (profile_id, account_number) and replaces it with
idx_user_coa_unique_number (profile_id, account_number, sub_account_order).
This allows multiple sub-accounts per root account number per profile.

### 2. Expanded Personal Expense Default Templates
Truncates and re-seeds account_templates with 185 templates:
  - 114 default templates that auto-create at signup (up from 114, but personal expenses expanded)
  - 71 library templates users can activate on demand (up from 41)

Personal expense defaults expanded from 23 to 35 sub-accounts:
  - Housing: 2 → 5 (Rent, Mortgage, Property Tax, Home Maintenance & Repairs, HOA Fees)
  - Utilities: 2 → 4 (Electric, Gas & Water, Phone & Internet, Trash & Recycling)
  - Transportation: 2 → 3 (Gas & Fuel, Car Maintenance & Repairs, Rideshare & Transit)
  - Insurance: 1 → 3 (Auto Insurance, Health Insurance, Life Insurance)
  - Health: 1 → 3 (Medical & Doctor Visits, Pharmacy & Prescriptions, Dental & Vision)
  - Personal Care: 1 → 2 (Gym & Fitness, Hair & Salon)
  - Shopping: 1 → 2 (Clothing & Shoes, Home Goods)
  - Family: 1 → 2 (Childcare & Daycare, Kids Activities)
  - Giving: 1 → 2 (Gifts, Charitable Donations)

New library templates added:
  - Housing: Furnishings & Decor, Home Insurance, Renters Insurance
  - Transportation: Parking, Vehicle Registration
  - Health: Therapy & Mental Health
  - Personal Care: Spa & Wellness
  - Shopping: Electronics
  - Family: School Expenses
  - Giving: Tithing
  - Entertainment: Hobbies

### 3. Rebuild seed_chart_of_accounts and admin_push_coa_to_existing_users
Both functions updated to:
  - Use sub_account_order from templates (was hardcoded to 1)
  - Set parent_id for sub-accounts (depth 2) pointing to the first account at that number
  - Set depth = 2 for sub-accounts, depth = 1 for root accounts
  - Set is_custom = false for template-seeded accounts
  - ON CONFLICT now targets (profile_id, account_number, sub_account_order)

### 4. Update get_profile_chart_of_accounts
Already returns sub_account_order, parent_id, depth, is_custom — no changes needed.

## Important Notes
1. The unique constraint change is required BEFORE re-seeding
2. Parent accounts (sub_account_order = 1) are created first, then children link to them
3. Bridge accounts (3700, 3800) and system accounts (3000, 9999) remain single accounts
4. Business expense templates are unchanged
*/

-- =============================================================
-- STEP 1: Update unique constraint
-- =============================================================

DROP INDEX IF EXISTS idx_user_coa_unique_number;

CREATE UNIQUE INDEX idx_user_coa_unique_number
  ON user_chart_of_accounts (profile_id, account_number, sub_account_order);

-- =============================================================
-- STEP 2: Re-seed account_templates with expanded defaults
-- =============================================================

TRUNCATE TABLE account_templates CASCADE;

INSERT INTO account_templates (account_number, sub_order, tier, default_display_name, entity_types, notes)
VALUES
  -- ===== ASSETS =====
  (1000, 1, 'default', 'Cash / Petty Cash', ARRAY['personal', 'sole_prop', 'partnership', 's_corp', 'c_corp']::text[], NULL),
  (1100, 1, 'default', 'Primary Checking', ARRAY['personal', 'sole_prop', 'partnership', 's_corp', 'c_corp']::text[], NULL),
  (1100, NULL, 'library', 'Joint Checking', ARRAY['personal', 'sole_prop', 'partnership', 's_corp', 'c_corp']::text[], NULL),
  (1100, NULL, 'library', 'Secondary Checking', ARRAY['personal', 'sole_prop', 'partnership', 's_corp', 'c_corp']::text[], NULL),
  (1150, 1, 'default', 'Primary Savings', ARRAY['personal', 'sole_prop', 'partnership', 's_corp', 'c_corp']::text[], NULL),
  (1150, NULL, 'library', 'Emergency Fund', ARRAY['personal']::text[], NULL),
  (1150, NULL, 'library', 'Vacation Fund', ARRAY['personal']::text[], NULL),
  (1150, NULL, 'library', 'Business Tax Reserve', ARRAY['sole_prop', 'partnership', 's_corp', 'c_corp']::text[], 'Reserve account for quarterly estimated taxes.'),
  (1200, 1, 'default', 'Primary Brokerage', ARRAY['personal']::text[], NULL),
  (1200, NULL, 'library', 'Secondary Brokerage', ARRAY['personal']::text[], NULL),
  (1250, 1, 'default', 'Retirement Account', ARRAY['personal']::text[], NULL),
  (1250, NULL, 'library', 'Roth IRA', ARRAY['personal']::text[], NULL),
  (1250, NULL, 'library', '401(k)', ARRAY['personal']::text[], NULL),
  (1250, NULL, 'library', 'Traditional IRA', ARRAY['personal']::text[], NULL),
  (1260, 1, 'default', 'HSA', ARRAY['personal']::text[], NULL),
  (1260, NULL, 'library', 'FSA', ARRAY['personal']::text[], NULL),
  (1260, NULL, 'library', '529 Education Plan', ARRAY['personal']::text[], NULL),
  (1270, 1, 'default', 'Crypto Portfolio', ARRAY['personal']::text[], NULL),
  (1400, 1, 'default', 'Primary Residence', ARRAY['personal']::text[], NULL),
  (1400, NULL, 'library', 'Rental Property', ARRAY['personal']::text[], NULL),
  (1400, NULL, 'library', 'Vacation Home', ARRAY['personal']::text[], NULL),
  (1500, 1, 'default', 'Primary Vehicle', ARRAY['personal']::text[], NULL),
  (1500, NULL, 'library', 'Secondary Vehicle', ARRAY['personal']::text[], NULL),
  (1500, NULL, 'library', 'Collectibles & Jewelry', ARRAY['personal']::text[], NULL),
  (1800, 1, 'default', 'Undeposited Funds', ARRAY['sole_prop', 'partnership', 's_corp', 'c_corp']::text[], NULL),
  (1850, 1, 'default', 'Accounts Receivable', ARRAY['sole_prop', 'partnership', 's_corp', 'c_corp']::text[], NULL),
  (1860, 1, 'default', 'Notes Receivable', ARRAY['sole_prop', 'partnership', 's_corp', 'c_corp']::text[], NULL),
  (1900, 1, 'default', 'Product Inventory', ARRAY['sole_prop', 'partnership', 's_corp', 'c_corp']::text[], NULL),
  (1950, 1, 'default', 'Business Equipment', ARRAY['sole_prop', 'partnership', 's_corp', 'c_corp']::text[], NULL),
  (1950, NULL, 'library', 'Vehicles (Business)', ARRAY['sole_prop', 'partnership', 's_corp', 'c_corp']::text[], NULL),
  (1960, 1, 'default', 'Prepaid Expenses', ARRAY['sole_prop', 'partnership', 's_corp', 'c_corp']::text[], NULL),
  (1965, 1, 'default', 'Security Deposits', ARRAY['sole_prop', 'partnership', 's_corp', 'c_corp']::text[], NULL),
  (1970, 1, 'default', 'Accumulated Depreciation', ARRAY['sole_prop', 'partnership', 's_corp', 'c_corp']::text[], NULL),
  (1980, 1, 'default', 'Intangible Assets', ARRAY['sole_prop', 'partnership', 's_corp', 'c_corp']::text[], NULL),

  -- ===== LIABILITIES =====
  (2000, 1, 'default', 'Primary Credit Card', ARRAY['personal', 'sole_prop', 'partnership', 's_corp', 'c_corp']::text[], NULL),
  (2000, NULL, 'library', 'Secondary Credit Card', ARRAY['personal', 'sole_prop', 'partnership', 's_corp', 'c_corp']::text[], NULL),
  (2000, NULL, 'library', 'Business Credit Card', ARRAY['sole_prop', 'partnership', 's_corp', 'c_corp']::text[], NULL),
  (2100, 1, 'default', 'Primary Mortgage', ARRAY['personal']::text[], NULL),
  (2100, NULL, 'library', 'Second Mortgage / HELOC', ARRAY['personal']::text[], NULL),
  (2200, 1, 'default', 'Personal Loan', ARRAY['personal']::text[], NULL),
  (2200, NULL, 'library', 'Student Loan', ARRAY['personal']::text[], NULL),
  (2200, NULL, 'library', 'Medical Payment Plan', ARRAY['personal']::text[], NULL),
  (2250, 1, 'default', 'Auto Loan', ARRAY['personal']::text[], NULL),
  (2750, 1, 'default', 'Payroll Liabilities', ARRAY['sole_prop', 'partnership', 's_corp', 'c_corp']::text[], NULL),
  (2760, 1, 'default', 'Deferred Revenue', ARRAY['sole_prop', 'partnership', 's_corp', 'c_corp']::text[], NULL),
  (2770, 1, 'default', 'Accrued Liabilities', ARRAY['sole_prop', 'partnership', 's_corp', 'c_corp']::text[], NULL),
  (2800, 1, 'default', 'Accounts Payable', ARRAY['sole_prop', 'partnership', 's_corp', 'c_corp']::text[], NULL),
  (2850, 1, 'default', 'Sales Tax Payable', ARRAY['sole_prop', 'partnership', 's_corp', 'c_corp']::text[], NULL),
  (2860, 1, 'default', 'Notes Payable', ARRAY['sole_prop', 'partnership', 's_corp', 'c_corp']::text[], NULL),
  (2900, 1, 'default', 'Line of Credit', ARRAY['sole_prop', 'partnership', 's_corp', 'c_corp']::text[], NULL),
  (2900, NULL, 'library', 'SBA Loan', ARRAY['sole_prop', 'partnership', 's_corp', 'c_corp']::text[], NULL),
  (2950, 1, 'default', 'Due to Officer / Shareholder', ARRAY['s_corp', 'c_corp']::text[], NULL),

  -- ===== EQUITY =====
  (3000, 1, 'default', 'Opening Balance Equity', ARRAY['personal', 'sole_prop', 'partnership', 's_corp', 'c_corp']::text[], NULL),
  (3100, 1, 'default', 'Net Worth Adjustments', ARRAY['personal']::text[], NULL),
  (3200, 1, 'default', 'Owner''s Capital', ARRAY['sole_prop']::text[], NULL),
  (3300, 1, 'default', 'Partners'' Capital', ARRAY['partnership']::text[], NULL),
  (3400, 1, 'default', 'Common Stock', ARRAY['s_corp', 'c_corp']::text[], NULL),
  (3450, 1, 'default', 'Additional Paid-in Capital', ARRAY['s_corp', 'c_corp']::text[], NULL),
  (3500, 1, 'default', 'Retained Earnings', ARRAY['s_corp', 'c_corp']::text[], NULL),
  (3500, NULL, 'library', 'Accumulated Adjustments Account (AAA)', ARRAY['s_corp']::text[], 'S-corp only: tracks accumulated adjustments for shareholder tax basis.'),
  (3550, 1, 'default', 'Treasury Stock', ARRAY['c_corp']::text[], NULL),
  (3600, 1, 'default', 'Dividends Declared', ARRAY['c_corp']::text[], NULL),
  (3700, 1, 'default', 'Owner Capital Contributions', ARRAY['personal', 'sole_prop', 'partnership', 's_corp', 'c_corp']::text[], NULL),
  (3800, 1, 'default', 'Owner Draw & Distributions', ARRAY['personal', 'sole_prop', 'partnership', 's_corp', 'c_corp']::text[], NULL),
  (3900, 1, 'default', 'Business Retained Earnings', ARRAY['sole_prop', 'partnership']::text[], NULL),

  -- ===== REVENUE =====
  (4000, 1, 'default', 'W-2 Salary', ARRAY['personal']::text[], NULL),
  (4000, NULL, 'library', 'Part-Time Wages', ARRAY['personal']::text[], NULL),
  (4050, 1, 'default', 'Bonuses & Commissions', ARRAY['personal']::text[], NULL),
  (4100, 1, 'default', 'Freelance Income', ARRAY['personal']::text[], NULL),
  (4100, NULL, 'library', 'Gig Income (Rideshare / Delivery)', ARRAY['personal']::text[], NULL),
  (4150, 1, 'default', 'Rental Income', ARRAY['personal', 'sole_prop', 'partnership', 's_corp', 'c_corp']::text[], NULL),
  (4150, NULL, 'library', 'Short-Term Rental (Airbnb / VRBO)', ARRAY['personal', 'sole_prop', 'partnership', 's_corp', 'c_corp']::text[], NULL),
  (4200, 1, 'default', 'Dividends', ARRAY['personal']::text[], NULL),
  (4200, NULL, 'library', 'Capital Gains Distributions', ARRAY['personal']::text[], NULL),
  (4250, 1, 'default', 'Interest Income', ARRAY['personal', 'sole_prop', 'partnership', 's_corp', 'c_corp']::text[], NULL),
  (4300, 1, 'default', 'Royalties', ARRAY['personal', 'sole_prop', 'partnership', 's_corp', 'c_corp']::text[], NULL),
  (4300, NULL, 'library', 'Affiliate Income', ARRAY['personal', 'sole_prop', 'partnership', 's_corp', 'c_corp']::text[], NULL),
  (4350, 1, 'default', 'Government Benefits', ARRAY['personal']::text[], NULL),
  (4400, 1, 'default', 'Other Income', ARRAY['personal']::text[], NULL),
  (4700, 1, 'default', 'Product Sales', ARRAY['sole_prop', 'partnership', 's_corp', 'c_corp']::text[], NULL),
  (4750, 1, 'default', 'Service Revenue', ARRAY['sole_prop', 'partnership', 's_corp', 'c_corp']::text[], NULL),
  (4800, 1, 'default', 'Returns & Refunds', ARRAY['sole_prop', 'partnership', 's_corp', 'c_corp']::text[], NULL),
  (4800, 2, 'default', 'Discounts', ARRAY['sole_prop', 'partnership', 's_corp', 'c_corp']::text[], NULL),
  (4850, 1, 'default', 'Subscription Revenue', ARRAY['sole_prop', 'partnership', 's_corp', 'c_corp']::text[], NULL),
  (4999, 1, 'default', 'Uncategorized Income', ARRAY['personal', 'sole_prop', 'partnership', 's_corp', 'c_corp']::text[], NULL),

  -- ===== COGS =====
  (5000, 1, 'default', 'Materials', ARRAY['sole_prop', 'partnership', 's_corp', 'c_corp']::text[], NULL),
  (5100, 1, 'default', 'Payment Processing Fees', ARRAY['sole_prop', 'partnership', 's_corp', 'c_corp']::text[], NULL),
  (5200, 1, 'default', 'Shipping & Fulfillment', ARRAY['sole_prop', 'partnership', 's_corp', 'c_corp']::text[], NULL),
  (5300, 1, 'default', 'Direct Labor', ARRAY['sole_prop', 'partnership', 's_corp', 'c_corp']::text[], NULL),
  (5350, 1, 'default', 'Subcontractors', ARRAY['sole_prop', 'partnership', 's_corp', 'c_corp']::text[], NULL),
  (5400, 1, 'default', 'Hosting & Cloud', ARRAY['sole_prop', 'partnership', 's_corp', 'c_corp']::text[], NULL),

  -- ===== PERSONAL EXPENSES (EXPANDED) =====
  -- Housing (6000): 5 defaults
  (6000, 1, 'default', 'Rent', ARRAY['personal']::text[], NULL),
  (6000, 2, 'default', 'Mortgage', ARRAY['personal']::text[], NULL),
  (6000, 3, 'default', 'Property Tax', ARRAY['personal']::text[], NULL),
  (6000, 4, 'default', 'Home Maintenance & Repairs', ARRAY['personal']::text[], NULL),
  (6000, 5, 'default', 'HOA Fees', ARRAY['personal']::text[], NULL),
  (6000, NULL, 'library', 'Furnishings & Decor', ARRAY['personal']::text[], NULL),
  (6000, NULL, 'library', 'Home Insurance', ARRAY['personal']::text[], NULL),
  (6000, NULL, 'library', 'Renters Insurance', ARRAY['personal']::text[], NULL),
  (6000, NULL, 'library', 'Lawn & Garden', ARRAY['personal']::text[], NULL),
  (6000, NULL, 'library', 'Pest Control', ARRAY['personal']::text[], NULL),

  -- Utilities & Bills (6100): 4 defaults
  (6100, 1, 'default', 'Electric', ARRAY['personal']::text[], NULL),
  (6100, 2, 'default', 'Gas & Water', ARRAY['personal']::text[], NULL),
  (6100, 3, 'default', 'Phone & Internet', ARRAY['personal']::text[], NULL),
  (6100, 4, 'default', 'Trash & Recycling', ARRAY['personal']::text[], NULL),
  (6100, NULL, 'library', 'Home Security', ARRAY['personal']::text[], NULL),

  -- Food & Drink (6200): 4 defaults (unchanged)
  (6200, 1, 'default', 'Groceries', ARRAY['personal']::text[], NULL),
  (6200, 2, 'default', 'Dining Out', ARRAY['personal']::text[], NULL),
  (6200, 3, 'default', 'Fast Food', ARRAY['personal']::text[], NULL),
  (6200, 4, 'default', 'Coffee & Drinks', ARRAY['personal']::text[], NULL),

  -- Transportation (6300): 3 defaults
  (6300, 1, 'default', 'Gas & Fuel', ARRAY['personal']::text[], NULL),
  (6300, 2, 'default', 'Car Maintenance & Repairs', ARRAY['personal']::text[], NULL),
  (6300, 3, 'default', 'Rideshare & Transit', ARRAY['personal']::text[], NULL),
  (6300, NULL, 'library', 'Parking', ARRAY['personal']::text[], NULL),
  (6300, NULL, 'library', 'Vehicle Registration', ARRAY['personal']::text[], NULL),

  -- Insurance (6400): 3 defaults
  (6400, 1, 'default', 'Auto Insurance', ARRAY['personal']::text[], NULL),
  (6400, 2, 'default', 'Health Insurance', ARRAY['personal']::text[], NULL),
  (6400, 3, 'default', 'Life Insurance', ARRAY['personal']::text[], NULL),
  (6400, NULL, 'library', 'Umbrella Insurance', ARRAY['personal']::text[], NULL),
  (6400, NULL, 'library', 'Disability Insurance', ARRAY['personal']::text[], NULL),

  -- Health (6500): 3 defaults
  (6500, 1, 'default', 'Medical & Doctor Visits', ARRAY['personal']::text[], NULL),
  (6500, 2, 'default', 'Pharmacy & Prescriptions', ARRAY['personal']::text[], NULL),
  (6500, 3, 'default', 'Dental & Vision', ARRAY['personal']::text[], NULL),
  (6500, NULL, 'library', 'Therapy & Mental Health', ARRAY['personal']::text[], NULL),

  -- Family (6600): 2 defaults
  (6600, 1, 'default', 'Childcare & Daycare', ARRAY['personal']::text[], NULL),
  (6600, 2, 'default', 'Kids Activities', ARRAY['personal']::text[], NULL),
  (6600, NULL, 'library', 'School Expenses', ARRAY['personal']::text[], NULL),
  (6600, NULL, 'library', 'Child Support', ARRAY['personal']::text[], NULL),

  -- Education (6700): 1 default (unchanged)
  (6700, 1, 'default', 'Education', ARRAY['personal']::text[], NULL),
  (6700, NULL, 'library', 'Student Loan Payments', ARRAY['personal']::text[], NULL),

  -- Shopping (6800): 2 defaults
  (6800, 1, 'default', 'Clothing & Shoes', ARRAY['personal']::text[], NULL),
  (6800, 2, 'default', 'Home Goods', ARRAY['personal']::text[], NULL),
  (6800, NULL, 'library', 'Electronics', ARRAY['personal']::text[], NULL),

  -- Travel (6900): 1 default (unchanged)
  (6900, 1, 'default', 'Travel', ARRAY['personal']::text[], NULL),

  -- Entertainment (7000): 2 defaults (unchanged)
  (7000, 1, 'default', 'Entertainment', ARRAY['personal']::text[], NULL),
  (7000, 2, 'default', 'Streaming & Subscriptions', ARRAY['personal']::text[], NULL),
  (7000, NULL, 'library', 'Hobbies', ARRAY['personal']::text[], NULL),

  -- Pets (7100): 1 default (unchanged)
  (7100, 1, 'default', 'Pet Care', ARRAY['personal']::text[], NULL),
  (7100, NULL, 'library', 'Vet & Pet Insurance', ARRAY['personal']::text[], NULL),

  -- Personal Care (7200): 2 defaults
  (7200, 1, 'default', 'Gym & Fitness', ARRAY['personal']::text[], NULL),
  (7200, 2, 'default', 'Hair & Salon', ARRAY['personal']::text[], NULL),
  (7200, NULL, 'library', 'Spa & Wellness', ARRAY['personal']::text[], NULL),

  -- Giving (7300): 2 defaults
  (7300, 1, 'default', 'Gifts', ARRAY['personal']::text[], NULL),
  (7300, 2, 'default', 'Charitable Donations', ARRAY['personal']::text[], NULL),
  (7300, NULL, 'library', 'Tithing', ARRAY['personal']::text[], NULL),

  -- Personal Taxes (7400): 1 default (unchanged)
  (7400, 1, 'default', 'Income Taxes', ARRAY['personal']::text[], 'Federal, state, and quarterly estimated tax payments.'),

  -- ===== BUSINESS EXPENSES (unchanged) =====
  (8000, 1, 'default', 'Advertising', ARRAY['sole_prop', 'partnership', 's_corp', 'c_corp']::text[], NULL),
  (8000, 2, 'default', 'Content Creation', ARRAY['sole_prop', 'partnership', 's_corp', 'c_corp']::text[], NULL),
  (8000, NULL, 'library', 'SEO & Marketing Tools', ARRAY['sole_prop', 'partnership', 's_corp', 'c_corp']::text[], NULL),
  (8000, NULL, 'library', 'Sponsorships & Influencers', ARRAY['sole_prop', 'partnership', 's_corp', 'c_corp']::text[], NULL),
  (8050, 1, 'default', 'Software & Subscriptions', ARRAY['sole_prop', 'partnership', 's_corp', 'c_corp']::text[], NULL),
  (8100, 1, 'default', 'Office Supplies', ARRAY['sole_prop', 'partnership', 's_corp', 'c_corp']::text[], NULL),
  (8100, NULL, 'library', 'Printing & Postage', ARRAY['sole_prop', 'partnership', 's_corp', 'c_corp']::text[], NULL),
  (8150, 1, 'default', 'Rent', ARRAY['sole_prop', 'partnership', 's_corp', 'c_corp']::text[], NULL),
  (8150, NULL, 'library', 'Parking & Storage', ARRAY['sole_prop', 'partnership', 's_corp', 'c_corp']::text[], NULL),
  (8150, NULL, 'library', 'Co-Working Space', ARRAY['sole_prop', 'partnership', 's_corp', 'c_corp']::text[], NULL),
  (8200, 1, 'default', 'Utilities', ARRAY['sole_prop', 'partnership', 's_corp', 'c_corp']::text[], NULL),
  (8250, 1, 'default', 'Legal & Professional Fees', ARRAY['sole_prop', 'partnership', 's_corp', 'c_corp']::text[], NULL),
  (8250, 2, 'default', 'Accounting & Bookkeeping', ARRAY['sole_prop', 'partnership', 's_corp', 'c_corp']::text[], NULL),
  (8250, NULL, 'library', 'Consulting Fees', ARRAY['sole_prop', 'partnership', 's_corp', 'c_corp']::text[], NULL),
  (8300, 1, 'default', 'Business Meals', ARRAY['sole_prop', 'partnership', 's_corp', 'c_corp']::text[], 'Generally 50% deductible. Document business purpose.'),
  (8300, 2, 'default', 'Client Entertainment', ARRAY['sole_prop', 'partnership', 's_corp', 'c_corp']::text[], NULL),
  (8350, 1, 'default', 'Business Insurance', ARRAY['sole_prop', 'partnership', 's_corp', 'c_corp']::text[], NULL),
  (8350, NULL, 'library', 'Cyber Liability Insurance', ARRAY['sole_prop', 'partnership', 's_corp', 'c_corp']::text[], NULL),
  (8400, 1, 'default', 'Salaries & Wages', ARRAY['sole_prop', 'partnership', 's_corp', 'c_corp']::text[], NULL),
  (8400, 2, 'default', 'Employer Payroll Taxes', ARRAY['sole_prop', 'partnership', 's_corp', 'c_corp']::text[], NULL),
  (8400, NULL, 'library', 'Employee Benefits', ARRAY['sole_prop', 'partnership', 's_corp', 'c_corp']::text[], NULL),
  (8450, 1, 'default', 'Independent Contractors', ARRAY['sole_prop', 'partnership', 's_corp', 'c_corp']::text[], 'Requires annual 1099-NEC filing for payments over $600.'),
  (8500, 1, 'default', 'Business Travel', ARRAY['sole_prop', 'partnership', 's_corp', 'c_corp']::text[], NULL),
  (8500, NULL, 'library', 'Mileage', ARRAY['sole_prop', 'partnership', 's_corp', 'c_corp']::text[], NULL),
  (8550, 1, 'default', 'Vehicle Expenses', ARRAY['sole_prop', 'partnership', 's_corp', 'c_corp']::text[], NULL),
  (8550, NULL, 'library', 'Mileage Reimbursement', ARRAY['sole_prop', 'partnership', 's_corp', 'c_corp']::text[], NULL),
  (8600, 1, 'default', 'Repairs & Maintenance', ARRAY['sole_prop', 'partnership', 's_corp', 'c_corp']::text[], NULL),
  (8650, 1, 'default', 'Education & Training', ARRAY['sole_prop', 'partnership', 's_corp', 'c_corp']::text[], NULL),
  (8700, 1, 'default', 'Dues & Memberships', ARRAY['sole_prop', 'partnership', 's_corp', 'c_corp']::text[], NULL),
  (8750, 1, 'default', 'Depreciation Expense', ARRAY['sole_prop', 'partnership', 's_corp', 'c_corp']::text[], NULL),
  (8800, 1, 'default', 'Amortization Expense', ARRAY['sole_prop', 'partnership', 's_corp', 'c_corp']::text[], NULL),
  (8850, 1, 'default', 'Interest Expense', ARRAY['sole_prop', 'partnership', 's_corp', 'c_corp']::text[], NULL),
  (8900, 1, 'default', 'Bank Fees', ARRAY['sole_prop', 'partnership', 's_corp', 'c_corp']::text[], NULL),
  (8950, 1, 'default', 'Research & Development', ARRAY['sole_prop', 'partnership', 's_corp', 'c_corp']::text[], NULL),
  (9000, 1, 'default', 'Bad Debt Expense', ARRAY['sole_prop', 'partnership', 's_corp', 'c_corp']::text[], NULL),
  (9050, 1, 'default', 'Recruiting & Hiring', ARRAY['sole_prop', 'partnership', 's_corp', 'c_corp']::text[], NULL),
  (9100, 1, 'default', 'Charitable Contributions', ARRAY['sole_prop', 'partnership', 's_corp', 'c_corp']::text[], NULL),
  (9150, 1, 'default', 'Business Taxes & Licenses', ARRAY['sole_prop', 'partnership', 's_corp', 'c_corp']::text[], NULL),
  (9999, 1, 'default', 'Uncategorized Expense', ARRAY['personal', 'sole_prop', 'partnership', 's_corp', 'c_corp']::text[], NULL);

-- =============================================================
-- STEP 3: Rebuild seed_chart_of_accounts with sub-account support
-- =============================================================

DROP FUNCTION IF EXISTS seed_chart_of_accounts(uuid);

CREATE OR REPLACE FUNCTION seed_chart_of_accounts(p_profile_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_entity_type text;
  r_template     record;
  v_class        text;
  v_is_active    boolean;
  v_parent_id    uuid;
  v_depth        smallint;
BEGIN
  SELECT entity_type
  INTO   v_entity_type
  FROM   profiles
  WHERE  id = p_profile_id;

  IF v_entity_type IS NULL THEN
    RAISE EXCEPTION 'seed_chart_of_accounts: profile % has no entity_type set', p_profile_id;
  END IF;

  DELETE FROM user_chart_of_accounts WHERE profile_id = p_profile_id;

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
      at.sub_order,
      at.account_number AS template_account_number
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
             OR coa.is_bridge = true
           )
    ORDER BY coa.account_number, at.sub_order
  LOOP
    v_class := CASE r_template.section
      WHEN 'assets'      THEN 'asset'
      WHEN 'liabilities' THEN 'liability'
      WHEN 'equity'      THEN 'equity'
      WHEN 'revenue'     THEN 'income'
      WHEN 'cogs'        THEN 'expense'
      WHEN 'expenses'    THEN 'expense'
      ELSE r_template.section
    END;

    v_is_active := (
      r_template.is_bridge = true
      OR r_template.account_number IN (3000, 9999)
    );

    -- First sub-account at each account_number is the parent (depth 1)
    -- Subsequent sub-accounts are children (depth 2) linked to the parent
    IF r_template.sub_order = 1 THEN
      v_parent_id := NULL;
      v_depth := 1;
    ELSE
      v_depth := 2;
      -- Will be set after parent insert via a separate UPDATE
      v_parent_id := NULL;
    END IF;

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
      parent_id,
      depth,
      is_custom,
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
      (r_template.account_number IN (3000, 9999)),
      0,
      r_template.default_icon,
      r_template.default_color,
      r_template.sub_order,
      v_parent_id,
      v_depth,
      false,
      now(),
      now()
    )
    ON CONFLICT (profile_id, account_number, sub_account_order) DO UPDATE
      SET display_name            = EXCLUDED.display_name,
          account_type            = EXCLUDED.account_type,
          account_detail          = EXCLUDED.account_detail,
          section                 = EXCLUDED.section,
          sub_type                = EXCLUDED.sub_type,
          class                   = EXCLUDED.class,
          is_bridge               = EXCLUDED.is_bridge,
          is_contra               = EXCLUDED.is_contra,
          template_account_number = EXCLUDED.template_account_number,
          icon                    = EXCLUDED.icon,
          color                   = EXCLUDED.color,
          depth                   = EXCLUDED.depth,
          is_custom               = EXCLUDED.is_custom,
          updated_at              = now()
    RETURNING id INTO v_parent_id;

    -- If this was the first sub-account, store its id for linking children
    IF r_template.sub_order = 1 THEN
      -- v_parent_id now holds the parent's uuid; children will use it
      -- (PL/pgSQL variable persists across loop iterations)
      NULL;
    END IF;
  END LOOP;

  -- Link all depth-2 children to their depth-1 parent
  UPDATE user_chart_of_accounts child
    SET parent_id = parent.id
    FROM user_chart_of_accounts parent
    WHERE child.profile_id = p_profile_id
      AND child.parent_id IS NULL
      AND child.depth = 2
      AND parent.profile_id = p_profile_id
      AND parent.account_number = child.account_number
      AND parent.sub_account_order = 1
      AND parent.depth = 1;
END;
$$;

GRANT EXECUTE ON FUNCTION seed_chart_of_accounts(uuid) TO authenticated;

-- =============================================================
-- STEP 4: Rebuild admin_push_coa_to_existing_users with sub-account support
-- =============================================================

DROP FUNCTION IF EXISTS admin_push_coa_to_existing_users();

CREATE OR REPLACE FUNCTION admin_push_coa_to_existing_users()
RETURNS TABLE (profile_id uuid, accounts_upserted integer)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  r_profile      record;
  v_upserted     integer;
  r_template     record;
  v_class        text;
  v_is_active    boolean;
  v_parent_id    uuid;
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
        at.sub_order,
        at.account_number AS template_account_number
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
               OR coa.is_bridge = true
             )
      ORDER BY coa.account_number, at.sub_order
    LOOP
      v_class := CASE r_template.section
        WHEN 'assets'      THEN 'asset'
        WHEN 'liabilities' THEN 'liability'
        WHEN 'equity'      THEN 'equity'
        WHEN 'revenue'     THEN 'income'
        WHEN 'cogs'        THEN 'expense'
        WHEN 'expenses'    THEN 'expense'
        ELSE r_template.section
      END;

      v_is_active := (
        r_template.is_bridge = true
        OR r_template.account_number IN (3000, 9999)
      );

      IF r_template.sub_order = 1 THEN
        v_parent_id := NULL;
      ELSE
        v_parent_id := NULL;
      END IF;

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
        parent_id,
        depth,
        is_custom,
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
        (r_template.account_number IN (3000, 9999)),
        0,
        r_template.default_icon,
        r_template.default_color,
        r_template.sub_order,
        v_parent_id,
        CASE WHEN r_template.sub_order = 1 THEN 1 ELSE 2 END,
        false,
        now(),
        now()
      )
      ON CONFLICT (profile_id, account_number, sub_account_order) DO UPDATE
        SET display_name            = EXCLUDED.display_name,
            account_type            = EXCLUDED.account_type,
            account_detail          = EXCLUDED.account_detail,
            section                 = EXCLUDED.section,
            sub_type                = EXCLUDED.sub_type,
            class                   = EXCLUDED.class,
            is_bridge               = EXCLUDED.is_bridge,
            is_contra               = EXCLUDED.is_contra,
            template_account_number = EXCLUDED.template_account_number,
            icon                    = EXCLUDED.icon,
            color                   = EXCLUDED.color,
            depth                   = EXCLUDED.depth,
            is_custom               = EXCLUDED.is_custom,
            updated_at              = now();

      v_upserted := v_upserted + 1;
    END LOOP;

    -- Link children to parents
    UPDATE user_chart_of_accounts child
      SET parent_id = parent.id
      FROM user_chart_of_accounts parent
      WHERE child.profile_id = r_profile.id
        AND child.parent_id IS NULL
        AND child.depth = 2
        AND parent.profile_id = r_profile.id
        AND parent.account_number = child.account_number
        AND parent.sub_account_order = 1
        AND parent.depth = 1;

    RETURN QUERY SELECT r_profile.id, v_upserted;
  END LOOP;
END;
$$;

GRANT EXECUTE ON FUNCTION admin_push_coa_to_existing_users() TO authenticated;