/*
# Seed New Master Chart of Accounts (78 Accounts)

## Summary
Inserts all 78 accounts from the First Savvy COA v3.0 seed data into the chart_of_accounts table.
- 63 accounts with status='current' (seeded to user profiles)
- 15 accounts with status='recommended' (available but not seeded by default)
- 6 sections: assets, liabilities, equity, revenue, cogs, expenses
- 2 bridge accounts (3700, 3800) visible to both personal and business

## Account Breakdown
- Assets (1000-1980): 19 accounts (14 current, 5 recommended)
- Liabilities (2000-2900): 11 accounts (8 current, 3 recommended)
- Equity (3000-3900): 5 accounts (all current, 2 bridge)
- Revenue (4000-4999): 11 accounts (8 current, 3 recommended)
- COGS (5000-5400): 5 accounts (3 current, 2 recommended)
- Expenses (6000-9999): 27 accounts (23 current, 4 recommended)
*/

INSERT INTO chart_of_accounts (account_number, section, account_type, sub_type, default_display_name, visible_personal, visible_business, is_bridge, status, notes, sort_order) VALUES
-- ── ASSETS ──────────────────────────────────────────────────────────
(1000, 'assets', 'Bank Account', 'Cash on Hand', 'Physical Cash / Wallets', true, false, false, 'current', 'Liquid on-hand cash, Venmo/Apple Pay float, petty cash.', 1),
(1100, 'assets', 'Bank Account', 'Checking', 'Lifestyle Checking', true, false, false, 'current', 'Main consumer household checking account.', 2),
(1150, 'assets', 'Bank Account', 'Savings', 'Lifestyle Savings', true, false, false, 'current', 'Traditional or high-yield personal savings.', 3),
(1200, 'assets', 'Investment Account', 'Brokerage', 'Taxable Brokerage', true, false, false, 'current', 'Personal stocks, ETFs, index funds. Taxable capital gains and losses.', 4),
(1250, 'assets', 'Investment Account', 'Retirement', 'Tax-Advantaged Retirement', true, false, false, 'current', '401(k), Roth IRA, Traditional IRA. Long-term hold; limited early withdrawal.', 5),
(1260, 'assets', 'Investment Account', 'Education & Health Savings', 'HSA / 529 Education Accounts', true, false, false, 'recommended', 'Health Savings Accounts and 529 education plans. Different tax treatment from retirement.', 6),
(1270, 'assets', 'Investment Account', 'Digital Assets', 'Crypto & Digital Assets', true, false, false, 'recommended', 'Separate from brokerage: crypto is taxed per coin lot.', 7),
(1400, 'assets', 'Fixed Asset', 'Real Estate', 'Real Estate Property', true, false, false, 'current', 'Fair market value of personal primary and secondary homes and land.', 8),
(1500, 'assets', 'Fixed Asset', 'Vehicle', 'Personal Vehicles & Valuables', true, false, false, 'current', 'Blue book value of personal vehicles. Collectibles, jewelry, and art at insured value.', 9),
(1700, 'assets', 'Bank Account', 'Checking', 'Business Operating Checking', false, true, false, 'current', 'Main operational business checking. Primary account for business inflows and bill pay.', 10),
(1750, 'assets', 'Bank Account', 'Savings', 'Business Tax Holding', false, true, false, 'current', 'Sub-savings reserved for corporate tax obligations. Do not commingle with operating funds.', 11),
(1800, 'assets', 'Current Asset', 'Undeposited Funds', 'Merchant Processor Clearing', false, true, false, 'current', 'In-transit funds from Stripe, Square, or PayPal before bank settlement.', 12),
(1850, 'assets', 'Accounts Receivable', 'Accounts Receivable', 'Accounts Receivable (A/R)', false, true, false, 'current', 'Outstanding customer invoices issued but not yet collected.', 13),
(1900, 'assets', 'Current Asset', 'Inventory', 'Product Inventory Stock', false, true, false, 'current', 'Asset value of raw goods and finished items ready to sell. Use FIFO or weighted average.', 14),
(1950, 'assets', 'Fixed Asset', 'Equipment', 'Business Equipment & Fixed Assets', false, true, false, 'current', 'Depreciable corporate machinery, computers, hardware, and office fixtures.', 15),
(1960, 'assets', 'Current Asset', 'Prepaid Expenses', 'Prepaid Expenses', false, true, false, 'recommended', 'Insurance, rent, or subscriptions paid in advance.', 16),
(1970, 'assets', 'Fixed Asset', 'Accumulated Depreciation', 'Accumulated Depreciation', false, true, false, 'recommended', 'Contra-asset offsetting fixed assets (1950) to show net book value.', 17),
(1980, 'assets', 'Other Asset', 'Intangible Assets', 'Intangible Assets', false, true, false, 'recommended', 'Patents, trademarks, domain names, acquired software licenses, and goodwill.', 18),

-- ── LIABILITIES ──────────────────────────────────────────────────────
(2000, 'liabilities', 'Credit Card', 'Credit Card', 'Personal Credit Cards', true, false, false, 'current', 'Household consumer credit card balances. Track each card separately.', 19),
(2100, 'liabilities', 'Long-Term Liability', 'Mortgage', 'Home Mortgages', true, false, false, 'current', 'Principal balances owed on consumer real estate.', 20),
(2200, 'liabilities', 'Long-Term Liability', 'Personal Loan', 'Student & Personal Loans', true, false, false, 'current', 'Student debt, consumer signature loans, and medical payment plans.', 21),
(2250, 'liabilities', 'Long-Term Liability', 'Auto Loan', 'Personal Vehicle Loans', true, false, false, 'current', 'Debt tied to consumer personal vehicles. Match to asset at 1500.', 22),
(2700, 'liabilities', 'Credit Card', 'Credit Card', 'Business Credit Cards', false, true, false, 'current', 'Corporate lines of credit for company expenses. Never mix with personal cards (2000).', 23),
(2750, 'liabilities', 'Current Liability', 'Payroll Liabilities', 'Payroll Liabilities', false, true, false, 'recommended', 'Wages earned but not yet paid, employee benefits withheld.', 24),
(2760, 'liabilities', 'Current Liability', 'Deferred Revenue', 'Deferred / Unearned Revenue', false, true, false, 'recommended', 'Cash received before services or goods are delivered.', 25),
(2770, 'liabilities', 'Current Liability', 'Accrued Liabilities', 'Accrued Liabilities', false, true, false, 'recommended', 'Expenses incurred but not yet billed or paid.', 26),
(2800, 'liabilities', 'Accounts Payable', 'Accounts Payable', 'Accounts Payable (A/P)', false, true, false, 'current', 'Outstanding vendor bills received but not yet paid.', 27),
(2850, 'liabilities', 'Current Liability', 'Sales Tax Payable', 'Sales Tax Liability', false, true, false, 'current', 'Sales tax collected from customers and owed to government.', 28),
(2900, 'liabilities', 'Long-Term Liability', 'Line of Credit', 'Business Lines & Loans', false, true, false, 'current', 'Commercial lines of credit, SBA loans, term loans, and equipment financing.', 29),

-- ── EQUITY ───────────────────────────────────────────────────────────
(3000, 'equity', 'Equity', 'Opening Balance', 'Opening Balance Equity', true, false, false, 'current', 'Used when first setting up accounts to offset existing balances. Should be zeroed out after initial setup.', 30),
(3100, 'equity', 'Equity', 'Owner''s Equity', 'Net Worth Adjustments', true, false, false, 'current', 'Manual adjustments to personal net worth. Used for one-time corrections and valuation updates.', 31),
(3700, 'equity', 'Equity', 'Owner''s Capital', 'Owner Capital: Contributions', true, true, true, 'current', 'BRIDGE: Records money moved from personal into business. Debit business checking (1700), Credit this account. Not income.', 32),
(3800, 'equity', 'Equity', 'Owner''s Draw', 'Owner Draw: Distributions', true, true, true, 'current', 'BRIDGE: Records money moved from business back to personal. Debit this account, Credit personal checking (1100). Not an expense.', 33),
(3900, 'equity', 'Equity', 'Retained Earnings', 'Business Retained Earnings', false, true, false, 'current', 'Cumulative net profit left in the business after draws. Auto-calculated at period close.', 34),

-- ── REVENUE ──────────────────────────────────────────────────────────
(4000, 'revenue', 'Income', 'Employment', 'W2 Salary & Wages', true, false, false, 'current', 'Regular employment wages from W2 employers. Active income.', 35),
(4050, 'revenue', 'Income', 'Employment', 'Bonuses & Commissions', true, false, false, 'current', 'Performance bonuses, commissions, and supplemental W2 pay.', 36),
(4100, 'revenue', 'Income', 'Self-Employment', 'Side Hustle Income', true, false, false, 'current', 'Casual freelance, gig work, or 1099-NEC income not tied to a formal business profile.', 37),
(4200, 'revenue', 'Income', 'Investment', 'Investment & Dividend Income', true, false, false, 'current', 'Dividends, capital gain distributions, and DRIP income from brokerage.', 38),
(4250, 'revenue', 'Income', 'Interest', 'Interest & Bank Income', true, false, false, 'recommended', 'Interest earned on savings and money market accounts (1099-INT).', 39),
(4300, 'revenue', 'Income', 'Royalties & Affiliates', 'Royalties & Affiliate Income', true, false, false, 'recommended', 'Passive royalty streams, affiliate marketing income, and licensing fees.', 40),
(4700, 'revenue', 'Income', 'Product Sales', 'Gross Product Sales', false, true, false, 'current', 'Total gross revenue from product sales before returns or discounts.', 41),
(4750, 'revenue', 'Income', 'Service Revenue', 'Gross Service Sales', false, true, false, 'current', 'Total gross revenue from services rendered.', 42),
(4800, 'revenue', 'Other Income', 'Contra Revenue', 'Returns, Refunds & Discounts', false, true, false, 'current', 'Contra revenue account: reduces gross revenue to net revenue.', 43),
(4850, 'revenue', 'Income', 'Subscription Revenue', 'Subscription & Recurring Revenue', false, true, false, 'recommended', 'MRR/ARR tracking for subscription businesses.', 44),
(4999, 'revenue', 'Other Income', 'Uncategorized', 'Uncategorized Income Pool', true, true, false, 'current', 'Catch-all for income that cannot be categorized automatically.', 45),

-- ── COGS ────────────────────────────────────────────────────────────
(5000, 'cogs', 'Cost of Goods Sold', 'Materials', 'Production Materials & Goods', false, true, false, 'current', 'Raw materials, components, and finished goods purchased for resale.', 46),
(5100, 'cogs', 'Cost of Goods Sold', 'Merchant Fees', 'Direct Merchant Fees', false, true, false, 'current', 'Payment processing fees tied to a specific sale (Stripe, Square).', 47),
(5200, 'cogs', 'Cost of Goods Sold', 'Fulfillment', 'Order Fulfillment & Freight', false, true, false, 'current', 'Shipping, packaging, and warehousing costs directly tied to fulfilling orders.', 48),
(5300, 'cogs', 'Cost of Goods Sold', 'Direct Labor', 'Direct Labor COGS', false, true, false, 'recommended', 'Wages paid to workers directly involved in producing goods or delivering services.', 49),
(5400, 'cogs', 'Cost of Goods Sold', 'Hosting', 'Cloud & Hosting COGS', false, true, false, 'recommended', 'Infrastructure costs that scale with usage and directly support product delivery.', 50),

-- ── EXPENSES: PERSONAL ───────────────────────────────────────────────
(6000, 'expenses', 'Expense', 'Housing', 'Rent / Mortgage', true, false, false, 'current', 'Monthly rent or mortgage payment (principal + interest). Largest line item for most users.', 51),
(6020, 'expenses', 'Expense', 'Housing', 'Home Maintenance & HOA', true, false, false, 'current', 'Repairs, upkeep, and HOA dues separate from the mortgage payment.', 52),
(6050, 'expenses', 'Expense', 'Utilities & Bills', 'Utilities', true, false, false, 'current', 'Electric, gas, water, and trash. Variable month to month.', 53),
(6100, 'expenses', 'Expense', 'Utilities & Bills', 'Phone & Internet', true, false, false, 'current', 'Mobile phone plans and home/business internet service.', 54),
(6200, 'expenses', 'Expense', 'Food & Drink', 'Groceries', true, false, false, 'current', 'Supermarket and household supply spending. Separate from dining out.', 55),
(6300, 'expenses', 'Expense', 'Food & Drink', 'Dining Out', true, false, false, 'current', 'Sit-down restaurants, takeout, and food delivery apps.', 56),
(6310, 'expenses', 'Expense', 'Food & Drink', 'Fast Food', true, false, false, 'current', 'Quick-service and fast casual restaurants.', 57),
(6320, 'expenses', 'Expense', 'Food & Drink', 'Coffee & Drinks', true, false, false, 'current', 'Coffee shops, smoothie bars, and non-meal beverages.', 58),
(6400, 'expenses', 'Expense', 'Transportation', 'Gas & Fuel', true, false, false, 'current', 'Personal vehicle fuel.', 59),
(6410, 'expenses', 'Expense', 'Transportation', 'Rideshare & Transit', true, false, false, 'current', 'Uber, Lyft, taxis, public transit, and parking.', 60),
(6500, 'expenses', 'Expense', 'Insurance', 'Insurance', true, false, false, 'current', 'Auto, renters/homeowners, umbrella, and life insurance premiums.', 61),
(6600, 'expenses', 'Expense', 'Health', 'Health & Medical', true, false, false, 'current', 'Doctor visits, prescriptions, dental, vision, and out-of-pocket medical costs.', 62),
(6700, 'expenses', 'Expense', 'Family', 'Kids & Family', true, false, false, 'current', 'Daycare, after-school care, babysitting, allowances, and dependent support costs.', 63),
(6800, 'expenses', 'Expense', 'Education', 'Education', true, false, false, 'current', 'Tuition, books, courses, and professional development paid personally.', 64),
(6900, 'expenses', 'Expense', 'Shopping', 'Shopping', true, false, false, 'current', 'Clothing, electronics, home goods, and general discretionary retail purchases.', 65),
(7000, 'expenses', 'Expense', 'Travel', 'Travel', true, false, false, 'current', 'Flights, hotels, vacation packages, and travel-related spending.', 66),
(7010, 'expenses', 'Expense', 'Entertainment', 'Entertainment', true, false, false, 'current', 'Movies, concerts, sporting events, hobbies, and leisure activities.', 67),
(7020, 'expenses', 'Expense', 'Entertainment', 'Streaming & Subscriptions', true, false, false, 'current', 'Netflix, Spotify, Apple TV+, and other recurring entertainment or app subscriptions.', 68),
(7050, 'expenses', 'Expense', 'Pets', 'Pet Care', true, false, false, 'current', 'Pet food, grooming, veterinary bills, and pet insurance.', 69),
(7080, 'expenses', 'Expense', 'Personal Care', 'Personal Care & Wellness', true, false, false, 'current', 'Gym memberships, salon, spa, fitness apps, and wellness spending.', 70),
(7090, 'expenses', 'Expense', 'Giving', 'Gifts & Donations', true, false, false, 'current', 'Birthday and holiday gifts, charitable donations, and tithing.', 71),

-- ── EXPENSES: BUSINESS ───────────────────────────────────────────────
(8000, 'expenses', 'Expense', 'Marketing', 'Marketing & Advertising', false, true, false, 'current', 'Paid ads (Google, Meta), content creation, SEO, PR, and promotional materials.', 72),
(8100, 'expenses', 'Expense', 'Software', 'Software & Subscriptions', false, true, false, 'current', 'SaaS tools, cloud software, and recurring tech subscriptions for the business.', 73),
(8200, 'expenses', 'Expense', 'Office', 'Office Supplies', false, true, false, 'current', 'Paper, printing, office materials, and small equipment under capitalization threshold.', 74),
(8300, 'expenses', 'Expense', 'Rent', 'Business Rent & Facilities', false, true, false, 'current', 'Commercial office or studio lease. Separate from home office deduction.', 75),
(8350, 'expenses', 'Expense', 'Utilities', 'Business Utilities', false, true, false, 'current', 'Electric, gas, water, and internet for the business location.', 76),
(8400, 'expenses', 'Expense', 'Legal & Professional', 'Legal & Professional Fees', false, true, false, 'current', 'Attorney fees, CPA/bookkeeper costs, business consulting, and professional services.', 77),
(8500, 'expenses', 'Expense', 'Insurance', 'Business Insurance', false, true, false, 'current', 'General liability, E&O, workers comp, business property, and cyber liability insurance.', 78),
(8550, 'expenses', 'Expense', 'Payroll', 'Employee Payroll', false, true, false, 'current', 'W2 employee wages and employer payroll taxes. Distinct from owner draws (3800) and contractors (8600).', 79),
(8600, 'expenses', 'Expense', 'Contractors', 'Contractors & Freelancers', false, true, false, 'current', '1099-NEC payments to independent contractors. Requires annual 1099 filing for payments over $600.', 80),
(8650, 'expenses', 'Expense', 'Travel', 'Business Travel & Meals', false, true, false, 'current', 'Business flights, hotels, mileage, and 50% deductible client meal expenses.', 81),
(8700, 'expenses', 'Expense', 'Depreciation', 'Depreciation Expense', false, true, false, 'recommended', 'Non-cash periodic expense for wear and use of fixed assets. Pairs with Accumulated Depreciation (1970).', 82),
(8720, 'expenses', 'Expense', 'Interest', 'Interest Expense', false, true, false, 'recommended', 'Interest paid on business loans and lines of credit (2900).', 83),
(8730, 'expenses', 'Expense', 'Bank Fees', 'Bank & Merchant Fees (OPEX)', false, true, false, 'recommended', 'Account maintenance fees and general merchant fees NOT tied to a specific sale.', 84),
(8750, 'expenses', 'Expense', 'Research & Development', 'Research & Development', false, true, false, 'recommended', 'Product R&D, prototype testing, and technology development. Enables R&D tax credit capture.', 85),
(8760, 'expenses', 'Expense', 'Bad Debt', 'Bad Debt Expense', false, true, false, 'recommended', 'Write-offs of uncollectible A/R balances. Pairs with Accounts Receivable (1850).', 86),

-- ── TAXES & CATCH-ALLS ───────────────────────────────────────────────
(9000, 'expenses', 'Expense', 'Taxes', 'Income Taxes', true, false, false, 'current', 'Federal and state income tax payments, including quarterly estimated tax payments.', 87),
(9100, 'expenses', 'Expense', 'Taxes', 'Business Licenses & Taxes', false, true, false, 'current', 'Business license fees, franchise taxes, and entity-level tax payments.', 88),
(9999, 'expenses', 'Other Expense', 'Uncategorized', 'Uncategorized Expense Pool', true, true, false, 'current', 'Catch-all for expenses that cannot be auto-categorized. Monitor balance as a data quality metric.', 89);
