/*
# Merge Business Vehicle Expenses into Transportation

## Summary

Account 8550 (Vehicle & Auto) duplicates the meaning of account 6300
(Transportation). Because profiles are isolated by entity type, both personal and business
profiles can safely use 6300 while template visibility keeps their sub-accounts separate.

## Changes

- Move all 8550 templates to 6300
- Make 6300 available to all entity types
- Rename 6300 to Transportation & Vehicle
- Remove the duplicate 8550 root account
*/

UPDATE account_templates
SET account_number = 6300
WHERE account_number = 8550;

UPDATE chart_of_accounts
SET default_display_name = 'Transportation & Vehicle',
    sub_type = 'Transportation & Vehicle',
    entity_types = ARRAY['personal', 'sole_prop', 'partnership', 's_corp', 'c_corp']
WHERE account_number = 6300;

DELETE FROM chart_of_accounts
WHERE account_number = 8550;
