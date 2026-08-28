/*
# Fix opening-balance journal source value

1. Problem
- Creating an account with a non-zero opening balance now reaches the journal
  entry step, but the insert is rejected by `journal_entries.valid_source`.
- The current constraint allows only `manual`, `import`, `system`, and
  `migration`; `opening_balance` is not a valid source value.

2. Changes
- Keep opening-balance entries clearly identified by their existing
  `entry_type = 'opening_balance'`.
- Store them with the valid source value `system`.

3. Data safety
- No tables, columns, rows, or policies are removed or changed.
- This only corrects the source value used for newly created opening-balance
  journal entries.

4. Security
- No RLS, grants, or privilege changes.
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
    ELSE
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
    ELSE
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
    p_entry_type := 'opening_balance',
    p_source := 'system',
    p_lines := v_lines
  );

  RETURN v_result;
END;
$function$;
