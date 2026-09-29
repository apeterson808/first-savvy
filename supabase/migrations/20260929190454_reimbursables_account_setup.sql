/*
# Reimbursables Account Setup

## Purpose
Repurpose the "Money Owed" account template (1850, sub_order 2) into "Reimbursables"
and make it available for both personal and business entity types. This account
lives under Accounts Receivable (asset section), so transactions categorized to it
are automatically excluded from the budget (which only counts income/expense accounts).

## Changes

### 1. Account Templates (account_templates table)
- Rename template sub_order 2 from "Money Owed" to "Reimbursables"
- Expand entity_types from personal-only to all entity types
- This makes the Reimbursables account available to every profile type

### 2. Chart of Accounts (chart_of_accounts table)
- No changes needed -- the single chart_of_accounts row for 1850 already
  includes "personal" in entity_types alongside business types

### 3. Existing Transactions
- Move 4 pending demo transactions currently categorized to 1850 back to
  truly uncategorized pending by nulling category_account_id and preserving
  the old value in pending_category_id.

## Security
- No RLS policy changes
- No new tables or columns

## Important Notes
1. "Accounts Receivable" (sub_order 1) remains business-only, unchanged
2. "Loans to Family & Friends" (sub_order 3) remains personal-only, unchanged
3. The Reimbursables account is an asset, so the budget calculation in
   useBudgetData.jsx automatically ignores transactions categorized to it
*/

-- 1. Rename "Money Owed" template to "Reimbursables" and expand entity types
UPDATE account_templates
SET default_display_name = 'Reimbursables',
    entity_types = ARRAY['sole_prop', 'partnership', 's_corp', 'c_corp', 'personal']::text[]
WHERE account_number = 1850
  AND sub_order = 2
  AND default_display_name = 'Money Owed';

-- 2. Move existing pending transactions on 1850 back to truly pending (clear category)
UPDATE transactions
SET pending_category_id = category_account_id::text,
    category_account_id = NULL
WHERE category_account_id IN (
    SELECT id FROM user_chart_of_accounts WHERE account_number = 1850
)
AND status = 'pending';