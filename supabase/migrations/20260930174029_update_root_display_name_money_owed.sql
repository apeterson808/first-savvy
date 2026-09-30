/*
# Update root default_display_name for Money Owed to Me

Updates the root-level chart_of_accounts row (1850) default_display_name
from "Accounts Receivable" to "Money Owed to Me" so the suggested account
name matches the new label.
*/

UPDATE chart_of_accounts
SET default_display_name = 'Money Owed to Me'
WHERE account_number = 1850
  AND default_display_name = 'Accounts Receivable';
