/*
# Remove personal "Money I Owe" (Accounts Payable) template

1. Purpose
   - Personal finances will never have Accounts Payable. The "Money I Owe"
     template (account 2800, sub_order 2, entity_types ['personal']) was added
     in migration 20260928224632 and is no longer needed.
   - Account 2800 (Accounts Payable) remains available for business profiles
     (sole_prop, partnership, s_corp, c_corp) via the existing sub_order 1
     template.

2. Changes
   - Delete the account_templates row for account_number 2800, sub_order 2
     (the personal "Money I Owe" template).
   - No user_chart_of_accounts rows exist for personal profiles on account 2800
     (verified before migration), so no user data cleanup is needed.
   - No transactions reference this account for personal profiles.

3. What stays
   - The business Accounts Payable template (2800, sub_order 1) is untouched.
   - The root chart_of_accounts row for 2800 is untouched (business-only).
   - The IOUs feature (account 1850, Accounts Receivable) is unaffected.
*/

DELETE FROM account_templates
WHERE account_number = 2800
  AND sub_order = 2
  AND 'personal' = ANY(entity_types);
