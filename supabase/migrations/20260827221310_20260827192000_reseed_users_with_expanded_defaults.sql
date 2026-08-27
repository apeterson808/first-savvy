/*
# Re-seed All Users with Expanded Expense Defaults

## What this does
1. Temporarily disables the system account delete trigger
2. Wipes all user_chart_of_accounts data (beta wipe)
3. Re-seeds every profile with entity_type using the new expanded templates
4. Re-enables the trigger

## Important Notes
1. This is a beta data wipe - all user account customizations are cleared
2. The seed_chart_of_accounts function handles sub-account creation and parent linking
3. Users will now see more granular expense categories at signup
*/

-- Temporarily disable the system account delete guard
ALTER TABLE user_chart_of_accounts DISABLE TRIGGER block_system_account_deletes;

-- Wipe all user accounts
DELETE FROM user_chart_of_accounts;

-- Re-seed all profiles with entity_type
DO $$
DECLARE
  r_profile record;
  v_count   integer := 0;
BEGIN
  FOR r_profile IN
    SELECT id
    FROM   profiles
    WHERE  entity_type IS NOT NULL
    ORDER BY created_at
  LOOP
    PERFORM seed_chart_of_accounts(r_profile.id);
    v_count := v_count + 1;
  END LOOP;
  RAISE NOTICE 'Re-seeded % profiles.', v_count;
END;
$$;

-- Re-enable the system account delete guard
ALTER TABLE user_chart_of_accounts ENABLE TRIGGER block_system_account_deletes;