
-- Fix recalculate_account_balance: only negate for liabilities, not equity
-- Equity accounts should show positive (owner's stake), liabilities negative (owed)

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
    -- Assets/expenses: debits increase, credits decrease
    SELECT COALESCE(
      SUM(COALESCE(jel.debit_amount, 0) - COALESCE(jel.credit_amount, 0)),
      0
    )
    INTO v_balance
    FROM public.journal_entry_lines jel
    JOIN public.journal_entries je ON je.id = jel.journal_entry_id
    WHERE jel.account_id = p_account_id
    AND je.status IN ('posted', 'locked');
  ELSIF v_account_class = 'liability' THEN
    -- Liabilities: credits increase (money owed), debits decrease (payments)
    -- Return negative to match display convention (negative = owed)
    SELECT COALESCE(
      SUM(COALESCE(jel.credit_amount, 0) - COALESCE(jel.debit_amount, 0)),
      0
    )
    INTO v_balance
    FROM public.journal_entry_lines jel
    JOIN public.journal_entries je ON je.id = jel.journal_entry_id
    WHERE jel.account_id = p_account_id
    AND je.status IN ('posted', 'locked');
    v_balance := -v_balance;
  ELSE
    -- Equity and income: credits increase, debits decrease (standard, positive)
    SELECT COALESCE(
      SUM(COALESCE(jel.credit_amount, 0) - COALESCE(jel.debit_amount, 0)),
      0
    )
    INTO v_balance
    FROM public.journal_entry_lines jel
    JOIN public.journal_entries je ON je.id = jel.journal_entry_id
    WHERE jel.account_id = p_account_id
    AND je.status IN ('posted', 'locked');
  END IF;

  RETURN v_balance;
END;
$function$;
