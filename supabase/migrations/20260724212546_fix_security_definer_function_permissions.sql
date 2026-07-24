/*
# Fix SECURITY DEFINER Function Execute Permissions

## Summary
Revokes EXECUTE permissions from `anon` and `authenticated` roles on SECURITY DEFINER
functions that should not be directly callable via the PostgREST API (`/rest/v1/rpc/`).

## Background
By default, PostgreSQL grants EXECUTE on functions to `PUBLIC` (which includes `anon`
and `authenticated`). Supabase's security advisor flags any SECURITY DEFINER function
that can be executed by these roles via the REST API as a risk, because a malicious
caller could invoke privileged operations without proper authorization.

## Changes

### 1. Revoke EXECUTE from `anon` on ALL SECURITY DEFINER functions
Every SECURITY DEFINER function in the public schema loses EXECUTE for the `anon` role.
This fixes all "Public Can Execute SECURITY DEFINER Function" findings.

### 2. Revoke EXECUTE from `authenticated` on trigger functions
Trigger functions (return type `trigger`) are internal — they fire on table events and
should never be called via RPC. EXECUTE is revoked from `authenticated` for all of them.

### 3. Revoke EXECUTE from `authenticated` on internal-only functions
Functions that are only called by other database functions, triggers, or edge functions
(using the service role key) do not need EXECUTE for `authenticated`. These are revoked.

### 4. Keep EXECUTE on `authenticated` for frontend RPC functions and RLS helpers
Functions called directly from the frontend via `supabase.rpc()` and functions referenced
in RLS policies retain EXECUTE for `authenticated`. These are explicitly granted to ensure
they work after the blanket revokes.

## Security Impact
- `anon` role can no longer execute ANY SECURITY DEFINER function via REST.
- `authenticated` role can only execute explicitly-allowed SECURITY DEFINER functions.
- Trigger functions cannot be invoked via REST at all.
- Internal maintenance functions cannot be invoked via REST at all.
- RLS policy helper functions remain callable by authenticated users (required for policy evaluation).
- Frontend-facing RPC functions remain callable by authenticated users.
*/

-- ============================================================================
-- STEP 1: Revoke EXECUTE from anon on ALL SECURITY DEFINER functions in public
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
    EXECUTE format('REVOKE EXECUTE ON FUNCTION public.%I(%s) FROM anon', r.proname, r.args);
  END LOOP;
END $$;

-- ============================================================================
-- STEP 2: Revoke EXECUTE from authenticated on ALL trigger functions (SECURITY DEFINER)
-- These are internal-only and should never be called via RPC.
-- ============================================================================
DO $$
DECLARE
  r RECORD;
BEGIN
  FOR r IN
    SELECT p.oid, p.proname, pg_get_function_identity_arguments(p.oid) as args
    FROM pg_proc p
    JOIN pg_namespace n ON p.pronamespace = n.oid
    JOIN pg_type t ON p.prorettype = t.oid
    WHERE n.nspname = 'public'
      AND p.prosecdef = true
      AND t.typname = 'trigger'
  LOOP
    EXECUTE format('REVOKE EXECUTE ON FUNCTION public.%I(%s) FROM authenticated', r.proname, r.args);
  END LOOP;
END $$;

-- ============================================================================
-- STEP 3: Revoke EXECUTE from authenticated on internal-only SECURITY DEFINER
-- functions (not called from frontend, not used in RLS policies, not triggers)
-- ============================================================================
-- These are called only by other DB functions/triggers or by edge functions
-- using the service role key (which bypasses permission checks).

REVOKE EXECUTE ON FUNCTION public.accept_contact_invitation(uuid, uuid) FROM authenticated;
REVOKE EXECUTE ON FUNCTION public.add_household_member_direct(uuid) FROM authenticated;
REVOKE EXECUTE ON FUNCTION public.auto_accept_pending_invitations(uuid, text) FROM authenticated;
REVOKE EXECUTE ON FUNCTION public.backfill_draft_jes_for_profile(uuid) FROM authenticated;
REVOKE EXECUTE ON FUNCTION public.cancel_household_invitation(uuid) FROM authenticated;
REVOKE EXECUTE ON FUNCTION public.convert_to_household(uuid, text) FROM authenticated;
REVOKE EXECUTE ON FUNCTION public.copy_profile_data(uuid, uuid, uuid) FROM authenticated;
REVOKE EXECUTE ON FUNCTION public.join_household(uuid) FROM authenticated;
REVOKE EXECUTE ON FUNCTION public.pair_transfer_transactions(uuid, uuid) FROM authenticated;
REVOKE EXECUTE ON FUNCTION public.search_profiles_by_email(text) FROM authenticated;
REVOKE EXECUTE ON FUNCTION public.sync_spouse_tax_to_user_settings(uuid, date, text, text) FROM authenticated;
REVOKE EXECUTE ON FUNCTION public.unpair_transfer_transactions(uuid) FROM authenticated;
REVOKE EXECUTE ON FUNCTION public.reset_financial_data_for_profile(uuid) FROM authenticated;
REVOKE EXECUTE ON FUNCTION public.get_category_suggestion_by_pattern(text, uuid, double precision) FROM authenticated;
REVOKE EXECUTE ON FUNCTION public.recalculate_account_balance(uuid) FROM authenticated;
REVOKE EXECUTE ON FUNCTION public.calculate_parent_and_children_spending(uuid, date, date) FROM authenticated;
REVOKE EXECUTE ON FUNCTION public.calculate_parent_and_children_spending(uuid, uuid, date, date) FROM authenticated;
REVOKE EXECUTE ON FUNCTION public.calculate_total_child_budget_allocations(uuid, uuid) FROM authenticated;
REVOKE EXECUTE ON FUNCTION public.get_parent_budget(uuid, uuid) FROM authenticated;
REVOKE EXECUTE ON FUNCTION public.validate_child_budget_allocation(uuid, numeric, uuid, uuid) FROM authenticated;
REVOKE EXECUTE ON FUNCTION public.validate_child_budget_allocation(uuid, numeric, text, uuid) FROM authenticated;
REVOKE EXECUTE ON FUNCTION public.get_next_je_number(uuid) FROM authenticated;
REVOKE EXECUTE ON FUNCTION public.get_vault_items(uuid, boolean) FROM authenticated;
REVOKE EXECUTE ON FUNCTION public.get_vault_key(uuid) FROM authenticated;
REVOKE EXECUTE ON FUNCTION public.ensure_vault_key(uuid) FROM authenticated;
REVOKE EXECUTE ON FUNCTION public.encrypt_vault_field(uuid, text) FROM authenticated;
REVOKE EXECUTE ON FUNCTION public.decrypt_vault_field(uuid, text) FROM authenticated;

-- ============================================================================
-- STEP 4: Explicitly GRANT EXECUTE to authenticated on functions that ARE
-- called from the frontend via supabase.rpc() or used in RLS policies.
-- This ensures they remain callable after the blanket revokes above.
-- ============================================================================

-- RLS policy helper functions (required for policy evaluation)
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
