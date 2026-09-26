/*
# Remove rental-specific accounts from personal visibility

Reserves rental-related accounts for a future "rental property" profile type.
These accounts are currently visible to personal profiles but should only be
available to rental property profiles (and business profiles where applicable).

## Accounts being changed (removing 'personal' from entity_types):

### Asset sub-account (keeping root visible):
- 1400.2 Rental Property (sub under Real Estate) — root 1400 stays personal

### Income accounts (entirely rental-specific):
- 7920 Rental Income (root) — currently personal-only, becomes rental-only
- 7920.1 Rental Income (sub)
- 7920.2 Short-Term Rental (Airbnb / VRBO) (sub)

### Expense accounts (entirely rental-specific):
- 9990 Rental Property Expenses (root) — currently personal-only, becomes rental-only
- 9990.1 through 9990.8 (all 8 subs: Mortgage Interest, Property Tax, Insurance,
  Repairs, Property Management, Utilities, HOA, Supplies)

## What stays personal:
- 1400 Real Estate (root) — stays personal (primary residence, vacation home)
- 1400.1 Primary Residence — stays personal
- 1400.3 Vacation Home — stays personal

## Business-side accounts (no change needed):
- 4650 Rental Income — already business-only (sole_prop, partnership, s_corp, c_corp)
- 7250 Rental Property Expenses — already business-only

## Notes:
- No schema changes, no new tables, no RLS changes
- Only modifies entity_types arrays on existing records
- The seed_chart_of_accounts function filters by entity_types, so removing
  'personal' prevents these from being seeded for personal profiles
- No existing user data references these accounts
*/

-- 1400.2 Rental Property sub-account: remove 'personal'
UPDATE account_templates
SET entity_types = array_remove(entity_types, 'personal')
WHERE account_number = 1400 AND sub_order = 2
  AND entity_types @> ARRAY['personal']::text[];

-- 7920 Rental Income root: remove 'personal'
UPDATE chart_of_accounts
SET entity_types = array_remove(entity_types, 'personal')
WHERE account_number = 7920
  AND entity_types @> ARRAY['personal']::text[];

-- 7920 subs: remove 'personal'
UPDATE account_templates
SET entity_types = array_remove(entity_types, 'personal')
WHERE account_number = 7920
  AND entity_types @> ARRAY['personal']::text[];

-- 9990 Rental Property Expenses root: remove 'personal'
UPDATE chart_of_accounts
SET entity_types = array_remove(entity_types, 'personal')
WHERE account_number = 9990
  AND entity_types @> ARRAY['personal']::text[];

-- 9990 subs: remove 'personal'
UPDATE account_templates
SET entity_types = array_remove(entity_types, 'personal')
WHERE account_number = 9990
  AND entity_types @> ARRAY['personal']::text[];