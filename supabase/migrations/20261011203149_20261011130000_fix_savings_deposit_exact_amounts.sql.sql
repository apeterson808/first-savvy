/*
# Fix savings_process_deposit: exact monthly amounts when deposit covers total

## Problem
The original proportional distribution used `v_remaining * (monthly_amount / v_monthly_total)`
even when the deposit was large enough to cover every bucket's full monthly amount.
This produced floating-point imprecision (e.g. $99.9999... instead of $100).

## Fix
When `v_remaining >= v_monthly_total`, each bucket receives its exact monthly_amount
(capped by full_amount for recurring, and by the remaining monthly allowance for the
current period_month). Proportional sharing is only used when `v_remaining < v_monthly_total`.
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
BEGIN
  SELECT * INTO v_config FROM savings_config WHERE profile_id = p_profile_id;
  IF NOT FOUND THEN RETURN; END IF;

  -- Get emergency details
  v_emergency_detail := savings_get_emergency_detail(p_profile_id);
  v_emergency_core := (v_emergency_detail->>'core')::numeric;
  v_total_lent := (v_emergency_detail->>'total_lent')::numeric;

  -- 1. Emergency Fund first: only if core < target (lent amounts do NOT count as below target)
  IF v_emergency_core < v_config.emergency_target THEN
    v_emergency_refill := LEAST(v_remaining, v_config.emergency_target - v_emergency_core);

    INSERT INTO savings_bucket_entries (profile_id, bucket_id, transaction_id, entry_type, amount, period_month)
    VALUES (p_profile_id, NULL, p_transaction_id, 'deposit', v_emergency_refill, p_period_month);

    v_remaining := v_remaining - v_emergency_refill;
  END IF;

  IF v_remaining <= 0 THEN
    PERFORM savings_recalculate_balances(p_profile_id);
    RETURN;
  END IF;

  -- 2. Calculate total monthly amount for all active, non-full buckets that haven't been filled this month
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

  -- Determine if we use exact amounts or proportional sharing
  v_proportional := (v_monthly_total > 0 AND v_remaining < v_monthly_total);

  -- 3. Distribute to buckets
  IF v_monthly_total > 0 THEN
    FOR b IN
      SELECT id, monthly_amount, full_amount, bucket_type, cached_balance
      FROM savings_buckets
      WHERE profile_id = p_profile_id AND is_paused = false
      ORDER BY sort_order
    LOOP
      -- Re-check monthly contribution
      SELECT COALESCE(SUM(CASE WHEN entry_type IN ('deposit','setup') THEN amount ELSE 0 END), 0)
      INTO v_already_contributed
      FROM savings_bucket_entries
      WHERE profile_id = p_profile_id AND bucket_id = b.id AND period_month = p_period_month;

      IF b.bucket_type = 'recurring' THEN
        IF v_already_contributed >= b.monthly_amount THEN CONTINUE; END IF;
        IF b.cached_balance >= b.full_amount THEN CONTINUE; END IF;
      END IF;

      IF v_proportional THEN
        -- Short deposit: proportional share
        v_share := b.monthly_amount / v_monthly_total;
        v_amount_to_bucket := v_remaining * v_share;
      ELSE
        -- Full deposit: exact monthly amount
        v_amount_to_bucket := b.monthly_amount;
      END IF;

      -- Cap at remaining monthly allowance
      v_amount_to_bucket := LEAST(v_amount_to_bucket, b.monthly_amount - v_already_contributed);

      -- For recurring, don't exceed full_amount
      IF b.bucket_type = 'recurring' AND b.cached_balance + v_amount_to_bucket > b.full_amount THEN
        v_amount_to_bucket := b.full_amount - b.cached_balance;
      END IF;

      IF v_amount_to_bucket > 0 THEN
        BEGIN
          INSERT INTO savings_bucket_entries (profile_id, bucket_id, transaction_id, entry_type, amount, period_month)
          VALUES (p_profile_id, b.id, p_transaction_id, 'deposit', v_amount_to_bucket, p_period_month);
          v_remaining := v_remaining - v_amount_to_bucket;
        EXCEPTION WHEN unique_violation THEN
          NULL;
        END;
      END IF;
    END LOOP;
  END IF;

  -- 4. Any remaining goes to Emergency surplus
  IF v_remaining > 0 THEN
    BEGIN
      INSERT INTO savings_bucket_entries (profile_id, bucket_id, transaction_id, entry_type, amount, period_month)
      VALUES (p_profile_id, NULL, p_transaction_id, 'surplus', v_remaining, p_period_month);
    EXCEPTION WHEN unique_violation THEN
      NULL;
    END;
  END IF;

  PERFORM savings_recalculate_balances(p_profile_id);
END;
$$;

REVOKE EXECUTE ON FUNCTION savings_process_deposit(uuid, uuid, numeric, text) FROM anon;
GRANT EXECUTE ON FUNCTION savings_process_deposit(uuid, uuid, numeric, text) TO authenticated;
