-- Fix savings_move: when moving INTO a bucket with a negative (borrowed) balance,
-- write the FULL amount to the destination bucket (so its balance goes positive),
-- and convert the borrowed portion: write a 'repay' entry (+) on Emergency to increase core,
-- and a 'reimbursed' entry (-) on Emergency to reduce to_reimburse.
-- This converts debt into core while keeping total entries balanced at 0.

CREATE OR REPLACE FUNCTION public.savings_move(
  p_profile_id uuid,
  p_from_bucket_id uuid,
  p_to_bucket_id uuid,
  p_amount numeric
) RETURNS json
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  v_emergency_detail json;
  v_surplus numeric;
  v_from_balance numeric;
  v_from_name text;
  v_to_name text;
  v_source_available numeric;
  v_to_lent numeric;
  v_repay_portion numeric;
BEGIN
  IF p_from_bucket_id IS NOT NULL AND p_from_bucket_id = p_to_bucket_id THEN
    RAISE EXCEPTION 'Source and destination must be different';
  END IF;

  IF p_amount <= 0 THEN
    RAISE EXCEPTION 'Amount must be positive';
  END IF;

  -- Determine source available balance
  IF p_from_bucket_id IS NULL THEN
    v_emergency_detail := savings_get_emergency_detail(p_profile_id);
    v_surplus := (v_emergency_detail->>'surplus')::numeric;
    v_from_name := 'Emergency Fund';
    v_source_available := v_surplus;
  ELSE
    SELECT cached_balance, name INTO v_from_balance, v_from_name
    FROM savings_buckets WHERE id = p_from_bucket_id AND profile_id = p_profile_id;

    IF NOT FOUND THEN
      RAISE EXCEPTION 'Source bucket not found';
    END IF;

    v_source_available := v_from_balance;
  END IF;

  IF p_amount > v_source_available THEN
    RAISE EXCEPTION 'INSUFFICIENT_BALANCE';
  END IF;

  -- Determine destination name and check for borrowed balance
  IF p_to_bucket_id IS NULL THEN
    v_to_name := 'Emergency Fund';
    v_to_lent := 0;
  ELSE
    SELECT name, cached_amount_lent INTO v_to_name, v_to_lent
    FROM savings_buckets WHERE id = p_to_bucket_id AND profile_id = p_profile_id;

    IF NOT FOUND THEN
      RAISE EXCEPTION 'Destination bucket not found';
    END IF;
  END IF;

  -- Write negative entry on source (always the full amount)
  INSERT INTO savings_bucket_entries (profile_id, bucket_id, entry_type, amount, period_month)
  VALUES (p_profile_id, p_from_bucket_id, 'move', -ROUND(p_amount, 2), to_char(now(), 'YYYY-MM'));

  -- Write positive entry on destination (the FULL amount)
  INSERT INTO savings_bucket_entries (profile_id, bucket_id, entry_type, amount, period_month)
  VALUES (p_profile_id, p_to_bucket_id, 'move', ROUND(p_amount, 2), to_char(now(), 'YYYY-MM'));

  -- If destination bucket has a borrowed balance, convert debt to Emergency core
  IF v_to_lent > 0 THEN
    v_repay_portion := LEAST(ROUND(p_amount, 2), v_to_lent);

    -- Increase Emergency core (repay entry)
    INSERT INTO savings_bucket_entries (profile_id, bucket_id, entry_type, amount, period_month)
    VALUES (p_profile_id, NULL, 'repay', v_repay_portion, to_char(now(), 'YYYY-MM'));

    -- Reduce to_reimburse (reimbursed entry cancels the owed amount)
    INSERT INTO savings_bucket_entries (profile_id, bucket_id, entry_type, amount, period_month)
    VALUES (p_profile_id, NULL, 'reimbursed', -v_repay_portion, to_char(now(), 'YYYY-MM'));
  END IF;

  PERFORM savings_recalculate_balances(p_profile_id);

  RETURN json_build_object(
    'success', true,
    'from_name', v_from_name,
    'to_name', v_to_name,
    'amount', ROUND(p_amount, 2),
    'repay_amount', COALESCE(v_repay_portion, 0)
  );
END;
$function$;
