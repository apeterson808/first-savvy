/*
# Rename sections to singular + add Other Income and Other Expense accounts

## Summary
1. Rename the `section` column values in `chart_of_accounts` from plural to singular
   to match QuickBooks' singular class naming convention:
   - assets → asset
   - liabilities → liability
   - equity → equity (already singular)
   - revenue → income
   - cogs → cogs (already singular)
   - expenses → expense

2. Add new Other Income accounts (4000-range) mirroring QuickBooks detail types:
   - 4270 Dividend Income (Other Income, Dividend Income)
   - 4280 Interest Earned (Other Income, Interest Earned)
   - 4290 Tax-Exempt Interest (Other Income, Tax-Exempt Interest)
   - 4310 Other Investment Income (Other Income, Other Investment Income)
   - 4410 Other Miscellaneous Income (Other Income, Other Miscellaneous Income)

3. Add new Other Expense accounts (9000-range) mirroring QuickBooks detail types:
   - 9200 Depreciation (Other Expense, Depreciation)
   - 9210 Amortization (Other Expense, Amortization)
   - 9220 Home Office Expense (Other Expense, Home Office Expense)
   - 9230 Penalties and Settlements (Other Expense, Penalties and Settlements)
   - 9240 Other Miscellaneous Expense (Other Expense, Other Miscellaneous Expense)

## Notes
- Uncategorized Income (4999) and Uncategorized Expense (9999) remain unchanged.
- New accounts are available to all entity types (personal, sole_prop, partnership, s_corp, c_corp).
- No data is lost — only the `section` column string values are updated.
*/

-- 1. Rename section values to singular
UPDATE chart_of_accounts SET section = 'asset'    WHERE section = 'assets';
UPDATE chart_of_accounts SET section = 'liability' WHERE section = 'liabilities';
UPDATE chart_of_accounts SET section = 'income'   WHERE section = 'revenue';
UPDATE chart_of_accounts SET section = 'expense'  WHERE section = 'expenses';

-- 2. Add Other Income accounts (4000-range)
INSERT INTO chart_of_accounts (account_number, section, account_type, sub_type, default_display_name, sort_order, is_bridge, is_contra, entity_types, status)
VALUES
  (4270, 'income', 'Other Income', 'Dividend Income', 'Dividend Income', 4270, false, false, ARRAY['personal','sole_prop','partnership','s_corp','c_corp'], 'active'),
  (4280, 'income', 'Other Income', 'Interest Earned', 'Interest Earned', 4280, false, false, ARRAY['personal','sole_prop','partnership','s_corp','c_corp'], 'active'),
  (4290, 'income', 'Other Income', 'Tax-Exempt Interest', 'Tax-Exempt Interest', 4290, false, false, ARRAY['personal','sole_prop','partnership','s_corp','c_corp'], 'active'),
  (4310, 'income', 'Other Income', 'Other Investment Income', 'Other Investment Income', 4310, false, false, ARRAY['personal','sole_prop','partnership','s_corp','c_corp'], 'active'),
  (4410, 'income', 'Other Income', 'Other Miscellaneous Income', 'Other Miscellaneous Income', 4410, false, false, ARRAY['personal','sole_prop','partnership','s_corp','c_corp'], 'active')
ON CONFLICT (account_number) DO NOTHING;

-- 3. Add Other Expense accounts (9000-range)
INSERT INTO chart_of_accounts (account_number, section, account_type, sub_type, default_display_name, sort_order, is_bridge, is_contra, entity_types, status)
VALUES
  (9200, 'expense', 'Other Expense', 'Depreciation', 'Depreciation', 9200, false, false, ARRAY['personal','sole_prop','partnership','s_corp','c_corp'], 'active'),
  (9210, 'expense', 'Other Expense', 'Amortization', 'Amortization', 9210, false, false, ARRAY['personal','sole_prop','partnership','s_corp','c_corp'], 'active'),
  (9220, 'expense', 'Other Expense', 'Home Office Expense', 'Home Office Expense', 9220, false, false, ARRAY['personal','sole_prop','partnership','s_corp','c_corp'], 'active'),
  (9230, 'expense', 'Other Expense', 'Penalties and Settlements', 'Penalties and Settlements', 9230, false, false, ARRAY['personal','sole_prop','partnership','s_corp','c_corp'], 'active'),
  (9240, 'expense', 'Other Expense', 'Other Miscellaneous Expense', 'Other Miscellaneous Expense', 9240, false, false, ARRAY['personal','sole_prop','partnership','s_corp','c_corp'], 'active')
ON CONFLICT (account_number) DO NOTHING;
