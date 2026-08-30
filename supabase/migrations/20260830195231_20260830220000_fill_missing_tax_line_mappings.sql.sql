-- Fill in missing IRS tax line mappings for all business accounts
-- Based on 2025 Schedule C (Form 1040) and Form 1120-S line items

-- ============================================================
-- Business Income (4000s)
-- ============================================================
UPDATE chart_of_accounts SET
  tax_line_mapping_sole_prop = 'Schedule C: Line 1',
  tax_line_mapping_s_corp = 'Form 1120-S: Line 1a'
WHERE account_number = 4800; -- Contra Revenue

UPDATE chart_of_accounts SET
  tax_line_mapping_sole_prop = 'Schedule C: Line 1',
  tax_line_mapping_s_corp = 'Form 1120-S: Line 1a'
WHERE account_number = 4850; -- Subscription Revenue

-- ============================================================
-- Cost of Goods Sold (5000s) — all map to Schedule C Line 4 / Form 1120-S Line 2
-- ============================================================
UPDATE chart_of_accounts SET
  tax_line_mapping_sole_prop = 'Schedule C: Line 4',
  tax_line_mapping_s_corp = 'Form 1120-S: Line 2'
WHERE account_number IN (5000, 5100, 5200, 5300, 5350, 5400);

-- ============================================================
-- Business Operating Expenses (6000s) — 15 accounts with blank mappings
-- ============================================================

-- Office & Supplies (6100) → Office expense
UPDATE chart_of_accounts SET
  tax_line_mapping_sole_prop = 'Schedule C: Line 18',
  tax_line_mapping_s_corp = 'Form 1120-S: Line 17 (Other deductions)'
WHERE account_number = 6100;

-- Utilities (6200) → Utilities
UPDATE chart_of_accounts SET
  tax_line_mapping_sole_prop = 'Schedule C: Line 25',
  tax_line_mapping_s_corp = 'Form 1120-S: Line 17 (Other deductions)'
WHERE account_number = 6200;

-- Legal & Professional (6250) → Legal and professional services
UPDATE chart_of_accounts SET
  tax_line_mapping_sole_prop = 'Schedule C: Line 17',
  tax_line_mapping_s_corp = 'Form 1120-S: Line 17 (Other deductions)'
WHERE account_number = 6250;

-- Insurance (Business) (6350) → Insurance (other than health)
UPDATE chart_of_accounts SET
  tax_line_mapping_sole_prop = 'Schedule C: Line 15',
  tax_line_mapping_s_corp = 'Form 1120-S: Line 14 (Pension, profit-sharing, etc.)'
WHERE account_number = 6350;

-- Payroll (6400) → Salaries and wages
UPDATE chart_of_accounts SET
  tax_line_mapping_sole_prop = 'Schedule C: Line 26',
  tax_line_mapping_s_corp = 'Form 1120-S: Line 8 (Salaries and wages)'
WHERE account_number = 6400;

-- Business Travel (6500) → Travel
UPDATE chart_of_accounts SET
  tax_line_mapping_sole_prop = 'Schedule C: Line 24a',
  tax_line_mapping_s_corp = 'Form 1120-S: Line 17 (Other deductions)'
WHERE account_number = 6500;

-- Vehicle & Auto (6550) → Car and truck expenses
UPDATE chart_of_accounts SET
  tax_line_mapping_sole_prop = 'Schedule C: Line 9',
  tax_line_mapping_s_corp = 'Form 1120-S: Line 17 (Other deductions)'
WHERE account_number = 6550;

-- Repairs & Maintenance (6600) → Repairs and maintenance
UPDATE chart_of_accounts SET
  tax_line_mapping_sole_prop = 'Schedule C: Line 21',
  tax_line_mapping_s_corp = 'Form 1120-S: Line 9 (Repairs and maintenance)'
WHERE account_number = 6600;

-- Education & Training (6650) → Other expenses (Line 27b)
UPDATE chart_of_accounts SET
  tax_line_mapping_sole_prop = 'Schedule C: Line 27b (Other expenses)',
  tax_line_mapping_s_corp = 'Form 1120-S: Line 17 (Other deductions)'
WHERE account_number = 6650;

-- Dues & Memberships (6700) → Other expenses (Line 27b)
UPDATE chart_of_accounts SET
  tax_line_mapping_sole_prop = 'Schedule C: Line 27b (Other expenses)',
  tax_line_mapping_s_corp = 'Form 1120-S: Line 17 (Other deductions)'
WHERE account_number = 6700;

-- Interest (Business) (6750) → Interest (other)
UPDATE chart_of_accounts SET
  tax_line_mapping_sole_prop = 'Schedule C: Line 16b',
  tax_line_mapping_s_corp = 'Form 1120-S: Line 12 (Interest)'
WHERE account_number = 6750;

-- Bank Fees (6800) → Other expenses (Line 27b)
UPDATE chart_of_accounts SET
  tax_line_mapping_sole_prop = 'Schedule C: Line 27b (Other expenses)',
  tax_line_mapping_s_corp = 'Form 1120-S: Line 17 (Other deductions)'
WHERE account_number = 6800;

-- Research & Development (6850) → Other expenses (Line 27b)
-- Note: Starting in 2025, domestic R&E expenditures may be deducted as current expenses or capitalized over 60+ months
UPDATE chart_of_accounts SET
  tax_line_mapping_sole_prop = 'Schedule C: Line 27b (Other expenses)',
  tax_line_mapping_s_corp = 'Form 1120-S: Line 17 (Other deductions)',
  notes = COALESCE(NULLIF(notes, ''), '2025: Domestic R&E may be expensed or amortized over 60+ months (Sec. 174).')
WHERE account_number = 6850;

-- Bad Debt (6900) → Bad debts (Schedule C) / Bad debts (1120-S)
UPDATE chart_of_accounts SET
  tax_line_mapping_sole_prop = 'Schedule C: Line 10 (Bad debts)',
  tax_line_mapping_s_corp = 'Form 1120-S: Line 16 (Bad debts)'
WHERE account_number = 6900;

-- Recruiting (6950) → Other expenses (Line 27b)
UPDATE chart_of_accounts SET
  tax_line_mapping_sole_prop = 'Schedule C: Line 27b (Other expenses)',
  tax_line_mapping_s_corp = 'Form 1120-S: Line 17 (Other deductions)'
WHERE account_number = 6950;

-- ============================================================
-- Other Business Expenses (7000s)
-- ============================================================

-- Charitable Contributions (7000) → Not deductible on Schedule C; claimed on Schedule A (itemized)
UPDATE chart_of_accounts SET
  tax_line_mapping_sole_prop = 'Schedule A: Itemized Deductions (not Schedule C)',
  tax_line_mapping_s_corp = 'Form 1120-S: Schedule K, Line 11a (Charitable contributions)',
  notes = COALESCE(NULLIF(notes, ''), 'Sole props: charitable contributions are personal itemized deductions on Schedule A, not a Schedule C business expense. S-Corps: pass through on Schedule K.')
WHERE account_number = 7000;

-- Business Taxes & Licenses (7050) → Taxes and licenses
UPDATE chart_of_accounts SET
  tax_line_mapping_sole_prop = 'Schedule C: Line 23',
  tax_line_mapping_s_corp = 'Form 1120-S: Line 11 (Taxes and licenses)'
WHERE account_number = 7050;

-- ============================================================
-- Other Expense / Business Tax Accounts (8000s)
-- ============================================================

-- Depreciation (8000) → Depreciation and Section 179
UPDATE chart_of_accounts SET
  tax_line_mapping_sole_prop = 'Schedule C: Line 13 (Depreciation & Section 179)',
  tax_line_mapping_s_corp = 'Form 1120-S: Line 13 (Depreciation)',
  notes = COALESCE(NULLIF(notes, ''), '2025: 100% bonus depreciation available for qualified property placed in service after Jan 19, 2025. Section 179 max: $2.5M (phase-out at $4M). File Form 4562.')
WHERE account_number = 8000;

-- Amortization (8100) → Other expenses / Other deductions
UPDATE chart_of_accounts SET
  tax_line_mapping_sole_prop = 'Schedule C: Line 27b (Other expenses)',
  tax_line_mapping_s_corp = 'Form 1120-S: Line 17 (Other deductions)',
  notes = COALESCE(NULLIF(notes, ''), 'Amortization of intangibles (Sec. 197) over 180 months. File Form 4562.')
WHERE account_number = 8100;

-- Home Office Expense (8200) → Home office deduction (Form 8829)
UPDATE chart_of_accounts SET
  tax_line_mapping_sole_prop = 'Schedule C: Line 30 (Form 8829)',
  tax_line_mapping_s_corp = 'Form 1120-S: Line 17 (Other deductions)',
  notes = COALESCE(NULLIF(notes, ''), 'Sole props: use Form 8829 to calculate. Simplified method: $5/sq ft up to 300 sq ft. S-Corps: only if home is rented to the corporation or reimbursed under accountable plan.')
WHERE account_number = 8200;

-- Uncategorized Expense (8999) → Other expenses catch-all
UPDATE chart_of_accounts SET
  tax_line_mapping_sole_prop = 'Schedule C: Line 27b (Other expenses)',
  tax_line_mapping_s_corp = 'Form 1120-S: Line 17 (Other deductions)'
WHERE account_number = 8999;

-- ============================================================
-- Add tax notes to existing mapped accounts for additional context
-- ============================================================

-- Marketing & Advertising (6000) — already mapped, add note
UPDATE chart_of_accounts SET
  notes = COALESCE(NULLIF(notes, ''), 'Direct advertising costs. Digital ads, print, direct mail, business cards, website hosting.')
WHERE account_number = 6000;

-- Meals & Entertainment (6300) — already mapped, add note
UPDATE chart_of_accounts SET
  notes = COALESCE(NULLIF(notes, ''), '2025: Meals deductible at 50%. Entertainment expenses are NOT deductible.')
WHERE account_number = 6300;

-- Contractors (6450) — already mapped, add note
UPDATE chart_of_accounts SET
  notes = COALESCE(NULLIF(notes, ''), 'Issue Form 1099-NEC for payments of $600+ to non-employees.')
WHERE account_number = 6450;

-- Rent & Facilities (6150) — already mapped, add note
UPDATE chart_of_accounts SET
  notes = COALESCE(NULLIF(notes, ''), 'Line 20b = rent for business property. Line 20a = rent for vehicles/equipment.')
WHERE account_number = 6150;

-- Software & Subscriptions (6050) — already mapped, add note
UPDATE chart_of_accounts SET
  notes = COALESCE(NULLIF(notes, ''), 'SaaS subscriptions, software licenses, cloud services.')
WHERE account_number = 6050;
