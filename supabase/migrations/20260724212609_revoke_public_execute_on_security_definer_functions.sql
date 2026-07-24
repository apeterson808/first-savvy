/*
# Revoke EXECUTE from PUBLIC on All SECURITY DEFINER Functions

## Summary
The previous migration revoked EXECUTE from `anon` explicitly, but the default
`PUBLIC` grant (=X/postgres in the ACL) still gives every role — including `anon` —
execute access. This migration revokes EXECUTE from PUBLIC on all SECURITY DEFINER
functions, then re-grants to only the roles that need it.

## Changes
1. REVOKE EXECUTE FROM PUBLIC on every SECURITY DEFINER function in public schema.
2. GRANT EXECUTE TO authenticated on frontend RPC functions and RLS policy helpers.
3. GRANT EXECUTE TO service_role on all SECURITY DEFINER functions (edge functions use this).
*/

-- ============================================================================
-- STEP 1: Revoke EXECUTE from PUBLIC on ALL SECURITY DEFINER functions
-- ============================================================================
DO $$
DECLARE
  r RECORD;
BEGIN
  FOR r IN
    SELECT p.oid, p.proname, pg_get_function_identity_arguments(p.oid) as args
    FROM pg_proc p
    JOIN pg_namespace n ON p.pronamespace = n.oid
    WHERE n.nspname = 'public'
      AND p.prosecdef = true
  LOOP
    EXECUTE format('REVOKE EXECUTE ON FUNCTION public.%I(%s) FROM PUBLIC', r.proname, r.args);
  END LOOP;
END $$;

-- ============================================================================
-- STEP 2: GRANT EXECUTE to service_role on all SECURITY DEFINER functions
-- Edge functions use the service role key and need to call these.
-- ============================================================================
DO $$
DECLARE
  r RECORD;
BEGIN
  FOR r IN
    SELECT p.oid, p.proname, pg_get_function_identity_arguments(p.oid) as args
    FROM pg_proc p
    JOIN pg_namespace n ON p.pronamespace = n.oid
    WHERE n.nspname = 'public'
      AND p.prosecdef = true
  LOOP
    EXECUTE format('GRANT EXECUTE ON FUNCTION public.%I(%s) TO service_role', r.proname, r.args);
  END LOOP;
END $$;

-- ============================================================================
-- STEP 3: GRANT EXECUTE to authenticated on frontend RPC + RLS helper functions
-- ============================================================================

-- RLS policy helper functions (required for policy evaluation by authenticated users)
GRANT EXECUTE ON FUNCTION public.has_profile_access(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.is_child_assigned_to_task(uuid, uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.child_participates_in_trip(uuid, uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.child_profile_belongs_to_user(uuid, uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.child_has_trip_award(uuid, uuid, uuid) TO authenticated;

-- Frontend RPC functions
GRANT EXECUTE ON FUNCTION public.accept_household_invitation(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.activate_template_account(uuid, integer, text, numeric, text, text, date) TO authenticated;
GRANT EXECUTE ON FUNCTION public.add_user_expense_category(uuid, text, text, integer, text, text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.add_user_income_category(uuid, text, text, integer, text, text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.apply_rule_to_transaction(uuid, uuid, boolean) TO authenticated;
GRANT EXECUTE ON FUNCTION public.approve_task_completion(uuid, text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.auto_match_transfers(uuid, numeric) TO authenticated;
GRANT EXECUTE ON FUNCTION public.check_transaction_matches_rule(uuid, uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.create_accounting_period(uuid, text, date, date) TO authenticated;
GRANT EXECUTE ON FUNCTION public.create_journal_entry(uuid, uuid, date, text, text, jsonb, text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.create_journal_entry(uuid, uuid, date, text, text, text, jsonb) TO authenticated;
GRANT EXECUTE ON FUNCTION public.create_opening_balance_journal_entry(uuid, uuid, uuid, numeric, date, text, text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.create_vault_item(jsonb, uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.decline_household_invitation(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.find_matching_rules_for_transaction(uuid, integer) TO authenticated;
GRANT EXECUTE ON FUNCTION public.find_transfer_matches(uuid, uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.find_user_by_email(text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.find_user_by_phone(text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_account_audit_history_paginated(uuid, uuid, integer, integer, date, date) TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_account_journal_lines(uuid, uuid, date, date) TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_account_journal_lines_paginated(uuid, uuid, integer, integer, date, date) TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_household_activity_feed(uuid, integer, integer, text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_journal_entry_with_lines(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_multi_account_audit_history_paginated(uuid, uuid[], integer, integer, date, date) TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_multi_account_journal_lines_paginated(uuid, uuid[], integer, integer, date, date) TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_multi_account_journal_lines_paginated(uuid, uuid[], date, date, integer, integer) TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_prospective_spouse_tax_details(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_reviewer_names(uuid[]) TO authenticated;
GRANT EXECUTE ON FUNCTION public.leave_household() TO authenticated;
GRANT EXECUTE ON FUNCTION public.lock_accounting_period(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.log_household_action(uuid, uuid, text, text, text, uuid, text, jsonb) TO authenticated;
GRANT EXECUTE ON FUNCTION public.manual_provision_current_user() TO authenticated;
GRANT EXECUTE ON FUNCTION public.redeem_reward(uuid, uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.reject_task_completion(uuid, text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.reset_transactions_to_pending(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.revoke_vault_share(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.rpc_post_transaction(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.seed_chart_of_accounts(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.separate_household(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.share_vault_item(uuid, uuid, text, timestamp with time zone) TO authenticated;
GRANT EXECUTE ON FUNCTION public.undo_posted_transaction(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.unlock_accounting_period(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.update_account_display_name(uuid, text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.update_account_number(uuid, integer) TO authenticated;
GRANT EXECUTE ON FUNCTION public.update_journal_entry(uuid, text, public.journal_line_update[], text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.update_journal_entry_with_lines(uuid, uuid, text, jsonb) TO authenticated;
GRANT EXECUTE ON FUNCTION public.update_journal_entry_with_lines(uuid, uuid, text, text, jsonb) TO authenticated;
GRANT EXECUTE ON FUNCTION public.update_vault_item(uuid, jsonb) TO authenticated;
GRANT EXECUTE ON FUNCTION public.void_transaction(uuid) TO authenticated;
