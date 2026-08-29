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
  v_deleted_transfers int := 0;
  v_deleted_rules int := 0;
  v_deleted_memories int := 0;
  v_deleted_contacts int := 0;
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

  -- Delete AI suggestions
  DELETE FROM ai_category_suggestions
  WHERE transaction_id IN (SELECT id FROM transactions WHERE profile_id = p_profile_id);

  DELETE FROM ai_contact_suggestions
  WHERE transaction_id IN (SELECT id FROM transactions WHERE profile_id = p_profile_id);

  -- Delete match history
  DELETE FROM transfer_match_history WHERE profile_id = p_profile_id;
  DELETE FROM cc_payment_match_history WHERE profile_id = p_profile_id;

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

  -- Delete transfer registry
  DELETE FROM transfer_registry WHERE profile_id = p_profile_id;
  GET DIAGNOSTICS v_deleted_transfers = ROW_COUNT;

  -- Delete all budgets
  DELETE FROM budgets WHERE profile_id = p_profile_id;
  GET DIAGNOSTICS v_deleted_budgets = ROW_COUNT;

  -- Delete transaction rules
  DELETE FROM transaction_rules WHERE profile_id = p_profile_id;
  GET DIAGNOSTICS v_deleted_rules = ROW_COUNT;

  -- Delete categorization memory
  DELETE FROM transaction_categorization_memory WHERE profile_id = p_profile_id;
  GET DIAGNOSTICS v_deleted_memories = ROW_COUNT;

  -- Delete contacts
  DELETE FROM contacts WHERE profile_id = p_profile_id;
  GET DIAGNOSTICS v_deleted_contacts = ROW_COUNT;

  -- Delete ALL user chart of accounts (asset, liability, equity, income, expense)
  DELETE FROM user_chart_of_accounts WHERE profile_id = p_profile_id;
  GET DIAGNOSTICS v_deleted_accounts = ROW_COUNT;

  RETURN jsonb_build_object(
    'deleted_accounts', v_deleted_accounts,
    'deleted_transactions', v_deleted_transactions,
    'deleted_journal_entries', v_deleted_je,
    'deleted_budgets', v_deleted_budgets,
    'deleted_splits', v_deleted_splits,
    'deleted_transfers', v_deleted_transfers,
    'deleted_rules', v_deleted_rules,
    'deleted_memories', v_deleted_memories,
    'deleted_contacts', v_deleted_contacts
  );
END;
$function$;
