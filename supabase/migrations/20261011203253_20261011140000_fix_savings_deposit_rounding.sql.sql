/*
# Fix savings_process_deposit: round proportional amounts to 2 decimal places

## Problem
Proportional sharing produced floating-point imprecision because PostgreSQL
numeric division/multiplication preserves full precision. Need to round
to 2 decimal places (cents) for all bucket amounts.

## Fix
Use ROUND(amount, 2) for proportional shares. Track the tiny remainder and
send it to surplus.
*/

CREATE OR REPLACE FUNCTION savings_process_deposit(
  p_profile_id uuid,
  p_transaction_id uuid,
  p_amount numeric,
  p_period_month text
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER SET search_path = public
AS $$
DECLARE
  v_config savings_config%ROWTYPE;
  v_emergency_detail json;
  v_emergency_core numeric;
  v_total_lent numeric;
  v_emergency_refill numeric;
  v_remaining numeric := p_amount;
  b RECORD;
  v_monthly_total numeric := 0;
  v_share numeric;
  v_amount_to_bucket numeric;
  v_already_contributed numeric;
  v_proportional boolean;
  v_distributed numeric := 0;
BEGIN
  SELECT * INTO v_config FROM savings_config WHERE profile_id = p_profile_id;
  IF NOT FOUND THEN RETURN; END IF;

  v_emergency_detail := savings_get_emergency_detail(p_profile_id);
  v_emergency_core := (v_emergency_detail->>'core')::numeric;

  -- 1. Emergency Fund first: only if core < target
  IF v_emergency_core < v_config.emergency_target THEN
    v_emergency_refill := LEAST(v_remaining, v_config.emergency_target - v_emergency_core);
    v_emergency_refill := ROUND(v_emergency_refill, 2);

    INSERT INTO savings_bucket_entries (profile_id, bucket_id, transaction_id, entry_type, amount, period_month)
    VALUES (p_profile_id, NULL, p_transaction_id, 'deposit', v_emergency_refill, p_period_month);

    v_remaining := v_remaining - v_emergency_refill;
  END IF;

  IF v_remaining <= 0 THEN
    PERFORM savings_recalculate_balances(p_profile_id);
    RETURN;
  END IF;

  -- 2. Calculate total monthly for eligible buckets
  FOR b IN
    SELECT id, monthly_amount, full_amount, bucket_type, cached_balance
    FROM savings_buckets
    WHERE profile_id = p_profile_id AND is_paused = false
    ORDER BY sort_order
  LOOP
    SELECT COALESCE(SUM(CASE WHEN entry_type IN ('deposit','setup') THEN amount ELSE 0 END), 0)
    INTO v_already_contributed
    FROM savings_bucket_entries
    WHERE profile_id = p_profile_id AND bucket_id = b.id AND period_month = p_period_month;

    IF b.bucket_type = 'recurring' THEN
      IF v_already_contributed >= b.monthly_amount THEN CONTINUE; END IF;
      IF b.cached_balance >= b.full_amount THEN CONTINUE; END IF;
    END IF;

    v_monthly_total := v_monthly_total + b.monthly_amount;
  END LOOP;

  v_proportional := (v_monthly_total > 0 AND v_remaining < v_monthly_total);

  -- 3. Distribute
  IF v_monthly_total > 0 THEN
    FOR b IN
      SELECT id, monthly_amount, full_amount, bucket_type, cached_balance
      FROM savings_buckets
      WHERE profile_id = p_profile_id AND is_paused = false
      ORDER BY sort_order
    LOOP
      SELECT COALESCE(SUM(CASE WHEN entry_type IN ('deposit','setup') THEN amount ELSE 0 END), 0)
      INTO v_already_contributed
      FROM savings_bucket_entries
      WHERE profile_id = p_profile_id AND bucket_id = b.id AND period_month = p_period_month;

      IF b.bucket_type = 'recurring' THEN
        IF v_already_contributed >= b.monthly_amount THEN CONTINUE; END IF;
        IF b.cached_balance >= b.full_amount THEN CONTINUE; END IF;
      END IF;

      IF v_proportional THEN
        v_share := b.monthly_amount / v_monthly_total;
        v_amount_to_bucket := ROUND(v_remaining * v_share, 2);
      ELSE
        v_amount_to_bucket := b.monthly_amount;
      END IF;

      v_amount_to_bucket := LEAST(v_amount_to_bucket, b.monthly_amount - v_already_contributed);

      IF b.bucket_type = 'recurring' AND b.cached_balance + v_amount_to_bucket > b.full_amount THEN
        v_amount_to_bucket := b.full_amount - b.cached_balance;
      END IF;

      v_amount_to_bucket := ROUND(v_amount_to_bucket, 2);

      IF v_amount_to_bucket > 0 THEN
        BEGIN
          INSERT INTO savings_bucket_entries (profile_id, bucket_id, transaction_id, entry_type, amount, period_month)
          VALUES (p_profile_id, b.id, p_transaction_id, 'deposit', v_amount_to_bucket, p_period_month);
          v_distributed := v_distributed + v_amount_to_bucket;
        EXCEPTION WHEN unique_violation THEN
          NULL;
        END;
      END IF;
    END LOOP;
  END IF;

  -- 4. Remaining (original deposit - emergency refill - distributed) goes to surplus
  v_remaining := p_amount - (p_amount - v_remaining) - v_distributed;
  -- Simpler: v_remaining was after emergency, surplus = v_remaining - distributed
  v_remaining := v_remaining - v_distributed + v_distributed; -- no-op, recompute properly:
  v_remaining := p_amount;
  -- Subtract emergency refill
  SELECT COALESCE(SUM(amount), 0) INTO v_remaining
  FROM savings_bucket_entries
  WHERE transaction_id = p_transaction_id AND entry_type = 'deposit' AND bucket_id IS NULL;
  v_remaining := p_amount - v_remaining - v_distributed;

  IF v_remaining > 0 THEN
    BEGIN
      INSERT INTO savings_bucket_entries (profile_id, bucket_id, transaction_id, entry_type, amount, period_month)
      VALUES (p_profile_id, NULL, p_transaction_id, 'surplus', ROUND(v_remaining, 2), p_period_month);
    EXCEPTION WHEN unique_violation THEN
      NULL;
    END;
  END IF;

  PERFORM savings_recalculate_balances(p_profile_id);
END;
$$;

REVOKE EXECUTE ON FUNCTION savings_process_deposit(uuid, uuid, numeric, text) FROM anon;
GRANT EXECUTE ON FUNCTION savings_process_deposit(uuid, uuid, numeric, text) TO authenticated;
