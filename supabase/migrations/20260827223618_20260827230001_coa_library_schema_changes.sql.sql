/*
# COA Library-Only Model — Step 1: Schema Changes

## Changes
1. Drop unique constraint (account_number, sub_order) from account_templates
2. Drop unique index idx_user_coa_unique_number from user_chart_of_accounts
3. Add non-unique index idx_user_coa_profile_number on (profile_id, account_number)
4. Null out default_icon and default_color on all chart_of_accounts root entries
*/

-- 1. Drop the unique constraint on account_templates (account_number, sub_order)
ALTER TABLE account_templates DROP CONSTRAINT IF EXISTS account_templates_account_number_sub_order_key;

-- 2. Drop the unique index on user_chart_of_accounts
DROP INDEX IF EXISTS idx_user_coa_unique_number;

-- 3. Add a non-unique index for query performance
CREATE INDEX IF NOT EXISTS idx_user_coa_profile_number
  ON user_chart_of_accounts (profile_id, account_number);

-- 4. Null out default_icon and default_color on all root chart_of_accounts entries
--    Roots are purely structural — they never display icons/colors to users
UPDATE chart_of_accounts
SET default_icon = NULL,
    default_color = NULL,
    updated_at = now();
