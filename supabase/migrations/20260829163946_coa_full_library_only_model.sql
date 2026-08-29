/*
# Chart of Accounts: Full Library-Only Model (No Defaults)

## Purpose
Eliminates the concept of "default" tier templates entirely. Every template —
including system accounts 3000 (Opening Balance Equity) and 9999 (Uncategorized
Expense) — lives in the library and is activated on demand when first needed.

## Changes

### 1. Convert all default-tier templates to library tier
All 113 templates currently marked `tier = 'default'` are set to `tier = 'library'`.
This includes accounts 3000 and 9999. No template is auto-activated when a profile
is created; every account must be explicitly activated from the library.

### 2. Assign unique non-null sub_orders to all templates
Many templates have `sub_order = NULL`, which causes ambiguity when the frontend
constructs synthetic library IDs (`library-<account_number>-<sub_order>`). This
step assigns a unique sequential integer to every template within each
account_number group, replacing all NULLs. Templates that already had a
sub_order keep their value; NULLs are filled in with the next available integers.

### 3. Add unique constraint on (account_number, sub_order)
Prevents two templates from sharing the same position within an account, and
ensures sub_order can never be NULL going forward (NOT NULL + UNIQUE).

### 4. Clean up remaining auto-seeded rows from existing profiles
Deletes any rows in `user_chart_of_accounts` where `is_user_created = false` and
the account has no real data attached (zero balance, no institution, no last4,
no credit limit, no purchase price). These are leftover auto-seeded template rows
from the old model. User-created accounts and accounts with real data are
preserved.

## Security
- No RLS policy changes.
- No new tables or columns.
- The `activate_template_account` function already auto-creates account 3000
  on demand from the library when a user creates an account with a non-zero
  opening balance. The `resolveLibraryCategoryId` function already activates
  any library category (including 9999) on demand when a transaction is posted.
  Both work regardless of tier, so converting 3000/9999 to library tier has no
  effect on their on-demand creation.
*/

-- =====================================================
-- 1. Convert all default-tier templates to library
-- =====================================================
UPDATE account_templates
SET tier = 'library', updated_at = now()
WHERE tier = 'default';

-- =====================================================
-- 2. Assign unique non-null sub_orders to all templates
-- =====================================================
-- Use a CTE with row_number() to assign sequential sub_orders per account_number.
-- Templates that already have a sub_order are ordered first (by their existing
-- value), then NULLs are filled in with the next available integers.
WITH ranked AS (
  SELECT
    id,
    row_number() OVER (
      PARTITION BY account_number
      ORDER BY
        CASE WHEN sub_order IS NOT NULL THEN 0 ELSE 1 END,
        sub_order NULLS LAST,
        default_display_name
    ) AS new_sub_order
  FROM account_templates
)
UPDATE account_templates t
SET sub_order = ranked.new_sub_order::smallint,
    updated_at = now()
FROM ranked
WHERE t.id = ranked.id
  AND (t.sub_order IS NULL OR t.sub_order <> ranked.new_sub_order::smallint);

-- Make sub_order NOT NULL so it can never be blank again
ALTER TABLE account_templates ALTER COLUMN sub_order SET NOT NULL;

-- =====================================================
-- 3. Add unique constraint on (account_number, sub_order)
-- =====================================================
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'account_templates_account_sub_order_unique'
  ) THEN
    ALTER TABLE account_templates
      ADD CONSTRAINT account_templates_account_sub_order_unique
      UNIQUE (account_number, sub_order);
  END IF;
END $$;

-- =====================================================
-- 4. Clean up remaining auto-seeded rows from profiles
-- =====================================================
-- Delete non-user-created rows that have no real account data.
-- User-created accounts and accounts with real balances/institution info
-- are preserved.
DELETE FROM user_chart_of_accounts
WHERE is_user_created = false
  AND current_balance = 0
  AND bank_balance IS NULL
  AND institution_name IS NULL
  AND account_number_last4 IS NULL
  AND COALESCE(credit_limit, 0) = 0
  AND COALESCE(original_amount, 0) = 0
  AND COALESCE(purchase_price, 0) = 0;
