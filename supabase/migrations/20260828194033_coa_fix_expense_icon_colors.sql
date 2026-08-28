
-- ============================================================
-- Fix expense and COGS sub-account template icons and colors
-- ============================================================

-- ===== COGS (5000-5400): give each its own color =====
UPDATE account_templates SET default_icon='Package',    default_color='#B07A1A', updated_at=now() WHERE account_number=5000 AND tier='default';
UPDATE account_templates SET default_icon='CreditCard', default_color='#C0392B', updated_at=now() WHERE account_number=5100 AND tier='default';
UPDATE account_templates SET default_icon='Truck',      default_color='#3B82F6', updated_at=now() WHERE account_number=5200 AND tier='default';
UPDATE account_templates SET default_icon='Users',      default_color='#25633F', updated_at=now() WHERE account_number=5300 AND tier='default';
UPDATE account_templates SET default_icon='Briefcase',  default_color='#876029', updated_at=now() WHERE account_number=5350 AND tier='default';
UPDATE account_templates SET default_icon='Cloud',      default_color='#0EA5E9', updated_at=now() WHERE account_number=5400 AND tier='default';

-- ===== Personal Expenses (6000-7400): fix wrong icons, improve colors =====
-- 6000 Rent / Mortgage + Home Maintenance — keep Home + blue
UPDATE account_templates SET default_icon='Home',        default_color='#52A5CE', updated_at=now() WHERE account_number=6000 AND tier='default' AND default_display_name='Rent / Mortgage';
UPDATE account_templates SET default_icon='Hammer',      default_color='#52A5CE', updated_at=now() WHERE account_number=6000 AND tier='default' AND default_display_name='Home Maintenance & HOA';

-- 6100 Utilities + Phone & Internet — keep Zap + yellow
UPDATE account_templates SET default_icon='Zap',          default_color='#EFCE7B', updated_at=now() WHERE account_number=6100 AND tier='default' AND default_display_name='Utilities';
UPDATE account_templates SET default_icon='Wifi',       default_color='#EFCE7B', updated_at=now() WHERE account_number=6100 AND tier='default' AND default_display_name='Phone & Internet';

-- 6200 Groceries / Dining / Fast Food / Coffee — vary icons, keep green
UPDATE account_templates SET default_icon='ShoppingCart',default_color='#AACC96', updated_at=now() WHERE account_number=6200 AND tier='default' AND default_display_name='Groceries';
UPDATE account_templates SET default_icon='Utensils',    default_color='#EF6F3C', updated_at=now() WHERE account_number=6200 AND tier='default' AND default_display_name='Dining Out';
UPDATE account_templates SET default_icon='Pizza',       default_color='#EF6F3C', updated_at=now() WHERE account_number=6200 AND tier='default' AND default_display_name='Fast Food';
UPDATE account_templates SET default_icon='Coffee',     default_color='#8B5E3B', updated_at=now() WHERE account_number=6200 AND tier='default' AND default_display_name='Coffee & Drinks';

-- 6300 Gas & Fuel + Rideshare — keep Car + brown
UPDATE account_templates SET default_icon='Fuel',        default_color='#876029', updated_at=now() WHERE account_number=6300 AND tier='default' AND default_display_name='Gas & Fuel';
UPDATE account_templates SET default_icon='Car',         default_color='#876029', updated_at=now() WHERE account_number=6300 AND tier='default' AND default_display_name='Rideshare & Transit';

-- 6400 Insurance — keep Shield + blue
-- 6500 Health & Medical — use Heart instead of Activity
UPDATE account_templates SET default_icon='Heart',       default_color='#FF7BAC', updated_at=now() WHERE account_number=6500 AND tier='default';

-- 6600 Kids & Family — keep Baby + peach
-- 6700 Education — keep BookOpen + purple

-- 6800 Shopping — fix icon from Radio to ShoppingBag, use pink
UPDATE account_templates SET default_icon='ShoppingBag', default_color='#FF7BAC', updated_at=now() WHERE account_number=6800 AND tier='default';

-- 6900 Travel — fix icon from ShoppingBag to Plane, use teal
UPDATE account_templates SET default_icon='Plane',       default_color='#2D9BDB', updated_at=now() WHERE account_number=6900 AND tier='default';

-- 7000 Entertainment — fix icon from Plane to Film, use orange
UPDATE account_templates SET default_icon='Film',       default_color='#EF6F3C', updated_at=now() WHERE account_number=7000 AND tier='default' AND default_display_name='Entertainment';
-- 7000 Streaming & Subscriptions — fix icon from Plane to Tv
UPDATE account_templates SET default_icon='Tv',         default_color='#7C3AE0', updated_at=now() WHERE account_number=7000 AND tier='default' AND default_display_name='Streaming & Subscriptions';

-- 7100 Pet Care — fix icon from Sparkles to PawPrint, use green
UPDATE account_templates SET default_icon='PawPrint',   default_color='#AACC96', updated_at=now() WHERE account_number=7100 AND tier='default';

-- 7200 Personal Care & Wellness — fix icon from Briefcase to Heart, use peach
UPDATE account_templates SET default_icon='Heart',      default_color='#F4BEAE', updated_at=now() WHERE account_number=7200 AND tier='default';

-- 7300 Gifts & Donations — fix icon from Dog to Gift, use purple
UPDATE account_templates SET default_icon='Gift',       default_color='#D3B6D3', updated_at=now() WHERE account_number=7300 AND tier='default';

-- 7400 Income Taxes — keep FileText + brown
-- 9000 Bad Debt — keep Calculator + brown
-- 9999 Uncategorized — keep HelpCircle + gray

-- ===== Business Expenses (8000-9220): give each a distinct, vibrant color =====
UPDATE account_templates SET default_icon='Sparkles',      default_color='#E63950', updated_at=now() WHERE account_number=8000 AND tier='default' AND default_display_name='Advertising';
UPDATE account_templates SET default_icon='Camera',        default_color='#E63950', updated_at=now() WHERE account_number=8000 AND tier='default' AND default_display_name='Content Creation';

UPDATE account_templates SET default_icon='Package',       default_color='#3B82F6', updated_at=now() WHERE account_number=8050 AND tier='default';

UPDATE account_templates SET default_icon='Briefcase',     default_color='#64748B', updated_at=now() WHERE account_number=8100 AND tier='default';

UPDATE account_templates SET default_icon='Home',          default_color='#52A5CE', updated_at=now() WHERE account_number=8150 AND tier='default';

UPDATE account_templates SET default_icon='Lightbulb',     default_color='#EFCE7B', updated_at=now() WHERE account_number=8200 AND tier='default';

UPDATE account_templates SET default_icon='Scale',         default_color='#6B40B8', updated_at=now() WHERE account_number=8250 AND tier='default' AND default_display_name='Legal & Professional Fees';
UPDATE account_templates SET default_icon='Calculator',   default_color='#6B40B8', updated_at=now() WHERE account_number=8250 AND tier='default' AND default_display_name='Accounting & Bookkeeping';

UPDATE account_templates SET default_icon='Utensils',      default_color='#EF6F3C', updated_at=now() WHERE account_number=8300 AND tier='default' AND default_display_name LIKE 'Business Meals%';
UPDATE account_templates SET default_icon='PartyPopper',   default_color='#EF6F3C', updated_at=now() WHERE account_number=8300 AND tier='default' AND default_display_name='Client Entertainment (0% deductible)';

UPDATE account_templates SET default_icon='Shield',        default_color='#2D8B5A', updated_at=now() WHERE account_number=8350 AND tier='default';

UPDATE account_templates SET default_icon='Users',         default_color='#25633F', updated_at=now() WHERE account_number=8400 AND tier='default';

UPDATE account_templates SET default_icon='Briefcase',     default_color='#B07A1A', updated_at=now() WHERE account_number=8450 AND tier='default';

UPDATE account_templates SET default_icon='Plane',         default_color='#2D9BDB', updated_at=now() WHERE account_number=8500 AND tier='default';

UPDATE account_templates SET default_icon='Car',           default_color='#876029', updated_at=now() WHERE account_number=8550 AND tier='default';

UPDATE account_templates SET default_icon='Wrench',        default_color='#92400E', updated_at=now() WHERE account_number=8600 AND tier='default';

UPDATE account_templates SET default_icon='GraduationCap', default_color='#D3B6D3', updated_at=now() WHERE account_number=8650 AND tier='default';

UPDATE account_templates SET default_icon='Users',         default_color='#475569', updated_at=now() WHERE account_number=8700 AND tier='default';

UPDATE account_templates SET default_icon='Percent',       default_color='#C0392B', updated_at=now() WHERE account_number=8850 AND tier='default';

UPDATE account_templates SET default_icon='DollarSign',    default_color='#64748B', updated_at=now() WHERE account_number=8900 AND tier='default';

UPDATE account_templates SET default_icon='Lightbulb',     default_color='#0EA5E9', updated_at=now() WHERE account_number=8950 AND tier='default';

UPDATE account_templates SET default_icon='UserPlus',      default_color='#16A34A', updated_at=now() WHERE account_number=9050 AND tier='default';

UPDATE account_templates SET default_icon='HandHeart',     default_color='#DB2777', updated_at=now() WHERE account_number=9100 AND tier='default';

UPDATE account_templates SET default_icon='Landmark',      default_color='#B91C1C', updated_at=now() WHERE account_number=9150 AND tier='default';

UPDATE account_templates SET default_icon='TrendingDown',  default_color='#64748B', updated_at=now() WHERE account_number=9200 AND tier='default';

UPDATE account_templates SET default_icon='Repeat',        default_color='#64748B', updated_at=now() WHERE account_number=9210 AND tier='default';

UPDATE account_templates SET default_icon='Home',          default_color='#52A5CE', updated_at=now() WHERE account_number=9220 AND tier='default';

-- ============================================================
-- Cascade to user_chart_of_accounts
-- ============================================================
UPDATE user_chart_of_accounts ucoa
SET    icon = at.default_icon,
       color = at.default_color,
       updated_at = now()
FROM   account_templates at
WHERE  ucoa.template_account_number = at.account_number
  AND  ucoa.display_name = at.default_display_name
  AND  at.default_icon IS NOT NULL AND at.default_icon != ''
  AND  at.default_color IS NOT NULL AND at.default_color != '';
