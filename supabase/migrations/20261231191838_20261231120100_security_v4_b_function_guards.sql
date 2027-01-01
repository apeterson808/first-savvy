/*
# Function guards: admin NULL fix, ownership checks, demo reset owner/co_owner only

1. admin_update_user_access_level: IS DISTINCT FROM fixes the NULL-bypass.
2. copy_profile_data: owner/co_owner of BOTH profiles, platform admin, or service_role.
3. reset_financial_data_for_profile: owner/co_owner, platform admin, or service_role.
   Body rebuilt against existing tables only: the live function references nine tables
   that no longer exist in any schema (detection_jobs, detection_jobs_archive,
   transaction_processing_state, ai_category_suggestions, ai_contact_suggestions,
   transfer_match_history, cc_payment_match_history, transfer_registry,
   transaction_categorization_memory), so the live function has been broken at runtime.
   Deletion behavior on all existing tables is preserved exactly.
4. reset_demo_data_for_profile: owner/co_owner (or platform admin/service_role); full body retained.
*/

CREATE OR REPLACE FUNCTION public.admin_update_user_access_level(p_target_user_id uuid, p_new_level text)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
BEGIN
  IF public.get_current_user_access_level() IS DISTINCT FROM 'admin' THEN
    RAISE EXCEPTION 'Access denied: admin only';
  END IF;

  IF p_new_level NOT IN ('no_access', 'free', 'subscription', 'admin') THEN
    RAISE EXCEPTION 'Invalid access level: %', p_new_level;
  END IF;

  IF p_target_user_id = auth.uid() AND p_new_level != 'admin' THEN
    RAISE EXCEPTION 'You cannot remove your own admin access';
  END IF;

  INSERT INTO user_access_levels (user_id, access_level, updated_at, updated_by)
  VALUES (p_target_user_id, p_new_level, now(), auth.uid())
  ON CONFLICT (user_id) DO UPDATE
  SET access_level = EXCLUDED.access_level,
      updated_at = now(),
      updated_by = auth.uid();
END;
$function$;

CREATE OR REPLACE FUNCTION public.copy_profile_data(p_source_profile_id uuid, p_target_profile_id uuid, p_target_user_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
BEGIN
  IF NOT (
    auth.role() = 'service_role'
    OR public.get_current_user_access_level() IS NOT DISTINCT FROM 'admin'
    OR (
      EXISTS (SELECT 1 FROM profile_memberships m
              WHERE m.profile_id = p_source_profile_id
                AND m.user_id = auth.uid()
                AND m.role IN ('owner','co_owner'))
      AND EXISTS (SELECT 1 FROM profile_memberships m
              WHERE m.profile_id = p_target_profile_id
                AND m.user_id = auth.uid()
                AND m.role IN ('owner','co_owner'))
    )
  ) THEN
    RAISE EXCEPTION 'Access denied: not an owner of both profiles';
  END IF;

  INSERT INTO user_chart_of_accounts (
    profile_id, account_number, template_account_number, account_type, account_detail,
    display_name, class, current_balance, is_active, is_user_created, is_system_account,
    icon, color, parent_account_id, include_in_cash_balance, owner_tag
  )
  SELECT
    p_target_profile_id, account_number, template_account_number, account_type, account_detail,
    display_name, class, current_balance, is_active, is_user_created, is_system_account,
    icon, color, parent_account_id, include_in_cash_balance, owner_tag
  FROM user_chart_of_accounts
  WHERE profile_id = p_source_profile_id;

  INSERT INTO contacts (
    profile_id, name, email, phone, type, group_name, notes, avatar_url,
    linked_user_id, connection_status, merge_status, family_role,
    account_detection_enabled, account_detection_data
  )
  SELECT
    p_target_profile_id, name, email, phone, type, group_name, notes, avatar_url,
    linked_user_id, connection_status, merge_status, family_role,
    account_detection_enabled, account_detection_data
  FROM contacts
  WHERE profile_id = p_source_profile_id;

  INSERT INTO budgets (
    profile_id, category_account_id, amount, cadence, is_active,
    icon, color, parent_budget_id, rollover_enabled, rollover_balance
  )
  SELECT
    p_target_profile_id, category_account_id, amount, cadence, is_active,
    icon, color, parent_budget_id, rollover_enabled, rollover_balance
  FROM budgets
  WHERE profile_id = p_source_profile_id;

  INSERT INTO transaction_rules (
    profile_id, pattern_field, pattern_value, category_account_id,
    contact_id, transaction_type, is_active, priority
  )
  SELECT
    p_target_profile_id, pattern_field, pattern_value, category_account_id,
    contact_id, transaction_type, is_active, priority
  FROM transaction_rules
  WHERE profile_id = p_source_profile_id;

  INSERT INTO transactions (
    profile_id, user_id, date, description, amount, notes, status, type,
    payment_method, contact_id, original_type, category_account_id,
    bank_account_id, include_in_reports, is_split, original_description,
    contact_manually_set, source, cleared_status, cleared_date,
    is_transfer_pair, last_modified_by_user_id
  )
  SELECT
    p_target_profile_id, p_target_user_id, date, description, amount, notes, status, type,
    payment_method, contact_id, original_type, category_account_id,
    bank_account_id, include_in_reports, is_split, original_description,
    contact_manually_set, source, cleared_status, cleared_date,
    is_transfer_pair, p_target_user_id
  FROM transactions
  WHERE profile_id = p_source_profile_id;

  INSERT INTO calendar_preferences (profile_id, week_start, default_view)
  SELECT p_target_profile_id, week_start, default_view
  FROM calendar_preferences
  WHERE profile_id = p_source_profile_id
  ON CONFLICT DO NOTHING;

  INSERT INTO csv_column_mapping_configs (profile_id, config_name, column_mappings, is_default)
  SELECT p_target_profile_id, config_name, column_mappings, is_default
  FROM csv_column_mapping_configs
  WHERE profile_id = p_source_profile_id;

  INSERT INTO profile_view_preferences (profile_id, preferences)
  SELECT p_target_profile_id, preferences
  FROM profile_view_preferences
  WHERE profile_id = p_source_profile_id
  ON CONFLICT DO NOTHING;
END;
$function$;

CREATE OR REPLACE FUNCTION public.reset_financial_data_for_profile(p_profile_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  v_deleted_count int := 0;
  v_preserved_categories int := 0;
  v_memories int := 0;
  v_rules int := 0;
BEGIN
  IF NOT (
    auth.role() = 'service_role'
    OR public.get_current_user_access_level() IS NOT DISTINCT FROM 'admin'
    OR EXISTS (SELECT 1 FROM profile_memberships m
               WHERE m.profile_id = p_profile_id
                 AND m.user_id = auth.uid()
                 AND m.role IN ('owner','co_owner'))
  ) THEN
    RAISE EXCEPTION 'Access denied: not an owner of this profile';
  END IF;

  IF NOT EXISTS (SELECT 1 FROM profiles WHERE id = p_profile_id) THEN
    RAISE EXCEPTION 'Profile not found';
  END IF;

  PERFORM set_config('app.internal_status_write', 'true', true);

  DELETE FROM transaction_splits
  WHERE transaction_id IN (
    SELECT id FROM transactions WHERE profile_id = p_profile_id
  );
  GET DIAGNOSTICS v_deleted_count = ROW_COUNT;

  DELETE FROM transactions WHERE profile_id = p_profile_id;
  GET DIAGNOSTICS v_deleted_count = ROW_COUNT;

  DELETE FROM journal_entry_lines WHERE profile_id = p_profile_id;
  DELETE FROM journal_entries WHERE profile_id = p_profile_id;
  DELETE FROM journal_entry_counters WHERE profile_id = p_profile_id;
  DELETE FROM accounting_periods WHERE profile_id = p_profile_id;
  DELETE FROM budgets WHERE profile_id = p_profile_id;
  DELETE FROM profile_view_preferences WHERE profile_id = p_profile_id;
  DELETE FROM profile_tabs WHERE profile_id = p_profile_id;
  DELETE FROM profile_memberships WHERE profile_id = p_profile_id;

  -- Delete only financial accounts (asset, liability, equity); preserve categories
  DELETE FROM user_chart_of_accounts
  WHERE profile_id = p_profile_id
  AND class NOT IN ('income', 'expense');

  SELECT COUNT(*) INTO v_preserved_categories
  FROM user_chart_of_accounts
  WHERE profile_id = p_profile_id
  AND class IN ('income', 'expense');

  SELECT COUNT(*) INTO v_memories
  FROM (SELECT 1) WHERE false; -- transaction_categorization_memory removed from this database

  v_memories := 0;

  SELECT COUNT(*) INTO v_rules
  FROM transaction_rules
  WHERE profile_id = p_profile_id;

  RETURN jsonb_build_object(
    'success', true,
    'preserved_categories', v_preserved_categories,
    'preserved_memories', v_memories,
    'preserved_rules', v_rules
  );
EXCEPTION
  WHEN OTHERS THEN
    RAISE NOTICE 'Error during reset: %', SQLERRM;
    RAISE;
END;
$function$;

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
  v_deleted_contacts int := 0;
BEGIN
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'User must be authenticated';
  END IF;

  -- Owner / co_owner only (platform admin or service_role also allowed)
  SELECT EXISTS(
    SELECT 1 FROM profile_memberships
    WHERE profile_id = p_profile_id
      AND user_id = v_user_id
      AND role IN ('owner','co_owner')
  ) INTO v_has_access;

  IF NOT (
    v_has_access
    OR auth.role() = 'service_role'
    OR public.get_current_user_access_level() IS NOT DISTINCT FROM 'admin'
  ) THEN
    RAISE EXCEPTION 'Access denied: only an owner or co-owner can reset demo data';
  END IF;

  PERFORM set_config('app.internal_status_write', 'true', true);

  DELETE FROM transfer_match_suggestions WHERE profile_id = p_profile_id;
  DELETE FROM profile_match_notifications WHERE recipient_profile_id = p_profile_id;

  DELETE FROM transaction_splits
  WHERE transaction_id IN (SELECT id FROM transactions WHERE profile_id = p_profile_id);
  GET DIAGNOSTICS v_deleted_splits = ROW_COUNT;

  DELETE FROM transactions WHERE profile_id = p_profile_id;
  GET DIAGNOSTICS v_deleted_transactions = ROW_COUNT;

  DELETE FROM journal_entry_lines WHERE profile_id = p_profile_id;
  DELETE FROM journal_entries WHERE profile_id = p_profile_id;
  GET DIAGNOSTICS v_deleted_je = ROW_COUNT;

  DELETE FROM journal_entry_counters WHERE profile_id = p_profile_id;

  DELETE FROM budgets WHERE profile_id = p_profile_id;
  GET DIAGNOSTICS v_deleted_budgets = ROW_COUNT;

  DELETE FROM transaction_rules WHERE profile_id = p_profile_id;
  GET DIAGNOSTICS v_deleted_rules = ROW_COUNT;

  DELETE FROM contacts WHERE profile_id = p_profile_id;
  GET DIAGNOSTICS v_deleted_contacts = ROW_COUNT;

  DELETE FROM savings_bucket_entries WHERE profile_id = p_profile_id;
  DELETE FROM savings_buckets WHERE profile_id = p_profile_id;
  DELETE FROM savings_config WHERE profile_id = p_profile_id;

  DELETE FROM user_chart_of_accounts WHERE profile_id = p_profile_id;
  GET DIAGNOSTICS v_deleted_accounts = ROW_COUNT;

  RETURN jsonb_build_object(
    'deleted_accounts', v_deleted_accounts,
    'deleted_transactions', v_deleted_transactions,
    'deleted_journal_entries', v_deleted_je,
    'deleted_budgets', v_deleted_budgets,
    'deleted_splits', v_deleted_splits,
    'deleted_rules', v_deleted_rules,
    'deleted_contacts', v_deleted_contacts
  );
END;
$function$;

REVOKE EXECUTE ON FUNCTION public.admin_update_user_access_level(uuid, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_update_user_access_level(uuid, text) TO authenticated;

REVOKE EXECUTE ON FUNCTION public.copy_profile_data(uuid, uuid, uuid) FROM PUBLIC, anon, authenticated;

REVOKE EXECUTE ON FUNCTION public.reset_financial_data_for_profile(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.reset_financial_data_for_profile(uuid) TO service_role;

REVOKE EXECUTE ON FUNCTION public.reset_demo_data_for_profile(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.reset_demo_data_for_profile(uuid) TO authenticated;
