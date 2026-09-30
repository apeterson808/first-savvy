/*
# Backfill personal Accounts Receivable detail labels

## Purpose
Existing personal accounts under account number 1850 were activated before
the master detail was corrected to "Owed to Me". Their account type remains
"Accounts Receivable", but their account detail is incorrectly stored as
"Accounts Receivable".

## Changes
- Update `user_chart_of_accounts.account_detail` to `Owed to Me` for personal
  1850 sub-accounts created from the Reimbursable and Loans to Family & Friends
  templates (sub-account orders 2 and 3).
- Update `user_chart_of_accounts.sub_type` to `Owed to Me` for those same rows.
- Leave business Accounts Receivable rows unchanged.

## Security
No RLS or policy changes.

## Important notes
1. The account type stays `Accounts Receivable` for correct bookkeeping.
2. Only the personal-facing account detail changes to `Owed to Me`.
3. The migration is limited to account number 1850 and personal template rows.
*/

UPDATE user_chart_of_accounts
SET account_detail = 'Owed to Me',
    sub_type = 'Owed to Me'
WHERE account_number = 1850
  AND sub_account_order IN (2, 3)
  AND account_type = 'Accounts Receivable'
  AND (account_detail = 'Accounts Receivable' OR sub_type = 'Accounts Receivable');
