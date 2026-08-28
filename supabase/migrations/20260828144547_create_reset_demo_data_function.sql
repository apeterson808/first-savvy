/*
# Create reset_demo_data_for_profile function

## Purpose
Provides a SECURITY DEFINER function that wipes all demo/sample financial data
for a given profile so the user can practice the Plaid demo flow again from scratch.
This bypasses RLS policies that prevent client-side deletion of system accounts
(template_account_number 3000/3200).

## What it deletes/resets
1. All transactions for the profile
2. All journal_entry_lines for the profile
3. All journal_entries for the profile
4. All asset/liability user_chart_of_accounts rows (except system accounts 3000/3200)
5. Resets Opening Balance Equity (template 3000) current_balance and bank_balance to 0

## Security
- SECURITY DEFINER: runs with the function owner's privileges, bypassing RLS
- Validates that the calling user has access to the profile via has_profile_access()
- Only touches data belonging to the specified profile_id
*/

CREATE OR REPLACE FUNCTION reset_demo_data_for_profile(p_profile_id uuid)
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

  -- Reset Opening Balance Equity to zero (can't delete due to RLS, but SECURITY DEFINER bypasses)
  UPDATE user_chart_of_accounts
  SET current_balance = 0, bank_balance = 0
  WHERE profile_id = p_profile_id
    AND class = 'equity'
    AND template_account_number = 3000;

  RETURN jsonb_build_object(
    'deleted_accounts', v_deleted_accounts,
    'deleted_transactions', v_deleted_transactions,
    'deleted_journal_entries', v_deleted_je
  );
END;
$$;

GRANT EXECUTE ON FUNCTION reset_demo_data_for_profile(uuid) TO authenticated;
