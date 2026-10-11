/*
# Add one-time goal target columns and surplus threshold

1. Modified Tables
- `savings_buckets`: add `target_amount` (numeric, nullable) and `target_date` (date, nullable)
  — used by ongoing-savings buckets to track a one-time savings goal (e.g. "Save $5,000 for a down payment by June 2027").
  Recurring-cost buckets ignore these columns.
- `savings_config`: add `surplus_threshold_pct` (numeric, default 20.0)
  — the percentage of the emergency target above which surplus triggers a nudge to move money into a bucket.
  Defaults to 20% per the product spec.

2. Modified Functions
- `savings_get_summary` updated to include `target_amount` and `target_date` in each bucket object.

3. Security
- No new tables; existing RLS policies on savings_buckets and savings_config remain unchanged.
- Both columns are nullable additive additions — no data loss.
*/

ALTER TABLE savings_buckets
  ADD COLUMN IF NOT EXISTS target_amount numeric,
  ADD COLUMN IF NOT EXISTS target_date date;

ALTER TABLE savings_config
  ADD COLUMN IF NOT EXISTS surplus_threshold_pct numeric NOT NULL DEFAULT 20.0;

-- Update savings_get_summary to include the new columns in the bucket JSON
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
      'target_date', b.target_date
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