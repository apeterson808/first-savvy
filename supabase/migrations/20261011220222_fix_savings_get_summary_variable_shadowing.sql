-- Fix savings_get_summary: PL/pgSQL variable `b RECORD` shadowed the `b` table alias
-- in the json_agg query, causing "record b is not assigned yet" error.
-- Renamed the alias to `bk` and removed the unused RECORD variable and unused numeric vars.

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
      'id', bk.id,
      'name', bk.name,
      'bucket_type', bk.bucket_type,
      'full_amount', bk.full_amount,
      'monthly_amount', bk.monthly_amount,
      'cadence_months', bk.cadence_months,
      'next_due_date', bk.next_due_date,
      'is_paused', bk.is_paused,
      'sort_order', bk.sort_order,
      'balance', bk.cached_balance,
      'amount_lent', bk.cached_amount_lent,
      'linked_expense_account_id', bk.linked_expense_account_id,
      'target_amount', bk.target_amount,
      'target_date', bk.target_date,
      'stop_at_target', bk.stop_at_target,
      'year_set_aside', COALESCE((
        SELECT SUM(amount) FROM savings_bucket_entries e
        WHERE e.profile_id = p_profile_id AND e.bucket_id = bk.id
        AND e.entry_type IN ('deposit', 'setup', 'move')
        AND e.amount > 0
        AND e.period_month >= to_char(date_trunc('year', now()), 'YYYY-MM')
      ), 0),
      'year_spent', COALESCE((
        SELECT SUM(ABS(amount)) FROM savings_bucket_entries e
        WHERE e.profile_id = p_profile_id AND e.bucket_id = bk.id
        AND e.entry_type IN ('spend', 'move')
        AND e.amount < 0
        AND e.period_month >= to_char(date_trunc('year', now()), 'YYYY-MM')
      ), 0)
    )
    ORDER BY bk.sort_order
  ) INTO v_buckets
  FROM savings_buckets bk
  WHERE bk.profile_id = p_profile_id;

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
