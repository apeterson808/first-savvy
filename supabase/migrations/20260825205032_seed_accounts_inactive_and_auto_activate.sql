/*
# Seed accounts as inactive by default + auto-activate on use

## Problem
All seeded chart-of-accounts entries are marked is_active = true, so users see
every possible account even if they never use it. We want accounts to start
inactive and only become active when the user actually uses them:
  1. Creating a bank account / credit card (AccountCreationWizard → activate_template_account)
  2. Categorizing a transaction to that account (category_account_id set on transactions)
  3. Creating a budget for that account (budgets insert with chart_account_id)

## Changes

### 1. seed_chart_of_accounts: seed as inactive
- Change the `is_active` column in the INSERT from `true` to a CASE:
  - System accounts (Opening Balance Equity #3000, Suspense #9999) → active
  - Bridge accounts → active (needed for transfers)
  - All other accounts → inactive

### 2. New trigger: auto_activate_on_transaction_categorize
- BEFORE INSERT OR UPDATE on transactions
- If NEW.category_account_id is set, activates that account in user_chart_of_accounts
- Covers both new transactions and re-categorization of existing ones

### 3. New trigger: auto_activate_on_budget_create
- AFTER INSERT OR UPDATE on budgets
- If NEW.chart_account_id is set, activates that account in user_chart_of_accounts

### 4. Backfill: set unused existing accounts to inactive
- Accounts with current_balance != 0 → stay active (they have money)
- System accounts (is_system_account = true) → stay active
- Accounts with institution_name → stay active (linked bank accounts)
- Accounts that have transactions pointing at them via category_account_id → stay active
- Accounts that have budgets pointing at them via chart_account_id → stay active
- Everything else → inactive

## Security
- New trigger functions are SECURITY DEFINER (must be, to update user_chart_of_accounts
  from triggers on other tables). search_path set to public for safety.
- No RLS policy changes.
- EXECUTE on new trigger functions revoked from anon/authenticated (internal triggers only).
*/

-- =========================================================
-- 1. Update seed function to seed accounts as inactive
-- =========================================================

DROP FUNCTION IF EXISTS seed_chart_of_accounts(uuid);

CREATE OR REPLACE FUNCTION seed_chart_of_accounts(p_profile_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_profile_type text;
    v_count integer;
BEGIN
    SELECT profile_type INTO v_profile_type
    FROM profiles
    WHERE id = p_profile_id;

    IF v_profile_type IS NULL THEN
        RAISE EXCEPTION 'Profile % not found', p_profile_id;
    END IF;

    INSERT INTO user_chart_of_accounts (
        profile_id,
        template_account_number,
        account_number,
        display_name,
        class,
        account_type,
        account_detail,
        section,
        sub_type,
        is_bridge,
        is_active,
        is_user_created,
        is_system_account,
        current_balance
    )
    SELECT
        p_profile_id,
        m.account_number,
        m.account_number,
        m.default_display_name,
        CASE m.section
            WHEN 'assets' THEN 'asset'
            WHEN 'liabilities' THEN 'liability'
            WHEN 'equity' THEN 'equity'
            WHEN 'revenue' THEN 'income'
            WHEN 'cogs' THEN 'expense'
            WHEN 'expenses' THEN 'expense'
            ELSE m.section
        END,
        m.account_type,
        m.sub_type,
        m.section,
        m.sub_type,
        m.is_bridge,
        -- System accounts and bridge accounts start active; everything else inactive
        CASE
            WHEN m.account_number IN (3000, 9999) THEN true
            WHEN m.is_bridge = true THEN true
            ELSE false
        END,
        false,
        false,
        0
    FROM chart_of_accounts m
    WHERE m.status = 'current'
      AND (
        CASE
            WHEN v_profile_type IN ('personal', 'household', 'child', 'beginner') THEN
                m.visible_personal = true OR m.is_bridge = true
            WHEN v_profile_type = 'business' THEN
                m.visible_business = true OR m.is_bridge = true
            ELSE
                m.visible_personal = true OR m.is_bridge = true
        END
      )
    ON CONFLICT DO NOTHING;

    GET DIAGNOSTICS v_count = ROW_COUNT;
    RAISE NOTICE 'Seeded % accounts for profile % (type: %)', v_count, p_profile_id, v_profile_type;
END;
$$;

GRANT EXECUTE ON FUNCTION seed_chart_of_accounts(uuid) TO authenticated;

-- =========================================================
-- 2. Trigger: auto-activate account when a transaction
--    is categorized to it (category_account_id set)
-- =========================================================

CREATE OR REPLACE FUNCTION auto_activate_on_transaction_categorize()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
    -- Only act when category_account_id is being set (and is different from old)
    IF NEW.category_account_id IS NOT NULL THEN
        IF (TG_OP = 'INSERT') OR (TG_OP = 'UPDATE' AND NEW.category_account_id IS DISTINCT FROM OLD.category_account_id) THEN
            UPDATE user_chart_of_accounts
            SET is_active = true
            WHERE id = NEW.category_account_id
              AND is_active = false;
        END IF;
    END IF;

    RETURN NEW;
END;
$$;

-- Drop trigger if exists, then create
DROP TRIGGER IF EXISTS trigger_auto_activate_on_transaction ON transactions;
CREATE TRIGGER trigger_auto_activate_on_transaction
    BEFORE INSERT OR UPDATE OF category_account_id ON transactions
    FOR EACH ROW
    EXECUTE FUNCTION auto_activate_on_transaction_categorize();

REVOKE EXECUTE ON FUNCTION auto_activate_on_transaction_categorize() FROM anon, authenticated;

-- =========================================================
-- 3. Trigger: auto-activate account when a budget is
--    created or updated with a chart_account_id
-- =========================================================

CREATE OR REPLACE FUNCTION auto_activate_on_budget()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
    IF NEW.chart_account_id IS NOT NULL THEN
        UPDATE user_chart_of_accounts
        SET is_active = true
        WHERE id = NEW.chart_account_id
          AND is_active = false;
    END IF;

    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trigger_auto_activate_on_budget ON budgets;
CREATE TRIGGER trigger_auto_activate_on_budget
    AFTER INSERT OR UPDATE OF chart_account_id ON budgets
    FOR EACH ROW
    EXECUTE FUNCTION auto_activate_on_budget();

REVOKE EXECUTE ON FUNCTION auto_activate_on_budget() FROM anon, authenticated;

-- =========================================================
-- 4. Backfill: set unused existing accounts to inactive
--    Keep active: accounts with balances, system accounts,
--    linked bank accounts, accounts with transactions or budgets
-- =========================================================

UPDATE user_chart_of_accounts u
SET is_active = false
WHERE u.is_active = true
  AND u.is_system_account = false
  AND (u.current_balance IS NULL OR u.current_balance = 0)
  AND (u.institution_name IS NULL OR u.institution_name = '')
  AND NOT EXISTS (
      SELECT 1 FROM transactions t
      WHERE t.category_account_id = u.id
  )
  AND NOT EXISTS (
      SELECT 1 FROM budgets b
      WHERE b.chart_account_id = u.id
  )
  AND NOT EXISTS (
      SELECT 1 FROM transactions t
      WHERE t.bank_account_id = u.id
  );
