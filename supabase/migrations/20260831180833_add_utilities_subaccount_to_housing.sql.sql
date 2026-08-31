/*
# Add "Utilities" sub-account template to Housing & Utilities

1. Purpose
   - Adds a new "Utilities" sub-account template under the Housing & Utilities master account (account_number 9900).
   - This gives users a generic "Utilities" category they can activate in their budget, alongside the existing specific ones (Electric, Gas, Water & Trash, Phone, Internet).

2. Changes
   - INSERT a new row into `account_templates` with:
     - account_number: 9900 (Housing & Utilities master)
     - sub_order: 15 (next available after Internet at 14)
     - default_display_name: 'Utilities'
     - default_icon: 'Lightbulb'
     - default_color: '#25533F' (matches the Housing & Utilities palette)
     - tier: 'library'
     - sort_order: 14

3. Security
   - No RLS changes. account_templates is a library table not directly exposed to the frontend.

4. Notes
   - This only adds the template; it does not auto-activate it for any user.
   - Users can activate it from the Add Category flow in the Budgeting page.
   - Idempotent: uses ON CONFLICT to avoid duplicates.
*/

INSERT INTO account_templates (account_number, sub_order, tier, default_display_name, default_icon, default_color, sort_order)
VALUES (9900, 15, 'library', 'Utilities', 'Lightbulb', '#25533F', 14)
ON CONFLICT (account_number, sub_order) DO UPDATE SET
  default_display_name = EXCLUDED.default_display_name,
  default_icon = EXCLUDED.default_icon,
  default_color = EXCLUDED.default_color,
  sort_order = EXCLUDED.sort_order,
  updated_at = now();
