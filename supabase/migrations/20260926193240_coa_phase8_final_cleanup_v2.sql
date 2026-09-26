-- Phase 8 final cleanup: icons, colors, and notes

-- ============================================================
-- ITEM 6: Fill all blank icons and colors
-- ============================================================

-- 6a. Set root icons from first template's icon/color where root has none
UPDATE chart_of_accounts r
SET default_icon = sub.first_icon, default_color = sub.first_color
FROM (
  SELECT DISTINCT ON (t.account_number) t.account_number, t.default_icon as first_icon, t.default_color as first_color
  FROM account_templates t
  WHERE t.default_icon IS NOT NULL AND t.default_color IS NOT NULL
  ORDER BY t.account_number, t.sub_order
) sub
WHERE r.account_number = sub.account_number
  AND (r.default_icon IS NULL OR r.default_color IS NULL);

-- 6b. Set specific root icons per spec (overrides the inherited ones)
UPDATE chart_of_accounts SET default_icon = 'Building', default_color = '#876029' WHERE account_number = 1920;
UPDATE chart_of_accounts SET default_icon = 'TrendingDown', default_color = '#9ca3af' WHERE account_number = 1985;
UPDATE chart_of_accounts SET default_icon = 'CircleDollarSign', default_color = '#1A7A50' WHERE account_number = 4650;
UPDATE chart_of_accounts SET default_icon = 'CircleDollarSign', default_color = '#1A7A50' WHERE account_number = 4900;
UPDATE chart_of_accounts SET default_icon = 'CircleDollarSign', default_color = '#1A7A50' WHERE account_number = 4999;
UPDATE chart_of_accounts SET default_icon = 'Handshake', default_color = '#B07A1A' WHERE account_number = 7100;
UPDATE chart_of_accounts SET default_icon = 'Home', default_color = '#52A5CE' WHERE account_number = 7250;
UPDATE chart_of_accounts SET default_icon = 'Home', default_color = '#25533F' WHERE account_number = 9990;

-- 6c. Set template icons from first sibling (lowest sub_order with non-null icon)
UPDATE account_templates t
SET default_icon = COALESCE(sib.first_icon, r.default_icon),
    default_color = COALESCE(sib.first_color, r.default_color)
FROM (
  SELECT DISTINCT ON (t2.account_number) t2.account_number, t2.default_icon as first_icon, t2.default_color as first_color
  FROM account_templates t2
  WHERE t2.default_icon IS NOT NULL AND t2.default_color IS NOT NULL
  ORDER BY t2.account_number, t2.sub_order
) sib,
  chart_of_accounts r
WHERE t.account_number = sib.account_number
  AND r.account_number = t.account_number
  AND (t.default_icon IS NULL OR t.default_color IS NULL);

-- 6d. Special case: 4999.1 gets HelpCircle #9ca3af
UPDATE account_templates SET default_icon = 'HelpCircle', default_color = '#9ca3af'
WHERE account_number = 4999 AND sub_order = 1;

-- ============================================================
-- ITEM 8: Notes must not restate tax lines or deductible percentages
-- ============================================================
UPDATE account_templates SET notes = 'Compensation paid to corporate officers.'
WHERE account_number = 6400 AND sub_order = 4;

UPDATE account_templates SET notes = 'Employer contributions to retirement plans (SEP, SIMPLE, 401(k) match).'
WHERE account_number = 6400 AND sub_order = 5;

UPDATE account_templates SET notes = 'Business vehicle lease payments.'
WHERE account_number = 6550 AND sub_order = 3;

UPDATE chart_of_accounts SET notes = 'Root category, rollup only. Business meals and entertainment. Personal entertainment posts to 9950.'
WHERE account_number = 6300;

UPDATE account_templates SET notes = 'Retain receipts and document business purpose and attendees.'
WHERE account_number = 6300 AND sub_order = 1;

UPDATE account_templates SET notes = 'Track separately for accurate P&L reporting.'
WHERE account_number = 6300 AND sub_order = 2;

UPDATE account_templates SET notes = 'Holiday parties and team events open to all employees.'
WHERE account_number = 6300 AND sub_order = 3;

-- ============================================================
-- ITEM 11: 7960 root and 7960.1 notes
-- ============================================================
UPDATE chart_of_accounts SET notes = 'Unemployment, disability, and stimulus payments. Tax refunds post as a negative amount against 9970, not as income.'
WHERE account_number = 7960;

UPDATE account_templates SET notes = 'Unemployment, disability, and stimulus payments. Tax refunds post as a negative amount against 9970, not as income.'
WHERE account_number = 7960 AND sub_order = 1;

-- ============================================================
-- ITEM 12: 1100 and 2000 roots - remove "Entity type drives the seeded display name."
-- ============================================================
UPDATE chart_of_accounts SET notes = 'Personal or business checking.'
WHERE account_number = 1100;

UPDATE chart_of_accounts SET notes = 'Personal or business credit card balances.'
WHERE account_number = 2000;

-- ============================================================
-- ITEM 13: 1970 root and 1970.1
-- ============================================================
UPDATE chart_of_accounts SET notes = 'CONTRA-ASSET: Store as negative value. Reduces 1920 Buildings and Improvements (not Land) and 1950 Equipment to net book value. Pairs with 8000 Depreciation.'
WHERE account_number = 1970;

UPDATE account_templates SET notes = 'CONTRA-ASSET: Store as negative value. Reduces 1920 Buildings and Improvements (not Land) and 1950 Equipment to net book value. Pairs with 8000 Depreciation.'
WHERE account_number = 1970 AND sub_order = 1;

-- ============================================================
-- ITEM 14: 7050.2 - remove "Available in 30+ states."
-- ============================================================
UPDATE account_templates SET notes = 'State-level entity tax election (SALT cap workaround). Paid at entity level; reduces each owner''s K-1 income. Consult CPA before electing.'
WHERE account_number = 7050 AND sub_order = 2;
