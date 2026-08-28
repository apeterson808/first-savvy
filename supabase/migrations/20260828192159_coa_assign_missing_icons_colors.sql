
-- Assign icons and colors to all missing root accounts
-- Using the existing color palette from chart_of_accounts_templates

UPDATE chart_of_accounts SET default_icon = 'PiggyBank',    default_color = '#B8CEE8', updated_at = now() WHERE account_number = 1150;
UPDATE chart_of_accounts SET default_icon = 'Briefcase',    default_color = '#25533F', updated_at = now() WHERE account_number = 1250;
UPDATE chart_of_accounts SET default_icon = 'Bitcoin',      default_color = '#EFCE7B', updated_at = now() WHERE account_number = 1270;
UPDATE chart_of_accounts SET default_icon = 'Wallet',       default_color = '#52A5CE', updated_at = now() WHERE account_number = 1800;
UPDATE chart_of_accounts SET default_icon = 'FileText',     default_color = '#52A5CE', updated_at = now() WHERE account_number = 1850;
UPDATE chart_of_accounts SET default_icon = 'FileText',    default_color = '#52A5CE', updated_at = now() WHERE account_number = 1860;
UPDATE chart_of_accounts SET default_icon = 'Package',      default_color = '#D3B6D3', updated_at = now() WHERE account_number = 1900;
UPDATE chart_of_accounts SET default_icon = 'Wrench',       default_color = '#876029', updated_at = now() WHERE account_number = 1950;
UPDATE chart_of_accounts SET default_icon = 'Calendar',     default_color = '#52A5CE', updated_at = now() WHERE account_number = 1960;
UPDATE chart_of_accounts SET default_icon = 'Shield',       default_color = '#52A5CE', updated_at = now() WHERE account_number = 1965;
UPDATE chart_of_accounts SET default_icon = 'TrendingDown', default_color = '#9ca3af', updated_at = now() WHERE account_number = 1970;
UPDATE chart_of_accounts SET default_icon = 'Sparkles',     default_color = '#D3B6D3', updated_at = now() WHERE account_number = 1980;

-- Liabilities
UPDATE chart_of_accounts SET default_icon = 'Car',          default_color = '#876029', updated_at = now() WHERE account_number = 2250;
UPDATE chart_of_accounts SET default_icon = 'Calculator',   default_color = '#C0392B', updated_at = now() WHERE account_number = 2750;
UPDATE chart_of_accounts SET default_icon = 'Receipt',      default_color = '#C0392B', updated_at = now() WHERE account_number = 2760;
UPDATE chart_of_accounts SET default_icon = 'Clock',         default_color = '#C0392B', updated_at = now() WHERE account_number = 2770;
UPDATE chart_of_accounts SET default_icon = 'FileText',     default_color = '#C0392B', updated_at = now() WHERE account_number = 2800;
UPDATE chart_of_accounts SET default_icon = 'Percent',      default_color = '#C0392B', updated_at = now() WHERE account_number = 2850;
UPDATE chart_of_accounts SET default_icon = 'FileText',     default_color = '#C0392B', updated_at = now() WHERE account_number = 2860;
UPDATE chart_of_accounts SET default_icon = 'CreditCard',   default_color = '#C0392B', updated_at = now() WHERE account_number = 2900;
UPDATE chart_of_accounts SET default_icon = 'Handshake',    default_color = '#C0392B', updated_at = now() WHERE account_number = 2950;

-- Equity
UPDATE chart_of_accounts SET default_icon = 'Users',        default_color = '#6B40B8', updated_at = now() WHERE account_number = 3100;
UPDATE chart_of_accounts SET default_icon = 'Users',         default_color = '#6B40B8', updated_at = now() WHERE account_number = 3300;
UPDATE chart_of_accounts SET default_icon = 'Briefcase',    default_color = '#6B40B8', updated_at = now() WHERE account_number = 3400;
UPDATE chart_of_accounts SET default_icon = 'Briefcase',    default_color = '#6B40B8', updated_at = now() WHERE account_number = 3450;
UPDATE chart_of_accounts SET default_icon = 'LineChart',    default_color = '#6B40B8', updated_at = now() WHERE account_number = 3500;
UPDATE chart_of_accounts SET default_icon = 'TrendingDown', default_color = '#9ca3af', updated_at = now() WHERE account_number = 3550;
UPDATE chart_of_accounts SET default_icon = 'Gift',         default_color = '#6B40B8', updated_at = now() WHERE account_number = 3600;
UPDATE chart_of_accounts SET default_icon = 'HandCoins',    default_color = '#6B40B8', updated_at = now() WHERE account_number = 3700;
UPDATE chart_of_accounts SET default_icon = 'Wallet',       default_color = '#6B40B8', updated_at = now() WHERE account_number = 3800;

-- Income
UPDATE chart_of_accounts SET default_icon = 'Briefcase',    default_color = '#1A7A50', updated_at = now() WHERE account_number = 4100;
UPDATE chart_of_accounts SET default_icon = 'Home',          default_color = '#1A7A50', updated_at = now() WHERE account_number = 4150;
UPDATE chart_of_accounts SET default_icon = 'TrendingUp',    default_color = '#1A7A50', updated_at = now() WHERE account_number = 4250;
UPDATE chart_of_accounts SET default_icon = 'BookOpen',     default_color = '#1A7A50', updated_at = now() WHERE account_number = 4300;
UPDATE chart_of_accounts SET default_icon = 'Landmark',      default_color = '#1A7A50', updated_at = now() WHERE account_number = 4350;
UPDATE chart_of_accounts SET default_icon = 'CircleDollarSign', default_color = '#1A7A50', updated_at = now() WHERE account_number = 4410;
UPDATE chart_of_accounts SET default_icon = 'Package',      default_color = '#1A7A50', updated_at = now() WHERE account_number = 4700;
UPDATE chart_of_accounts SET default_icon = 'Briefcase',    default_color = '#1A7A50', updated_at = now() WHERE account_number = 4750;
UPDATE chart_of_accounts SET default_icon = 'TrendingDown', default_color = '#9ca3af', updated_at = now() WHERE account_number = 4800;
UPDATE chart_of_accounts SET default_icon = 'Repeat',       default_color = '#1A7A50', updated_at = now() WHERE account_number = 4850;

-- COGS
UPDATE chart_of_accounts SET default_icon = 'Package',      default_color = '#B07A1A', updated_at = now() WHERE account_number = 5000;
UPDATE chart_of_accounts SET default_icon = 'CreditCard',   default_color = '#B07A1A', updated_at = now() WHERE account_number = 5100;
UPDATE chart_of_accounts SET default_icon = 'Truck',        default_color = '#B07A1A', updated_at = now() WHERE account_number = 5200;
UPDATE chart_of_accounts SET default_icon = 'Users',        default_color = '#B07A1A', updated_at = now() WHERE account_number = 5300;
UPDATE chart_of_accounts SET default_icon = 'Briefcase',    default_color = '#B07A1A', updated_at = now() WHERE account_number = 5350;
UPDATE chart_of_accounts SET default_icon = 'Cloud',        default_color = '#B07A1A', updated_at = now() WHERE account_number = 5400;

-- Business Expenses (8000-9220)
UPDATE chart_of_accounts SET default_icon = 'Sparkles',      default_color = '#555F70', updated_at = now() WHERE account_number = 8000;
UPDATE chart_of_accounts SET default_icon = 'Package',       default_color = '#555F70', updated_at = now() WHERE account_number = 8050;
UPDATE chart_of_accounts SET default_icon = 'Briefcase',     default_color = '#555F70', updated_at = now() WHERE account_number = 8100;
UPDATE chart_of_accounts SET default_icon = 'Home',          default_color = '#555F70', updated_at = now() WHERE account_number = 8150;
UPDATE chart_of_accounts SET default_icon = 'Lightbulb',     default_color = '#555F70', updated_at = now() WHERE account_number = 8200;
UPDATE chart_of_accounts SET default_icon = 'Scale',         default_color = '#555F70', updated_at = now() WHERE account_number = 8250;
UPDATE chart_of_accounts SET default_icon = 'Utensils',      default_color = '#555F70', updated_at = now() WHERE account_number = 8300;
UPDATE chart_of_accounts SET default_icon = 'Shield',        default_color = '#555F70', updated_at = now() WHERE account_number = 8350;
UPDATE chart_of_accounts SET default_icon = 'Users',          default_color = '#555F70', updated_at = now() WHERE account_number = 8400;
UPDATE chart_of_accounts SET default_icon = 'Briefcase',     default_color = '#555F70', updated_at = now() WHERE account_number = 8450;
UPDATE chart_of_accounts SET default_icon = 'Plane',         default_color = '#555F70', updated_at = now() WHERE account_number = 8500;
UPDATE chart_of_accounts SET default_icon = 'Car',           default_color = '#555F70', updated_at = now() WHERE account_number = 8550;
UPDATE chart_of_accounts SET default_icon = 'Wrench',         default_color = '#555F70', updated_at = now() WHERE account_number = 8600;
UPDATE chart_of_accounts SET default_icon = 'GraduationCap', default_color = '#555F70', updated_at = now() WHERE account_number = 8650;
UPDATE chart_of_accounts SET default_icon = 'Users',          default_color = '#555F70', updated_at = now() WHERE account_number = 8700;
UPDATE chart_of_accounts SET default_icon = 'Percent',       default_color = '#555F70', updated_at = now() WHERE account_number = 8850;
UPDATE chart_of_accounts SET default_icon = 'DollarSign',    default_color = '#555F70', updated_at = now() WHERE account_number = 8900;
UPDATE chart_of_accounts SET default_icon = 'Flask',         default_color = '#555F70', updated_at = now() WHERE account_number = 8950;
UPDATE chart_of_accounts SET default_icon = 'UserPlus',      default_color = '#555F70', updated_at = now() WHERE account_number = 9050;
UPDATE chart_of_accounts SET default_icon = 'HandHeart',    default_color = '#555F70', updated_at = now() WHERE account_number = 9100;
UPDATE chart_of_accounts SET default_icon = 'Landmark',     default_color = '#555F70', updated_at = now() WHERE account_number = 9150;
UPDATE chart_of_accounts SET default_icon = 'TrendingDown',  default_color = '#555F70', updated_at = now() WHERE account_number = 9200;
UPDATE chart_of_accounts SET default_icon = 'Repeat',        default_color = '#555F70', updated_at = now() WHERE account_number = 9210;
UPDATE chart_of_accounts SET default_icon = 'Home',          default_color = '#555F70', updated_at = now() WHERE account_number = 9220;

-- Now cascade to account_templates
UPDATE account_templates at
SET    default_icon = coa.default_icon,
       default_color = coa.default_color,
       updated_at = now()
FROM   chart_of_accounts coa
WHERE  at.account_number = coa.account_number
  AND  coa.default_icon IS NOT NULL AND coa.default_icon != ''
  AND  coa.default_color IS NOT NULL AND coa.default_color != '';

-- Cascade to user_chart_of_accounts
UPDATE user_chart_of_accounts ucoa
SET    icon = coa.default_icon,
       color = coa.default_color,
       updated_at = now()
FROM   chart_of_accounts coa
WHERE  ucoa.account_number = coa.account_number
  AND  coa.default_icon IS NOT NULL AND coa.default_icon != ''
  AND  coa.default_color IS NOT NULL AND coa.default_color != '';
