/*
# Switch Frontend RPC Functions to SECURITY INVOKER

## Summary
All SECURITY DEFINER functions that are called directly from the frontend via
supabase.rpc() are switched to SECURITY INVOKER. This eliminates the security
advisor findings for "Signed-In Users Can Execute SECURITY DEFINER Function"
because the functions are no longer SECURITY DEFINER.

## Why SECURITY INVOKER is safe here
These functions operate on data the authenticated user already has access to via
RLS policies (which check has_profile_access or similar). Running as the invoker
means RLS policies apply, which is the correct security model.

## What stays SECURITY DEFINER
Five RLS helper functions must remain SECURITY DEFINER because they are called
during RLS policy evaluation — SECURITY INVOKER would cause infinite recursion:
  - has_profile_access
  - is_child_assigned_to_task
  - child_participates_in_trip
  - child_profile_belongs_to_user
  - child_has_trip_award
*/

ALTER FUNCTION public.accept_household_invitation(uuid) SECURITY INVOKER;
ALTER FUNCTION public.activate_template_account(uuid, integer, text, numeric, text, text, date) SECURITY INVOKER;
ALTER FUNCTION public.add_user_expense_category(uuid, text, text, integer, text, text) SECURITY INVOKER;
ALTER FUNCTION public.add_user_income_category(uuid, text, text, integer, text, text) SECURITY INVOKER;
ALTER FUNCTION public.apply_rule_to_transaction(uuid, uuid, boolean) SECURITY INVOKER;
ALTER FUNCTION public.approve_task_completion(uuid, text) SECURITY INVOKER;
ALTER FUNCTION public.auto_match_transfers(uuid, numeric) SECURITY INVOKER;
ALTER FUNCTION public.check_transaction_matches_rule(uuid, uuid) SECURITY INVOKER;
ALTER FUNCTION public.create_accounting_period(uuid, text, date, date) SECURITY INVOKER;
ALTER FUNCTION public.create_journal_entry(uuid, uuid, date, text, text, jsonb, text) SECURITY INVOKER;
ALTER FUNCTION public.create_journal_entry(uuid, uuid, date, text, text, text, jsonb) SECURITY INVOKER;
ALTER FUNCTION public.create_opening_balance_journal_entry(uuid, uuid, uuid, numeric, date, text, text) SECURITY INVOKER;
ALTER FUNCTION public.create_vault_item(jsonb, uuid) SECURITY INVOKER;
ALTER FUNCTION public.decline_household_invitation(uuid) SECURITY INVOKER;
ALTER FUNCTION public.find_matching_rules_for_transaction(uuid, integer) SECURITY INVOKER;
ALTER FUNCTION public.find_transfer_matches(uuid, uuid) SECURITY INVOKER;
ALTER FUNCTION public.find_user_by_email(text) SECURITY INVOKER;
ALTER FUNCTION public.find_user_by_phone(text) SECURITY INVOKER;
ALTER FUNCTION public.get_account_audit_history_paginated(uuid, uuid, integer, integer, date, date) SECURITY INVOKER;
ALTER FUNCTION public.get_account_journal_lines(uuid, uuid, date, date) SECURITY INVOKER;
ALTER FUNCTION public.get_account_journal_lines_paginated(uuid, uuid, integer, integer, date, date) SECURITY INVOKER;
ALTER FUNCTION public.get_household_activity_feed(uuid, integer, integer, text) SECURITY INVOKER;
ALTER FUNCTION public.get_journal_entry_with_lines(uuid) SECURITY INVOKER;
ALTER FUNCTION public.get_multi_account_audit_history_paginated(uuid, uuid[], integer, integer, date, date) SECURITY INVOKER;
ALTER FUNCTION public.get_multi_account_journal_lines_paginated(uuid, uuid[], integer, integer, date, date) SECURITY INVOKER;
ALTER FUNCTION public.get_multi_account_journal_lines_paginated(uuid, uuid[], date, date, integer, integer) SECURITY INVOKER;
ALTER FUNCTION public.get_prospective_spouse_tax_details(uuid) SECURITY INVOKER;
ALTER FUNCTION public.get_reviewer_names(uuid[]) SECURITY INVOKER;
ALTER FUNCTION public.leave_household() SECURITY INVOKER;
ALTER FUNCTION public.lock_accounting_period(uuid) SECURITY INVOKER;
ALTER FUNCTION public.log_household_action(uuid, uuid, text, text, text, uuid, text, jsonb) SECURITY INVOKER;
ALTER FUNCTION public.manual_provision_current_user() SECURITY INVOKER;
ALTER FUNCTION public.redeem_reward(uuid, uuid) SECURITY INVOKER;
ALTER FUNCTION public.reject_task_completion(uuid, text) SECURITY INVOKER;
ALTER FUNCTION public.reset_transactions_to_pending(uuid) SECURITY INVOKER;
ALTER FUNCTION public.revoke_vault_share(uuid) SECURITY INVOKER;
ALTER FUNCTION public.rpc_post_transaction(uuid) SECURITY INVOKER;
ALTER FUNCTION public.seed_chart_of_accounts(uuid) SECURITY INVOKER;
ALTER FUNCTION public.separate_household(uuid) SECURITY INVOKER;
ALTER FUNCTION public.share_vault_item(uuid, uuid, text, timestamp with time zone) SECURITY INVOKER;
ALTER FUNCTION public.undo_posted_transaction(uuid) SECURITY INVOKER;
ALTER FUNCTION public.unlock_accounting_period(uuid) SECURITY INVOKER;
ALTER FUNCTION public.update_account_display_name(uuid, text) SECURITY INVOKER;
ALTER FUNCTION public.update_account_number(uuid, integer) SECURITY INVOKER;
ALTER FUNCTION public.update_journal_entry(uuid, text, public.journal_line_update[], text) SECURITY INVOKER;
ALTER FUNCTION public.update_journal_entry_with_lines(uuid, uuid, text, jsonb) SECURITY INVOKER;
ALTER FUNCTION public.update_journal_entry_with_lines(uuid, uuid, text, text, jsonb) SECURITY INVOKER;
ALTER FUNCTION public.update_vault_item(uuid, jsonb) SECURITY INVOKER;
ALTER FUNCTION public.void_transaction(uuid) SECURITY INVOKER;
