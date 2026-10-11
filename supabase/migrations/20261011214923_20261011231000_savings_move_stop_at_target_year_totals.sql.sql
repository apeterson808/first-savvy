/*
# Phase 3 additions: savings_move, stop_at_target, this-year totals

1. Modified Tables
- `savings_buckets`: add `stop_at_target` boolean NOT NULL DEFAULT false
  — when true on an ongoing bucket, contributions stop once balance >= target_amount.

2. New Functions
- `savings_move(p_profile_id, p_from_bucket_id, p_to_bucket_id, p_amount)`:
  Moves money between buckets or between a bucket and Emergency surplus.
  - p_from_bucket_id NULL = Emergency surplus, p_to_bucket_id NULL = Emergency surplus
  - Blocks moving from Emergency core (only surplus can be moved)
  - Blocks moving more than source available balance
  - Writes 'move' entries on both sides (positive on destination, negative on source)
  - Calls savings_recalculate_balances

3. Modified Functions
- `savings_process_deposit`: respects stop_at_target for ongoing buckets
- `savings_get_summary`: includes stop_at_target in bucket JSON, and year_set_aside/year_spent per bucket

4. Security
- No new tables; existing RLS policies remain unchanged.
- All functions are SECURITY DEFINER with search_path = public.
*/

ALTER TABLE savings_buckets
  ADD COLUMN IF NOT EXISTS stop_at_target boolean NOT NULL DEFAULT false;

-- ============================================================
-- savings_move
-- ============================================================
CREATE OR REPLACE FUNCTION public.savings_move(
  p_profile_id uuid,
  p_from_bucket_id uuid,
  p_to_bucket_id uuid,
  p_amount numeric
)
RETURNS json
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
    -- Moving FROM Emergency surplus
    v_emergency_detail := savings_get_emergency_detail(p_profile_id);
    v_surplus := (v_emergency_detail->>'surplus')::numeric;
    v_from_name := 'Emergency Fund';
    v_source_available := v_surplus;
  ELSE
    -- Moving FROM a bucket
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

-- ============================================================
-- savings_process_deposit (updated for stop_at_target)
-- ============================================================
CREATE OR REPLACE FUNCTION public.savings_process_deposit(
  p_profile_id uuid,
  p_transaction_id uuid,
  p_amount numeric,
  p_period_month text
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  v_config savings_config%ROWTYPE;
  v_emergency_detail json;
  v_emergency_core numeric;
  v_emergency_refill numeric;
  v_remaining numeric := p_amount;
  b RECORD;
  v_monthly_total numeric := 0;
  v_share numeric;
  v_amount_to_bucket numeric;
  v_already_contributed numeric;
  v_proportional boolean;
  v_distributed numeric := 0;
  v_target numeric;
  v_needed numeric;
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
    SELECT id, monthly_amount, full_amount, bucket_type, cached_balance, target_amount, stop_at_target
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
    ELSIF b.bucket_type = 'ongoing' AND b.stop_at_target = true AND b.target_amount IS NOT NULL THEN
      -- Stop contributions when target reached
      IF b.cached_balance >= b.target_amount THEN CONTINUE; END IF;
    END IF;

    v_monthly_total := v_monthly_total + b.monthly_amount;
  END LOOP;

  v_proportional := (v_monthly_total > 0 AND v_remaining < v_monthly_total);

  -- 3. Distribute
  IF v_monthly_total > 0 THEN
    FOR b IN
      SELECT id, monthly_amount, full_amount, bucket_type, cached_balance, target_amount, stop_at_target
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
      ELSIF b.bucket_type = 'ongoing' AND b.stop_at_target = true AND b.target_amount IS NOT NULL THEN
        IF b.cached_balance >= b.target_amount THEN CONTINUE; END IF;
      END IF;

      IF v_proportional THEN
        v_share := b.monthly_amount / v_monthly_total;
        v_amount_to_bucket := ROUND(v_remaining * v_share, 2);
      ELSE
        v_amount_to_bucket := b.monthly_amount;
      END IF;

      v_amount_to_bucket := LEAST(v_amount_to_bucket, b.monthly_amount - v_already_contributed);

      -- Cap at full_amount for recurring
      IF b.bucket_type = 'recurring' AND b.cached_balance + v_amount_to_bucket > b.full_amount THEN
        v_amount_to_bucket := b.full_amount - b.cached_balance;
      END IF;

      -- Cap at target_amount for ongoing with stop_at_target
      IF b.bucket_type = 'ongoing' AND b.stop_at_target = true AND b.target_amount IS NOT NULL THEN
        v_needed := b.target_amount - b.cached_balance;
        IF v_amount_to_bucket > v_needed THEN
          v_amount_to_bucket := v_needed;
        END IF;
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

  -- 4. Remaining goes to surplus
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
$function$;

-- ============================================================
-- savings_get_summary (updated with stop_at_target + this-year totals)
-- ============================================================
CREATE OR REPLACE FUNCTION public.savings_get_summary(p_profile_id uuid)
RETURNS json
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  v_config savings_config%ROWTYPE;
  v_emergency_detail json;
  v_buckets json;
  v_total_saved numeric;
  v_monthly_setaside numeric;
  v_to_reimburse numeric;
  v_year_set_aside numeric;
  v_year_spent numeric;
  b RECORD;
BEGIN
  SELECT * INTO v_config FROM savings_config WHERE profile_id = p_profile_id;
  IF NOT FOUND THEN
    RETURN json_build_object('configured', false);
  END IF;

  v_emergency_detail := savings_get_emergency_detail(p_profile_id);
  v_to_reimburse := savings_get_to_reimburse(p_profile_id);

  -- Build buckets array with this-year totals
  SELECT json_agg(
    json_build_object(
      'id', b.id,
      'name', b.name,
      'bucket_type', b.bucket_type,
      'full_amount', b.full_amount,
      'monthly_amount', b.monthly_amount,
      'cadence_months', b.cadence_months,
      'next_due_date', b.next_due_date,
      'is_paused', b.is_paused,
      'sort_order', b.sort_order,
      'balance', b.cached_balance,
      'amount_lent', b.cached_amount_lent,
      'linked_expense_account_id', b.linked_expense_account_id,
      'target_amount', b.target_amount,
      'target_date', b.target_date,
      'stop_at_target', b.stop_at_target,
      'year_set_aside', COALESCE((
        SELECT SUM(amount) FROM savings_bucket_entries e
        WHERE e.profile_id = p_profile_id AND e.bucket_id = b.id
        AND e.entry_type IN ('deposit', 'setup', 'move')
        AND e.amount > 0
        AND e.period_month >= to_char(date_trunc('year', now()), 'YYYY-MM')
      ), 0),
      'year_spent', COALESCE((
        SELECT SUM(ABS(amount)) FROM savings_bucket_entries e
        WHERE e.profile_id = p_profile_id AND e.bucket_id = b.id
        AND e.entry_type IN ('spend', 'move')
        AND e.amount < 0
        AND e.period_month >= to_char(date_trunc('year', now()), 'YYYY-MM')
      ), 0)
    )
    ORDER BY b.sort_order
  ) INTO v_buckets
  FROM savings_buckets b
  WHERE b.profile_id = p_profile_id;

  -- Total saved = emergency core + surplus + all bucket balances + to_reimburse
  SELECT COALESCE(SUM(cached_balance), 0) INTO v_total_saved
  FROM savings_buckets WHERE profile_id = p_profile_id;
  v_total_saved := v_total_saved + (v_emergency_detail->>'core')::numeric + (v_emergency_detail->>'surplus')::numeric + v_to_reimburse;

  SELECT COALESCE(SUM(monthly_amount), 0) INTO v_monthly_setaside
  FROM savings_buckets
  WHERE profile_id = p_profile_id AND is_paused = false;

  IF (v_emergency_detail->>'core')::numeric < v_config.emergency_target THEN
    v_monthly_setaside := v_monthly_setaside + (v_config.emergency_target - (v_emergency_detail->>'core')::numeric);
  END IF;

  RETURN json_build_object(
    'configured', true,
    'savings_account_id', v_config.savings_account_id,
    'emergency_target', v_config.emergency_target,
    'surplus_threshold_pct', v_config.surplus_threshold_pct,
    'emergency', v_emergency_detail,
    'buckets', COALESCE(v_buckets, '[]'::json),
    'total_saved', v_total_saved,
    'to_reimburse', v_to_reimburse,
    'monthly_setaside', v_monthly_setaside
  );
END;
$function$;