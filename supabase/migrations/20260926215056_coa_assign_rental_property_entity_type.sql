/*
# Assign rental_property entity type to rental accounts

Sets entity_types to ['rental_property'] for all accounts that were
previously personal-only rental accounts. This makes them ready for the
future rental property profile type.

## Accounts updated:
- 1400.2 Rental Property (sub) — gets 'rental_property'
- 7920 Rental Income (root + 2 subs) — gets 'rental_property'
- 9990 Rental Property Expenses (root + 8 subs) — gets 'rental_property'
*/

-- 1400.2 Rental Property sub
UPDATE account_templates
SET entity_types = ARRAY['rental_property']::text[]
WHERE account_number = 1400 AND sub_order = 2;

-- 7920 root
UPDATE chart_of_accounts
SET entity_types = ARRAY['rental_property']::text[]
WHERE account_number = 7920;

-- 7920 subs
UPDATE account_templates
SET entity_types = ARRAY['rental_property']::text[]
WHERE account_number = 7920;

-- 9990 root
UPDATE chart_of_accounts
SET entity_types = ARRAY['rental_property']::text[]
WHERE account_number = 9990;

-- 9990 subs
UPDATE account_templates
SET entity_types = ARRAY['rental_property']::text[]
WHERE account_number = 9990;