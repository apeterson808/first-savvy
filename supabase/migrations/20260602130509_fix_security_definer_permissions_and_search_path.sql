/*
  # Fix Security Definer Function Permissions and Search Path

  ## Summary
  1. Fix mutable search_path on get_je_debit_side_for_bank
  2. Revoke anon EXECUTE from all flagged SECURITY DEFINER functions
  3. Revoke anon + authenticated from trigger/internal functions
*/

-- Fix mutable search_path
ALTER FUNCTION public.get_je_debit_side_for_bank(text, text, numeric) SET search_path = public;

-- Trigger functions — revoke anon + authenticated
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_proc WHERE proname = 'create_draft_je_on_transaction_insert' AND pronamespace = 'public'::regnamespace) THEN
    EXECUTE 'REVOKE EXECUTE ON FUNCTION public.create_draft_je_on_transaction_insert() FROM anon, authenticated';
  END IF;
  IF EXISTS (SELECT 1 FROM pg_proc WHERE proname = 'sync_je_on_transaction_update' AND pronamespace = 'public'::regnamespace) THEN
    EXECUTE 'REVOKE EXECUTE ON FUNCTION public.sync_je_on_transaction_update() FROM anon, authenticated';
  END IF;
  IF EXISTS (SELECT 1 FROM pg_proc WHERE proname = 'enforce_period_lock_on_je_update' AND pronamespace = 'public'::regnamespace) THEN
    EXECUTE 'REVOKE EXECUTE ON FUNCTION public.enforce_period_lock_on_je_update() FROM anon, authenticated';
  END IF;
  IF EXISTS (SELECT 1 FROM pg_proc WHERE proname = 'prevent_transaction_delete' AND pronamespace = 'public'::regnamespace) THEN
    EXECUTE 'REVOKE EXECUTE ON FUNCTION public.prevent_transaction_delete() FROM anon, authenticated';
  END IF;
END $$;

-- Internal helper functions — revoke anon + authenticated
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_proc WHERE proname = 'get_next_je_number' AND pronamespace = 'public'::regnamespace) THEN
    EXECUTE 'REVOKE EXECUTE ON FUNCTION public.get_next_je_number(uuid) FROM anon, authenticated';
  END IF;
  IF EXISTS (SELECT 1 FROM pg_proc WHERE proname = 'get_next_journal_entry_number' AND pronamespace = 'public'::regnamespace) THEN
    EXECUTE 'REVOKE EXECUTE ON FUNCTION public.get_next_journal_entry_number(uuid) FROM anon, authenticated';
  END IF;
  IF EXISTS (SELECT 1 FROM pg_proc WHERE proname = 'backfill_draft_jes_for_profile' AND pronamespace = 'public'::regnamespace) THEN
    EXECUTE 'REVOKE EXECUTE ON FUNCTION public.backfill_draft_jes_for_profile(uuid) FROM anon, authenticated';
  END IF;
  IF EXISTS (SELECT 1 FROM pg_proc WHERE proname = 'log_audit_action' AND pronamespace = 'public'::regnamespace) THEN
    EXECUTE 'REVOKE EXECUTE ON FUNCTION public.log_audit_action(uuid, uuid, text, text, uuid, text, jsonb) FROM anon, authenticated';
  END IF;
  IF EXISTS (SELECT 1 FROM pg_proc WHERE proname = 'log_household_action' AND pronamespace = 'public'::regnamespace) THEN
    EXECUTE 'REVOKE EXECUTE ON FUNCTION public.log_household_action(uuid, uuid, text, text, text, uuid, text, jsonb) FROM anon, authenticated';
  END IF;
  IF EXISTS (SELECT 1 FROM pg_proc WHERE proname = 'generate_journal_entry_number' AND pronargs = 1 AND pronamespace = 'public'::regnamespace) THEN
    EXECUTE 'REVOKE EXECUTE ON FUNCTION public.generate_journal_entry_number(uuid) FROM anon, authenticated';
  END IF;
  IF EXISTS (SELECT 1 FROM pg_proc WHERE proname = 'generate_journal_entry_number' AND pronargs = 2 AND pronamespace = 'public'::regnamespace) THEN
    EXECUTE 'REVOKE EXECUTE ON FUNCTION public.generate_journal_entry_number(uuid, text) FROM anon, authenticated';
  END IF;
  IF EXISTS (SELECT 1 FROM pg_proc WHERE proname = 'get_next_account_number' AND pronamespace = 'public'::regnamespace) THEN
    EXECUTE 'REVOKE EXECUTE ON FUNCTION public.get_next_account_number(uuid, text) FROM anon, authenticated';
  END IF;
  IF EXISTS (SELECT 1 FROM pg_proc WHERE proname = 'get_next_available_account_number' AND pronamespace = 'public'::regnamespace) THEN
    EXECUTE 'REVOKE EXECUTE ON FUNCTION public.get_next_available_account_number(uuid, text) FROM anon, authenticated';
  END IF;
END $$;

-- User-facing RPC functions — revoke anon only
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_proc WHERE proname = 'approve_household_request' AND pronamespace = 'public'::regnamespace) THEN
    EXECUTE 'REVOKE EXECUTE ON FUNCTION public.approve_household_request(uuid, text) FROM anon';
  END IF;
  IF EXISTS (SELECT 1 FROM pg_proc WHERE proname = 'cancel_household_request' AND pronamespace = 'public'::regnamespace) THEN
    EXECUTE 'REVOKE EXECUTE ON FUNCTION public.cancel_household_request() FROM anon';
  END IF;
  IF EXISTS (SELECT 1 FROM pg_proc WHERE proname = 'child_has_trip_award' AND pronamespace = 'public'::regnamespace) THEN
    EXECUTE 'REVOKE EXECUTE ON FUNCTION public.child_has_trip_award(uuid, uuid, uuid) FROM anon';
  END IF;
  IF EXISTS (SELECT 1 FROM pg_proc WHERE proname = 'child_participates_in_trip' AND pronamespace = 'public'::regnamespace) THEN
    EXECUTE 'REVOKE EXECUTE ON FUNCTION public.child_participates_in_trip(uuid, uuid) FROM anon';
  END IF;
  IF EXISTS (SELECT 1 FROM pg_proc WHERE proname = 'child_profile_belongs_to_user' AND pronamespace = 'public'::regnamespace) THEN
    EXECUTE 'REVOKE EXECUTE ON FUNCTION public.child_profile_belongs_to_user(uuid, uuid) FROM anon';
  END IF;
  IF EXISTS (SELECT 1 FROM pg_proc WHERE proname = 'create_accounting_period' AND pronamespace = 'public'::regnamespace) THEN
    EXECUTE 'REVOKE EXECUTE ON FUNCTION public.create_accounting_period(uuid, text, date, date) FROM anon';
  END IF;
  IF EXISTS (SELECT 1 FROM pg_proc WHERE proname = 'decline_household_request' AND pronamespace = 'public'::regnamespace) THEN
    EXECUTE 'REVOKE EXECUTE ON FUNCTION public.decline_household_request(uuid) FROM anon';
  END IF;
  IF EXISTS (SELECT 1 FROM pg_proc WHERE proname = 'find_user_by_email' AND pronamespace = 'public'::regnamespace) THEN
    EXECUTE 'REVOKE EXECUTE ON FUNCTION public.find_user_by_email(text) FROM anon';
  END IF;
  IF EXISTS (SELECT 1 FROM pg_proc WHERE proname = 'get_account_audit_history_paginated' AND pronamespace = 'public'::regnamespace) THEN
    EXECUTE 'REVOKE EXECUTE ON FUNCTION public.get_account_audit_history_paginated(uuid, uuid, integer, integer, date, date) FROM anon';
  END IF;
  IF EXISTS (SELECT 1 FROM pg_proc WHERE proname = 'get_account_journal_lines_paginated' AND pronamespace = 'public'::regnamespace) THEN
    EXECUTE 'REVOKE EXECUTE ON FUNCTION public.get_account_journal_lines_paginated(uuid, uuid, integer, integer, date, date) FROM anon';
  END IF;
  IF EXISTS (SELECT 1 FROM pg_proc WHERE proname = 'get_household_activity_feed' AND pronamespace = 'public'::regnamespace) THEN
    EXECUTE 'REVOKE EXECUTE ON FUNCTION public.get_household_activity_feed(uuid, integer, integer, text) FROM anon';
  END IF;
  IF EXISTS (SELECT 1 FROM pg_proc WHERE proname = 'get_multi_account_audit_history_paginated' AND pronamespace = 'public'::regnamespace) THEN
    EXECUTE 'REVOKE EXECUTE ON FUNCTION public.get_multi_account_audit_history_paginated(uuid, uuid[], integer, integer, date, date) FROM anon';
  END IF;
  IF EXISTS (SELECT 1 FROM pg_proc WHERE proname = 'get_reviewer_names' AND pronamespace = 'public'::regnamespace) THEN
    EXECUTE 'REVOKE EXECUTE ON FUNCTION public.get_reviewer_names(uuid[]) FROM anon';
  END IF;
  IF EXISTS (SELECT 1 FROM pg_proc WHERE proname = 'is_child_assigned_to_task' AND pronamespace = 'public'::regnamespace) THEN
    EXECUTE 'REVOKE EXECUTE ON FUNCTION public.is_child_assigned_to_task(uuid, uuid) FROM anon';
  END IF;
  IF EXISTS (SELECT 1 FROM pg_proc WHERE proname = 'join_household' AND pronamespace = 'public'::regnamespace) THEN
    EXECUTE 'REVOKE EXECUTE ON FUNCTION public.join_household(uuid) FROM anon';
  END IF;
  IF EXISTS (SELECT 1 FROM pg_proc WHERE proname = 'lock_accounting_period' AND pronamespace = 'public'::regnamespace) THEN
    EXECUTE 'REVOKE EXECUTE ON FUNCTION public.lock_accounting_period(uuid) FROM anon';
  END IF;
  IF EXISTS (SELECT 1 FROM pg_proc WHERE proname = 'pair_transfer_transactions' AND pronamespace = 'public'::regnamespace) THEN
    EXECUTE 'REVOKE EXECUTE ON FUNCTION public.pair_transfer_transactions(uuid, uuid) FROM anon';
  END IF;
  IF EXISTS (SELECT 1 FROM pg_proc WHERE proname = 'request_join_household' AND pronamespace = 'public'::regnamespace) THEN
    EXECUTE 'REVOKE EXECUTE ON FUNCTION public.request_join_household(uuid, text) FROM anon';
  END IF;
  IF EXISTS (SELECT 1 FROM pg_proc WHERE proname = 'reset_transactions_to_pending' AND pronamespace = 'public'::regnamespace) THEN
    EXECUTE 'REVOKE EXECUTE ON FUNCTION public.reset_transactions_to_pending(uuid) FROM anon';
  END IF;
  IF EXISTS (SELECT 1 FROM pg_proc WHERE proname = 'unlock_accounting_period' AND pronamespace = 'public'::regnamespace) THEN
    EXECUTE 'REVOKE EXECUTE ON FUNCTION public.unlock_accounting_period(uuid) FROM anon';
  END IF;
  IF EXISTS (SELECT 1 FROM pg_proc WHERE proname = 'unpair_transfer_transactions' AND pronamespace = 'public'::regnamespace) THEN
    EXECUTE 'REVOKE EXECUTE ON FUNCTION public.unpair_transfer_transactions(uuid) FROM anon';
  END IF;
  IF EXISTS (SELECT 1 FROM pg_proc WHERE proname = 'void_transaction' AND pronamespace = 'public'::regnamespace) THEN
    EXECUTE 'REVOKE EXECUTE ON FUNCTION public.void_transaction(uuid) FROM anon';
  END IF;
  IF EXISTS (SELECT 1 FROM pg_proc WHERE proname = 'accept_invitation' AND pronamespace = 'public'::regnamespace) THEN
    EXECUTE 'REVOKE EXECUTE ON FUNCTION public.accept_invitation(text, uuid) FROM anon';
  END IF;
  IF EXISTS (SELECT 1 FROM pg_proc WHERE proname = 'activate_template_account' AND pronamespace = 'public'::regnamespace) THEN
    EXECUTE 'REVOKE EXECUTE ON FUNCTION public.activate_template_account(uuid, integer, text, numeric, text, text, date) FROM anon';
  END IF;
  IF EXISTS (SELECT 1 FROM pg_proc WHERE proname = 'add_user_expense_category' AND pronamespace = 'public'::regnamespace) THEN
    EXECUTE 'REVOKE EXECUTE ON FUNCTION public.add_user_expense_category(uuid, text, text, integer, text, text) FROM anon';
  END IF;
  IF EXISTS (SELECT 1 FROM pg_proc WHERE proname = 'add_user_income_category' AND pronamespace = 'public'::regnamespace) THEN
    EXECUTE 'REVOKE EXECUTE ON FUNCTION public.add_user_income_category(uuid, text, text, integer, text, text) FROM anon';
  END IF;
  IF EXISTS (SELECT 1 FROM pg_proc WHERE proname = 'apply_rule_to_transaction' AND pronamespace = 'public'::regnamespace) THEN
    EXECUTE 'REVOKE EXECUTE ON FUNCTION public.apply_rule_to_transaction(uuid, uuid, boolean) FROM anon';
  END IF;
  IF EXISTS (SELECT 1 FROM pg_proc WHERE proname = 'apply_transfer_match' AND pronamespace = 'public'::regnamespace) THEN
    EXECUTE 'REVOKE EXECUTE ON FUNCTION public.apply_transfer_match(uuid, uuid) FROM anon';
  END IF;
  IF EXISTS (SELECT 1 FROM pg_proc WHERE proname = 'approve_task_completion' AND pronamespace = 'public'::regnamespace) THEN
    EXECUTE 'REVOKE EXECUTE ON FUNCTION public.approve_task_completion(uuid, text) FROM anon';
  END IF;
  IF EXISTS (SELECT 1 FROM pg_proc WHERE proname = 'auto_match_transfers' AND pronamespace = 'public'::regnamespace) THEN
    EXECUTE 'REVOKE EXECUTE ON FUNCTION public.auto_match_transfers(uuid, numeric) FROM anon';
  END IF;
  IF EXISTS (SELECT 1 FROM pg_proc WHERE proname = 'calculate_parent_and_children_spending' AND pronargs = 3 AND pronamespace = 'public'::regnamespace) THEN
    EXECUTE 'REVOKE EXECUTE ON FUNCTION public.calculate_parent_and_children_spending(uuid, date, date) FROM anon';
  END IF;
  IF EXISTS (SELECT 1 FROM pg_proc WHERE proname = 'calculate_parent_and_children_spending' AND pronargs = 4 AND pronamespace = 'public'::regnamespace) THEN
    EXECUTE 'REVOKE EXECUTE ON FUNCTION public.calculate_parent_and_children_spending(uuid, uuid, date, date) FROM anon';
  END IF;
  IF EXISTS (SELECT 1 FROM pg_proc WHERE proname = 'calculate_total_child_budget_allocations' AND pronargs = 1 AND pronamespace = 'public'::regnamespace) THEN
    EXECUTE 'REVOKE EXECUTE ON FUNCTION public.calculate_total_child_budget_allocations(uuid) FROM anon';
  END IF;
  IF EXISTS (SELECT 1 FROM pg_proc WHERE proname = 'calculate_total_child_budget_allocations' AND pronargs = 2 AND pronamespace = 'public'::regnamespace) THEN
    EXECUTE 'REVOKE EXECUTE ON FUNCTION public.calculate_total_child_budget_allocations(uuid, uuid) FROM anon';
  END IF;
  IF EXISTS (SELECT 1 FROM pg_proc WHERE proname = 'check_transaction_matches_rule' AND pronamespace = 'public'::regnamespace) THEN
    EXECUTE 'REVOKE EXECUTE ON FUNCTION public.check_transaction_matches_rule(uuid, uuid) FROM anon';
  END IF;
  IF EXISTS (SELECT 1 FROM pg_proc WHERE proname = 'create_opening_balance_journal_entry' AND pronamespace = 'public'::regnamespace) THEN
    EXECUTE 'REVOKE EXECUTE ON FUNCTION public.create_opening_balance_journal_entry(uuid, uuid, uuid, numeric, date, text, text) FROM anon';
  END IF;
  IF EXISTS (SELECT 1 FROM pg_proc WHERE proname = 'create_reversal_entry' AND pronamespace = 'public'::regnamespace) THEN
    EXECUTE 'REVOKE EXECUTE ON FUNCTION public.create_reversal_entry(uuid, date, text) FROM anon';
  END IF;
  IF EXISTS (SELECT 1 FROM pg_proc WHERE proname = 'create_vault_item' AND pronamespace = 'public'::regnamespace) THEN
    EXECUTE 'REVOKE EXECUTE ON FUNCTION public.create_vault_item(jsonb, uuid) FROM anon';
  END IF;
  IF EXISTS (SELECT 1 FROM pg_proc WHERE proname = 'decrypt_vault_field' AND pronamespace = 'public'::regnamespace) THEN
    EXECUTE 'REVOKE EXECUTE ON FUNCTION public.decrypt_vault_field(uuid, text) FROM anon';
  END IF;
  IF EXISTS (SELECT 1 FROM pg_proc WHERE proname = 'encrypt_vault_field' AND pronamespace = 'public'::regnamespace) THEN
    EXECUTE 'REVOKE EXECUTE ON FUNCTION public.encrypt_vault_field(uuid, text) FROM anon';
  END IF;
  IF EXISTS (SELECT 1 FROM pg_proc WHERE proname = 'ensure_vault_key' AND pronamespace = 'public'::regnamespace) THEN
    EXECUTE 'REVOKE EXECUTE ON FUNCTION public.ensure_vault_key(uuid) FROM anon';
  END IF;
  IF EXISTS (SELECT 1 FROM pg_proc WHERE proname = 'find_matching_rules_for_transaction' AND pronamespace = 'public'::regnamespace) THEN
    EXECUTE 'REVOKE EXECUTE ON FUNCTION public.find_matching_rules_for_transaction(uuid, integer) FROM anon';
  END IF;
  IF EXISTS (SELECT 1 FROM pg_proc WHERE proname = 'find_transfer_matches' AND pronamespace = 'public'::regnamespace) THEN
    EXECUTE 'REVOKE EXECUTE ON FUNCTION public.find_transfer_matches(uuid, uuid) FROM anon';
  END IF;
  IF EXISTS (SELECT 1 FROM pg_proc WHERE proname = 'get_account_journal_lines' AND pronamespace = 'public'::regnamespace) THEN
    EXECUTE 'REVOKE EXECUTE ON FUNCTION public.get_account_journal_lines(uuid, uuid, date, date) FROM anon';
  END IF;
  IF EXISTS (SELECT 1 FROM pg_proc WHERE proname = 'get_category_suggestion_by_pattern' AND pronamespace = 'public'::regnamespace) THEN
    EXECUTE 'REVOKE EXECUTE ON FUNCTION public.get_category_suggestion_by_pattern(text, uuid, double precision) FROM anon';
  END IF;
  IF EXISTS (SELECT 1 FROM pg_proc WHERE proname = 'get_journal_entry_with_lines' AND pronamespace = 'public'::regnamespace) THEN
    EXECUTE 'REVOKE EXECUTE ON FUNCTION public.get_journal_entry_with_lines(uuid) FROM anon';
  END IF;
  IF EXISTS (SELECT 1 FROM pg_proc WHERE proname = 'get_parent_budget' AND pronargs = 1 AND pronamespace = 'public'::regnamespace) THEN
    EXECUTE 'REVOKE EXECUTE ON FUNCTION public.get_parent_budget(uuid) FROM anon';
  END IF;
  IF EXISTS (SELECT 1 FROM pg_proc WHERE proname = 'get_parent_budget' AND pronargs = 2 AND pronamespace = 'public'::regnamespace) THEN
    EXECUTE 'REVOKE EXECUTE ON FUNCTION public.get_parent_budget(uuid, uuid) FROM anon';
  END IF;
  IF EXISTS (SELECT 1 FROM pg_proc WHERE proname = 'get_vault_items' AND pronamespace = 'public'::regnamespace) THEN
    EXECUTE 'REVOKE EXECUTE ON FUNCTION public.get_vault_items(uuid, boolean) FROM anon';
  END IF;
  IF EXISTS (SELECT 1 FROM pg_proc WHERE proname = 'get_vault_key' AND pronamespace = 'public'::regnamespace) THEN
    EXECUTE 'REVOKE EXECUTE ON FUNCTION public.get_vault_key(uuid) FROM anon';
  END IF;
  IF EXISTS (SELECT 1 FROM pg_proc WHERE proname = 'has_profile_access' AND pronamespace = 'public'::regnamespace) THEN
    EXECUTE 'REVOKE EXECUTE ON FUNCTION public.has_profile_access(uuid) FROM anon';
  END IF;
  IF EXISTS (SELECT 1 FROM pg_proc WHERE proname = 'manual_provision_current_user' AND pronamespace = 'public'::regnamespace) THEN
    EXECUTE 'REVOKE EXECUTE ON FUNCTION public.manual_provision_current_user() FROM anon';
  END IF;
  IF EXISTS (SELECT 1 FROM pg_proc WHERE proname = 'recalculate_account_balance' AND pronamespace = 'public'::regnamespace) THEN
    EXECUTE 'REVOKE EXECUTE ON FUNCTION public.recalculate_account_balance(uuid) FROM anon';
  END IF;
  IF EXISTS (SELECT 1 FROM pg_proc WHERE proname = 'redeem_reward' AND pronamespace = 'public'::regnamespace) THEN
    EXECUTE 'REVOKE EXECUTE ON FUNCTION public.redeem_reward(uuid, uuid) FROM anon';
  END IF;
  IF EXISTS (SELECT 1 FROM pg_proc WHERE proname = 'reject_task_completion' AND pronamespace = 'public'::regnamespace) THEN
    EXECUTE 'REVOKE EXECUTE ON FUNCTION public.reject_task_completion(uuid, text) FROM anon';
  END IF;
  IF EXISTS (SELECT 1 FROM pg_proc WHERE proname = 'reset_financial_data_for_profile' AND pronamespace = 'public'::regnamespace) THEN
    EXECUTE 'REVOKE EXECUTE ON FUNCTION public.reset_financial_data_for_profile(uuid) FROM anon';
  END IF;
  IF EXISTS (SELECT 1 FROM pg_proc WHERE proname = 'revoke_vault_share' AND pronamespace = 'public'::regnamespace) THEN
    EXECUTE 'REVOKE EXECUTE ON FUNCTION public.revoke_vault_share(uuid) FROM anon';
  END IF;
  IF EXISTS (SELECT 1 FROM pg_proc WHERE proname = 'rpc_post_transaction' AND pronamespace = 'public'::regnamespace) THEN
    EXECUTE 'REVOKE EXECUTE ON FUNCTION public.rpc_post_transaction(uuid) FROM anon';
  END IF;
  IF EXISTS (SELECT 1 FROM pg_proc WHERE proname = 'share_vault_item' AND pronamespace = 'public'::regnamespace) THEN
    EXECUTE 'REVOKE EXECUTE ON FUNCTION public.share_vault_item(uuid, uuid, text, timestamptz) FROM anon';
  END IF;
  IF EXISTS (SELECT 1 FROM pg_proc WHERE proname = 'undo_posted_transaction' AND pronamespace = 'public'::regnamespace) THEN
    EXECUTE 'REVOKE EXECUTE ON FUNCTION public.undo_posted_transaction(uuid) FROM anon';
  END IF;
  IF EXISTS (SELECT 1 FROM pg_proc WHERE proname = 'update_account_display_name' AND pronamespace = 'public'::regnamespace) THEN
    EXECUTE 'REVOKE EXECUTE ON FUNCTION public.update_account_display_name(uuid, text) FROM anon';
  END IF;
  IF EXISTS (SELECT 1 FROM pg_proc WHERE proname = 'update_account_number' AND pronamespace = 'public'::regnamespace) THEN
    EXECUTE 'REVOKE EXECUTE ON FUNCTION public.update_account_number(uuid, integer) FROM anon';
  END IF;
  IF EXISTS (SELECT 1 FROM pg_proc WHERE proname = 'update_vault_item' AND pronamespace = 'public'::regnamespace) THEN
    EXECUTE 'REVOKE EXECUTE ON FUNCTION public.update_vault_item(uuid, jsonb) FROM anon';
  END IF;
  IF EXISTS (SELECT 1 FROM pg_proc WHERE proname = 'update_journal_entry_with_lines' AND pronargs = 4 AND pronamespace = 'public'::regnamespace) THEN
    EXECUTE 'REVOKE EXECUTE ON FUNCTION public.update_journal_entry_with_lines(uuid, uuid, text, jsonb) FROM anon';
  END IF;
  IF EXISTS (SELECT 1 FROM pg_proc WHERE proname = 'update_journal_entry_with_lines' AND pronargs = 5 AND pronamespace = 'public'::regnamespace) THEN
    EXECUTE 'REVOKE EXECUTE ON FUNCTION public.update_journal_entry_with_lines(uuid, uuid, text, text, jsonb) FROM anon';
  END IF;
END $$;

-- Overloaded functions needing individual exception handling
DO $$
BEGIN
  BEGIN
    EXECUTE 'REVOKE EXECUTE ON FUNCTION public.create_journal_entry(uuid, uuid, date, text, text, jsonb, text) FROM anon';
  EXCEPTION WHEN undefined_function THEN NULL;
  END;
  BEGIN
    EXECUTE 'REVOKE EXECUTE ON FUNCTION public.create_journal_entry(uuid, uuid, date, text, text, text, jsonb) FROM anon';
  EXCEPTION WHEN undefined_function THEN NULL;
  END;
  BEGIN
    EXECUTE 'REVOKE EXECUTE ON FUNCTION public.get_multi_account_journal_lines_paginated(uuid, uuid[], integer, integer, date, date) FROM anon';
  EXCEPTION WHEN undefined_function THEN NULL;
  END;
  BEGIN
    EXECUTE 'REVOKE EXECUTE ON FUNCTION public.get_multi_account_journal_lines_paginated(uuid, uuid[], date, date, integer, integer) FROM anon';
  EXCEPTION WHEN undefined_function THEN NULL;
  END;
  BEGIN
    EXECUTE 'REVOKE EXECUTE ON FUNCTION public.update_journal_entry(uuid, text, public.journal_line_update[], text) FROM anon';
  EXCEPTION WHEN undefined_function THEN NULL;
  END;
  BEGIN
    EXECUTE 'REVOKE EXECUTE ON FUNCTION public.validate_child_budget_allocation(uuid, numeric, uuid, uuid) FROM anon';
  EXCEPTION WHEN undefined_function THEN NULL;
  END;
  BEGIN
    EXECUTE 'REVOKE EXECUTE ON FUNCTION public.validate_child_budget_allocation(uuid, uuid, text, uuid) FROM anon';
  EXCEPTION WHEN undefined_function THEN NULL;
  END;
END $$;
