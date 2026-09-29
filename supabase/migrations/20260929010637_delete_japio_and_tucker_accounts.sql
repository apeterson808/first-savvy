/*
# Delete Japio Reimbursable and Tucker accounts

1. Changes
- Uncategorizes 2 transactions that reference the Japio Reimbursable account (sets category_account_id to NULL so the transactions remain but are uncategorized).
- Deletes the "Japio Reimbursable" account (account_number 1850, sub_account_order 2) from user_chart_of_accounts.
- Deletes the "Tucker" account (account_number 1850, sub_account_order 3) from user_chart_of_accounts.

2. Safety
- No transactions are deleted; only their category reference is cleared.
- No journal entries reference these accounts.
- No child accounts exist under either account.
- No transaction splits reference these accounts.
- account_activity_summary is a view and will reflect the deletion automatically.
*/

-- Uncategorize transactions pointing to Japio Reimbursable
UPDATE transactions
SET category_account_id = NULL
WHERE category_account_id = 'bd7c237d-0a5b-475b-8b00-5f2590d49f19';

-- Clear pending category references too
UPDATE transactions
SET pending_category_id = NULL
WHERE pending_category_id IN ('bd7c237d-0a5b-475b-8b00-5f2590d49f19', '5aa2fa90-471b-4cc0-84a1-13b3576d1669');

-- Delete the two accounts
DELETE FROM user_chart_of_accounts
WHERE id IN ('bd7c237d-0a5b-475b-8b00-5f2590d49f19', '5aa2fa90-471b-4cc0-84a1-13b3576d1669');
