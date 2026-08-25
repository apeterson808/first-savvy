
-- Fix recalculate_account_balance to return negative for liabilities
-- (matching the display convention where money owed shows as negative)
-- This makes savvy balance and bank balance use the same sign convention

CREATE OR REPLACE FUNCTION public.recalculate_account_balance(p_account_id uuid)
RETURNS numeric
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  v_balance numeric := 0;
  v_account_class text;
BEGIN
  SELECT LOWER(class) INTO v_account_class
  FROM public.user_chart_of_accounts
  WHERE id = p_account_id;

  IF v_account_class IN ('asset', 'expense') THEN
    SELECT COALESCE(
      SUM(COALESCE(jel.debit_amount, 0) - COALESCE(jel.credit_amount, 0)),
      0
    )
    INTO v_balance
    FROM public.journal_entry_lines jel
    JOIN public.journal_entries je ON je.id = jel.journal_entry_id
    WHERE jel.account_id = p_account_id
    AND je.status IN ('posted', 'locked');
  ELSE
    -- For liabilities and equity: return negative when there's a credit balance
    -- (money owed), matching the display convention
    SELECT COALESCE(
      SUM(COALESCE(jel.credit_amount, 0) - COALESCE(jel.debit_amount, 0)),
      0
    )
    INTO v_balance
    FROM public.journal_entry_lines jel
    JOIN public.journal_entries je ON je.id = jel.journal_entry_id
    WHERE jel.account_id = p_account_id
    AND je.status IN ('posted', 'locked');
    -- Negate so that credit balances (money owed) show as negative
    v_balance := -v_balance;
  END IF;

  RETURN v_balance;
END;
$function$;
