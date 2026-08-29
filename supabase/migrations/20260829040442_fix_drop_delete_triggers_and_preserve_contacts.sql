/*
# Fix Clear All Data: Remove Delete Triggers and Preserve Contacts

## Summary
This migration fixes the "Clear All Data" button on the Demo tab so it properly
deletes all transactions, journal entries, and accounts — returning the user
to a fresh state — while preserving their contacts list.

## Changes

### 1. Remove Transaction Delete Block
- Drop trigger `prevent_transaction_delete_trigger` on `transactions`
- Drop function `prevent_transaction_delete()` — no longer needed

### 2. Remove System Account Delete Block
- Drop trigger `block_system_account_deletes` on `user_chart_of_accounts`
- Drop function `prevent_system_account_deletes()` — no longer needed

### 3. Update `reset_demo_data_for_profile`
- Remove the `DELETE FROM contacts` statement so contacts are preserved
- Remove the `v_deleted_contacts` variable since it's no longer used
- The function still deletes: transfer_match_suggestions, profile_match_notifications,
  transaction_splits, transactions, journal_entry_lines, journal_entries,
  journal_entry_counters, budgets, transaction_rules, and all user_chart_of_accounts
- After clearing, it re-seeds the inactive account library via `seed_chart_of_accounts`
  so the user sees the same state as a brand-new user on the accounts tab

## Security
- No RLS policy changes in this migration
- The reset function remains SECURITY DEFINER with ownership/access checks
*/

-- 1. Drop the transaction delete block trigger and function
DROP TRIGGER IF EXISTS prevent_transaction_delete_trigger ON public.transactions;
DROP FUNCTION IF EXISTS public.prevent_transaction_delete();

-- 2. Drop the system account delete block trigger and function
DROP TRIGGER IF EXISTS block_system_account_deletes ON public.user_chart_of_accounts;
DROP FUNCTION IF EXISTS public.prevent_system_account_deletes();

-- 3. Update the reset function to preserve contacts
CREATE OR REPLACE FUNCTION public.reset_demo_data_for_profile(p_profile_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  v_user_id uuid := auth.uid();
  v_has_access boolean;
  v_deleted_accounts int := 0;
  v_deleted_transactions int := 0;
  v_deleted_je int := 0;
  v_deleted_budgets int := 0;
  v_deleted_splits int := 0;
  v_deleted_rules int := 0;
  v_entity_type text;
BEGIN
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'User must be authenticated';
  END IF;

  SELECT EXISTS(
    SELECT 1 FROM profile_memberships
    WHERE profile_id = p_profile_id AND user_id = v_user_id
  ) INTO v_has_access;

  IF NOT v_has_access THEN
    RAISE EXCEPTION 'You do not have access to this profile';
  END IF;

  PERFORM set_config('app.internal_status_write', 'true', true);

  -- Delete transfer match suggestions
  DELETE FROM transfer_match_suggestions WHERE profile_id = p_profile_id;

  -- Delete match notifications for this profile
  DELETE FROM profile_match_notifications WHERE recipient_profile_id = p_profile_id;

  -- Delete transaction splits
  DELETE FROM transaction_splits
  WHERE transaction_id IN (SELECT id FROM transactions WHERE profile_id = p_profile_id);
  GET DIAGNOSTICS v_deleted_splits = ROW_COUNT;

  -- Delete all transactions
  DELETE FROM transactions WHERE profile_id = p_profile_id;
  GET DIAGNOSTICS v_deleted_transactions = ROW_COUNT;

  -- Delete all journal entry lines and entries
  DELETE FROM journal_entry_lines WHERE profile_id = p_profile_id;
  DELETE FROM journal_entries WHERE profile_id = p_profile_id;
  GET DIAGNOSTICS v_deleted_je = ROW_COUNT;

  DELETE FROM journal_entry_counters WHERE profile_id = p_profile_id;

  -- Delete all budgets
  DELETE FROM budgets WHERE profile_id = p_profile_id;
  GET DIAGNOSTICS v_deleted_budgets = ROW_COUNT;

  -- Delete transaction rules
  DELETE FROM transaction_rules WHERE profile_id = p_profile_id;
  GET DIAGNOSTICS v_deleted_rules = ROW_COUNT;

  -- Delete ALL user chart of accounts entries
  DELETE FROM user_chart_of_accounts WHERE profile_id = p_profile_id;
  GET DIAGNOSTICS v_deleted_accounts = ROW_COUNT;

  -- Re-seed the inactive account library so the user still has
  -- the full library available after clearing demo data
  SELECT entity_type INTO v_entity_type FROM profiles WHERE id = p_profile_id;
  IF v_entity_type IS NOT NULL THEN
    PERFORM seed_chart_of_accounts(p_profile_id);
  END IF;

  RETURN jsonb_build_object(
    'deleted_accounts', v_deleted_accounts,
    'deleted_transactions', v_deleted_transactions,
    'deleted_journal_entries', v_deleted_je,
    'deleted_budgets', v_deleted_budgets,
    'deleted_splits', v_deleted_splits,
    'deleted_rules', v_deleted_rules
  );
END;
$function$;
