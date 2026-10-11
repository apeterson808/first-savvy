/*
# Add to_reimburse tracking for bucket spends paid from external accounts

## Problem
The current invariant (Emergency core + surplus + all bucket balances = savings balance)
breaks when a bucket expense is paid from checking or a credit card instead of savings.
The spend reduces the bucket balance but doesn't change the savings account balance,
so the two sides no longer match.

## Fix
Add a tracked "to_reimburse" amount per profile that represents money the savings
account owes to cover bucket expenses paid from external accounts.

### New entry types
- 'reimburse_owed': created when a bucket spend is recorded (amount = spend amount, bucket_id = null)
- 'reimbursed': created when a transfer OUT of savings posts (amount = reimbursed portion, bucket_id = null)

### How to_reimburse works
- Increases when a bucket spend is recorded (including Emergency-lent spends)
- Decreases when a transfer posts OUT of the savings account, up to the amount owed
- A transfer out larger than to_reimburse reduces Emergency surplus first, then Emergency core
- Recategorizing or deleting a spend reverses its to_reimburse amount

### New invariant
Emergency core + surplus + all bucket balances + to_reimburse = savings account's actual balance

### Schema changes
1. Add `reversed_entry_id` column to `savings_bucket_entries` for proper reversal tracking
2. Add 'reimburse_owed' and 'reimbursed' to the entry_type CHECK constraint
3. Update unique index to exclude reversal entries (allows multiple reversals per transaction)

### Function changes
1. `savings_reverse_transaction`: use `reversed_entry_id` instead of checking by bucket_id
2. `savings_process_spend`: also insert a 'reimburse_owed' entry
3. New `savings_process_transfer_out`: handles transfers out of savings
4. `savings_process_transaction`: add CASE 3 for transfers out of savings
5. New `savings_get_to_reimburse`: returns the current to_reimburse amount
6. `savings_get_summary`: includes to_reimburse in the response
*/

-- ============================================================
-- 1. SCHEMA CHANGES
-- ============================================================

-- Add reversed_entry_id column for linking reversal entries to originals
ALTER TABLE savings_bucket_entries ADD COLUMN IF NOT EXISTS reversed_entry_id uuid;

-- Update CHECK constraint to include new entry types
ALTER TABLE savings_bucket_entries DROP CONSTRAINT IF EXISTS savings_bucket_entries_entry_type_check;
ALTER TABLE savings_bucket_entries ADD CONSTRAINT savings_bucket_entries_entry_type_check
  CHECK (entry_type IN ('deposit', 'spend', 'repay', 'surplus', 'move', 'setup', 'reversal', 'reimburse_owed', 'reimbursed'));

-- Recreate unique index to exclude reversal entries (allows multiple reversals per transaction/bucket)
DROP INDEX IF EXISTS idx_savings_entries_unique;
CREATE UNIQUE INDEX idx_savings_entries_unique
  ON savings_bucket_entries(transaction_id, bucket_id, entry_type)
  WHERE transaction_id IS NOT NULL AND entry_type != 'reversal';

-- ============================================================
-- 2. REWRITE savings_reverse_transaction
-- ============================================================

CREATE OR REPLACE FUNCTION savings_reverse_transaction(p_transaction_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER SET search_path = public
AS $$
DECLARE
  e RECORD;
  v_profile_id uuid;
BEGIN
  SELECT profile_id INTO v_profile_id FROM savings_bucket_entries WHERE transaction_id = p_transaction_id LIMIT 1;
  IF v_profile_id IS NULL THEN RETURN; END IF;

  FOR e IN
    SELECT * FROM savings_bucket_entries
    WHERE transaction_id = p_transaction_id
    AND entry_type != 'reversal'
  LOOP
    -- Check if a reversal already exists for this specific entry
    IF NOT EXISTS (
      SELECT 1 FROM savings_bucket_entries
      WHERE transaction_id = p_transaction_id
      AND reversed_entry_id = e.id
    ) THEN
      INSERT INTO savings_bucket_entries (profile_id, bucket_id, transaction_id, entry_type, amount, period_month, reversed_entry_id)
      VALUES (e.profile_id, e.bucket_id, p_transaction_id, 'reversal', -e.amount, e.period_month, e.id);
    END IF;
  END LOOP;

  PERFORM savings_recalculate_balances(v_profile_id);
END;
$$;

REVOKE EXECUTE ON FUNCTION savings_reverse_transaction(uuid) FROM anon;
GRANT EXECUTE ON FUNCTION savings_reverse_transaction(uuid) TO authenticated;

-- ============================================================
-- 3. UPDATE savings_process_spend to also insert reimburse_owed
-- ============================================================

CREATE OR REPLACE FUNCTION savings_process_spend(
  p_profile_id uuid,
  p_transaction_id uuid,
  p_bucket_id uuid,
  p_amount numeric,
  p_period_month text
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER SET search_path = public
AS $$
DECLARE
  b savings_buckets%ROWTYPE;
BEGIN
  SELECT * INTO b FROM savings_buckets WHERE id = p_bucket_id AND profile_id = p_profile_id;
  IF NOT FOUND THEN RETURN; END IF;

  -- Insert spend entry (negative amount reduces bucket balance)
  BEGIN
    INSERT INTO savings_bucket_entries (profile_id, bucket_id, transaction_id, entry_type, amount, period_month)
    VALUES (p_profile_id, p_bucket_id, p_transaction_id, 'spend', -p_amount, p_period_month);
  EXCEPTION WHEN unique_violation THEN
    RETURN;
  END;

  -- Insert reimburse_owed entry (positive amount, bucket_id = null)
  -- This tracks that the savings account owes money to cover this external spend
  BEGIN
    INSERT INTO savings_bucket_entries (profile_id, bucket_id, transaction_id, entry_type, amount, period_month)
    VALUES (p_profile_id, NULL, p_transaction_id, 'reimburse_owed', p_amount, p_period_month);
  EXCEPTION WHEN unique_violation THEN
    NULL;
  END;

  -- Advance next_due_date for recurring buckets when the bill posts
  IF b.bucket_type = 'recurring' AND b.cadence_months IS NOT NULL AND b.full_amount IS NOT NULL THEN
    IF p_amount >= b.full_amount * 0.5 THEN
      UPDATE savings_buckets
      SET next_due_date = (b.next_due_date + make_interval(months => b.cadence_months))
      WHERE id = p_bucket_id;
    END IF;
  END IF;

  PERFORM savings_recalculate_balances(p_profile_id);
END;
$$;

REVOKE EXECUTE ON FUNCTION savings_process_spend(uuid, uuid, uuid, numeric, text) FROM anon;
GRANT EXECUTE ON FUNCTION savings_process_spend(uuid, uuid, uuid, numeric, text) TO authenticated;

-- ============================================================
-- 4. NEW: savings_get_to_reimburse
-- ============================================================

CREATE OR REPLACE FUNCTION savings_get_to_reimburse(p_profile_id uuid)
RETURNS numeric
LANGUAGE plpgsql
SECURITY DEFINER SET search_path = public
AS $$
DECLARE
  v_owed numeric;
  v_reimbursed numeric;
BEGIN
  SELECT COALESCE(SUM(amount), 0) INTO v_owed
  FROM savings_bucket_entries
  WHERE profile_id = p_profile_id
  AND entry_type = 'reimburse_owed';

  SELECT COALESCE(SUM(amount), 0) INTO v_reimbursed
  FROM savings_bucket_entries
  WHERE profile_id = p_profile_id
  AND entry_type = 'reimbursed';

  RETURN v_owed - v_reimbursed;
END;
$$;

REVOKE EXECUTE ON FUNCTION savings_get_to_reimburse(uuid) FROM anon;
GRANT EXECUTE ON FUNCTION savings_get_to_reimburse(uuid) TO authenticated;

-- ============================================================
-- 5. NEW: savings_process_transfer_out
-- Handles a transfer OUT of the savings account.
-- First reimburses to_reimburse, then reduces surplus, then core.
-- ============================================================

CREATE OR REPLACE FUNCTION savings_process_transfer_out(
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
  v_to_reimburse numeric;
  v_transfer_amount numeric;
  v_reimburse_portion numeric;
  v_excess numeric;
  v_surplus numeric;
  v_core numeric;
  v_from_surplus numeric;
  v_from_core numeric;
BEGIN
  -- Transfer amount is the absolute value (transfers out have negative amounts)
  v_transfer_amount := ABS(p_amount);

  -- Get current to_reimburse
  v_to_reimburse := savings_get_to_reimburse(p_profile_id);

  -- 1. Reimburse portion: up to to_reimburse
  v_reimburse_portion := LEAST(v_transfer_amount, v_to_reimburse);

  IF v_reimburse_portion > 0 THEN
    BEGIN
      INSERT INTO savings_bucket_entries (profile_id, bucket_id, transaction_id, entry_type, amount, period_month)
      VALUES (p_profile_id, NULL, p_transaction_id, 'reimbursed', v_reimburse_portion, p_period_month);
    EXCEPTION WHEN unique_violation THEN
      NULL;
    END;
  END IF;

  -- 2. Excess: amount beyond to_reimburse
  v_excess := v_transfer_amount - v_reimburse_portion;

  IF v_excess > 0 THEN
    -- Get current surplus and core
    SELECT COALESCE(SUM(amount), 0) INTO v_surplus
    FROM savings_bucket_entries
    WHERE profile_id = p_profile_id
    AND bucket_id IS NULL
    AND entry_type = 'surplus';

    SELECT COALESCE(SUM(amount), 0) INTO v_core
    FROM savings_bucket_entries
    WHERE profile_id = p_profile_id
    AND bucket_id IS NULL
    AND entry_type IN ('setup', 'deposit', 'repay', 'reversal');

    -- Reduce surplus first
    v_from_surplus := LEAST(v_excess, GREATEST(0, v_surplus));

    IF v_from_surplus > 0 THEN
      BEGIN
        INSERT INTO savings_bucket_entries (profile_id, bucket_id, transaction_id, entry_type, amount, period_month)
        VALUES (p_profile_id, NULL, p_transaction_id, 'surplus', -v_from_surplus, p_period_month);
      EXCEPTION WHEN unique_violation THEN
        NULL;
      END;
    END IF;

    -- Then reduce core
    v_from_core := v_excess - v_from_surplus;

    IF v_from_core > 0 THEN
      BEGIN
        INSERT INTO savings_bucket_entries (profile_id, bucket_id, transaction_id, entry_type, amount, period_month)
        VALUES (p_profile_id, NULL, p_transaction_id, 'deposit', -v_from_core, p_period_month);
      EXCEPTION WHEN unique_violation THEN
        NULL;
      END;
    END IF;
  END IF;

  PERFORM savings_recalculate_balances(p_profile_id);
END;
$$;

REVOKE EXECUTE ON FUNCTION savings_process_transfer_out(uuid, uuid, numeric, text) FROM anon;
GRANT EXECUTE ON FUNCTION savings_process_transfer_out(uuid, uuid, numeric, text) TO authenticated;

-- ============================================================
-- 6. UPDATE savings_process_transaction: add transfer-out case
-- ============================================================

CREATE OR REPLACE FUNCTION savings_process_transaction(p_transaction_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER SET search_path = public
AS $$
DECLARE
  t RECORD;
  v_config savings_config%ROWTYPE;
  v_bucket savings_buckets%ROWTYPE;
  v_period_month text;
  v_existing_count integer;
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

  -- CASE 1: Deposit INTO savings account
  IF t.category_account_id = v_config.savings_account_id AND t.type = 'income' THEN
    SELECT COUNT(*) INTO v_existing_count
    FROM savings_bucket_entries
    WHERE transaction_id = p_transaction_id AND entry_type = 'deposit';

    IF v_existing_count = 0 THEN
      PERFORM savings_reverse_transaction(p_transaction_id);
      PERFORM savings_process_deposit(t.profile_id, p_transaction_id, t.amount, v_period_month);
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

  -- CASE 3: Transfer OUT of savings account
  -- A transfer with bank_account_id = savings account and amount < 0 is money leaving savings
  IF t.type = 'transfer' AND t.bank_account_id = v_config.savings_account_id AND t.amount < 0 THEN
    SELECT COUNT(*) INTO v_existing_count
    FROM savings_bucket_entries
    WHERE transaction_id = p_transaction_id AND entry_type = 'reimbursed';

    IF v_existing_count = 0 THEN
      PERFORM savings_reverse_transaction(p_transaction_id);
      PERFORM savings_process_transfer_out(t.profile_id, p_transaction_id, t.amount, v_period_month);
    END IF;
    RETURN;
  END IF;

  -- If transaction doesn't match anything, reverse any prior entries
  PERFORM savings_reverse_transaction(p_transaction_id);
END;
$$;

REVOKE EXECUTE ON FUNCTION savings_process_transaction(uuid) FROM anon;
GRANT EXECUTE ON FUNCTION savings_process_transaction(uuid) TO authenticated;

-- ============================================================
-- 7. UPDATE savings_get_summary: include to_reimburse
-- ============================================================

CREATE OR REPLACE FUNCTION savings_get_summary(p_profile_id uuid)
RETURNS json
LANGUAGE plpgsql
SECURITY DEFINER SET search_path = public
AS $$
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
      'linked_expense_account_id', b.linked_expense_account_id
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
    'emergency', v_emergency_detail,
    'buckets', COALESCE(v_buckets, '[]'::json),
    'total_saved', v_total_saved,
    'to_reimburse', v_to_reimburse,
    'monthly_setaside', v_monthly_setaside
  );
END;
$$;

REVOKE EXECUTE ON FUNCTION savings_get_summary(uuid) FROM anon;
GRANT EXECUTE ON FUNCTION savings_get_summary(uuid) TO authenticated;

-- ============================================================
-- 8. UPDATE trigger to also fire on type column (for transfers)
-- ============================================================

DROP TRIGGER IF EXISTS trigger_savings_transaction ON transactions;
CREATE TRIGGER trigger_savings_transaction
  AFTER INSERT OR UPDATE OF status, category_account_id, amount, bank_account_id, type ON transactions
  FOR EACH ROW
  EXECUTE FUNCTION savings_transaction_trigger_fn();
