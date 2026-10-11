/*
# Savings Setup: Read Balance Server-Side + Delete Bucket Function

## Changes

### 1. Modified `savings_setup` -- reads savings account balance from the database
- The function now reads `current_balance` from `user_chart_of_accounts` for the given `p_savings_account_id` instead of receiving it as a parameter from the browser.
- The `p_existing_balance` parameter is kept for backward compatibility but is no longer used. The balance is always read server-side.
- This prevents the browser from ever writing balance values directly.

### 2. New function `savings_delete_bucket` -- handles safe bucket deletion
- If the bucket has a positive `cached_balance`, the balance must be moved before deletion:
  - `p_move_to = 'emergency'`: writes a `surplus` entry (bucket_id NULL) for the balance amount, then deletes the bucket.
  - `p_move_to = 'bucket'`: writes a `deposit` entry on the target bucket (p_target_bucket_id) for the balance amount, then deletes the source bucket.
- If the bucket has a negative `cached_balance` (borrowed from Emergency), deletion is refused. The function raises an exception telling the user to repay before deleting.
- If the bucket has zero balance, it is deleted directly.
- After deletion, `savings_recalculate_balances` is called to keep cached values in sync.
- All operations are wrapped in a single function call for atomicity.

### 3. New function `savings_get_transfer_status` -- checks if this month's set-aside has been transferred
- Looks at deposit-type entries (entry_type = 'deposit') for the current month.
- Returns json with: `total_deposited`, `monthly_setaside`, `status` ('none' | 'partial' | 'complete'), and `last_transfer_date`.
- Used by the Beyond Monthly header to show "Transferred $X of $Y", "Transferred [date]", or "Not yet".
*/

-- ============================================================
-- 1. Modify savings_setup to read balance from the database
-- ============================================================
CREATE OR REPLACE FUNCTION public.savings_setup(p_profile_id uuid, p_savings_account_id uuid, p_emergency_target numeric, p_existing_balance numeric DEFAULT 0)
RETURNS json
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  v_config savings_config%ROWTYPE;
  v_emergency_amount numeric;
  v_surplus_amount numeric;
  v_month text := to_char(now(), 'YYYY-MM');
  v_actual_balance numeric;
BEGIN
  -- Read the actual balance from the database, never trust the browser value
  SELECT COALESCE(current_balance, 0) INTO v_actual_balance
  FROM user_chart_of_accounts
  WHERE id = p_savings_account_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Savings account not found';
  END IF;

  -- Use the server-read balance, ignore p_existing_balance
  -- Upsert config
  INSERT INTO savings_config (profile_id, savings_account_id, emergency_target)
  VALUES (p_profile_id, p_savings_account_id, p_emergency_target)
  ON CONFLICT (profile_id)
  DO UPDATE SET savings_account_id = p_savings_account_id, emergency_target = p_emergency_target, updated_at = now()
  RETURNING * INTO v_config;

  -- Remove old setup entries if re-running setup
  DELETE FROM savings_bucket_entries
  WHERE profile_id = p_profile_id AND entry_type = 'setup';

  -- Distribute actual balance
  IF v_actual_balance <= p_emergency_target THEN
    v_emergency_amount := v_actual_balance;
    v_surplus_amount := 0;
  ELSE
    v_emergency_amount := p_emergency_target;
    v_surplus_amount := v_actual_balance - p_emergency_target;
  END IF;

  -- Emergency setup entry (bucket_id = NULL)
  IF v_emergency_amount > 0 THEN
    INSERT INTO savings_bucket_entries (profile_id, bucket_id, entry_type, amount, period_month)
    VALUES (p_profile_id, NULL, 'setup', v_emergency_amount, v_month);
  END IF;

  -- Surplus setup entry
  IF v_surplus_amount > 0 THEN
    INSERT INTO savings_bucket_entries (profile_id, bucket_id, entry_type, amount, period_month)
    VALUES (p_profile_id, NULL, 'surplus', v_surplus_amount, v_month);
  END IF;

  PERFORM savings_recalculate_balances(p_profile_id);

  RETURN json_build_object(
    'emergency', v_emergency_amount,
    'surplus', v_surplus_amount,
    'actual_balance', v_actual_balance,
    'config_id', v_config.id
  );
END;
$function$;

-- ============================================================
-- 2. savings_delete_bucket -- safe deletion with balance handling
-- ============================================================
CREATE OR REPLACE FUNCTION public.savings_delete_bucket(p_profile_id uuid, p_bucket_id uuid, p_move_to text DEFAULT 'emergency', p_target_bucket_id uuid DEFAULT NULL)
RETURNS json
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  v_bucket savings_buckets%ROWTYPE;
  v_month text := to_char(now(), 'YYYY-MM');
BEGIN
  SELECT * INTO v_bucket FROM savings_buckets WHERE id = p_bucket_id AND profile_id = p_profile_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Bucket not found';
  END IF;

  -- Cannot delete a bucket with negative balance (borrowed from Emergency)
  IF v_bucket.cached_balance < 0 THEN
    RAISE EXCEPTION 'REPAY_BEFORE_DELETE';
  END IF;

  -- If positive balance, move it first
  IF v_bucket.cached_balance > 0 THEN
    IF p_move_to = 'emergency' THEN
      -- Move balance to Emergency surplus
      INSERT INTO savings_bucket_entries (profile_id, bucket_id, entry_type, amount, period_month)
      VALUES (p_profile_id, NULL, 'surplus', v_bucket.cached_balance, v_month);
    ELSIF p_move_to = 'bucket' AND p_target_bucket_id IS NOT NULL THEN
      -- Move balance to another bucket as a deposit
      INSERT INTO savings_bucket_entries (profile_id, bucket_id, entry_type, amount, period_month)
      VALUES (p_profile_id, p_target_bucket_id, 'deposit', v_bucket.cached_balance, v_month);
    ELSE
      RAISE EXCEPTION 'Invalid move target for bucket balance';
    END IF;
  END IF;

  -- Null out any entries referencing this bucket (FK is SET NULL)
  -- Then delete the bucket
  DELETE FROM savings_buckets WHERE id = p_bucket_id AND profile_id = p_profile_id;

  PERFORM savings_recalculate_balances(p_profile_id);

  RETURN json_build_object('success', true, 'moved_balance', v_bucket.cached_balance, 'moved_to', p_move_to);
END;
$function$;

-- ============================================================
-- 3. savings_get_transfer_status -- check this month's transfer progress
-- ============================================================
CREATE OR REPLACE FUNCTION public.savings_get_transfer_status(p_profile_id uuid)
RETURNS json
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  v_total_deposited numeric;
  v_monthly_setaside numeric;
  v_last_transfer date;
  v_month text := to_char(now(), 'YYYY-MM');
  v_config savings_config%ROWTYPE;
  v_status text;
BEGIN
  SELECT * INTO v_config FROM savings_config WHERE profile_id = p_profile_id;

  IF NOT FOUND THEN
    RETURN json_build_object('configured', false);
  END IF;

  -- Total deposited this month (deposit entries for emergency bucket_id NULL)
  SELECT COALESCE(SUM(amount), 0) INTO v_total_deposited
  FROM savings_bucket_entries
  WHERE profile_id = p_profile_id
  AND entry_type = 'deposit'
  AND period_month = v_month;

  -- Monthly set-aside total
  SELECT COALESCE(SUM(monthly_amount), 0) INTO v_monthly_setaside
  FROM savings_buckets
  WHERE profile_id = p_profile_id AND is_paused = false;

  -- Add emergency shortfall to set-aside
  IF (SELECT COALESCE(SUM(amount), 0) FROM savings_bucket_entries WHERE profile_id = p_profile_id AND bucket_id IS NULL AND entry_type IN ('setup', 'deposit', 'repay')) < v_config.emergency_target THEN
    v_monthly_setaside := v_monthly_setaside + (v_config.emergency_target - (SELECT COALESCE(SUM(amount), 0) FROM savings_bucket_entries WHERE profile_id = p_profile_id AND bucket_id IS NULL AND entry_type IN ('setup', 'deposit', 'repay')));
  END IF;

  -- Last transfer date from config
  v_last_transfer := v_config.last_transfer_date;

  -- Determine status
  IF v_total_deposited >= v_monthly_setaside AND v_monthly_setaside > 0 THEN
    v_status := 'complete';
  ELSIF v_total_deposited > 0 THEN
    v_status := 'partial';
  ELSE
    v_status := 'none';
  END IF;

  RETURN json_build_object(
    'configured', true,
    'total_deposited', v_total_deposited,
    'monthly_setaside', v_monthly_setaside,
    'status', v_status,
    'last_transfer_date', v_last_transfer
  );
END;
$function$;
