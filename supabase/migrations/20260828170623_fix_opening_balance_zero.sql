/*
# Fix: allow zero opening balance in activate_template_account

## Problem
The `create_opening_balance_journal_entry` function raises an exception
when `p_opening_balance` is zero. This causes account creation to fail
whenever a user enters a $0.00 opening balance (e.g., a new checking
account with no funds yet, or a credit card with $0 balance).

## Fix
Skip the journal entry creation when the opening balance is zero or null.
The account is still created — just without an opening balance entry.

## Security
No RLS or policy changes. Only modifies a SECURITY DEFINER function.
*/

CREATE OR REPLACE FUNCTION public.create_opening_balance_journal_entry(
  p_profile_id uuid,
  p_user_id uuid,
  p_account_id uuid,
  p_opening_balance numeric,
  p_opening_date date,
  p_account_name text,
  p_account_class text
)
RETURNS jsonb
LANGUAGE plpgsql
SET search_path TO 'public'
AS $function$
DECLARE
  v_equity_account_id uuid;
  v_lines jsonb;
  v_result jsonb;
  v_abs_amount numeric;
BEGIN
  -- Skip journal entry for zero or null balances — account is still created
  IF p_opening_balance IS NULL OR p_opening_balance = 0 THEN
    RETURN jsonb_build_object('skipped', true, 'reason', 'zero or null balance');
  END IF;

  SELECT id INTO v_equity_account_id
  FROM user_chart_of_accounts
  WHERE profile_id = p_profile_id
  AND account_number = 3000
  LIMIT 1;

  IF v_equity_account_id IS NULL THEN
    RAISE EXCEPTION 'Opening Balance Equity account (3000) not found for profile %', p_profile_id;
  END IF;

  v_abs_amount := ABS(p_opening_balance);

  IF UPPER(p_account_class) = 'ASSET' THEN
    IF p_opening_balance > 0 THEN
      v_lines := jsonb_build_array(
        jsonb_build_object('account_id', p_account_id, 'debit_amount', v_abs_amount, 'credit_amount', NULL, 'description', 'Opening balance'),
        jsonb_build_object('account_id', v_equity_account_id, 'debit_amount', NULL, 'credit_amount', v_abs_amount, 'description', 'Opening balance equity for ' || p_account_name)
      );
    ELSIF p_opening_balance < 0 THEN
      v_lines := jsonb_build_array(
        jsonb_build_object('account_id', v_equity_account_id, 'debit_amount', v_abs_amount, 'credit_amount', NULL, 'description', 'Opening balance equity for ' || p_account_name),
        jsonb_build_object('account_id', p_account_id, 'debit_amount', NULL, 'credit_amount', v_abs_amount, 'description', 'Opening balance')
      );
    END IF;
  ELSIF UPPER(p_account_class) = 'LIABILITY' THEN
    IF p_opening_balance > 0 THEN
      v_lines := jsonb_build_array(
        jsonb_build_object('account_id', v_equity_account_id, 'debit_amount', v_abs_amount, 'credit_amount', NULL, 'description', 'Opening balance equity for ' || p_account_name),
        jsonb_build_object('account_id', p_account_id, 'debit_amount', NULL, 'credit_amount', v_abs_amount, 'description', 'Opening balance')
      );
    ELSIF p_opening_balance < 0 THEN
      v_lines := jsonb_build_array(
        jsonb_build_object('account_id', p_account_id, 'debit_amount', v_abs_amount, 'credit_amount', NULL, 'description', 'Opening balance'),
        jsonb_build_object('account_id', v_equity_account_id, 'debit_amount', NULL, 'credit_amount', v_abs_amount, 'description', 'Opening balance equity for ' || p_account_name)
      );
    END IF;
  ELSE
    RAISE EXCEPTION 'Account class must be Asset or Liability for opening balance entries';
  END IF;

  v_result := create_journal_entry(
    p_profile_id := p_profile_id,
    p_user_id := p_user_id,
    p_entry_date := p_opening_date,
    p_description := 'Opening balance for ' || p_account_name,
    p_lines := v_lines,
    p_source := 'opening_balance'
  );

  RETURN v_result;
END;
$function$;
