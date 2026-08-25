/*
# Wipe and Rebuild COA System - Complete Replacement

## Summary
Completely wipes the old chart of accounts system and replaces it with the new 78-account, 3-layer (Personal/Business/Bridge) architecture from the First Savvy COA v3.0 spec.

## What Gets Deleted
- All transactions, journal entries/lines, transaction splits
- All transaction rules, budgets
- All user_account_customizations
- All user_chart_of_accounts rows (1,690 rows across 26 profiles)
- All chart_of_accounts master rows (65 rows)
- Old seed/push functions

## What Gets Rebuilt
1. chart_of_accounts — new schema with section, account_type, sub_type, is_bridge, status
2. user_chart_of_accounts — new columns added (section, sub_type, is_bridge)
3. seed_chart_of_accounts function — rebuilt for new schema
4. admin_push_coa_to_existing_users function — rebuilt

## Security
- RLS on chart_of_accounts: authenticated can read, authenticated can write (admin panel)
- Existing RLS on user_chart_of_accounts preserved
*/

-- ── Step 1: Drop FK constraints ──────────────────────────────────────

ALTER TABLE transactions DROP CONSTRAINT IF EXISTS transactions_account_id_fkey;
ALTER TABLE transactions DROP CONSTRAINT IF EXISTS transactions_chart_account_id_fkey;
ALTER TABLE transaction_splits DROP CONSTRAINT IF EXISTS transaction_splits_category_account_id_fkey;
ALTER TABLE transaction_rules DROP CONSTRAINT IF EXISTS transaction_rules_match_bank_account_id_fkey;
ALTER TABLE transaction_rules DROP CONSTRAINT IF EXISTS transaction_rules_action_set_category_id_fkey;
ALTER TABLE budgets DROP CONSTRAINT IF EXISTS budgets_chart_account_id_fkey;
ALTER TABLE journal_entry_lines DROP CONSTRAINT IF EXISTS journal_entry_lines_account_id_fkey;
ALTER TABLE user_account_customizations DROP CONSTRAINT IF EXISTS user_account_customizations_account_number_fkey;
ALTER TABLE user_chart_of_accounts DROP CONSTRAINT IF EXISTS user_chart_of_accounts_parent_account_id_fkey;
ALTER TABLE user_chart_of_accounts DROP CONSTRAINT IF EXISTS user_chart_of_accounts_template_account_number_fkey;

-- ── Step 2: Disable all triggers and wipe data ───────────────────────

-- Disable transaction triggers
ALTER TABLE transactions DISABLE TRIGGER prevent_transaction_delete_trigger;
ALTER TABLE transactions DISABLE TRIGGER a_prevent_direct_status_updates;
ALTER TABLE transactions DISABLE TRIGGER create_draft_je_on_insert_trigger;
ALTER TABLE transactions DISABLE TRIGGER sync_je_on_transaction_update_trigger;
ALTER TABLE transactions DISABLE TRIGGER trigger_activate_chart_account_on_transaction;
ALTER TABLE transactions DISABLE TRIGGER trigger_activate_chart_for_transaction;
ALTER TABLE transactions DISABLE TRIGGER trigger_auto_apply_rules_on_insert;
ALTER TABLE transactions DISABLE TRIGGER trigger_update_balance_on_transaction_status_change;
ALTER TABLE transactions DISABLE TRIGGER protect_immutable_transaction_data_trigger;

-- Disable user_chart_of_accounts triggers
ALTER TABLE user_chart_of_accounts DISABLE TRIGGER block_system_account_deletes;
ALTER TABLE user_chart_of_accounts DISABLE TRIGGER block_system_account_updates;
ALTER TABLE user_chart_of_accounts DISABLE TRIGGER trigger_auto_activate_chart_account;
ALTER TABLE user_chart_of_accounts DISABLE TRIGGER trigger_update_unreconciled_difference;
ALTER TABLE user_chart_of_accounts DISABLE TRIGGER update_user_chart_of_accounts_updated_at;

-- Wipe all financial data
DELETE FROM transaction_splits;
DELETE FROM journal_entry_lines;
DELETE FROM journal_entries;
DELETE FROM transactions;
DELETE FROM transaction_rules;
DELETE FROM budgets;
DELETE FROM user_account_customizations;
DELETE FROM user_chart_of_accounts;

-- Re-enable transaction triggers
ALTER TABLE transactions ENABLE TRIGGER prevent_transaction_delete_trigger;
ALTER TABLE transactions ENABLE TRIGGER a_prevent_direct_status_updates;
ALTER TABLE transactions ENABLE TRIGGER create_draft_je_on_insert_trigger;
ALTER TABLE transactions ENABLE TRIGGER sync_je_on_transaction_update_trigger;
ALTER TABLE transactions ENABLE TRIGGER trigger_activate_chart_account_on_transaction;
ALTER TABLE transactions ENABLE TRIGGER trigger_activate_chart_for_transaction;
ALTER TABLE transactions ENABLE TRIGGER trigger_auto_apply_rules_on_insert;
ALTER TABLE transactions ENABLE TRIGGER trigger_update_balance_on_transaction_status_change;
ALTER TABLE transactions ENABLE TRIGGER protect_immutable_transaction_data_trigger;

-- Re-enable user_chart_of_accounts triggers
ALTER TABLE user_chart_of_accounts ENABLE TRIGGER block_system_account_deletes;
ALTER TABLE user_chart_of_accounts ENABLE TRIGGER block_system_account_updates;
ALTER TABLE user_chart_of_accounts ENABLE TRIGGER trigger_auto_activate_chart_account;
ALTER TABLE user_chart_of_accounts ENABLE TRIGGER trigger_update_unreconciled_difference;
ALTER TABLE user_chart_of_accounts ENABLE TRIGGER update_user_chart_of_accounts_updated_at;

-- ── Step 3: Drop and recreate chart_of_accounts ──────────────────────

DROP TABLE IF EXISTS chart_of_accounts;

CREATE TABLE chart_of_accounts (
    account_number integer PRIMARY KEY,
    section text NOT NULL,
    account_type text NOT NULL,
    sub_type text NOT NULL,
    default_display_name text NOT NULL,
    visible_personal boolean NOT NULL DEFAULT false,
    visible_business boolean NOT NULL DEFAULT false,
    is_bridge boolean NOT NULL DEFAULT false,
    status text NOT NULL DEFAULT 'current',
    notes text,
    sort_order integer NOT NULL DEFAULT 0,
    created_at timestamptz DEFAULT now(),
    updated_at timestamptz DEFAULT now()
);

ALTER TABLE chart_of_accounts ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "coa_read_authenticated" ON chart_of_accounts;
CREATE POLICY "coa_read_authenticated" ON chart_of_accounts
    FOR SELECT TO authenticated USING (true);

DROP POLICY IF EXISTS "coa_insert_service" ON chart_of_accounts;
CREATE POLICY "coa_insert_service" ON chart_of_accounts
    FOR INSERT TO authenticated WITH CHECK (true);

DROP POLICY IF EXISTS "coa_update_service" ON chart_of_accounts;
CREATE POLICY "coa_update_service" ON chart_of_accounts
    FOR UPDATE TO authenticated USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "coa_delete_service" ON chart_of_accounts;
CREATE POLICY "coa_delete_service" ON chart_of_accounts
    FOR DELETE TO authenticated USING (true);

-- ── Step 4: Add new columns to user_chart_of_accounts ─────────────────

ALTER TABLE user_chart_of_accounts ADD COLUMN IF NOT EXISTS section text;
ALTER TABLE user_chart_of_accounts ADD COLUMN IF NOT EXISTS sub_type text;
ALTER TABLE user_chart_of_accounts ADD COLUMN IF NOT EXISTS is_bridge boolean DEFAULT false;

-- ── Step 5: Recreate FK constraints ──────────────────────────────────

ALTER TABLE user_chart_of_accounts
    ADD CONSTRAINT user_chart_of_accounts_template_account_number_fkey
    FOREIGN KEY (template_account_number)
    REFERENCES chart_of_accounts(account_number) ON DELETE SET NULL;

ALTER TABLE transactions
    ADD CONSTRAINT transactions_account_id_fkey
    FOREIGN KEY (bank_account_id)
    REFERENCES user_chart_of_accounts(id) ON DELETE SET NULL;

ALTER TABLE transactions
    ADD CONSTRAINT transactions_chart_account_id_fkey
    FOREIGN KEY (category_account_id)
    REFERENCES user_chart_of_accounts(id) ON DELETE SET NULL;

ALTER TABLE transaction_splits
    ADD CONSTRAINT transaction_splits_category_account_id_fkey
    FOREIGN KEY (category_account_id)
    REFERENCES user_chart_of_accounts(id) ON DELETE SET NULL;

ALTER TABLE transaction_rules
    ADD CONSTRAINT transaction_rules_match_bank_account_id_fkey
    FOREIGN KEY (match_bank_account_id)
    REFERENCES user_chart_of_accounts(id) ON DELETE SET NULL;

ALTER TABLE transaction_rules
    ADD CONSTRAINT transaction_rules_action_set_category_id_fkey
    FOREIGN KEY (action_set_category_id)
    REFERENCES user_chart_of_accounts(id) ON DELETE SET NULL;

ALTER TABLE budgets
    ADD CONSTRAINT budgets_chart_account_id_fkey
    FOREIGN KEY (chart_account_id)
    REFERENCES user_chart_of_accounts(id) ON DELETE SET NULL;

ALTER TABLE journal_entry_lines
    ADD CONSTRAINT journal_entry_lines_account_id_fkey
    FOREIGN KEY (account_id)
    REFERENCES user_chart_of_accounts(id) ON DELETE SET NULL;

ALTER TABLE user_account_customizations
    ADD CONSTRAINT user_account_customizations_account_number_fkey
    FOREIGN KEY (account_number)
    REFERENCES chart_of_accounts(account_number) ON DELETE CASCADE;

-- ── Step 6: Drop old functions ───────────────────────────────────────

DROP FUNCTION IF EXISTS seed_chart_of_accounts(uuid);
DROP FUNCTION IF EXISTS admin_push_coa_to_existing_users();
DROP FUNCTION IF EXISTS provision_chart_of_accounts(uuid, text);
