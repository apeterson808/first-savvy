/*
# COA v4 Master Migration - Step 3: Beta Data Wipe and Re-seed

## What this does
1. Wipes ALL user financial data (beta wipe - clean slate):
   - transaction_splits
   - journal_entry_lines
   - journal_entries
   - transactions
   - transaction_rules
   - budgets
   - user_account_customizations
   - user_chart_of_accounts
2. Re-seeds user_chart_of_accounts for every profile that has entity_type set
3. Reports how many profiles were re-seeded

## Data Wiped
ALL user financial data is permanently deleted. This is a beta wipe.
No user data is preserved.

## Important Notes
1. Order of deletion respects FK constraints (children before parents)
2. Only profiles with entity_type IS NOT NULL get re-seeded
3. The seed_chart_of_accounts function handles per-profile entity type filtering
*/

-- =============================================================
-- STEP 6: Beta data wipe (FK-safe order: children first)
-- =============================================================

DELETE FROM transaction_splits;
DELETE FROM journal_entry_lines;
DELETE FROM journal_entries;
DELETE FROM transactions;
DELETE FROM transaction_rules;
DELETE FROM budgets;
DELETE FROM user_account_customizations;
DELETE FROM user_chart_of_accounts;

-- =============================================================
-- STEP 7: Re-seed user_chart_of_accounts for all profiles with entity_type
-- =============================================================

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