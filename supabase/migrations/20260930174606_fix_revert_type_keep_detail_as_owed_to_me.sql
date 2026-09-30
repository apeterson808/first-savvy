/*
# Fix: revert account_type to "Accounts Receivable", set sub_type to "Owed to Me"

The account_type should have stayed "Accounts Receivable" — only the
account detail (sub_type and default_display_name) should change to
"Owed to Me" (not "Money Owed to Me").

1. Revert root row account_type back to "Accounts Receivable"
2. Set root sub_type to "Owed to Me"
3. Set root default_display_name to "Owed to Me"
4. Revert user_chart_of_accounts account_type back to "Accounts Receivable"
*/

UPDATE chart_of_accounts
SET account_type = 'Accounts Receivable',
    sub_type = 'Owed to Me',
    default_display_name = 'Owed to Me'
WHERE account_number = 1850
  AND account_type = 'Money Owed to Me';

UPDATE user_chart_of_accounts
SET account_type = 'Accounts Receivable'
WHERE account_type = 'Money Owed to Me';
