/*
# Set Icons and Colors on All 102 Root Chart of Accounts

## What this does
Sets default_icon and default_color on every chart_of_accounts row. These flow
through to user accounts via the seed/push functions.

## Color Palette
Uses the app's official 19-color palette from constants.jsx:
  skyBlue #52A5CE, softGreen #AACC96, orange #EF6F3C, yellow #EFCE7B,
  pink #FF7BAC, peach #F4BEAE, lightBlue #B8CEE8, lavender #D3B6D3,
  burgundy #6D1F42, brown #876029, olive #AFAB23, darkForestGreen #25533F,
  softTeal #5B9EA6, terracotta #E8857A, plum #5D3A5D, sage #8BA888,
  dustyRose #C08081, slate #7B8A8E, mutedGold #C9A961

## Icon Mapping
Uses Lucide icon names available in the app's ICON_MAP (iconMapper.jsx).
*/

-- ASSETS (1000–1999) — blue/teal palette
UPDATE chart_of_accounts SET default_icon = 'Wallet',       default_color = '#52A5CE' WHERE account_number = 1000;
UPDATE chart_of_accounts SET default_icon = 'CreditCard',   default_color = '#52A5CE' WHERE account_number = 1100;
UPDATE chart_of_accounts SET default_icon = 'PiggyBank',    default_color = '#B8CEE8' WHERE account_number = 1150;
UPDATE chart_of_accounts SET default_icon = 'TrendingUp',   default_color = '#52A5CE' WHERE account_number = 1200;
UPDATE chart_of_accounts SET default_icon = 'Briefcase',     default_color = '#52A5CE' WHERE account_number = 1250;
UPDATE chart_of_accounts SET default_icon = 'GraduationCap', default_color = '#5B9EA6' WHERE account_number = 1260;
UPDATE chart_of_accounts SET default_icon = 'DollarSign',    default_color = '#5B9EA6' WHERE account_number = 1270;
UPDATE chart_of_accounts SET default_icon = 'Home',          default_color = '#B8CEE8' WHERE account_number = 1400;
UPDATE chart_of_accounts SET default_icon = 'Car',           default_color = '#B8CEE8' WHERE account_number = 1500;
UPDATE chart_of_accounts SET default_icon = 'CreditCard',    default_color = '#52A5CE' WHERE account_number = 1800;
UPDATE chart_of_accounts SET default_icon = 'Mail',          default_color = '#52A5CE' WHERE account_number = 1850;
UPDATE chart_of_accounts SET default_icon = 'Package',       default_color = '#5B9EA6' WHERE account_number = 1860;
UPDATE chart_of_accounts SET default_icon = 'ShoppingCart',  default_color = '#5B9EA6' WHERE account_number = 1900;
UPDATE chart_of_accounts SET default_icon = 'Wrench',        default_color = '#5B9EA6' WHERE account_number = 1950;
UPDATE chart_of_accounts SET default_icon = 'Calendar',      default_color = '#B8CEE8' WHERE account_number = 1960;
UPDATE chart_of_accounts SET default_icon = 'Building',      default_color = '#B8CEE8' WHERE account_number = 1965;
UPDATE chart_of_accounts SET default_icon = 'TrendingDown',  default_color = '#B8CEE8' WHERE account_number = 1970;
UPDATE chart_of_accounts SET default_icon = 'Star',          default_color = '#52A5CE' WHERE account_number = 1980;

-- LIABILITIES (2000–2999) — warm red/orange palette
UPDATE chart_of_accounts SET default_icon = 'CreditCard',    default_color = '#EF6F3C' WHERE account_number = 2000;
UPDATE chart_of_accounts SET default_icon = 'Home',          default_color = '#E8857A' WHERE account_number = 2100;
UPDATE chart_of_accounts SET default_icon = 'GraduationCap', default_color = '#E8857A' WHERE account_number = 2200;
UPDATE chart_of_accounts SET default_icon = 'Car',           default_color = '#E8857A' WHERE account_number = 2250;
UPDATE chart_of_accounts SET default_icon = 'Briefcase',     default_color = '#876029' WHERE account_number = 2750;
UPDATE chart_of_accounts SET default_icon = 'DollarSign',    default_color = '#E8857A' WHERE account_number = 2760;
UPDATE chart_of_accounts SET default_icon = 'Clock',          default_color = '#F4BEAE' WHERE account_number = 2770;
UPDATE chart_of_accounts SET default_icon = 'Mail',          default_color = '#F4BEAE' WHERE account_number = 2800;
UPDATE chart_of_accounts SET default_icon = 'Receipt',       default_color = '#EF6F3C' WHERE account_number = 2850;
UPDATE chart_of_accounts SET default_icon = 'CreditCard',    default_color = '#EF6F3C' WHERE account_number = 2900;
UPDATE chart_of_accounts SET default_icon = 'DollarSign',    default_color = '#E8857A' WHERE account_number = 2950;

-- EQUITY (3000–3999) — plum/violet palette
UPDATE chart_of_accounts SET default_icon = 'Scale',         default_color = '#5D3A5D' WHERE account_number = 3000;
UPDATE chart_of_accounts SET default_icon = 'TrendingUp',    default_color = '#D3B6D3' WHERE account_number = 3100;
UPDATE chart_of_accounts SET default_icon = 'Briefcase',     default_color = '#5D3A5D' WHERE account_number = 3200;
UPDATE chart_of_accounts SET default_icon = 'Briefcase',     default_color = '#5D3A5D' WHERE account_number = 3300;
UPDATE chart_of_accounts SET default_icon = 'DollarSign',    default_color = '#5D3A5D' WHERE account_number = 3400;
UPDATE chart_of_accounts SET default_icon = 'DollarSign',    default_color = '#D3B6D3' WHERE account_number = 3450;
UPDATE chart_of_accounts SET default_icon = 'PiggyBank',    default_color = '#5D3A5D' WHERE account_number = 3500;
UPDATE chart_of_accounts SET default_icon = 'TrendingDown',  default_color = '#6D1F42' WHERE account_number = 3550;
UPDATE chart_of_accounts SET default_icon = 'Gift',         default_color = '#6D1F42' WHERE account_number = 3600;
UPDATE chart_of_accounts SET default_icon = 'Briefcase',     default_color = '#D3B6D3' WHERE account_number = 3700;
UPDATE chart_of_accounts SET default_icon = 'Wallet',        default_color = '#D3B6D3' WHERE account_number = 3800;
UPDATE chart_of_accounts SET default_icon = 'PiggyBank',    default_color = '#6D1F42' WHERE account_number = 3900;

-- REVENUE (4000–4999) — green palette
UPDATE chart_of_accounts SET default_icon = 'DollarSign',    default_color = '#25533F' WHERE account_number = 4000;
UPDATE chart_of_accounts SET default_icon = 'Gift',          default_color = '#AACC96' WHERE account_number = 4050;
UPDATE chart_of_accounts SET default_icon = 'Briefcase',     default_color = '#25533F' WHERE account_number = 4100;
UPDATE chart_of_accounts SET default_icon = 'Home',         default_color = '#AACC96' WHERE account_number = 4150;
UPDATE chart_of_accounts SET default_icon = 'TrendingUp',    default_color = '#AACC96' WHERE account_number = 4200;
UPDATE chart_of_accounts SET default_icon = 'PiggyBank',    default_color = '#AACC96' WHERE account_number = 4250;
UPDATE chart_of_accounts SET default_icon = 'Star',         default_color = '#C9A961' WHERE account_number = 4300;
UPDATE chart_of_accounts SET default_icon = 'Building',     default_color = '#25533F' WHERE account_number = 4350;
UPDATE chart_of_accounts SET default_icon = 'Gift',         default_color = '#AACC96' WHERE account_number = 4400;
UPDATE chart_of_accounts SET default_icon = 'ShoppingCart', default_color = '#25533F' WHERE account_number = 4700;
UPDATE chart_of_accounts SET default_icon = 'Briefcase',    default_color = '#25533F' WHERE account_number = 4750;
UPDATE chart_of_accounts SET default_icon = 'Receipt',      default_color = '#E8857A' WHERE account_number = 4800;
UPDATE chart_of_accounts SET default_icon = 'CreditCard',   default_color = '#AACC96' WHERE account_number = 4850;
UPDATE chart_of_accounts SET default_icon = 'Circle',      default_color = '#AACC96' WHERE account_number = 4999;

-- COGS (5000–5499) — yellow/amber palette
UPDATE chart_of_accounts SET default_icon = 'Package',      default_color = '#EFCE7B' WHERE account_number = 5000;
UPDATE chart_of_accounts SET default_icon = 'CreditCard',   default_color = '#EFCE7B' WHERE account_number = 5100;
UPDATE chart_of_accounts SET default_icon = 'Package',      default_color = '#AFAB23' WHERE account_number = 5200;
UPDATE chart_of_accounts SET default_icon = 'Briefcase',    default_color = '#876029' WHERE account_number = 5300;
UPDATE chart_of_accounts SET default_icon = 'Briefcase',    default_color = '#EFCE7B' WHERE account_number = 5350;
UPDATE chart_of_accounts SET default_icon = 'Cloud',        default_color = '#EFCE7B' WHERE account_number = 5400;

-- PERSONAL EXPENSES (6000–7999) — varied palette
-- Housing
UPDATE chart_of_accounts SET default_icon = 'Home',          default_color = '#52A5CE' WHERE account_number = 6000;
-- Utilities & Bills
UPDATE chart_of_accounts SET default_icon = 'Lightbulb',    default_color = '#EFCE7B' WHERE account_number = 6100;
-- Food & Drink
UPDATE chart_of_accounts SET default_icon = 'ShoppingCart',  default_color = '#EF6F3C' WHERE account_number = 6200;
-- Transportation
UPDATE chart_of_accounts SET default_icon = 'Fuel',         default_color = '#5B9EA6' WHERE account_number = 6300;
-- Insurance
UPDATE chart_of_accounts SET default_icon = 'Shield',       default_color = '#7B8A8E' WHERE account_number = 6400;
-- Health
UPDATE chart_of_accounts SET default_icon = 'Heart',        default_color = '#FF7BAC' WHERE account_number = 6500;
-- Family
UPDATE chart_of_accounts SET default_icon = 'Baby',         default_color = '#D3B6D3' WHERE account_number = 6600;
-- Education
UPDATE chart_of_accounts SET default_icon = 'GraduationCap', default_color = '#D3B6D3' WHERE account_number = 6700;
-- Shopping
UPDATE chart_of_accounts SET default_icon = 'ShoppingBag',  default_color = '#C08081' WHERE account_number = 6800;
-- Travel
UPDATE chart_of_accounts SET default_icon = 'Plane',        default_color = '#52A5CE' WHERE account_number = 6900;
-- Entertainment
UPDATE chart_of_accounts SET default_icon = 'Sparkles',     default_color = '#D3B6D3' WHERE account_number = 7000;
-- Pets
UPDATE chart_of_accounts SET default_icon = 'PawPrint',    default_color = '#876029' WHERE account_number = 7100;
-- Personal Care
UPDATE chart_of_accounts SET default_icon = 'Scissors',    default_color = '#C08081' WHERE account_number = 7200;
-- Giving
UPDATE chart_of_accounts SET default_icon = 'Gift',        default_color = '#AACC96' WHERE account_number = 7300;
-- Personal Taxes
UPDATE chart_of_accounts SET default_icon = 'Building',    default_color = '#7B8A8E' WHERE account_number = 7400;

-- BUSINESS EXPENSES (8000–9999) — varied palette
UPDATE chart_of_accounts SET default_icon = 'Store',        default_color = '#FF7BAC' WHERE account_number = 8000;
UPDATE chart_of_accounts SET default_icon = 'Package',      default_color = '#B8CEE8' WHERE account_number = 8050;
UPDATE chart_of_accounts SET default_icon = 'Briefcase',    default_color = '#7B8A8E' WHERE account_number = 8100;
UPDATE chart_of_accounts SET default_icon = 'Building',     default_color = '#7B8A8E' WHERE account_number = 8150;
UPDATE chart_of_accounts SET default_icon = 'Zap',          default_color = '#EFCE7B' WHERE account_number = 8200;
UPDATE chart_of_accounts SET default_icon = 'Scale',        default_color = '#5D3A5D' WHERE account_number = 8250;
UPDATE chart_of_accounts SET default_icon = 'Utensils',     default_color = '#D3B6D3' WHERE account_number = 8300;
UPDATE chart_of_accounts SET default_icon = 'Shield',       default_color = '#7B8A8E' WHERE account_number = 8350;
UPDATE chart_of_accounts SET default_icon = 'DollarSign',   default_color = '#25533F' WHERE account_number = 8400;
UPDATE chart_of_accounts SET default_icon = 'Briefcase',    default_color = '#8BA888' WHERE account_number = 8450;
UPDATE chart_of_accounts SET default_icon = 'Plane',        default_color = '#52A5CE' WHERE account_number = 8500;
UPDATE chart_of_accounts SET default_icon = 'Car',          default_color = '#5B9EA6' WHERE account_number = 8550;
UPDATE chart_of_accounts SET default_icon = 'Wrench',       default_color = '#7B8A8E' WHERE account_number = 8600;
UPDATE chart_of_accounts SET default_icon = 'GraduationCap', default_color = '#8BA888' WHERE account_number = 8650;
UPDATE chart_of_accounts SET default_icon = 'Star',         default_color = '#C9A961' WHERE account_number = 8700;
UPDATE chart_of_accounts SET default_icon = 'TrendingDown', default_color = '#7B8A8E' WHERE account_number = 8750;
UPDATE chart_of_accounts SET default_icon = 'TrendingDown', default_color = '#7B8A8E' WHERE account_number = 8800;
UPDATE chart_of_accounts SET default_icon = 'CreditCard',   default_color = '#E8857A' WHERE account_number = 8850;
UPDATE chart_of_accounts SET default_icon = 'DollarSign',   default_color = '#EFCE7B' WHERE account_number = 8900;
UPDATE chart_of_accounts SET default_icon = 'Lightbulb',    default_color = '#D3B6D3' WHERE account_number = 8950;
UPDATE chart_of_accounts SET default_icon = 'Receipt',      default_color = '#6D1F42' WHERE account_number = 9000;
UPDATE chart_of_accounts SET default_icon = 'Briefcase',    default_color = '#7B8A8E' WHERE account_number = 9050;
UPDATE chart_of_accounts SET default_icon = 'Gift',         default_color = '#AACC96' WHERE account_number = 9100;
UPDATE chart_of_accounts SET default_icon = 'Building',     default_color = '#7B8A8E' WHERE account_number = 9150;
UPDATE chart_of_accounts SET default_icon = 'Circle',       default_color = '#7B8A8E' WHERE account_number = 9999;