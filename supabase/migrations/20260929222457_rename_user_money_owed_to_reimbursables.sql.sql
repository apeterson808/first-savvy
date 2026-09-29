-- Rename any existing user_chart_of_accounts entries still showing "Money Owed" to "Reimbursables"
-- (the template was already renamed in migration 20260929190454, but user accounts created before
--  that change keep their old display_name until updated here)
UPDATE user_chart_of_accounts
SET display_name = 'Reimbursables'
WHERE account_number = 1850
  AND sub_account_order = 2
  AND display_name = 'Money Owed';
