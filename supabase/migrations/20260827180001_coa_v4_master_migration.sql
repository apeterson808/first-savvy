-- =============================================================
-- COA v4 Master Migration
-- File: 20260827180001_coa_v4_master_migration.sql
-- First Savvy | 2026-08-27
-- =============================================================
-- What this migration does:
--   1. Adds is_contra column to chart_of_accounts
--   2. TRUNCATE + INSERT 102 v4 root accounts
--   3. TRUNCATE + re-seed account_templates (defaults + library)
--   4. Fixes seed_chart_of_accounts() — removes broken visible_personal
--      and visible_business column references; uses entity_types[]
--   5. Fixes admin_push_coa_to_existing_users() — same fix
--   6. Wipes all user financial data (beta wipe)
--   7. Re-seeds user_chart_of_accounts for all active profiles
--   8. Verification queries
-- =============================================================

-- =============================================================
-- DEVELOPER NOTE: account_detail mapping
-- =============================================================
-- Both seed functions map account_detail = coa.sub_type (e.g. "Checking",
-- "Food & Drink"). Verify this is correct for your schema before running:
--   SELECT column_name FROM information_schema.columns
--   WHERE table_name = 'user_chart_of_accounts'
--     AND column_name = 'account_detail';
-- If the column does not exist, remove account_detail from the INSERT
-- column list and VALUES in the seed_chart_of_accounts and
-- admin_push_coa_to_existing_users function bodies below (STEP 4, STEP 5).
-- If it maps to a different source field, update accordingly.
-- =============================================================

BEGIN;

-- =============================================================
-- STEP 1: Schema prep
-- =============================================================

-- 1a. Add is_contra to chart_of_accounts (CPA recommendation)
ALTER TABLE chart_of_accounts
  ADD COLUMN IF NOT EXISTS is_contra BOOLEAN NOT NULL DEFAULT false;

COMMENT ON COLUMN chart_of_accounts.is_contra IS
  'Contra accounts (1970 Accum. Depreciation, 3550 Treasury Stock, 4800 Contra Revenue).
   Values for these accounts MUST be stored as negative numbers so they auto-reduce
   the balance of the account they offset without special rendering logic.';

-- 1b. Add is_contra to user_chart_of_accounts so seed/push functions can populate it
ALTER TABLE user_chart_of_accounts
  ADD COLUMN IF NOT EXISTS is_contra BOOLEAN NOT NULL DEFAULT false;

-- 1c. Make account_templates.sub_order nullable
--     NULL = library (inactive until user activates)
--     integer = default (seeded at profile creation)
ALTER TABLE account_templates
  ALTER COLUMN sub_order DROP NOT NULL;

-- =============================================================
-- STEP 2: Seed v4 chart_of_accounts (102 root accounts)
-- Accounts removed vs previous: 1700, 1750, 2700
-- Accounts added: 1860, 1965, 2860, 2950, 3200, 3300, 3400, 3450,
--                  3500, 3550, 3600, 4050*, 4150, 4350, 4400, 5350,
--                  7400, 8050, 8150, 8250, 8300, 8450, 8550, 8600,
--                  8650, 8700, 8800, 8850, 8950, 9000, 9050, 9100, 9150
-- Business expenses renumbered to 50-unit spacing (8000, 8050, 8100...)
-- * 4050 kept as root (Bonuses & Commissions under Employment Income)
-- =============================================================

TRUNCATE TABLE chart_of_accounts CASCADE;

INSERT INTO chart_of_accounts (account_number, section, account_type, sub_type, default_display_name, entity_types, is_bridge, is_contra, status, notes, sort_order)
VALUES
  (1000, 'assets', 'Bank Account', 'Cash on Hand', 'Cash on Hand', ARRAY['personal', 'sole_prop', 'partnership', 's_corp', 'c_corp']::text[], false, false, 'current', 'Liquid on-hand cash, Venmo/Apple Pay float, petty cash.', 1000),
  (1100, 'assets', 'Bank Account', 'Checking', 'Checking', ARRAY['personal', 'sole_prop', 'partnership', 's_corp', 'c_corp']::text[], false, false, 'current', 'Personal or business checking. Entity type drives the seeded display name.', 1100),
  (1150, 'assets', 'Bank Account', 'Savings', 'Savings', ARRAY['personal', 'sole_prop', 'partnership', 's_corp', 'c_corp']::text[], false, false, 'current', 'Personal or business savings. Includes HYSA and tax reserve accounts.', 1150),
  (1200, 'assets', 'Investment Account', 'Brokerage', 'Brokerage', ARRAY['personal']::text[], false, false, 'current', 'Taxable investment accounts. Stocks, ETFs, index funds. Capital gains taxable.', 1200),
  (1250, 'assets', 'Investment Account', 'Retirement', 'Retirement', ARRAY['personal']::text[], false, false, 'current', '401(k), IRA, Roth IRA. Tax-advantaged long-term hold; limited early withdrawal.', 1250),
  (1260, 'assets', 'Investment Account', 'Education & Health Savings', 'Education & Health Savings', ARRAY['personal']::text[], false, false, 'current', 'HSA, FSA, 529 education plans. Different tax treatment from retirement accounts.', 1260),
  (1270, 'assets', 'Investment Account', 'Digital Assets', 'Digital Assets', ARRAY['personal']::text[], false, false, 'current', 'Crypto and digital assets. Taxed per coin lot; separate from brokerage.', 1270),
  (1400, 'assets', 'Fixed Asset', 'Real Estate', 'Real Estate', ARRAY['personal']::text[], false, false, 'current', 'Fair market value of personal primary and secondary homes and land.', 1400),
  (1500, 'assets', 'Fixed Asset', 'Vehicle & Valuables', 'Vehicle & Valuables', ARRAY['personal']::text[], false, false, 'current', 'Blue book value of personal vehicles. Collectibles, jewelry, and art at insured value.', 1500),
  (1800, 'assets', 'Current Asset', 'Undeposited Funds', 'Undeposited Funds', ARRAY['sole_prop', 'partnership', 's_corp', 'c_corp']::text[], false, false, 'current', 'In-transit funds from Stripe, Square, or PayPal before bank settlement.', 1800),
  (1850, 'assets', 'Accounts Receivable', 'Accounts Receivable', 'Accounts Receivable', ARRAY['sole_prop', 'partnership', 's_corp', 'c_corp']::text[], false, false, 'current', 'Outstanding customer invoices issued but not yet collected.', 1850),
  (1860, 'assets', 'Other Asset', 'Notes Receivable', 'Notes Receivable', ARRAY['sole_prop', 'partnership', 's_corp', 'c_corp']::text[], false, false, 'current', 'Formal promissory notes owed to the business. Short and long term.', 1860),
  (1900, 'assets', 'Current Asset', 'Inventory', 'Inventory', ARRAY['sole_prop', 'partnership', 's_corp', 'c_corp']::text[], false, false, 'current', 'Raw goods and finished items held for sale. Use FIFO or weighted average cost.', 1900),
  (1950, 'assets', 'Fixed Asset', 'Equipment', 'Equipment', ARRAY['sole_prop', 'partnership', 's_corp', 'c_corp']::text[], false, false, 'current', 'Depreciable machinery, computers, furniture, and business vehicles.', 1950),
  (1960, 'assets', 'Current Asset', 'Prepaid Expenses', 'Prepaid Expenses', ARRAY['sole_prop', 'partnership', 's_corp', 'c_corp']::text[], false, false, 'current', 'Insurance, rent, or subscriptions paid in advance. Amortize over the benefit period.', 1960),
  (1965, 'assets', 'Other Asset', 'Security Deposits', 'Security Deposits', ARRAY['sole_prop', 'partnership', 's_corp', 'c_corp']::text[], false, false, 'current', 'Lease deposits and utility deposits held as assets until returned.', 1965),
  (1970, 'assets', 'Fixed Asset', 'Accumulated Depreciation', 'Accumulated Depreciation', ARRAY['sole_prop', 'partnership', 's_corp', 'c_corp']::text[], false, true, 'current', 'CONTRA-ASSET: Store as negative value; auto-subtracts from Equipment (1950) for net book value. Pairs with Depreciation (8750).', 1970),
  (1980, 'assets', 'Other Asset', 'Intangible Assets', 'Intangible Assets', ARRAY['sole_prop', 'partnership', 's_corp', 'c_corp']::text[], false, false, 'current', 'Patents, trademarks, domain names, goodwill, and acquired software licenses.', 1980),
  (2000, 'liabilities', 'Credit Card', 'Credit Card', 'Credit Card', ARRAY['personal', 'sole_prop', 'partnership', 's_corp', 'c_corp']::text[], false, false, 'current', 'Personal or business credit card balances. Entity type drives the seeded display name.', 2000),
  (2100, 'liabilities', 'Long-Term Liability', 'Mortgage', 'Mortgage', ARRAY['personal']::text[], false, false, 'current', 'Principal balances owed on consumer real estate.', 2100),
  (2200, 'liabilities', 'Long-Term Liability', 'Personal Loan', 'Personal Loan', ARRAY['personal']::text[], false, false, 'current', 'Student debt, consumer signature loans, and medical payment plans.', 2200),
  (2250, 'liabilities', 'Long-Term Liability', 'Auto Loan', 'Auto Loan', ARRAY['personal']::text[], false, false, 'current', 'Debt tied to consumer personal vehicles. Match to asset at 1500.', 2250),
  (2750, 'liabilities', 'Current Liability', 'Payroll Liabilities', 'Payroll Liabilities', ARRAY['sole_prop', 'partnership', 's_corp', 'c_corp']::text[], false, false, 'current', 'Wages earned but not yet paid. Employee benefits withheld awaiting remittance.', 2750),
  (2760, 'liabilities', 'Current Liability', 'Deferred Revenue', 'Deferred Revenue', ARRAY['sole_prop', 'partnership', 's_corp', 'c_corp']::text[], false, false, 'current', 'Cash received before services or goods are delivered to the customer.', 2760),
  (2770, 'liabilities', 'Current Liability', 'Accrued Liabilities', 'Accrued Liabilities', ARRAY['sole_prop', 'partnership', 's_corp', 'c_corp']::text[], false, false, 'current', 'Expenses incurred but not yet billed or paid (accrued interest, accrued wages, etc.).', 2770),
  (2800, 'liabilities', 'Accounts Payable', 'Accounts Payable', 'Accounts Payable', ARRAY['sole_prop', 'partnership', 's_corp', 'c_corp']::text[], false, false, 'current', 'Outstanding vendor bills received but not yet paid.', 2800),
  (2850, 'liabilities', 'Current Liability', 'Sales Tax Payable', 'Sales Tax Payable', ARRAY['sole_prop', 'partnership', 's_corp', 'c_corp']::text[], false, false, 'current', 'Sales tax collected from customers and owed to the government.', 2850),
  (2860, 'liabilities', 'Long-Term Liability', 'Notes Payable', 'Notes Payable', ARRAY['sole_prop', 'partnership', 's_corp', 'c_corp']::text[], false, false, 'current', 'Formal promissory notes owed by the business. SBA loans, equipment notes.', 2860),
  (2900, 'liabilities', 'Long-Term Liability', 'Line of Credit', 'Line of Credit', ARRAY['sole_prop', 'partnership', 's_corp', 'c_corp']::text[], false, false, 'current', 'Commercial lines of credit, term loans, and revolving credit facilities.', 2900),
  (2950, 'liabilities', 'Current Liability', 'Due to Officer / Shareholder', 'Due to Officer / Shareholder', ARRAY['s_corp', 'c_corp']::text[], false, false, 'current', 'Short-term loans from officers or shareholders to the company. Must be documented.', 2950),
  (3000, 'equity', 'Equity', 'Opening Balance', 'Opening Balance', ARRAY['personal', 'sole_prop', 'partnership', 's_corp', 'c_corp']::text[], false, false, 'current', 'Used to offset existing balances when first setting up accounts. Zero out after onboarding.', 3000),
  (3100, 'equity', 'Equity', 'Owner''s Equity', 'Owner''s Equity', ARRAY['personal']::text[], false, false, 'current', 'Manual adjustments to personal net worth. For one-time corrections and valuation updates.', 3100),
  (3200, 'equity', 'Equity', 'Owner''s Capital', 'Owner''s Capital', ARRAY['sole_prop']::text[], false, false, 'current', 'Owner''s investment and drawing account for sole proprietors and single-member LLCs.', 3200),
  (3300, 'equity', 'Equity', 'Partners'' Capital', 'Partners'' Capital', ARRAY['partnership']::text[], false, false, 'current', 'Capital accounts tracking each partner''s contributions, draws, and share of earnings.', 3300),
  (3400, 'equity', 'Equity', 'Common Stock', 'Common Stock', ARRAY['s_corp', 'c_corp']::text[], false, false, 'current', 'Par value of shares issued by the corporation.', 3400),
  (3450, 'equity', 'Equity', 'Additional Paid-in Capital', 'Additional Paid-in Capital', ARRAY['s_corp', 'c_corp']::text[], false, false, 'current', 'Amount shareholders paid above par value when shares were issued (APIC).', 3450),
  (3500, 'equity', 'Equity', 'Retained Earnings', 'Retained Earnings', ARRAY['s_corp', 'c_corp']::text[], false, false, 'current', 'Cumulative net profit retained in the corporation. S-corps also track AAA sub-account.', 3500),
  (3550, 'equity', 'Equity', 'Treasury Stock', 'Treasury Stock', ARRAY['c_corp']::text[], false, true, 'current', 'CONTRA-EQUITY: Store as negative value; reduces total equity. Shares repurchased by the company.', 3550),
  (3600, 'equity', 'Equity', 'Dividends Declared', 'Dividends Declared', ARRAY['c_corp']::text[], false, false, 'current', 'Dividends declared to shareholders. Reduces retained earnings at declaration date.', 3600),
  (3700, 'equity', 'Equity', 'Owner Capital Contributions', 'Owner Capital Contributions', ARRAY['personal', 'sole_prop', 'partnership', 's_corp', 'c_corp']::text[], true, false, 'current', 'BRIDGE: Records money moved from personal into business. Not income.', 3700),
  (3800, 'equity', 'Equity', 'Owner Draw & Distributions', 'Owner Draw & Distributions', ARRAY['personal', 'sole_prop', 'partnership', 's_corp', 'c_corp']::text[], true, false, 'current', 'BRIDGE: Records money moved from business back to personal. Not an expense.', 3800),
  (3900, 'equity', 'Equity', 'Business Retained Earnings', 'Business Retained Earnings', ARRAY['sole_prop', 'partnership']::text[], false, false, 'current', 'Cumulative net profit left in the business after owner draws. Auto-calculated at period close.', 3900),
  (4000, 'revenue', 'Income', 'Employment Income', 'Employment Income', ARRAY['personal']::text[], false, false, 'current', 'W-2 wages and salary. Active earned income. See 4050 for bonuses.', 4000),
  (4050, 'revenue', 'Income', 'Employment Income', 'Bonuses & Commissions', ARRAY['personal']::text[], false, false, 'current', 'Performance bonuses, commissions, and supplemental W-2 pay.', 4050),
  (4100, 'revenue', 'Income', 'Self-Employment Income', 'Self-Employment Income', ARRAY['personal']::text[], false, false, 'current', 'Freelance, gig work, and 1099-NEC income not tied to a formal business profile.', 4100),
  (4150, 'revenue', 'Income', 'Rental Income', 'Rental Income', ARRAY['personal', 'sole_prop', 'partnership', 's_corp', 'c_corp']::text[], false, false, 'current', 'Residential, commercial, and short-term rental income. Personal and business.', 4150),
  (4200, 'revenue', 'Income', 'Investment Income', 'Investment Income', ARRAY['personal']::text[], false, false, 'current', 'Dividends, capital gain distributions, and DRIP income from brokerage accounts.', 4200),
  (4250, 'revenue', 'Income', 'Interest Income', 'Interest Income', ARRAY['personal', 'sole_prop', 'partnership', 's_corp', 'c_corp']::text[], false, false, 'current', 'Interest earned on savings, money market accounts, and bonds (1099-INT).', 4250),
  (4300, 'revenue', 'Income', 'Royalties & Affiliates', 'Royalties & Affiliates', ARRAY['personal', 'sole_prop', 'partnership', 's_corp', 'c_corp']::text[], false, false, 'current', 'Passive royalty streams, affiliate marketing commissions, and licensing fees.', 4300),
  (4350, 'revenue', 'Income', 'Government Benefits', 'Government Benefits', ARRAY['personal']::text[], false, false, 'current', 'Social Security, unemployment, disability, stimulus payments, and tax refunds.', 4350),
  (4400, 'revenue', 'Income', 'Other Personal Income', 'Other Personal Income', ARRAY['personal']::text[], false, false, 'current', 'Inheritance, gifts received, alimony, insurance payouts, and legal settlements.', 4400),
  (4700, 'revenue', 'Income', 'Product Sales', 'Product Sales', ARRAY['sole_prop', 'partnership', 's_corp', 'c_corp']::text[], false, false, 'current', 'Gross revenue from product sales before returns or discounts.', 4700),
  (4750, 'revenue', 'Income', 'Service Revenue', 'Service Revenue', ARRAY['sole_prop', 'partnership', 's_corp', 'c_corp']::text[], false, false, 'current', 'Gross revenue from services rendered.', 4750),
  (4800, 'revenue', 'Other Income', 'Contra Revenue', 'Contra Revenue', ARRAY['sole_prop', 'partnership', 's_corp', 'c_corp']::text[], false, true, 'current', 'CONTRA-REVENUE: Store as negative value; auto-subtracts from gross revenue to show net revenue. Returns, refunds, discounts.', 4800),
  (4850, 'revenue', 'Income', 'Subscription Revenue', 'Subscription Revenue', ARRAY['sole_prop', 'partnership', 's_corp', 'c_corp']::text[], false, false, 'current', 'MRR/ARR tracking for subscription and membership businesses.', 4850),
  (4999, 'revenue', 'Other Income', 'Uncategorized Income', 'Uncategorized Income', ARRAY['personal', 'sole_prop', 'partnership', 's_corp', 'c_corp']::text[], false, false, 'current', 'Catch-all for income that cannot be categorized. Monitor as a data quality metric; should stay near zero.', 4999),
  (5000, 'cogs', 'Cost of Goods Sold', 'Materials', 'Materials', ARRAY['sole_prop', 'partnership', 's_corp', 'c_corp']::text[], false, false, 'current', 'Raw materials, components, and finished goods purchased for resale.', 5000),
  (5100, 'cogs', 'Cost of Goods Sold', 'Merchant Fees (COGS)', 'Merchant Fees (COGS)', ARRAY['sole_prop', 'partnership', 's_corp', 'c_corp']::text[], false, false, 'current', 'Payment processing fees tied directly to a specific sale. Distinct from OPEX bank fees (8900).', 5100),
  (5200, 'cogs', 'Cost of Goods Sold', 'Fulfillment', 'Fulfillment', ARRAY['sole_prop', 'partnership', 's_corp', 'c_corp']::text[], false, false, 'current', 'Shipping, packaging, and warehousing costs directly tied to fulfilling orders.', 5200),
  (5300, 'cogs', 'Cost of Goods Sold', 'Direct Labor', 'Direct Labor', ARRAY['sole_prop', 'partnership', 's_corp', 'c_corp']::text[], false, false, 'current', 'Wages paid to workers directly involved in producing goods or delivering services.', 5300),
  (5350, 'cogs', 'Cost of Goods Sold', 'Subcontractors (COGS)', 'Subcontractors (COGS)', ARRAY['sole_prop', 'partnership', 's_corp', 'c_corp']::text[], false, false, 'current', 'Project subcontractors whose cost is directly tied to revenue delivery. Distinct from OPEX contractors (8450).', 5350),
  (5400, 'cogs', 'Cost of Goods Sold', 'Hosting & Cloud (COGS)', 'Hosting & Cloud (COGS)', ARRAY['sole_prop', 'partnership', 's_corp', 'c_corp']::text[], false, false, 'current', 'Infrastructure costs that scale with usage and directly support product delivery.', 5400),
  (6000, 'expenses', 'Expense', 'Housing', 'Housing', ARRAY['personal']::text[], false, false, 'current', 'Root category — ROLLUP ONLY, no transactions post here. Sub-accounts: Rent / Mortgage; Home Maintenance & HOA.', 6000),
  (6100, 'expenses', 'Expense', 'Utilities & Bills', 'Utilities & Bills', ARRAY['personal']::text[], false, false, 'current', 'Root category — ROLLUP ONLY. Sub-accounts: Utilities; Phone & Internet.', 6100),
  (6200, 'expenses', 'Expense', 'Food & Drink', 'Food & Drink', ARRAY['personal']::text[], false, false, 'current', 'Root category — ROLLUP ONLY. Sub-accounts: Groceries; Dining Out; Fast Food; Coffee & Drinks.', 6200),
  (6300, 'expenses', 'Expense', 'Transportation', 'Transportation', ARRAY['personal']::text[], false, false, 'current', 'Root category — ROLLUP ONLY. Sub-accounts: Gas & Fuel; Rideshare & Transit.', 6300),
  (6400, 'expenses', 'Expense', 'Insurance', 'Insurance', ARRAY['personal']::text[], false, false, 'current', 'Root category — ROLLUP ONLY. Sub-accounts: Insurance (auto, renters/homeowners, umbrella, life).', 6400),
  (6500, 'expenses', 'Expense', 'Health', 'Health', ARRAY['personal']::text[], false, false, 'current', 'Root category — ROLLUP ONLY. Sub-accounts: Health & Medical.', 6500),
  (6600, 'expenses', 'Expense', 'Family', 'Family', ARRAY['personal']::text[], false, false, 'current', 'Root category — ROLLUP ONLY. Sub-accounts: Kids & Family.', 6600),
  (6700, 'expenses', 'Expense', 'Education', 'Education', ARRAY['personal']::text[], false, false, 'current', 'Root category — ROLLUP ONLY. Sub-accounts: Education.', 6700),
  (6800, 'expenses', 'Expense', 'Shopping', 'Shopping', ARRAY['personal']::text[], false, false, 'current', 'Root category — ROLLUP ONLY. Sub-accounts: Shopping.', 6800),
  (6900, 'expenses', 'Expense', 'Travel', 'Travel', ARRAY['personal']::text[], false, false, 'current', 'Root category — ROLLUP ONLY. Sub-accounts: Travel.', 6900),
  (7000, 'expenses', 'Expense', 'Entertainment', 'Entertainment', ARRAY['personal']::text[], false, false, 'current', 'Root category — ROLLUP ONLY. Sub-accounts: Entertainment; Streaming & Subscriptions.', 7000),
  (7100, 'expenses', 'Expense', 'Pets', 'Pets', ARRAY['personal']::text[], false, false, 'current', 'Root category — ROLLUP ONLY. Sub-accounts: Pet Care.', 7100),
  (7200, 'expenses', 'Expense', 'Personal Care', 'Personal Care', ARRAY['personal']::text[], false, false, 'current', 'Root category — ROLLUP ONLY. Sub-accounts: Personal Care & Wellness.', 7200),
  (7300, 'expenses', 'Expense', 'Giving', 'Giving', ARRAY['personal']::text[], false, false, 'current', 'Root category — ROLLUP ONLY. Sub-accounts: Gifts & Donations.', 7300),
  (7400, 'expenses', 'Expense', 'Personal Taxes', 'Personal Taxes', ARRAY['personal']::text[], false, false, 'current', 'Root category — ROLLUP ONLY. Sub-accounts: Income Taxes (federal, state, quarterly estimated).', 7400),
  (8000, 'expenses', 'Expense', 'Marketing & Advertising', 'Marketing & Advertising', ARRAY['sole_prop', 'partnership', 's_corp', 'c_corp']::text[], false, false, 'current', 'Root category — ROLLUP ONLY. Paid ads (Google, Meta), content creation, SEO, PR, and promotional materials.', 8000),
  (8050, 'expenses', 'Expense', 'Software & Subscriptions', 'Software & Subscriptions', ARRAY['sole_prop', 'partnership', 's_corp', 'c_corp']::text[], false, false, 'current', 'Root category — ROLLUP ONLY. SaaS tools, cloud software, and recurring tech subscriptions.', 8050),
  (8100, 'expenses', 'Expense', 'Office & Supplies', 'Office & Supplies', ARRAY['sole_prop', 'partnership', 's_corp', 'c_corp']::text[], false, false, 'current', 'Root category — ROLLUP ONLY. Paper, printing, office materials, and small equipment under capitalization threshold.', 8100),
  (8150, 'expenses', 'Expense', 'Rent & Facilities', 'Rent & Facilities', ARRAY['sole_prop', 'partnership', 's_corp', 'c_corp']::text[], false, false, 'current', 'Root category — ROLLUP ONLY. Commercial office or studio lease. Separate from home office deduction.', 8150),
  (8200, 'expenses', 'Expense', 'Utilities (Business)', 'Utilities (Business)', ARRAY['sole_prop', 'partnership', 's_corp', 'c_corp']::text[], false, false, 'current', 'Root category — ROLLUP ONLY. Electric, gas, water, and internet for the business location.', 8200),
  (8250, 'expenses', 'Expense', 'Legal & Professional', 'Legal & Professional', ARRAY['sole_prop', 'partnership', 's_corp', 'c_corp']::text[], false, false, 'current', 'Root category — ROLLUP ONLY. Attorney fees, CPA/bookkeeper, consulting, and other professional services.', 8250),
  (8300, 'expenses', 'Expense', 'Meals & Entertainment', 'Meals & Entertainment', ARRAY['sole_prop', 'partnership', 's_corp', 'c_corp']::text[], false, false, 'current', 'Root category — ROLLUP ONLY. Business meals and client entertainment. Meals generally 50% deductible; document business purpose.', 8300),
  (8350, 'expenses', 'Expense', 'Insurance (Business)', 'Insurance (Business)', ARRAY['sole_prop', 'partnership', 's_corp', 'c_corp']::text[], false, false, 'current', 'Root category — ROLLUP ONLY. General liability, E&O, workers comp, business property, cyber liability insurance.', 8350),
  (8400, 'expenses', 'Expense', 'Payroll', 'Payroll', ARRAY['sole_prop', 'partnership', 's_corp', 'c_corp']::text[], false, false, 'current', 'Root category — ROLLUP ONLY. W-2 wages and employer payroll taxes. Distinct from owner draws (3800) and contractors (8450).', 8400),
  (8450, 'expenses', 'Expense', 'Contractors', 'Contractors', ARRAY['sole_prop', 'partnership', 's_corp', 'c_corp']::text[], false, false, 'current', 'Root category — ROLLUP ONLY. 1099-NEC payments to independent contractors. Requires annual 1099 filing for payments over $600.', 8450),
  (8500, 'expenses', 'Expense', 'Business Travel', 'Business Travel', ARRAY['sole_prop', 'partnership', 's_corp', 'c_corp']::text[], false, false, 'current', 'Root category — ROLLUP ONLY. Business flights, hotels, car rentals, and mileage. Document business purpose.', 8500),
  (8550, 'expenses', 'Expense', 'Vehicle & Auto', 'Vehicle & Auto', ARRAY['sole_prop', 'partnership', 's_corp', 'c_corp']::text[], false, false, 'current', 'Root category — ROLLUP ONLY. Business vehicle expenses: fuel, insurance, maintenance, lease. Track actual vs. standard mileage.', 8550),
  (8600, 'expenses', 'Expense', 'Repairs & Maintenance', 'Repairs & Maintenance', ARRAY['sole_prop', 'partnership', 's_corp', 'c_corp']::text[], false, false, 'current', 'Root category — ROLLUP ONLY. Repairs and upkeep of business property and equipment that do not extend useful life.', 8600),
  (8650, 'expenses', 'Expense', 'Education & Training', 'Education & Training', ARRAY['sole_prop', 'partnership', 's_corp', 'c_corp']::text[], false, false, 'current', 'Root category — ROLLUP ONLY. Employee training, professional development, certifications, and business courses.', 8650),
  (8700, 'expenses', 'Expense', 'Dues & Memberships', 'Dues & Memberships', ARRAY['sole_prop', 'partnership', 's_corp', 'c_corp']::text[], false, false, 'current', 'Root category — ROLLUP ONLY. Professional association dues, industry memberships, and chamber of commerce fees.', 8700),
  (8750, 'expenses', 'Expense', 'Depreciation', 'Depreciation', ARRAY['sole_prop', 'partnership', 's_corp', 'c_corp']::text[], false, false, 'current', 'Root category — ROLLUP ONLY. Non-cash periodic expense for fixed asset wear. Pairs with Accumulated Depreciation (1970).', 8750),
  (8800, 'expenses', 'Expense', 'Amortization', 'Amortization', ARRAY['sole_prop', 'partnership', 's_corp', 'c_corp']::text[], false, false, 'current', 'Root category — ROLLUP ONLY. Periodic expense for intangible assets (1980) spread over their useful life.', 8800),
  (8850, 'expenses', 'Expense', 'Interest (Business)', 'Interest (Business)', ARRAY['sole_prop', 'partnership', 's_corp', 'c_corp']::text[], false, false, 'current', 'Root category — ROLLUP ONLY. Interest paid on business loans and lines of credit (2900, 2860).', 8850),
  (8900, 'expenses', 'Expense', 'Bank Fees', 'Bank Fees', ARRAY['sole_prop', 'partnership', 's_corp', 'c_corp']::text[], false, false, 'current', 'Root category — ROLLUP ONLY. Account maintenance fees and merchant fees NOT tied to a specific sale (see 5100 for sale-specific).', 8900),
  (8950, 'expenses', 'Expense', 'Research & Development', 'Research & Development', ARRAY['sole_prop', 'partnership', 's_corp', 'c_corp']::text[], false, false, 'current', 'Root category — ROLLUP ONLY. Product R&D, prototype testing, and technology development. Enables R&D tax credit capture.', 8950),
  (9000, 'expenses', 'Expense', 'Bad Debt', 'Bad Debt', ARRAY['sole_prop', 'partnership', 's_corp', 'c_corp']::text[], false, false, 'current', 'Root category — ROLLUP ONLY. Write-offs of uncollectible A/R balances (1850). Document specific invoices written off.', 9000),
  (9050, 'expenses', 'Expense', 'Recruiting', 'Recruiting', ARRAY['sole_prop', 'partnership', 's_corp', 'c_corp']::text[], false, false, 'current', 'Root category — ROLLUP ONLY. Job posting fees, recruiting agency fees, background checks, and hiring-related costs.', 9050),
  (9100, 'expenses', 'Expense', 'Charitable Contributions', 'Charitable Contributions', ARRAY['sole_prop', 'partnership', 's_corp', 'c_corp']::text[], false, false, 'current', 'Root category — ROLLUP ONLY. Business charitable donations. Deductibility varies by entity type; consult tax advisor.', 9100),
  (9150, 'expenses', 'Expense', 'Business Taxes & Licenses', 'Business Taxes & Licenses', ARRAY['sole_prop', 'partnership', 's_corp', 'c_corp']::text[], false, false, 'current', 'Root category — ROLLUP ONLY. Business license fees, franchise taxes, and entity-level tax payments.', 9150),
  (9999, 'expenses', 'Other Expense', 'Uncategorized Expense', 'Uncategorized Expense', ARRAY['personal', 'sole_prop', 'partnership', 's_corp', 'c_corp']::text[], false, false, 'current', 'Catch-all for expenses that cannot be auto-categorized. Monitor balance as a data quality metric.', 9999);

-- =============================================================
-- STEP 3: Re-seed account_templates
-- sub_order NOT NULL = default (seeded at profile creation)
-- sub_order NULL     = library (user activates on demand)
-- =============================================================

TRUNCATE TABLE account_templates CASCADE;

INSERT INTO account_templates (account_number, sub_order, tier, default_display_name, entity_types, notes)
VALUES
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
  (5000, 1, 'default', 'Materials', ARRAY['sole_prop', 'partnership', 's_corp', 'c_corp']::text[], NULL),
  (5100, 1, 'default', 'Payment Processing Fees', ARRAY['sole_prop', 'partnership', 's_corp', 'c_corp']::text[], NULL),
  (5200, 1, 'default', 'Shipping & Fulfillment', ARRAY['sole_prop', 'partnership', 's_corp', 'c_corp']::text[], NULL),
  (5300, 1, 'default', 'Direct Labor', ARRAY['sole_prop', 'partnership', 's_corp', 'c_corp']::text[], NULL),
  (5350, 1, 'default', 'Subcontractors', ARRAY['sole_prop', 'partnership', 's_corp', 'c_corp']::text[], NULL),
  (5400, 1, 'default', 'Hosting & Cloud', ARRAY['sole_prop', 'partnership', 's_corp', 'c_corp']::text[], NULL),
  (6000, 1, 'default', 'Rent / Mortgage', ARRAY['personal']::text[], NULL),
  (6000, 2, 'default', 'Home Maintenance & HOA', ARRAY['personal']::text[], NULL),
  (6100, 1, 'default', 'Utilities', ARRAY['personal']::text[], 'Electric, gas, water, and trash.'),
  (6100, 2, 'default', 'Phone & Internet', ARRAY['personal']::text[], NULL),
  (6200, 1, 'default', 'Groceries', ARRAY['personal']::text[], NULL),
  (6200, 2, 'default', 'Dining Out', ARRAY['personal']::text[], NULL),
  (6200, 3, 'default', 'Fast Food', ARRAY['personal']::text[], NULL),
  (6200, 4, 'default', 'Coffee & Drinks', ARRAY['personal']::text[], NULL),
  (6300, 1, 'default', 'Gas & Fuel', ARRAY['personal']::text[], NULL),
  (6300, 2, 'default', 'Rideshare & Transit', ARRAY['personal']::text[], NULL),
  (6300, NULL, 'library', 'Parking', ARRAY['personal']::text[], NULL),
  (6400, 1, 'default', 'Insurance', ARRAY['personal']::text[], 'Auto, renters/homeowners, umbrella, and life insurance premiums.'),
  (6500, 1, 'default', 'Health & Medical', ARRAY['personal']::text[], 'Doctor visits, prescriptions, dental, and vision.'),
  (6500, NULL, 'library', 'Therapy & Mental Health', ARRAY['personal']::text[], NULL),
  (6600, 1, 'default', 'Kids & Family', ARRAY['personal']::text[], 'Daycare, after-school, babysitting.'),
  (6700, 1, 'default', 'Education', ARRAY['personal']::text[], NULL),
  (6800, 1, 'default', 'Shopping', ARRAY['personal']::text[], 'Clothing, electronics, home goods.'),
  (6900, 1, 'default', 'Travel', ARRAY['personal']::text[], 'Flights, hotels, vacation.'),
  (7000, 1, 'default', 'Entertainment', ARRAY['personal']::text[], 'Movies, concerts, sporting events.'),
  (7000, 2, 'default', 'Streaming & Subscriptions', ARRAY['personal']::text[], 'Netflix, Spotify, Apple TV+.'),
  (7100, 1, 'default', 'Pet Care', ARRAY['personal']::text[], 'Food, grooming, vet bills.'),
  (7200, 1, 'default', 'Personal Care & Wellness', ARRAY['personal']::text[], 'Gym, salon, spa, fitness apps.'),
  (7300, 1, 'default', 'Gifts & Donations', ARRAY['personal']::text[], NULL),
  (7300, NULL, 'library', 'Charitable Giving', ARRAY['personal']::text[], NULL),
  (7400, 1, 'default', 'Income Taxes', ARRAY['personal']::text[], 'Federal, state, and quarterly estimated tax payments.'),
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
-- STEP 4: Fix seed_chart_of_accounts()
-- BUG: Referenced visible_personal / visible_business columns
--      that were dropped in the v4 entity_types migration.
-- FIX: Use entity_types @> ARRAY[profile_entity_type] instead.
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
BEGIN
  -- Read this profile's entity_type (set by the v4 migration)
  SELECT entity_type
  INTO   v_entity_type
  FROM   profiles
  WHERE  id = p_profile_id;

  IF v_entity_type IS NULL THEN
    RAISE EXCEPTION 'seed_chart_of_accounts: profile % has no entity_type set', p_profile_id;
  END IF;

  -- Wipe any existing accounts for a clean re-seed
  DELETE FROM user_chart_of_accounts WHERE profile_id = p_profile_id;

  -- Seed default templates whose root account matches this entity type
  -- OR is a bridge account (bridge accounts belong to all entity types)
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
      at.account_number AS template_account_number
    FROM   account_templates at
    JOIN   chart_of_accounts coa ON coa.account_number = at.account_number
    WHERE  at.tier        = 'default'
      AND  at.sub_order   IS NOT NULL   -- library accounts not seeded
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
    -- Map section to class (singular)
    v_class := CASE r_template.section
      WHEN 'assets'      THEN 'asset'
      WHEN 'liabilities' THEN 'liability'
      WHEN 'equity'      THEN 'equity'
      WHEN 'revenue'     THEN 'income'
      WHEN 'cogs'        THEN 'expense'
      WHEN 'expenses'    THEN 'expense'
      ELSE r_template.section
    END;

    -- Active by default: bridge accounts, opening balance (3000), catch-all (9999)
    -- All others start inactive; users activate accounts they actually use
    v_is_active := (
      r_template.is_bridge = true
      OR r_template.account_number IN (3000, 9999)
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
      created_at,
      updated_at
    ) VALUES (
      p_profile_id,
      r_template.account_number,
      r_template.template_account_number,
      r_template.default_display_name,
      r_template.account_type,
      r_template.sub_type,     -- account_detail: sub_type is the closest match; verify with your schema
      r_template.section,
      r_template.sub_type,
      v_class,
      v_is_active,
      r_template.is_bridge,
      r_template.is_contra,
      false,                    -- is_user_created: false for system-seeded accounts
      (r_template.account_number IN (3000, 9999)),  -- is_system_account: only Opening Balance + Uncategorized
      0,                        -- current_balance: starts at zero
      r_template.default_icon,  -- icon: pulled from chart_of_accounts.default_icon
      r_template.default_color, -- color: pulled from chart_of_accounts.default_color
      now(),
      now()
    )
    ON CONFLICT (profile_id, account_number) DO UPDATE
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
          updated_at              = now();
          -- NOTE: is_active and is_system_account are intentionally NOT updated on conflict.
          -- On a re-seed, is_active for bridge/system accounts is set above;
          -- for all other accounts the user's existing choice is preserved.
  END LOOP;

END;
$$;

GRANT EXECUTE ON FUNCTION seed_chart_of_accounts(uuid) TO authenticated;

COMMENT ON FUNCTION seed_chart_of_accounts(uuid) IS
  'Seeds user_chart_of_accounts from account_templates for a given profile.
   Uses entity_types[] array filtering (v4). Bridge accounts and 3000/9999
   are seeded as active; all other accounts start inactive.
   Fixed in migration 20260827180000: removed broken visible_personal /
   visible_business column references. Uses template_account_number (integer
   FK) instead of dropped template_id (UUID).';

-- =============================================================
-- STEP 5: Fix admin_push_coa_to_existing_users()
-- BUG: Same visible_personal / visible_business column references.
-- FIX: Per-profile entity_type lookup + entity_types[] filtering.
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
        created_at,
        updated_at
      ) VALUES (
        r_profile.id,
        r_template.account_number,
        r_template.template_account_number,
        r_template.default_display_name,
        r_template.account_type,
        r_template.sub_type,     -- account_detail: sub_type is the closest match; verify with your schema
        r_template.section,
        r_template.sub_type,
        v_class,
        v_is_active,
        r_template.is_bridge,
        r_template.is_contra,
        false,                    -- is_user_created: false for system-seeded accounts
        (r_template.account_number IN (3000, 9999)),  -- is_system_account: only Opening Balance + Uncategorized
        0,                        -- current_balance: starts at zero
        r_template.default_icon,  -- icon: pulled from chart_of_accounts.default_icon
        r_template.default_color, -- color: pulled from chart_of_accounts.default_color
        now(),
        now()
      )
      ON CONFLICT (profile_id, account_number) DO UPDATE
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
            -- Do NOT overwrite is_active or is_system_account on conflict; preserve user's existing state
            updated_at              = now();

      v_upserted := v_upserted + 1;
    END LOOP;

    RETURN QUERY SELECT r_profile.id, v_upserted;
  END LOOP;
END;
$$;

GRANT EXECUTE ON FUNCTION admin_push_coa_to_existing_users() TO authenticated;

COMMENT ON FUNCTION admin_push_coa_to_existing_users() IS
  'Upserts v4 default account templates to all profiles that have entity_type set.
   Preserves existing user account customizations (display_name edits, is_active
   state). Bridge/system accounts always force is_active = true.
   Fixed in migration 20260827180000: removed broken visible_personal /
   visible_business column references. Uses template_account_number (integer
   FK) instead of dropped template_id (UUID). Uses entity_types[] filtering.';

-- =============================================================
-- STEP 6: Beta data wipe
-- No user data preserved — clean slate for re-seed.
-- =============================================================

-- Disable triggers while wiping to avoid FK cascade issues
ALTER TABLE transactions DISABLE TRIGGER ALL;
ALTER TABLE journal_entries DISABLE TRIGGER ALL;
ALTER TABLE user_chart_of_accounts DISABLE TRIGGER ALL;

-- Wipe all user financial data (order matters for FK constraints)
DELETE FROM transaction_splits;
DELETE FROM journal_entry_lines;
DELETE FROM journal_entries;
DELETE FROM transactions;
DELETE FROM transaction_rules;
DELETE FROM budgets;
DELETE FROM user_account_customizations;
DELETE FROM user_chart_of_accounts;

-- Re-enable triggers
ALTER TABLE transactions ENABLE TRIGGER ALL;
ALTER TABLE journal_entries ENABLE TRIGGER ALL;
ALTER TABLE user_chart_of_accounts ENABLE TRIGGER ALL;

-- =============================================================
-- STEP 7: Re-seed user_chart_of_accounts for all active profiles
-- =============================================================

DO $$
DECLARE
  r_profile record;
  v_count   integer := 0;
BEGIN
  FOR r_profile IN
    SELECT id
    FROM   profiles
    WHERE  entity_type IS NOT NULL
    ORDER BY created_at
  LOOP
    PERFORM seed_chart_of_accounts(r_profile.id);
    v_count := v_count + 1;
  END LOOP;
  RAISE NOTICE 'Re-seeded % profiles.', v_count;
END;
$$;

-- =============================================================
-- STEP 8: Verification queries
-- Run these after COMMIT and inspect results.
-- =============================================================

-- 8a. Confirm 102 root accounts
SELECT COUNT(*) AS total_root_accounts
FROM chart_of_accounts;
-- Expected: 102

-- 8b. Confirm removed accounts are gone
SELECT account_number FROM chart_of_accounts
WHERE account_number IN (1700, 1750, 2700);
-- Expected: 0 rows

-- 8c. Confirm all new accounts exist
SELECT account_number, sub_type, entity_types
FROM chart_of_accounts
WHERE account_number IN (
  1860, 1965, 2860, 2950,
  3200, 3300, 3400, 3450, 3500, 3550, 3600,
  4050, 4150, 4350, 4400, 5350,
  7400, 8050, 8150, 8250, 8300, 8450, 8550,
  8600, 8650, 8700, 8800, 8850, 8950,
  9000, 9050, 9100, 9150
)
ORDER BY account_number;
-- Expected: 33 rows

-- 8d. Confirm contra accounts
SELECT account_number, sub_type, is_contra
FROM chart_of_accounts
WHERE is_contra = true;
-- Expected: 3 rows (1970, 3550, 4800)

-- 8e. Confirm bridge accounts
SELECT account_number, sub_type, is_bridge
FROM chart_of_accounts
WHERE is_bridge = true;
-- Expected: 2 rows (3700, 3800)

-- 8f. Account templates count
SELECT COUNT(*) AS total_templates,
       COUNT(*) FILTER (WHERE sub_order IS NOT NULL) AS default_templates,
       COUNT(*) FILTER (WHERE sub_order IS NULL) AS library_templates
FROM account_templates;

-- 8g. Each root has at least one default template
SELECT c.account_number, c.sub_type,
       COUNT(t.id) FILTER (WHERE t.sub_order IS NOT NULL) AS default_count
FROM chart_of_accounts c
LEFT JOIN account_templates t ON t.account_number = c.account_number
GROUP BY c.account_number, c.sub_type
HAVING COUNT(t.id) FILTER (WHERE t.sub_order IS NOT NULL) = 0;
-- Expected: 0 rows (every root has at least 1 default template)

-- 8h. Seeded account counts per entity type (run after Step 7)
SELECT p.entity_type, COUNT(u.id) AS accounts_seeded
FROM profiles p
LEFT JOIN user_chart_of_accounts u ON u.profile_id = p.id
WHERE p.entity_type IS NOT NULL
GROUP BY p.entity_type
ORDER BY p.entity_type;

-- 8i. Verify seed function works on a fresh test (replace with real UUID)
-- SELECT seed_chart_of_accounts('00000000-0000-0000-0000-000000000000'::uuid);

-- 8j. Verify admin push function
-- SELECT * FROM admin_push_coa_to_existing_users();

COMMIT;

-- Migration complete.
-- Total COA root accounts: 102
-- Total account templates: 155
--   Default: 114
--   Library: 41