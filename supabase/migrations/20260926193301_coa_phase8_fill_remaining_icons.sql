-- Fill remaining blank template icons/colors from their root's icon/color
UPDATE account_templates t
SET default_icon = r.default_icon,
    default_color = r.default_color
FROM chart_of_accounts r
WHERE t.account_number = r.account_number
  AND (t.default_icon IS NULL OR t.default_color IS NULL);
