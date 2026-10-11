-- Fix savings_move: remove repay/reimbursed entries.
-- A move between buckets only writes 2 entries: negative on source, positive on destination.
-- Lent drops automatically (GREATEST(0, -balance)), Emergency Available rises with it.
-- No changes to Emergency core or to_reimburse.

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

  -- Determine destination name
  IF p_to_bucket_id IS NULL THEN
    v_to_name := 'Emergency Fund';
  ELSE
    SELECT name INTO v_to_name
    FROM savings_buckets WHERE id = p_to_bucket_id AND profile_id = p_profile_id;

    IF NOT FOUND THEN
      RAISE EXCEPTION 'Destination bucket not found';
    END IF;
  END IF;

  -- Write negative entry on source
  INSERT INTO savings_bucket_entries (profile_id, bucket_id, entry_type, amount, period_month)
  VALUES (p_profile_id, p_from_bucket_id, 'move', -ROUND(p_amount, 2), to_char(now(), 'YYYY-MM'));

  -- Write positive entry on destination
  INSERT INTO savings_bucket_entries (profile_id, bucket_id, entry_type, amount, period_month)
  VALUES (p_profile_id, p_to_bucket_id, 'move', ROUND(p_amount, 2), to_char(now(), 'YYYY-MM'));

  PERFORM savings_recalculate_balances(p_profile_id);

  RETURN json_build_object(
    'success', true,
    'from_name', v_from_name,
    'to_name', v_to_name,
    'amount', ROUND(p_amount, 2)
  );
END;
$function$;
