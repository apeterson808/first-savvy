/*
# Add personal "Money I Owe" template for Accounts Payable

1. Purpose
   - The "Money owed" feature needs a personal-visible template for Accounts Payable (account 2800).
   - Currently account 2800 only has a business template (entity_types = sole_prop, partnership, s_corp, c_corp).
   - Personal users need their own template so the "Money owed" category can auto-activate it.
   - The display name is set to "Money I Owe" for user-friendly language, while the underlying
     accounting classification (Accounts Payable, liability section) stays correct for reporting.

2. Changes
   - Insert a new account_templates row for account_number 2800, sub_order 2, entity_types ['personal'],
     with default_display_name "Money I Owe".

3. Also update the existing personal Accounts Receivable template (1850, sub_order 2)
   to use the friendlier display name "Money Owed to Me" instead of "Reimbursable Expenses".
*/

-- Add personal Accounts Payable template
INSERT INTO account_templates (account_number, sub_order, tier, default_display_name, entity_types, status, default_icon, default_color)
VALUES (
  2800,
  2,
  'library',
  'Money I Owe',
  ARRAY['personal']::text[],
  'current',
  'FileText',
  '#C0392B'
)
ON CONFLICT DO NOTHING;

-- Rename personal Accounts Receivable template from "Reimbursable Expenses" to "Money Owed to Me"
UPDATE account_templates
SET default_display_name = 'Money Owed to Me'
WHERE account_number = 1850
  AND sub_order = 2
  AND 'personal' = ANY(entity_types);
