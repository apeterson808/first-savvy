/*
# Rename "Accounts Receivable" to "Money Owed to Me" (personal-facing label)

## What this does
Renames the account_type and sub_type on the root-level chart_of_accounts row
(account_number 1850) from "Accounts Receivable" to "Money Owed to Me" so that
personal users see a plain-language label in the account creation dropdown and
throughout the app.

## What stays the same
- The business template (account_number 1850, sub_order 1) keeps its
  default_display_name "Accounts Receivable" because that is the correct
  bookkeeping term for business profiles.
- The personal sub-templates (sub_order 2 "Reimbursable", sub_order 3
  "Loans to Family & Friends") keep their existing display names.
- account_number, section, icon, color, and all other columns are unchanged.

## Tables affected
- chart_of_accounts: row 1850 account_type and sub_type updated
- user_chart_of_accounts: existing rows with account_type = 'Accounts Receivable'
  updated to the new account_type so active accounts reflect the new label.

## Security
No RLS or policy changes — this is a data-only rename.
*/

-- Rename the root-level account_type and sub_type
UPDATE chart_of_accounts
SET account_type = 'Money Owed to Me',
    sub_type = 'Money Owed to Me'
WHERE account_number = 1850
  AND account_type = 'Accounts Receivable'
  AND sub_type = 'Accounts Receivable';

-- Update existing user-activated accounts so they reflect the new label
UPDATE user_chart_of_accounts
SET account_type = 'Money Owed to Me'
WHERE account_type = 'Accounts Receivable';
