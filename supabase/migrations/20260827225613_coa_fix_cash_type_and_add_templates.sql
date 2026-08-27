/*
# Fix Cash account type and add cash templates

1. Changes to chart_of_accounts
   - Account 1000: change account_type from 'Bank Account' to 'Cash'
     (it was incorrectly categorized as a bank account; Cash on Hand is cash, not a bank account)

2. New account_templates added for account 1000 (Cash on Hand)
   - Venmo Balance — personal/sole_prop
   - Apple Cash — personal
   - Cash App Balance — personal/sole_prop
   - PayPal Balance — personal/sole_prop
   - Cash Drawer — sole_prop/partnership/s_corp/c_corp (retail cash register float)
   - Safe Box Cash — all entity types (physical cash stored in a safe)
   - Zelle Balance — personal

3. Security
   - No RLS or policy changes — only data modifications to existing tables.
*/

-- Fix the account type for Cash on Hand
UPDATE chart_of_accounts
SET account_type = 'Cash'
WHERE account_number = 1000 AND account_type = 'Bank Account';

-- Add more cash templates
INSERT INTO account_templates (account_number, sub_order, tier, default_display_name, entity_types, notes)
VALUES
  (1000, 2, 'library', 'Venmo Balance', ARRAY['personal','sole_prop'], 'Venmo held balance for peer payments.'),
  (1000, 3, 'library', 'Apple Cash', ARRAY['personal'], 'Apple Cash card balance for tap-to-pay.'),
  (1000, 4, 'library', 'Cash App Balance', ARRAY['personal','sole_prop'], 'Square Cash App held balance.'),
  (1000, 5, 'library', 'PayPal Balance', ARRAY['personal','sole_prop'], 'PayPal held balance for online payments.'),
  (1000, 6, 'library', 'Cash Drawer', ARRAY['sole_prop','partnership','s_corp','c_corp'], 'Retail register float and daily cash drawer.'),
  (1000, 7, 'library', 'Safe Box Cash', ARRAY['personal','sole_prop','partnership','s_corp','c_corp'], 'Physical cash stored in an on-site safe.'),
  (1000, 8, 'library', 'Zelle Balance', ARRAY['personal'], 'Zelle linked balance for instant transfers.')
ON CONFLICT DO NOTHING;
