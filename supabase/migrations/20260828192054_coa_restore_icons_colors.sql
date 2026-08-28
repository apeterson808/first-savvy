
-- Step 1: Copy icons/colors from chart_of_accounts_templates (old admin table, still has data)
--         into chart_of_accounts (the base table used by seed functions)

UPDATE chart_of_accounts coa
SET    default_icon = cot.icon,
       default_color = cot.color,
       updated_at = now()
FROM   chart_of_accounts_templates cot
WHERE  coa.account_number = cot.account_number
  AND  cot.icon IS NOT NULL AND cot.icon != ''
  AND  cot.color IS NOT NULL AND cot.color != '';

-- Step 2: Copy icons/colors into account_templates (inherit from root account)

UPDATE account_templates at
SET    default_icon = coa.default_icon,
       default_color = coa.default_color,
       updated_at = now()
FROM   chart_of_accounts coa
WHERE  at.account_number = coa.account_number
  AND  coa.default_icon IS NOT NULL AND coa.default_icon != ''
  AND  coa.default_color IS NOT NULL AND coa.default_color != '';

-- Step 3: Update all existing user accounts with icons/colors from chart_of_accounts

UPDATE user_chart_of_accounts ucoa
SET    icon = coa.default_icon,
       color = coa.default_color,
       updated_at = now()
FROM   chart_of_accounts coa
WHERE  ucoa.account_number = coa.account_number
  AND  coa.default_icon IS NOT NULL AND coa.default_icon != ''
  AND  coa.default_color IS NOT NULL AND coa.default_color != '';
