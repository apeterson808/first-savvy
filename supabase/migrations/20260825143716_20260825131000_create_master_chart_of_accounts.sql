/*
# Create Master Chart of Accounts Table

1. Purpose
   Create a single master `chart_of_accounts` table that serves as the source of truth
   for all profiles. Account numbers (4-digit INT) are the primary key.
   This table is READ-ONLY to all users — only the service_role can modify it.

2. New Table: chart_of_accounts
   - account_number (INT, PK) — 4-digit primary key, range-blocked by class
   - base_accounting_type (VARCHAR) — enum: Asset, Liability, Equity, Revenue, Expense, COGS
   - detail_type (VARCHAR) — structural tag for tax-form mapping
   - default_display_name (VARCHAR) — default system label
   - is_visible_personal (BOOLEAN) — visible in personal/household views
   - is_visible_business (BOOLEAN) — visible in business views
   - default_personal_budget_tag (VARCHAR) — enum: Fixed, Variable, Discretionary, Active Income, Passive Income, Review, Suppress
   - developer_notes (VARCHAR) — internal documentation
   - sort_order (INT) — display ordering
   - created_at, updated_at — timestamps

3. Constraints
   - CHECK on base_accounting_type: must be one of the 6 enum values
   - CHECK on default_personal_budget_tag: must be one of the 7 enum values
   - CHECK on account_number ranges per base_accounting_type:
     1000-1999 = Asset, 2000-2999 = Liability, 3000-3999 = Equity,
     4000-4999 = Revenue, 5000-5999 = COGS, 6000-9999 = Expense

4. Security
   - RLS enabled (but no policies — table is read-only via GRANT SELECT only)
   - Revoke INSERT/UPDATE/DELETE from authenticated and anon
   - Grant SELECT to authenticated and anon

5. Seeding
   - All 65 rows from the Industry Standard Master COA CSV are inserted
*/

-- Create the master table
CREATE TABLE IF NOT EXISTS chart_of_accounts (
  account_number INTEGER PRIMARY KEY,
  base_accounting_type TEXT NOT NULL CHECK (
    base_accounting_type IN ('Asset', 'Liability', 'Equity', 'Revenue', 'Expense', 'COGS')
  ),
  detail_type TEXT NOT NULL,
  default_display_name TEXT NOT NULL,
  is_visible_personal BOOLEAN NOT NULL DEFAULT false,
  is_visible_business BOOLEAN NOT NULL DEFAULT false,
  default_personal_budget_tag TEXT NOT NULL DEFAULT 'Review' CHECK (
    default_personal_budget_tag IN ('Fixed', 'Variable', 'Discretionary', 'Active Income', 'Passive Income', 'Review', 'Suppress')
  ),
  developer_notes TEXT,
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
);

-- Add range constraint: account numbers must fall within the correct block for their type
ALTER TABLE chart_of_accounts ADD CONSTRAINT chk_account_number_range CHECK (
  (base_accounting_type = 'Asset'     AND account_number BETWEEN 1000 AND 1999) OR
  (base_accounting_type = 'Liability'  AND account_number BETWEEN 2000 AND 2999) OR
  (base_accounting_type = 'Equity'     AND account_number BETWEEN 3000 AND 3999) OR
  (base_accounting_type = 'Revenue'    AND account_number BETWEEN 4000 AND 4999) OR
  (base_accounting_type = 'COGS'       AND account_number BETWEEN 5000 AND 5999) OR
  (base_accounting_type = 'Expense'    AND account_number BETWEEN 6000 AND 9999)
);

-- Enable RLS (no policies needed — we grant SELECT only)
ALTER TABLE chart_of_accounts ENABLE ROW LEVEL SECURITY;

-- Grant SELECT to authenticated and anon; revoke everything else
REVOKE ALL ON chart_of_accounts FROM authenticated, anon;
GRANT SELECT ON chart_of_accounts TO authenticated;
GRANT SELECT ON chart_of_accounts TO anon;

-- Seed all 65 rows from the master CSV
INSERT INTO chart_of_accounts (account_number, base_accounting_type, detail_type, default_display_name, is_visible_personal, is_visible_business, default_personal_budget_tag, developer_notes, sort_order)
VALUES
  (1000, 'Asset', 'Liquid Cash', 'Physical Cash / Wallets', true, false, 'Variable', 'Tracks liquid cash, Venmo, Apple Pay, or petty cash.', 1),
  (1100, 'Asset', 'Bank Account', 'Lifestyle Checking', true, false, 'Fixed', 'Main consumer household checking account.', 2),
  (1150, 'Asset', 'Bank Account', 'Lifestyle Savings', true, false, 'Fixed', 'Traditional or high-yield personal savings.', 3),
  (1200, 'Asset', 'Investment Account', 'Taxable Brokerage Portfolio', true, false, 'Discretionary', 'Standard personal stocks, ETFs, or crypto accounts.', 4),
  (1250, 'Asset', 'Investment Account', 'Tax-Advantaged Retirement', true, false, 'Fixed', 'Personal 401(k), Roth IRA, Traditional IRA, or HSA.', 5),
  (1400, 'Asset', 'Fixed Real Estate', 'Real Estate Property', true, false, 'Fixed', 'Fair market value of personal primary/secondary homes.', 6),
  (1500, 'Asset', 'Fixed Tangible', 'Personal Vehicles / Valuables', true, false, 'Variable', 'Blue book values of personal cars or high-end valuables.', 7),
  (1700, 'Asset', 'Bank Account', 'Business Operating Checking', false, true, 'Suppress', 'Corporate Core: Main operational business checking.', 8),
  (1750, 'Asset', 'Bank Account', 'Business Tax Holding', false, true, 'Suppress', 'Sub-savings account locked for corporate tax reserves.', 9),
  (1800, 'Asset', 'Clearing Account', 'Merchant Processor Clearing', false, true, 'Suppress', 'In-transit funds from sales (Stripe, Square, PayPal Biz).', 10),
  (1850, 'Asset', 'Accounts Receivable', 'Accounts Receivable (A/R)', false, true, 'Suppress', 'Outstanding customer invoices issued but not yet paid.', 11),
  (1900, 'Asset', 'Inventory', 'Product Inventory Stock', false, true, 'Suppress', 'Asset value of raw goods/finished items ready to sell.', 12),
  (1950, 'Asset', 'Fixed Corporate', 'Business Equipment & Assets', false, true, 'Suppress', 'Depreciable corporate machinery, tech hardware, or office fixtures.', 13),
  (2000, 'Liability', 'Credit Card', 'Personal Credit Cards', true, false, 'Variable', 'Household consumer lines of credit.', 14),
  (2100, 'Liability', 'Long Term Loan', 'Home Mortgages', true, false, 'Fixed', 'Principal balances owed on consumer real estate.', 15),
  (2200, 'Liability', 'Short Term Loan', 'Personal & Student Loans', true, false, 'Fixed', 'Student debt, consumer signatures, or medical payment plans.', 16),
  (2250, 'Liability', 'Short Term Loan', 'Personal Car Loans', true, false, 'Fixed', 'Debt tied to consumer personal vehicles.', 17),
  (2700, 'Liability', 'Credit Card', 'Business Credit Cards', false, true, 'Suppress', 'Corporate Core: Lines of credit dedicated to company bills.', 18),
  (2800, 'Liability', 'Accounts Payable', 'Accounts Payable (A/P)', false, true, 'Suppress', 'Unpaid corporate bills owed to suppliers or vendors.', 19),
  (2850, 'Liability', 'Sales Tax Payable', 'Sales Tax Liability', false, true, 'Suppress', 'Collected customer sales tax held before remittance to state.', 20),
  (2900, 'Liability', 'Commercial Debt', 'Business Lines & Loans', false, true, 'Suppress', 'Corporate term loans or business revolving credit lines.', 21),
  (3000, 'Equity', 'Adjustments', 'Opening Balance Equity', true, false, 'Fixed', 'System-balancing row used during initial app configuration.', 22),
  (3100, 'Equity', 'Adjustments', 'Net Worth Manual Adjustments', true, false, 'Variable', 'Manual value corrections to reconcile personal balance sheets.', 23),
  (3700, 'Equity', 'Capital Account', 'Owner Capital: Contributions', true, true, 'Variable', 'The Bridge: Tracks personal funds injected into a business.', 24),
  (3800, 'Equity', 'Capital Account', 'Owner Draw: Distributions', true, true, 'Variable', 'The Bridge: Tracks business money pulled for personal lifestyle.', 25),
  (3900, 'Equity', 'Retained Earnings', 'Business Retained Earnings', false, true, 'Suppress', 'Rollover of historic corporate net profits minus draws.', 26),
  (4000, 'Revenue', 'Employment Wages', 'W2 Salary & Wages', true, false, 'Active Income', 'Active household job payroll deposits.', 27),
  (4050, 'Revenue', 'Employment Wages', 'Bonuses & Commissions', true, false, 'Active Income', 'Performance or metric-based employment supplements.', 28),
  (4100, 'Revenue', 'Side Hustle', 'Casual Personal Income', true, false, 'Active Income', 'Unincorporated private side job inflows.', 29),
  (4200, 'Revenue', 'Passive Earnings', 'Investments & Dividends', true, false, 'Passive Income', 'Stock market dividend payments, interest, or rental profits.', 30),
  (4700, 'Revenue', 'Corporate Sales', 'Gross Product Sales', false, true, 'Suppress', 'Corporate Core: Direct revenue from e-commerce/retail items.', 31),
  (4750, 'Revenue', 'Corporate Sales', 'Gross Service Sales', false, true, 'Suppress', 'Corporate Core: Direct revenue from consulting or contracts.', 32),
  (4800, 'Revenue', 'Contra Revenue', 'Returns, Refunds & Discounts', false, true, 'Suppress', 'Direct corporate sales refunds or customer coupons.', 33),
  (4999, 'Revenue', 'System Fallback', 'Uncategorized Income Pool', true, true, 'Review', 'Automated feed catch-all row for unrecognized incoming bank items.', 34),
  (5000, 'COGS', 'Direct Costs', 'Production Materials & Goods', false, true, 'Suppress', 'Wholesale product cost or raw manufacturing materials.', 35),
  (5100, 'COGS', 'Direct Costs', 'Direct Merchant Merchant Fees', false, true, 'Suppress', 'Stripe/Square processing fees mapped directly to a point of sale.', 36),
  (5200, 'COGS', 'Direct Costs', 'Order Fulfillment & Freight', false, true, 'Suppress', 'Shipping postage and logistics packages to deliver sold items.', 37),
  (6000, 'Expense', 'Household Overhead', 'Home Rent or Mortgage Pay', true, false, 'Fixed', 'Core household roof maintenance or rent outlays.', 38),
  (6050, 'Expense', 'Household Overhead', 'Residential Utilities', true, false, 'Fixed', 'Household power, water, gas, and garbage bills.', 39),
  (6100, 'Expense', 'Communications', 'Personal Mobile & Internet', true, false, 'Fixed', 'Consumer cellular lines and home data connection packages.', 40),
  (6200, 'Expense', 'Lifestyle Essentials', 'Home Groceries', true, false, 'Variable', 'Basic household food supply consumption costs.', 41),
  (6250, 'Expense', 'Lifestyle Discretionary', 'Restaurants & Dining Out', true, false, 'Discretionary', 'Fine dining, food delivery, and social entertainment eating.', 42),
  (6300, 'Expense', 'Transportation', 'Fuel, Gas & Public Commuting', true, false, 'Variable', 'Day-to-day consumer travel propulsion or train cards.', 43),
  (6350, 'Expense', 'Transportation', 'Personal Car Upkeep & Repairs', true, false, 'Variable', 'Consumer auto maintenance, tire rotations, and fixes.', 44),
  (6400, 'Expense', 'Financial Security', 'Personal Insurance Policies', true, false, 'Fixed', 'Consumer health, life, and personal auto insurance premiums.', 45),
  (6500, 'Expense', 'Medical & Health', 'Out-of-Pocket Healthcare', true, false, 'Variable', 'Medical co-pays, dental checkups, and prescriptions.', 46),
  (6600, 'Expense', 'Family Support', 'Childcare & Dependents', true, false, 'Fixed', 'Daycare tuition, babysitters, and childrens essentials.', 47),
  (6700, 'Expense', 'Personal Development', 'Education & Lifestyle Subs', true, false, 'Discretionary', 'Gym memberships, streaming apps (Netflix), or private courses.', 48),
  (6800, 'Expense', 'Consumer Retail', 'Discretionary Retail Shopping', true, false, 'Discretionary', 'Apparel, electronic gadgets, hobbies, and home decor items.', 49),
  (6900, 'Expense', 'Leisure Outlays', 'Vacation, Travel & Lodging', true, false, 'Discretionary', 'Holidays, leisure flights, amusement tickets, and hotels.', 50),
  (7000, 'Expense', 'Altruism & Philanthropy', 'Charitable Giving & Donations', true, false, 'Discretionary', '501(c)(3) tax-deductible personal contributions.', 51),
  (8000, 'Expense', 'Corporate Overhead', 'Marketing & Advertising', false, true, 'Suppress', 'OPEX: Google/Meta Ads, copywriting, SEO campaigns.', 52),
  (8050, 'Expense', 'Corporate Overhead', 'Tech Software & SaaS Stack', false, true, 'Suppress', 'OPEX: AWS hosting, GitHub, Google Workspace, design software.', 53),
  (8100, 'Expense', 'Corporate Overhead', 'General Office Operations', false, true, 'Suppress', 'OPEX: Packing tape, boxes, physical stationery, work gear.', 54),
  (8150, 'Expense', 'Corporate Overhead', 'Commercial Rent & Facilities', false, true, 'Suppress', 'OPEX: Warehouses, brick-and-mortar office space, storage leases.', 55),
  (8200, 'Expense', 'Corporate Overhead', 'Business Utilities & Tech Data', false, true, 'Suppress', 'OPEX: Power and dedicated commercial internet lines for offices.', 56),
  (8300, 'Expense', 'Corporate Overhead', 'Professional Advisory & Legal', false, true, 'Suppress', 'OPEX: Business attorneys, CPA corporate filing audits.', 57),
  (8400, 'Expense', 'Corporate Overhead', 'Commercial Business Insurance', false, true, 'Suppress', 'OPEX: Corporate General Liability or Errors and Omissions coverage.', 58),
  (8500, 'Expense', 'Corporate Personnel', 'Employee W2 Payroll Wages', false, true, 'Suppress', 'OPEX: Gross salary outlays for formal staff on payroll.', 59),
  (8550, 'Expense', 'Corporate Personnel', 'Employer Payroll Taxes (FICA)', false, true, 'Suppress', 'OPEX: Corporate tax match requirements for staff employment.', 60),
  (8600, 'Expense', 'Corporate Personnel', '1099 Contractors & Freelance', false, true, 'Suppress', 'OPEX: External developers, designers, or agency retainers.', 61),
  (8650, 'Expense', 'Corporate Travel', 'Business Travel & Client Meals', false, true, 'Suppress', 'OPEX: Corporate client dinners and flights to business events.', 62),
  (9000, 'Expense', 'Government Outlays', 'Personal Income Taxes Paid', true, false, 'Fixed', 'Personal Federal, State, and local municipal income taxes.', 63),
  (9100, 'Expense', 'Government Outlays', 'Business Licenses & Taxes', false, true, 'Suppress', 'OPEX: LLC annual franchise taxes, local city business permits.', 64),
  (9999, 'Expense', 'System Fallback', 'Uncategorized Expense Pool', true, true, 'Review', 'Automated feed catch-all row for unrecognized outgoing items.', 65)
ON CONFLICT (account_number) DO NOTHING;
