/*
# Add Foreign Key Constraint on parent_account_id with ON DELETE RESTRICT

## Purpose
Prevents orphaned records in user_chart_of_accounts by adding a self-referencing
foreign key on parent_account_id. If a parent category still has child sub-categories
pointing to it, the database will block deletion of the parent (ON DELETE RESTRICT).

## Steps
1. Clean up any orphaned parent_account_id values (set to NULL where the referenced
   row no longer exists). Current data shows zero orphans, but this is a safety net.
2. Add the foreign key constraint with ON DELETE RESTRICT.

## Important Notes
- The constraint is self-referencing: parent_account_id references the id column
  of the same table (user_chart_of_accounts).
- ON DELETE RESTRICT means the database will reject any DELETE that would leave
  child rows orphaned. The frontend must catch this error and show a friendly message.
- This migration is idempotent: it drops any existing constraint of the same name
  before recreating it.
*/

-- Step 1: Null out any orphaned parent_account_id references (safety net)
UPDATE user_chart_of_accounts
SET parent_account_id = NULL
WHERE parent_account_id IS NOT NULL
  AND parent_account_id NOT IN (SELECT id FROM user_chart_of_accounts);

-- Step 2: Drop any existing constraint of the same name (idempotency)
ALTER TABLE user_chart_of_accounts
  DROP CONSTRAINT IF EXISTS fk_parent_account_id;

-- Step 3: Add the foreign key constraint with ON DELETE RESTRICT
ALTER TABLE user_chart_of_accounts
  ADD CONSTRAINT fk_parent_account_id
  FOREIGN KEY (parent_account_id)
  REFERENCES user_chart_of_accounts(id)
  ON DELETE RESTRICT;
