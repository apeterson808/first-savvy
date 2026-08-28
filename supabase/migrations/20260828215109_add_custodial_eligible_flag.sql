/*
# Add Custodial Eligible Flag to Master Chart of Accounts

1. Schema Changes
- Adds `is_custodial_eligible` boolean column to `chart_of_accounts` table.
- Defaults to false, then sets specific account types to true based on
  the allowed custodial account list:
    - Bank Account > Checking
    - Bank Account > Savings
    - Investment Account > Brokerage
    - Investment Account > Retirement
    - Investment Account > Education & Health Savings
    - Fixed Asset > Real Estate
    - Fixed Asset > Vehicle & Valuables
    - Other Asset > Intangible Assets

2. Security
- No RLS changes needed; this only adds a column to an existing admin-managed table.

3. Notes
- This flag controls whether the "Custodial account" checkbox appears
  in the account creation dialogs and edit sheet.
- Admins can toggle this per root account type from the admin panel.
*/

ALTER TABLE chart_of_accounts
ADD COLUMN IF NOT EXISTS is_custodial_eligible boolean NOT NULL DEFAULT false;

-- Set eligible account types to true
UPDATE chart_of_accounts
SET is_custodial_eligible = true
WHERE (section = 'asset' AND account_type = 'Bank Account' AND sub_type = 'Checking')
   OR (section = 'asset' AND account_type = 'Bank Account' AND sub_type = 'Savings')
   OR (section = 'asset' AND account_type = 'Investment Account' AND sub_type = 'Brokerage')
   OR (section = 'asset' AND account_type = 'Investment Account' AND sub_type = 'Retirement')
   OR (section = 'asset' AND account_type = 'Investment Account' AND sub_type = 'Education & Health Savings')
   OR (section = 'asset' AND account_type = 'Fixed Asset' AND sub_type = 'Real Estate')
   OR (section = 'asset' AND account_type = 'Fixed Asset' AND sub_type = 'Vehicle & Valuables')
   OR (section = 'asset' AND account_type = 'Other Asset' AND sub_type = 'Intangible Assets');
