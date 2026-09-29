/*
# Rename "Money Owed to Me" template to "IOUs"

1. Changes
- Updates the personal Accounts Receivable template's default_display_name from "Money Owed to Me" to "IOUs".
- This affects only the template's default name shown when creating a new account; existing accounts keep whatever name the user gave them.
- No data is lost; this is a display-name-only update on a template row.
*/

UPDATE account_templates
SET default_display_name = 'IOUs'
WHERE default_display_name = 'Money Owed to Me'
  AND account_number = 1850;
