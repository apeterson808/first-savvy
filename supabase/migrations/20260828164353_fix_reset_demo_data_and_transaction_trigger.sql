/*
# Fix reset demo data function and transaction delete trigger

## Problem
The `reset_demo_data_for_profile` SECURITY DEFINER function was failing because:
1. `prevent_transaction_delete()` trigger unconditionally blocks ALL deletes with no service_role bypass
2. The system account trigger functions check `current_setting('role') = 'service_role'`
   but the SECURITY DEFINER function runs as its owner, not as service_role

## Changes
1. Update `prevent_transaction_delete()` to allow service_role (matching the pattern
   already used by `prevent_system_account_deletes` and `prevent_system_account_updates`)
2. Update `reset_demo_data_for_profile` to `SET LOCAL role = service_role` so the
   trigger functions recognize it as authorized to bypass restrictions
*/

CREATE OR REPLACE FUNCTION public.prevent_transaction_delete()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
BEGIN
  IF current_setting('role') = 'service_role' THEN
    RETURN OLD;
  END IF;

  RAISE EXCEPTION 'Transactions cannot be deleted. Use void_transaction() to void a transaction instead.';
  RETURN NULL;
END;
$function$;

CREATE OR REPLACE FUNCTION public.reset_demo_data_for_profile(p_profile_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user_id uuid := auth.uid();
  v_has_access boolean;
  v_deleted_accounts int := 0;
  v_deleted_transactions int := 0;
  v_deleted_je int := 0;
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

  SET LOCAL role = service_role;

  -- Delete all transactions
  DELETE FROM transactions WHERE profile_id = p_profile_id;
  GET DIAGNOSTICS v_deleted_transactions = ROW_COUNT;

  -- Delete all journal entry lines
  DELETE FROM journal_entry_lines WHERE profile_id = p_profile_id;

  -- Delete all journal entries
  DELETE FROM journal_entries WHERE profile_id = p_profile_id;
  GET DIAGNOSTICS v_deleted_je = ROW_COUNT;

  -- Delete all asset/liability accounts (non-system)
  DELETE FROM user_chart_of_accounts
  WHERE profile_id = p_profile_id
    AND class IN ('asset', 'liability')
    AND template_account_number NOT IN (3000, 3200);
  GET DIAGNOSTICS v_deleted_accounts = ROW_COUNT;

  -- Reset Opening Balance Equity to zero
  UPDATE user_chart_of_accounts
  SET current_balance = 0, bank_balance = 0
  WHERE profile_id = p_profile_id
    AND class = 'equity'
    AND template_account_number = 3000;

  RESET role;

  RETURN jsonb_build_object(
    'deleted_accounts', v_deleted_accounts,
    'deleted_transactions', v_deleted_transactions,
    'deleted_journal_entries', v_deleted_je
  );
END;
$$;

GRANT EXECUTE ON FUNCTION reset_demo_data_for_profile(uuid) TO authenticated;
