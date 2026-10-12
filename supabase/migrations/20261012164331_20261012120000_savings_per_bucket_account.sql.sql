/*
# Per-Bucket Savings Account Support

## Purpose
Allows each savings bucket to optionally track against its own dedicated
savings account instead of always using the profile-level default savings
account from savings_config. This means a user can have a Vacation Fund
pulling from one savings account while their Emergency Fund uses a different
one, all within the same profile.

## Changes

### 1. New column on savings_buckets
- `savings_account_id` (uuid, nullable, FK user_chart_of_accounts) — when NULL,
  the bucket uses the default savings account from savings_config (existing
  behavior). When set, deposits into this specific account fund this bucket.

### 2. Updated column-level security
- The new `savings_account_id` column is added to the client-writable UPDATE
  grant on savings_buckets (alongside name, monthly_amount, etc.).

### 3. Updated savings_process_transaction
- When a deposit hits a savings account, the function now checks whether any
  buckets are assigned to that specific account. If so, only those buckets
  receive deposits. The default savings account still handles Emergency Fund
  and all unassigned buckets as before.
- A deposit into a bucket-specific account does NOT trigger Emergency Fund
  distribution or surplus splitting — it goes entirely to that bucket.

### 4. Updated savings_get_summary
- Now includes `savings_account_id` for each bucket in the JSON output so
  the frontend can display which account each bucket uses.

### 5. New function: savings_set_bucket_account
- Lets a user assign or reassign a savings account to a bucket.
- Validates that the chosen account is an active asset account belonging to
  the user's profile.
- Passing NULL clears the per-bucket assignment, reverting to the default.

## Notes
1. Emergency Fund always uses the default savings account from savings_config.
2. Existing buckets have savings_account_id = NULL, preserving current behavior.
3. No data is lost or migrated — the column is nullable and defaults to NULL.
*/

-- ============================================================
-- 1. Add savings_account_id column to savings_buckets
-- ============================================================

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'savings_buckets' AND column_name = 'savings_account_id'
  ) THEN
    ALTER TABLE savings_buckets
      ADD COLUMN savings_account_id uuid REFERENCES user_chart_of_accounts(id) ON DELETE SET NULL;
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS idx_savings_buckets_savings_account
  ON savings_buckets(savings_account_id);

-- ============================================================
-- 2. Update column-level security: add savings_account_id to writable columns
-- ============================================================

REVOKE UPDATE ON savings_buckets FROM authenticated;
GRANT UPDATE (
  linked_expense_account_id, name, bucket_type, full_amount, monthly_amount,
  cadence_months, next_due_date, is_paused, sort_order,
  target_amount, stop_at_target, savings_account_id
) ON savings_buckets TO authenticated;

-- ============================================================
-- 3. Updated savings_process_transaction
-- Handles per-bucket savings accounts: a deposit into a bucket-specific
-- account only funds that bucket; a deposit into the default account
-- handles Emergency + unassigned buckets as before.
-- ============================================================

CREATE OR REPLACE FUNCTION public.savings_process_transaction(p_transaction_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  t RECORD;
  v_config savings_config%ROWTYPE;
  v_bucket savings_buckets%ROWTYPE;
  v_period_month text;
  v_existing_count integer;
  v_bucket_for_account savings_buckets%ROWTYPE;
BEGIN
  SELECT * INTO t FROM transactions WHERE id = p_transaction_id;
  IF NOT FOUND THEN RETURN; END IF;

  IF t.status != 'posted' THEN
    PERFORM savings_reverse_transaction(p_transaction_id);
    RETURN;
  END IF;

  SELECT * INTO v_config FROM savings_config WHERE profile_id = t.profile_id;
  IF NOT FOUND THEN RETURN; END IF;

  IF v_config.savings_account_id IS NULL THEN RETURN; END IF;

  v_period_month := to_char(COALESCE(t.user_date, t.date), 'YYYY-MM');

  -- CASE 1: Deposit INTO the default savings account
  -- Distributes to Emergency first, then all buckets without a per-bucket account, then surplus
  IF t.category_account_id = v_config.savings_account_id AND t.type = 'income' THEN
    SELECT COUNT(*) INTO v_existing_count
    FROM savings_bucket_entries
    WHERE transaction_id = p_transaction_id AND entry_type = 'deposit';

    IF v_existing_count = 0 THEN
      PERFORM savings_reverse_transaction(p_transaction_id);
      -- Only distribute to buckets that use the default account (savings_account_id IS NULL)
      PERFORM savings_process_deposit_default(t.profile_id, p_transaction_id, t.amount, v_period_month);
    END IF;
    RETURN;
  END IF;

  -- CASE 1b: Deposit INTO a bucket-specific savings account
  -- Find a bucket whose savings_account_id matches this account
  SELECT * INTO v_bucket_for_account
  FROM savings_buckets
  WHERE profile_id = t.profile_id
  AND savings_account_id = t.category_account_id
  LIMIT 1;

  IF FOUND AND t.type = 'income' THEN
    SELECT COUNT(*) INTO v_existing_count
    FROM savings_bucket_entries
    WHERE transaction_id = p_transaction_id AND entry_type = 'deposit';

    IF v_existing_count = 0 THEN
      PERFORM savings_reverse_transaction(p_transaction_id);
      -- Deposit goes entirely to this one bucket, no Emergency/surplus distribution
      PERFORM savings_process_deposit_bucket_specific(
        t.profile_id, p_transaction_id, t.amount, v_period_month, v_bucket_for_account.id
      );
    END IF;
    RETURN;
  END IF;

  -- CASE 2: Spend on a bucket's linked expense account
  SELECT * INTO v_bucket
  FROM savings_buckets
  WHERE profile_id = t.profile_id
  AND linked_expense_account_id = t.category_account_id
  LIMIT 1;

  IF FOUND THEN
    SELECT COUNT(*) INTO v_existing_count
    FROM savings_bucket_entries
    WHERE transaction_id = p_transaction_id AND entry_type = 'spend';

    IF v_existing_count = 0 THEN
      PERFORM savings_reverse_transaction(p_transaction_id);
      PERFORM savings_process_spend(t.profile_id, p_transaction_id, v_bucket.id, t.amount, v_period_month);
    END IF;
    RETURN;
  END IF;

  -- If transaction doesn't match anything, reverse any prior entries
  PERFORM savings_reverse_transaction(p_transaction_id);
END;
$$;

-- ============================================================
-- 4. New function: savings_process_deposit_default
-- Distributes a deposit into the default savings account:
-- Emergency first, then buckets with savings_account_id IS NULL, then surplus.
-- (This is the original logic, now scoped to only default-account buckets.)
-- ============================================================

CREATE OR REPLACE FUNCTION public.savings_process_deposit_default(
  p_profile_id uuid,
  p_transaction_id uuid,
  p_amount numeric,
  p_period_month text
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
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
BEGIN
  SELECT * INTO v_config FROM savings_config WHERE profile_id = p_profile_id;
  IF NOT FOUND THEN RETURN; END IF;

  v_emergency_detail := savings_get_emergency_detail(p_profile_id);
  v_emergency_core := (v_emergency_detail->>'core')::numeric;

  -- 1. Emergency Fund first: only if core < target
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

  -- 2. Calculate total monthly for active, non-full, default-account buckets
  FOR b IN
    SELECT id, monthly_amount, full_amount, bucket_type, cached_balance
    FROM savings_buckets
    WHERE profile_id = p_profile_id AND is_paused = false AND savings_account_id IS NULL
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

  -- 3. Distribute proportionally
  IF v_monthly_total > 0 THEN
    FOR b IN
      SELECT id, monthly_amount, full_amount, bucket_type, cached_balance
      FROM savings_buckets
      WHERE profile_id = p_profile_id AND is_paused = false AND savings_account_id IS NULL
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

      v_share := b.monthly_amount / v_monthly_total;
      v_amount_to_bucket := LEAST(v_remaining * v_share, b.monthly_amount - v_already_contributed);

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

  -- 4. Surplus to Emergency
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

-- ============================================================
-- 5. New function: savings_process_deposit_bucket_specific
-- Deposits the full amount into a single bucket assigned to a specific
-- savings account. No Emergency distribution, no surplus splitting.
-- ============================================================

CREATE OR REPLACE FUNCTION public.savings_process_deposit_bucket_specific(
  p_profile_id uuid,
  p_transaction_id uuid,
  p_amount numeric,
  p_period_month text,
  p_bucket_id uuid
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  b savings_buckets%ROWTYPE;
  v_already_contributed numeric;
  v_amount_to_bucket numeric;
BEGIN
  SELECT * INTO b FROM savings_buckets WHERE id = p_bucket_id AND profile_id = p_profile_id;
  IF NOT FOUND THEN RETURN; END IF;
  IF b.is_paused THEN RETURN; END IF;

  -- Check if already contributed monthly_amount this month (recurring)
  SELECT COALESCE(SUM(CASE WHEN entry_type IN ('deposit','setup') THEN amount ELSE 0 END), 0)
  INTO v_already_contributed
  FROM savings_bucket_entries
  WHERE profile_id = p_profile_id AND bucket_id = b.id AND period_month = p_period_month;

  IF b.bucket_type = 'recurring' THEN
    -- Don't exceed full_amount and don't double-contribute
    IF b.cached_balance >= b.full_amount THEN RETURN; END IF;
    v_amount_to_bucket := LEAST(p_amount, b.full_amount - b.cached_balance);
    v_amount_to_bucket := LEAST(v_amount_to_bucket, b.monthly_amount - v_already_contributed);
  ELSE
    v_amount_to_bucket := p_amount;
  END IF;

  IF v_amount_to_bucket > 0 THEN
    BEGIN
      INSERT INTO savings_bucket_entries (profile_id, bucket_id, transaction_id, entry_type, amount, period_month)
      VALUES (p_profile_id, p_bucket_id, p_transaction_id, 'deposit', v_amount_to_bucket, p_period_month);
    EXCEPTION WHEN unique_violation THEN
      NULL;
    END;
  END IF;

  PERFORM savings_recalculate_balances(p_profile_id);
END;
$$;

-- ============================================================
-- 6. Updated savings_get_summary — include savings_account_id per bucket
-- ============================================================

CREATE OR REPLACE FUNCTION public.savings_get_summary(p_profile_id uuid)
RETURNS json
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_config savings_config%ROWTYPE;
  v_emergency_detail json;
  v_buckets json;
  v_total_saved numeric;
  v_monthly_setaside numeric;
  v_surplus_threshold_pct numeric := 20;
BEGIN
  SELECT * INTO v_config FROM savings_config WHERE profile_id = p_profile_id;
  IF NOT FOUND THEN
    RETURN json_build_object('configured', false);
  END IF;

  v_emergency_detail := savings_get_emergency_detail(p_profile_id);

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
      'savings_account_id', b.savings_account_id,
      'target_amount', b.target_amount,
      'stop_at_target', b.stop_at_target
    )
    ORDER BY b.sort_order
  ) INTO v_buckets
  FROM savings_buckets b
  WHERE b.profile_id = p_profile_id;

  SELECT COALESCE(SUM(cached_balance), 0) INTO v_total_saved
  FROM savings_buckets WHERE profile_id = p_profile_id;
  v_total_saved := v_total_saved + (v_emergency_detail->>'core')::numeric + (v_emergency_detail->>'surplus')::numeric;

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
    'surplus_threshold_pct', v_surplus_threshold_pct,
    'emergency', v_emergency_detail,
    'buckets', COALESCE(v_buckets, '[]'::json),
    'total_saved', v_total_saved,
    'monthly_setaside', v_monthly_setaside
  );
END;
$$;

-- ============================================================
-- 7. New function: savings_set_bucket_account
-- Assigns or reassigns a savings account to a bucket.
-- Validates that the account is an active asset belonging to the profile.
-- ============================================================

CREATE OR REPLACE FUNCTION public.savings_set_bucket_account(
  p_profile_id uuid,
  p_bucket_id uuid,
  p_savings_account_id uuid
)
RETURNS json
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_bucket savings_buckets%ROWTYPE;
  v_account user_chart_of_accounts%ROWTYPE;
BEGIN
  SELECT * INTO v_bucket FROM savings_buckets WHERE id = p_bucket_id AND profile_id = p_profile_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Bucket not found';
  END IF;

  -- If clearing (NULL), just update
  IF p_savings_account_id IS NULL THEN
    UPDATE savings_buckets SET savings_account_id = NULL WHERE id = p_bucket_id;
    RETURN json_build_object('success', true, 'savings_account_id', null);
  END IF;

  -- Validate the account exists, is active, is an asset, and belongs to this profile
  SELECT * INTO v_account
  FROM user_chart_of_accounts
  WHERE id = p_savings_account_id
  AND profile_id = p_profile_id
  AND is_active = true
  AND class = 'asset';

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Invalid savings account';
  END IF;

  UPDATE savings_buckets
  SET savings_account_id = p_savings_account_id
  WHERE id = p_bucket_id AND profile_id = p_profile_id;

  RETURN json_build_object('success', true, 'savings_account_id', p_savings_account_id);
END;
$$;

-- ============================================================
-- 8. Grant execute on new functions
-- ============================================================

REVOKE EXECUTE ON FUNCTION public.savings_process_deposit_default(uuid, uuid, numeric, text) FROM anon;
GRANT EXECUTE ON FUNCTION public.savings_process_deposit_default(uuid, uuid, numeric, text) TO authenticated;

REVOKE EXECUTE ON FUNCTION public.savings_process_deposit_bucket_specific(uuid, uuid, numeric, text, uuid) FROM anon;
GRANT EXECUTE ON FUNCTION public.savings_process_deposit_bucket_specific(uuid, uuid, numeric, text, uuid) TO authenticated;

REVOKE EXECUTE ON FUNCTION public.savings_set_bucket_account(uuid, uuid, uuid) FROM anon;
GRANT EXECUTE ON FUNCTION public.savings_set_bucket_account(uuid, uuid, uuid) TO authenticated;
