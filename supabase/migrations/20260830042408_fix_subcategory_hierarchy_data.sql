/*
# Fix Existing Sub-Category Hierarchy Data

## Problem
Many accounts that should be sub-categories (children of a parent account with the same
account_number and sub_account_order = 1) were activated from library templates without
a parent relationship. They currently appear as flat siblings instead of nested children.

## Changes

### 1. Link sub-accounts to their parent (sub_account_order = 1)
For each group of accounts sharing the same (profile_id, account_number) where there are
multiple sub_account_order values, set the parent_account_id of all rows with
sub_account_order > 1 to the row with sub_account_order = 1.

This only affects rows where parent_account_id is not already set, so no existing
relationships are overwritten.

### 2. Set depth = 2 for child accounts
Accounts with a parent_account_id should have depth = 2 (parent is depth 1).

## Security
No RLS or policy changes. No new tables. No columns added or removed.
No data is deleted — only parent_account_id and depth are updated.
*/

-- Step 1: Link sub-accounts to their parent (sub_account_order = 1)
UPDATE user_chart_of_accounts child
SET parent_account_id = parent.id,
    depth = 2
FROM user_chart_of_accounts parent
WHERE child.profile_id = parent.profile_id
  AND child.account_number = parent.account_number
  AND parent.sub_account_order = 1
  AND child.sub_account_order > 1
  AND child.parent_account_id IS NULL;

-- Step 2: Set depth = 2 for any account that has a parent but depth != 2
UPDATE user_chart_of_accounts
SET depth = 2
WHERE parent_account_id IS NOT NULL
  AND depth IS DISTINCT FROM 2;