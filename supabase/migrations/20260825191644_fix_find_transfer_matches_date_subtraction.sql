-- Fix find_transfer_matches: date subtraction returns integer (days), not interval
-- EXTRACT(EPOCH FROM integer) is invalid; use the integer directly as days

CREATE OR REPLACE FUNCTION public.find_transfer_matches(p_transaction_id uuid, p_profile_id uuid)
RETURNS TABLE(match_transaction_id uuid, confidence_score numeric, match_reasons jsonb)
LANGUAGE plpgsql
SET search_path TO 'public'
AS $function$
DECLARE
  v_transaction record;
  v_target_amount numeric;
  v_date_diff integer;
BEGIN
  SELECT * INTO v_transaction
  FROM transactions
  WHERE id = p_transaction_id AND profile_id = p_profile_id AND type = 'transfer' AND status = 'pending';

  IF NOT FOUND THEN
    RETURN;
  END IF;

  IF v_transaction.paired_transfer_id IS NOT NULL THEN
    RETURN;
  END IF;

  v_target_amount := v_transaction.amount * -1;

  RETURN QUERY
  SELECT
    t.id as match_transaction_id,
    (
      100 -
      (ABS(t.date - v_transaction.date) * 2) -
      (CASE
        WHEN LOWER(t.description) = LOWER(v_transaction.description) THEN 0
        ELSE 5
      END)
    )::numeric as confidence_score,
    jsonb_build_array(
      jsonb_build_object('reason', 'opposite_amount', 'value', t.amount),
      jsonb_build_object('reason', 'date_difference_days', 'value', ABS(t.date - v_transaction.date)),
      jsonb_build_object('reason', 'different_accounts', 'value', true)
    ) as match_reasons
  FROM transactions t
  WHERE t.profile_id = p_profile_id
    AND t.id != p_transaction_id
    AND t.type = 'transfer'
    AND t.status = 'pending'
    AND t.bank_account_id != v_transaction.bank_account_id
    AND t.amount = v_target_amount
    AND t.paired_transfer_id IS NULL
    AND ABS(t.date - v_transaction.date) <= 7
  ORDER BY confidence_score DESC
  LIMIT 10;
END;
$function$;