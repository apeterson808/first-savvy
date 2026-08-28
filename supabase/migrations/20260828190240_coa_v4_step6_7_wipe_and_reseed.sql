
-- Step 6: Beta data wipe (without disabling system triggers)
-- Delete in FK-safe order: children first, then parents

DELETE FROM transaction_splits;
DELETE FROM journal_entry_lines;
DELETE FROM journal_entries;
DELETE FROM transactions;
DELETE FROM transaction_rules;
DELETE FROM budgets;
DELETE FROM user_account_customizations;
DELETE FROM user_chart_of_accounts;

-- Step 7: Re-seed user_chart_of_accounts for all profiles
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
