/*
# Re-map COA Default Colors to App Color Palette

## Summary
Updates the `default_color` column on all 78 master chart_of_accounts rows so every
color comes from the app's official 19-color palette (12 original + 7 new additions).
Icons remain unchanged from the previous migration.

## Changes
- Data-only UPDATE on chart_of_accounts.default_color
- No schema changes, no new columns, no function changes

## Color Mapping by Section
- Assets: Blueberry, Iced Blue, Soft Teal
- Liabilities: Blood Orange, Terracotta, Dry Earth, Peach Frost
- Equity: Plum, Grape Juice, Lilacs
- Revenue: Forest, Tea Green, Sage, Muted Gold
- COGS: Butter Yellow, Olive Green, Brown
- Expenses: spread across the full palette for visual distinction
*/

-- ASSETS (1000–1999) — blue/teal palette
UPDATE chart_of_accounts SET default_color = '#52A5CE' WHERE account_number = 1000;
UPDATE chart_of_accounts SET default_color = '#52A5CE' WHERE account_number = 1100;
UPDATE chart_of_accounts SET default_color = '#B8CEE8' WHERE account_number = 1150;
UPDATE chart_of_accounts SET default_color = '#52A5CE' WHERE account_number = 1200;
UPDATE chart_of_accounts SET default_color = '#52A5CE' WHERE account_number = 1250;
UPDATE chart_of_accounts SET default_color = '#5B9EA6' WHERE account_number = 1260;
UPDATE chart_of_accounts SET default_color = '#5B9EA6' WHERE account_number = 1270;
UPDATE chart_of_accounts SET default_color = '#B8CEE8' WHERE account_number = 1400;
UPDATE chart_of_accounts SET default_color = '#B8CEE8' WHERE account_number = 1500;
UPDATE chart_of_accounts SET default_color = '#52A5CE' WHERE account_number = 1700;
UPDATE chart_of_accounts SET default_color = '#B8CEE8' WHERE account_number = 1750;
UPDATE chart_of_accounts SET default_color = '#52A5CE' WHERE account_number = 1800;
UPDATE chart_of_accounts SET default_color = '#52A5CE' WHERE account_number = 1850;
UPDATE chart_of_accounts SET default_color = '#5B9EA6' WHERE account_number = 1900;
UPDATE chart_of_accounts SET default_color = '#5B9EA6' WHERE account_number = 1950;
UPDATE chart_of_accounts SET default_color = '#5B9EA6' WHERE account_number = 1960;
UPDATE chart_of_accounts SET default_color = '#B8CEE8' WHERE account_number = 1970;
UPDATE chart_of_accounts SET default_color = '#52A5CE' WHERE account_number = 1980;

-- LIABILITIES (2000–2999) — warm red/orange palette
UPDATE chart_of_accounts SET default_color = '#EF6F3C' WHERE account_number = 2000;
UPDATE chart_of_accounts SET default_color = '#E8857A' WHERE account_number = 2100;
UPDATE chart_of_accounts SET default_color = '#E8857A' WHERE account_number = 2200;
UPDATE chart_of_accounts SET default_color = '#E8857A' WHERE account_number = 2250;
UPDATE chart_of_accounts SET default_color = '#EF6F3C' WHERE account_number = 2700;
UPDATE chart_of_accounts SET default_color = '#876029' WHERE account_number = 2750;
UPDATE chart_of_accounts SET default_color = '#E8857A' WHERE account_number = 2760;
UPDATE chart_of_accounts SET default_color = '#F4BEAE' WHERE account_number = 2770;
UPDATE chart_of_accounts SET default_color = '#F4BEAE' WHERE account_number = 2800;
UPDATE chart_of_accounts SET default_color = '#EF6F3C' WHERE account_number = 2850;
UPDATE chart_of_accounts SET default_color = '#EF6F3C' WHERE account_number = 2900;

-- EQUITY (3000–3999) — plum/purple palette
UPDATE chart_of_accounts SET default_color = '#5D3A5D' WHERE account_number = 3000;
UPDATE chart_of_accounts SET default_color = '#D3B6D3' WHERE account_number = 3100;
UPDATE chart_of_accounts SET default_color = '#5D3A5D' WHERE account_number = 3700;
UPDATE chart_of_accounts SET default_color = '#D3B6D3' WHERE account_number = 3800;
UPDATE chart_of_accounts SET default_color = '#6D1F42' WHERE account_number = 3900;

-- REVENUE (4000–4999) — green palette
UPDATE chart_of_accounts SET default_color = '#25533F' WHERE account_number = 4000;
UPDATE chart_of_accounts SET default_color = '#AACC96' WHERE account_number = 4050;
UPDATE chart_of_accounts SET default_color = '#25533F' WHERE account_number = 4100;
UPDATE chart_of_accounts SET default_color = '#AACC96' WHERE account_number = 4200;
UPDATE chart_of_accounts SET default_color = '#AACC96' WHERE account_number = 4250;
UPDATE chart_of_accounts SET default_color = '#C9A961' WHERE account_number = 4300;
UPDATE chart_of_accounts SET default_color = '#25533F' WHERE account_number = 4700;
UPDATE chart_of_accounts SET default_color = '#25533F' WHERE account_number = 4750;
UPDATE chart_of_accounts SET default_color = '#E8857A' WHERE account_number = 4800;
UPDATE chart_of_accounts SET default_color = '#AACC96' WHERE account_number = 4850;
UPDATE chart_of_accounts SET default_color = '#AACC96' WHERE account_number = 4999;

-- COGS (5000–5499) — yellow/amber palette
UPDATE chart_of_accounts SET default_color = '#EFCE7B' WHERE account_number = 5000;
UPDATE chart_of_accounts SET default_color = '#EFCE7B' WHERE account_number = 5100;
UPDATE chart_of_accounts SET default_color = '#AFAB23' WHERE account_number = 5200;
UPDATE chart_of_accounts SET default_color = '#876029' WHERE account_number = 5300;
UPDATE chart_of_accounts SET default_color = '#EFCE7B' WHERE account_number = 5400;

-- EXPENSES (6000–9999) — varied palette
-- Housing
UPDATE chart_of_accounts SET default_color = '#52A5CE' WHERE account_number = 6000;
UPDATE chart_of_accounts SET default_color = '#B8CEE8' WHERE account_number = 6020;
-- Utilities
UPDATE chart_of_accounts SET default_color = '#EFCE7B' WHERE account_number = 6050;
UPDATE chart_of_accounts SET default_color = '#EFCE7B' WHERE account_number = 6100;
-- Food & Drink
UPDATE chart_of_accounts SET default_color = '#EF6F3C' WHERE account_number = 6200;
UPDATE chart_of_accounts SET default_color = '#E8857A' WHERE account_number = 6300;
UPDATE chart_of_accounts SET default_color = '#F4BEAE' WHERE account_number = 6310;
UPDATE chart_of_accounts SET default_color = '#876029' WHERE account_number = 6320;
-- Transportation
UPDATE chart_of_accounts SET default_color = '#5B9EA6' WHERE account_number = 6400;
UPDATE chart_of_accounts SET default_color = '#5B9EA6' WHERE account_number = 6410;
-- Insurance
UPDATE chart_of_accounts SET default_color = '#7B8A8E' WHERE account_number = 6500;
-- Health
UPDATE chart_of_accounts SET default_color = '#FF7BAC' WHERE account_number = 6600;
-- Family
UPDATE chart_of_accounts SET default_color = '#D3B6D3' WHERE account_number = 6700;
-- Education
UPDATE chart_of_accounts SET default_color = '#D3B6D3' WHERE account_number = 6800;
-- Shopping
UPDATE chart_of_accounts SET default_color = '#C08081' WHERE account_number = 6900;
-- Travel
UPDATE chart_of_accounts SET default_color = '#52A5CE' WHERE account_number = 7000;
-- Entertainment
UPDATE chart_of_accounts SET default_color = '#D3B6D3' WHERE account_number = 7010;
UPDATE chart_of_accounts SET default_color = '#D3B6D3' WHERE account_number = 7020;
-- Pets
UPDATE chart_of_accounts SET default_color = '#876029' WHERE account_number = 7050;
-- Personal Care
UPDATE chart_of_accounts SET default_color = '#C08081' WHERE account_number = 7080;
-- Giving
UPDATE chart_of_accounts SET default_color = '#AACC96' WHERE account_number = 7090;
-- Business: Marketing
UPDATE chart_of_accounts SET default_color = '#FF7BAC' WHERE account_number = 8000;
-- Business: Software
UPDATE chart_of_accounts SET default_color = '#B8CEE8' WHERE account_number = 8100;
-- Business: Office
UPDATE chart_of_accounts SET default_color = '#7B8A8E' WHERE account_number = 8200;
-- Business: Rent
UPDATE chart_of_accounts SET default_color = '#7B8A8E' WHERE account_number = 8300;
-- Business: Utilities
UPDATE chart_of_accounts SET default_color = '#EFCE7B' WHERE account_number = 8350;
-- Business: Legal
UPDATE chart_of_accounts SET default_color = '#5D3A5D' WHERE account_number = 8400;
-- Business: Insurance
UPDATE chart_of_accounts SET default_color = '#7B8A8E' WHERE account_number = 8500;
-- Business: Payroll
UPDATE chart_of_accounts SET default_color = '#25533F' WHERE account_number = 8550;
-- Business: Contractors
UPDATE chart_of_accounts SET default_color = '#8BA888' WHERE account_number = 8600;
-- Business: Travel
UPDATE chart_of_accounts SET default_color = '#52A5CE' WHERE account_number = 8650;
-- Business: Depreciation
UPDATE chart_of_accounts SET default_color = '#7B8A8E' WHERE account_number = 8700;
-- Business: Interest
UPDATE chart_of_accounts SET default_color = '#E8857A' WHERE account_number = 8720;
-- Business: Bank Fees
UPDATE chart_of_accounts SET default_color = '#EFCE7B' WHERE account_number = 8730;
-- Business: R&D
UPDATE chart_of_accounts SET default_color = '#D3B6D3' WHERE account_number = 8750;
-- Business: Bad Debt
UPDATE chart_of_accounts SET default_color = '#6D1F42' WHERE account_number = 8760;
-- Taxes
UPDATE chart_of_accounts SET default_color = '#7B8A8E' WHERE account_number = 9000;
UPDATE chart_of_accounts SET default_color = '#7B8A8E' WHERE account_number = 9100;
-- Uncategorized
UPDATE chart_of_accounts SET default_color = '#7B8A8E' WHERE account_number = 9999;
