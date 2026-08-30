/*
# COA Phase 1: Tax Line Mapping, Personal Groups, and Delete Protection

## Purpose
Adds structured tax-line mapping columns to the master chart_of_accounts
table for automated personal and business tax reporting, assigns personal
group labels to personal expense categories for UI grouping, and adds a
foreign key constraint on parent_account_id to prevent deleting a parent
category while child sub-categories still reference it.

## New Columns on chart_of_accounts
1. personal_group (text, nullable)
   - Groups personal expense categories for UI display (e.g. "Housing",
     "Food", "Transportation"). Business categories do not use this column.
2. tax_line_mapping_sole_prop (text, nullable)
   - Maps business income/expense accounts to IRS Schedule C line numbers
     for sole proprietorships (e.g. "Schedule C: Line 8").
3. tax_line_mapping_s_corp (text, nullable)
   - Maps business income/expense accounts to IRS Form 1120-S line numbers
     for S corporations (e.g. "Form 1120-S: Line 16").

## Modified Tables
- chart_of_accounts: three new nullable text columns added.
- user_chart_of_accounts: new FK constraint on parent_account_id.

## Security
- No RLS changes. No new tables. No policy changes.
- The FK constraint is a data-integrity safeguard only.

## Important Notes
1. All three new columns are nullable so existing rows and queries are
   unaffected. No existing SELECT statement breaks — columns simply
   appear when explicitly named in the select list.
2. The parent_account_id FK uses ON DELETE RESTRICT. A parent category
   cannot be deleted while any child row still references it. The user
   must remove or re-parent all children first.
3. There is already a separate FK on the legacy parent_id column
   (no ON DELETE clause). This migration adds a new FK on
   parent_account_id, which currently has no FK at all.
4. The seed data updates are idempotent — re-running the migration
   sets the same values again.
*/

-- =====================================================
-- 1. Add new columns to chart_of_accounts (idempotent)
-- =====================================================

ALTER TABLE chart_of_accounts
  ADD COLUMN IF NOT EXISTS personal_group text;

ALTER TABLE chart_of_accounts
  ADD COLUMN IF NOT EXISTS tax_line_mapping_sole_prop text;

ALTER TABLE chart_of_accounts
  ADD COLUMN IF NOT EXISTS tax_line_mapping_s_corp text;

-- =====================================================
-- 2. Add FK constraint on parent_account_id with ON DELETE RESTRICT
-- =====================================================

-- Drop first for idempotency
ALTER TABLE user_chart_of_accounts
  DROP CONSTRAINT IF EXISTS user_chart_of_accounts_parent_account_id_fkey;

ALTER TABLE user_chart_of_accounts
  ADD CONSTRAINT user_chart_of_accounts_parent_account_id_fkey
  FOREIGN KEY (parent_account_id)
  REFERENCES user_chart_of_accounts(id)
  ON DELETE RESTRICT;

-- =====================================================
-- 3. Update master seed data — business income accounts
-- =====================================================

UPDATE chart_of_accounts
SET tax_line_mapping_sole_prop = 'Schedule C: Line 1',
    tax_line_mapping_s_corp = 'Form 1120-S: Line 1a'
WHERE account_number = 4700;

UPDATE chart_of_accounts
SET tax_line_mapping_sole_prop = 'Schedule C: Line 1',
    tax_line_mapping_s_corp = 'Form 1120-S: Line 1a'
WHERE account_number = 4750;

-- =====================================================
-- 4. Update master seed data — personal expense groups
-- =====================================================

UPDATE chart_of_accounts SET personal_group = 'Housing' WHERE account_number = 6000;
UPDATE chart_of_accounts SET personal_group = 'Housing' WHERE account_number = 6010;
UPDATE chart_of_accounts SET personal_group = 'Utilities' WHERE account_number = 6100;
UPDATE chart_of_accounts SET personal_group = 'Food' WHERE account_number = 6200;
UPDATE chart_of_accounts SET personal_group = 'Food' WHERE account_number = 6210;
UPDATE chart_of_accounts SET personal_group = 'Transportation' WHERE account_number = 6300;
UPDATE chart_of_accounts SET personal_group = 'Transportation' WHERE account_number = 6310;
UPDATE chart_of_accounts SET personal_group = 'Shopping' WHERE account_number = 6800;
UPDATE chart_of_accounts SET personal_group = 'Travel' WHERE account_number = 6900;
UPDATE chart_of_accounts SET personal_group = 'Entertainment' WHERE account_number = 7000;
UPDATE chart_of_accounts SET personal_group = 'Personal Care' WHERE account_number = 7200;
UPDATE chart_of_accounts SET personal_group = 'Giving' WHERE account_number = 7300;

-- =====================================================
-- 5. Update master seed data — business expense tax lines
-- =====================================================

UPDATE chart_of_accounts
SET tax_line_mapping_sole_prop = 'Schedule C: Line 8',
    tax_line_mapping_s_corp = 'Form 1120-S: Line 16'
WHERE account_number = 8000;

UPDATE chart_of_accounts
SET tax_line_mapping_sole_prop = 'Schedule C: Line 22',
    tax_line_mapping_s_corp = 'Form 1120-S: Line 19'
WHERE account_number = 8050;

UPDATE chart_of_accounts
SET tax_line_mapping_sole_prop = 'Schedule C: Line 20b',
    tax_line_mapping_s_corp = 'Form 1120-S: Line 11'
WHERE account_number = 8150;

UPDATE chart_of_accounts
SET tax_line_mapping_sole_prop = 'Schedule C: Line 24b',
    tax_line_mapping_s_corp = 'Form 1120-S: Line 19'
WHERE account_number = 8300;

UPDATE chart_of_accounts
SET tax_line_mapping_sole_prop = 'Schedule C: Line 11',
    tax_line_mapping_s_corp = 'Form 1120-S: Line 19'
WHERE account_number = 8450;

-- =====================================================
-- 6. Uncategorized Expense
-- =====================================================

UPDATE chart_of_accounts
SET personal_group = 'Other'
WHERE account_number = 9999;
