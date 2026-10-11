/*
# Beyond Monthly Savings Buckets — Schema, Functions, and Triggers

## Purpose
Creates a tracking layer for "Beyond Monthly" savings buckets that sit alongside
the existing monthly budget. Users pick one savings account, then create buckets
for recurring costs (HOA every 3 months, dentist every 6 months, etc.) and
ongoing savings goals. A posted transaction INTO the savings account triggers
automatic deposit distribution. A posted transaction categorized to a bucket's
linked expense account triggers a spend deduction. Recategorizing, editing, or
deleting a transaction reverses its prior effect and re-applies as needed.

All bucket balances are **derived** from an append-only history table
(savings_bucket_entries). A cached balance column on savings_buckets is
recalculated by a Postgres function after each change.

## New Tables

### savings_config (one row per profile)
- `id` (uuid PK)
- `profile_id` (uuid, FK profiles, NOT NULL, unique)
- `savings_account_id` (uuid, nullable, FK user_chart_of_accounts — the chosen savings account)
- `emergency_target` (numeric, default 0 — the target amount for the Emergency Fund)
- `last_transfer_date` (date, nullable — informational, when user last recorded a lump-sum transfer)
- `created_at` (timestamptz)
- `updated_at` (timestamptz)

### savings_buckets (many per profile)
- `id` (uuid PK)
- `profile_id` (uuid, FK profiles, NOT NULL)
- `linked_expense_account_id` (uuid, FK user_chart_of_accounts — the expense account this bucket tracks)
- `name` (text — display name)
- `bucket_type` (text: 'recurring' or 'ongoing')
- `full_amount` (numeric, nullable — for recurring: the total to save up to; for ongoing: null)
- `monthly_amount` (numeric — per-month set-aside)
- `cadence_months` (integer, nullable — for recurring: 1/3/6/12/24/36/custom; for ongoing: null)
- `next_due_date` (date, nullable — for recurring)
- `is_paused` (boolean, default false — true when a recurring bucket is full)
- `sort_order` (integer, default 0)
- `cached_balance` (numeric, default 0 — derived from entries, recalculated by function)
- `cached_amount_lent` (numeric, default 0 — derived from entries)
- `created_at` (timestamptz)
- `updated_at` (timestamptz)

### savings_bucket_entries (append-only history)
- `id` (uuid PK)
- `profile_id` (uuid, FK profiles, NOT NULL)
- `bucket_id` (uuid, nullable, FK savings_buckets — null for Emergency Fund entries)
- `transaction_id` (uuid, nullable, FK transactions — null for setup/manual entries)
- `entry_type` (text: 'deposit' | 'spend' | 'repay' | 'surplus' | 'move' | 'setup' | 'reversal')
- `amount` (numeric — positive for additions, negative for deductions)
- `period_month` (text, 'YYYY-MM' — the month this entry counts toward for per-month contribution limits)
- `created_at` (timestamptz)
- UNIQUE constraint on (transaction_id, bucket_id, entry_type) — a transaction can never be applied twice

## Postgres Functions

### savings_setup(p_profile_id uuid, p_savings_account_id uuid, p_emergency_target numeric, p_existing_balance numeric)
Called when the user chooses their savings account. Creates savings_config if needed,
then distributes the existing account balance: Emergency Fund first up to target,
remainder to surplus (entry_type='setup', bucket_id=null).

### savings_process_transaction(p_transaction_id uuid)
The core function called by trigger on transactions. Determines whether the
transaction is a deposit INTO the savings account or a spend on a bucket's
linked expense account, then calls the appropriate sub-function. Idempotent
due to the unique constraint on savings_bucket_entries.

### savings_process_deposit(p_profile_id, p_transaction_id, p_amount, p_period_month)
Distributes a deposit: Emergency Fund first (only if below target, NOT if
lent amounts have reduced available), then each bucket receives its monthly
amount (recurring only until full; ongoing always), short deposits shared
proportionally to each item's monthly amount, surplus to Emergency.

### savings_process_spend(p_profile_id, p_transaction_id, p_bucket_id, p_amount, p_period_month)
Reduces a bucket's balance by the spend amount. If the bucket goes negative,
tracks amount_lent_from_emergency and reduces Emergency's available balance.
For recurring buckets, advances next_due_date by cadence_months when the bill
posts (heuristic: spend amount >= 50% of full_amount).

### savings_reverse_transaction(p_transaction_id uuid)
Reverses all entries for a transaction by inserting 'reversal' entries that
negate them, then recalculates cached balances. Called before re-processing
when a transaction is recategorized or edited.

### savings_recalculate_balances(p_profile_id uuid)
Recalculates cached_balance and cached_amount_lent for all buckets and the
Emergency Fund from the entries table. Called after every change.

### savings_get_summary(p_profile_id uuid)
Returns a JSON object with: emergency_core, emergency_surplus, emergency_available,
total_lent, bucket balances, total_saved, monthly_setaside. Used by the frontend.

## Triggers
- AFTER INSERT OR UPDATE OF status, category_account_id, amount, bank_account_id ON transactions
  → calls savings_process_transaction (only when status = 'posted')
- BEFORE DELETE ON transactions
  → calls savings_reverse_transaction

## Security
- RLS enabled on all 3 tables.
- 4 CRUD policies each, scoped to `authenticated` with ownership through profiles.user_id = auth.uid().
- Functions are SECURITY DEFINER with SET search_path = public.
- EXECUTE on all functions revoked from anon, granted to authenticated.
- Column-level: cached_balance and cached_amount_lent on savings_buckets are NOT
  client-writable (revoked UPDATE on those columns from authenticated). They are
  derived only by the Postgres functions.

## Notes
1. No existing tables are modified except adding a trigger to transactions.
2. No COA accounts or journal entries are created — buckets are tracking only.
3. The unique constraint on (transaction_id, bucket_id, entry_type) ensures
   idempotency — processing the same transaction twice changes nothing.
4. Emergency Fund is represented as entries with bucket_id = NULL.
5. Surplus is tracked as entries with bucket_id = NULL, entry_type = 'surplus'.
6. Per-month contribution tracking: each bucket receives its monthly_amount at
   most once per period_month. The function checks existing entries for the
   current month before distributing.
7. Amounts lent to buckets reduce Emergency's available balance but do NOT
   count as Emergency being below target for the fill-first rule.
8. When a recurring bucket's bill posts, next_due_date advances by cadence_months.
*/

-- ============================================================
-- TABLES
-- ============================================================

CREATE TABLE IF NOT EXISTS savings_config (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  profile_id uuid NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  savings_account_id uuid REFERENCES user_chart_of_accounts(id) ON DELETE SET NULL,
  emergency_target numeric NOT NULL DEFAULT 0,
  last_transfer_date date,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_savings_config_profile ON savings_config(profile_id);

CREATE TABLE IF NOT EXISTS savings_buckets (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  profile_id uuid NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  linked_expense_account_id uuid NOT NULL REFERENCES user_chart_of_accounts(id) ON DELETE CASCADE,
  name text NOT NULL,
  bucket_type text NOT NULL CHECK (bucket_type IN ('recurring', 'ongoing')),
  full_amount numeric,
  monthly_amount numeric NOT NULL DEFAULT 0,
  cadence_months integer,
  next_due_date date,
  is_paused boolean NOT NULL DEFAULT false,
  sort_order integer NOT NULL DEFAULT 0,
  cached_balance numeric NOT NULL DEFAULT 0,
  cached_amount_lent numeric NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_savings_buckets_profile ON savings_buckets(profile_id);
CREATE INDEX IF NOT EXISTS idx_savings_buckets_expense_account ON savings_buckets(linked_expense_account_id);

CREATE TABLE IF NOT EXISTS savings_bucket_entries (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  profile_id uuid NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  bucket_id uuid REFERENCES savings_buckets(id) ON DELETE CASCADE,
  transaction_id uuid REFERENCES transactions(id) ON DELETE CASCADE,
  entry_type text NOT NULL CHECK (entry_type IN ('deposit', 'spend', 'repay', 'surplus', 'move', 'setup', 'reversal')),
  amount numeric NOT NULL,
  period_month text NOT NULL DEFAULT to_char(now(), 'YYYY-MM'),
  created_at timestamptz NOT NULL DEFAULT now()
);

-- Idempotency: a transaction can never be applied twice to the same bucket with the same entry_type
CREATE UNIQUE INDEX IF NOT EXISTS idx_savings_entries_unique
  ON savings_bucket_entries(transaction_id, bucket_id, entry_type)
  WHERE transaction_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_savings_entries_profile ON savings_bucket_entries(profile_id);
CREATE INDEX IF NOT EXISTS idx_savings_entries_bucket ON savings_bucket_entries(bucket_id);
CREATE INDEX IF NOT EXISTS idx_savings_entries_transaction ON savings_bucket_entries(transaction_id);

-- ============================================================
-- RLS
-- ============================================================

ALTER TABLE savings_config ENABLE ROW LEVEL SECURITY;
ALTER TABLE savings_buckets ENABLE ROW LEVEL SECURITY;
ALTER TABLE savings_bucket_entries ENABLE ROW LEVEL SECURITY;

-- savings_config policies
DROP POLICY IF EXISTS "select_own_savings_config" ON savings_config;
CREATE POLICY "select_own_savings_config"
ON savings_config FOR SELECT TO authenticated
USING (EXISTS (SELECT 1 FROM profiles WHERE profiles.id = savings_config.profile_id AND profiles.user_id = auth.uid()));

DROP POLICY IF EXISTS "insert_own_savings_config" ON savings_config;
CREATE POLICY "insert_own_savings_config"
ON savings_config FOR INSERT TO authenticated
WITH CHECK (EXISTS (SELECT 1 FROM profiles WHERE profiles.id = savings_config.profile_id AND profiles.user_id = auth.uid()));

DROP POLICY IF EXISTS "update_own_savings_config" ON savings_config;
CREATE POLICY "update_own_savings_config"
ON savings_config FOR UPDATE TO authenticated
USING (EXISTS (SELECT 1 FROM profiles WHERE profiles.id = savings_config.profile_id AND profiles.user_id = auth.uid()))
WITH CHECK (EXISTS (SELECT 1 FROM profiles WHERE profiles.id = savings_config.profile_id AND profiles.user_id = auth.uid()));

DROP POLICY IF EXISTS "delete_own_savings_config" ON savings_config;
CREATE POLICY "delete_own_savings_config"
ON savings_config FOR DELETE TO authenticated
USING (EXISTS (SELECT 1 FROM profiles WHERE profiles.id = savings_config.profile_id AND profiles.user_id = auth.uid()));

-- savings_buckets policies
DROP POLICY IF EXISTS "select_own_savings_buckets" ON savings_buckets;
CREATE POLICY "select_own_savings_buckets"
ON savings_buckets FOR SELECT TO authenticated
USING (EXISTS (SELECT 1 FROM profiles WHERE profiles.id = savings_buckets.profile_id AND profiles.user_id = auth.uid()));

DROP POLICY IF EXISTS "insert_own_savings_buckets" ON savings_buckets;
CREATE POLICY "insert_own_savings_buckets"
ON savings_buckets FOR INSERT TO authenticated
WITH CHECK (EXISTS (SELECT 1 FROM profiles WHERE profiles.id = savings_buckets.profile_id AND profiles.user_id = auth.uid()));

DROP POLICY IF EXISTS "update_own_savings_buckets" ON savings_buckets;
CREATE POLICY "update_own_savings_buckets"
ON savings_buckets FOR UPDATE TO authenticated
USING (EXISTS (SELECT 1 FROM profiles WHERE profiles.id = savings_buckets.profile_id AND profiles.user_id = auth.uid()))
WITH CHECK (EXISTS (SELECT 1 FROM profiles WHERE profiles.id = savings_buckets.profile_id AND profiles.user_id = auth.uid()));

DROP POLICY IF EXISTS "delete_own_savings_buckets" ON savings_buckets;
CREATE POLICY "delete_own_savings_buckets"
ON savings_buckets FOR DELETE TO authenticated
USING (EXISTS (SELECT 1 FROM profiles WHERE profiles.id = savings_buckets.profile_id AND profiles.user_id = auth.uid()));

-- savings_bucket_entries policies
DROP POLICY IF EXISTS "select_own_savings_entries" ON savings_bucket_entries;
CREATE POLICY "select_own_savings_entries"
ON savings_bucket_entries FOR SELECT TO authenticated
USING (EXISTS (SELECT 1 FROM profiles WHERE profiles.id = savings_bucket_entries.profile_id AND profiles.user_id = auth.uid()));

DROP POLICY IF EXISTS "insert_own_savings_entries" ON savings_bucket_entries;
CREATE POLICY "insert_own_savings_entries"
ON savings_bucket_entries FOR INSERT TO authenticated
WITH CHECK (EXISTS (SELECT 1 FROM profiles WHERE profiles.id = savings_bucket_entries.profile_id AND profiles.user_id = auth.uid()));

DROP POLICY IF EXISTS "update_own_savings_entries" ON savings_bucket_entries;
CREATE POLICY "update_own_savings_entries"
ON savings_bucket_entries FOR UPDATE TO authenticated
USING (EXISTS (SELECT 1 FROM profiles WHERE profiles.id = savings_bucket_entries.profile_id AND profiles.user_id = auth.uid()))
WITH CHECK (EXISTS (SELECT 1 FROM profiles WHERE profiles.id = savings_bucket_entries.profile_id AND profiles.user_id = auth.uid()));

DROP POLICY IF EXISTS "delete_own_savings_entries" ON savings_bucket_entries;
CREATE POLICY "delete_own_savings_entries"
ON savings_bucket_entries FOR DELETE TO authenticated
USING (EXISTS (SELECT 1 FROM profiles WHERE profiles.id = savings_bucket_entries.profile_id AND profiles.user_id = auth.uid()));

-- Column-level security: cached_balance and cached_amount_lent are derived by functions only
REVOKE UPDATE ON savings_buckets FROM authenticated;
GRANT UPDATE (
  linked_expense_account_id, name, bucket_type, full_amount, monthly_amount,
  cadence_months, next_due_date, is_paused, sort_order
) ON savings_buckets TO authenticated;

-- ============================================================
-- UTILITY: updated_at triggers
-- ============================================================

CREATE OR REPLACE FUNCTION update_savings_config_updated_at()
RETURNS TRIGGER AS $$
BEGIN NEW.updated_at = now(); RETURN NEW; END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trigger_savings_config_updated_at ON savings_config;
CREATE TRIGGER trigger_savings_config_updated_at
  BEFORE UPDATE ON savings_config FOR EACH ROW
  EXECUTE FUNCTION update_savings_config_updated_at();

CREATE OR REPLACE FUNCTION update_savings_buckets_updated_at()
RETURNS TRIGGER AS $$
BEGIN NEW.updated_at = now(); RETURN NEW; END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trigger_savings_buckets_updated_at ON savings_buckets;
CREATE TRIGGER trigger_savings_buckets_updated_at
  BEFORE UPDATE ON savings_buckets FOR EACH ROW
  EXECUTE FUNCTION update_savings_buckets_updated_at();

-- ============================================================
-- FUNCTION: savings_recalculate_balances
-- Recalculates cached_balance and cached_amount_lent from entries.
-- Emergency Fund balance is stored as entries with bucket_id = NULL.
-- ============================================================

CREATE OR REPLACE FUNCTION savings_recalculate_balances(p_profile_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER SET search_path = public
AS $$
DECLARE
  b RECORD;
  v_balance numeric;
  v_lent numeric;
BEGIN
  -- Recalculate each bucket's cached_balance and cached_amount_lent
  FOR b IN SELECT id FROM savings_buckets WHERE profile_id = p_profile_id LOOP
    SELECT COALESCE(SUM(amount), 0) INTO v_balance
    FROM savings_bucket_entries
    WHERE profile_id = p_profile_id AND bucket_id = b.id;

    -- amount_lent = sum of negative balances contributed (when bucket goes negative from spending)
    -- tracked as: sum of 'spend' entries that made it negative, offset by 'repay' entries
    SELECT COALESCE(SUM(CASE WHEN amount < 0 THEN -amount ELSE 0 END), 0)
      - COALESCE(SUM(CASE WHEN entry_type = 'repay' THEN amount ELSE 0 END), 0)
    INTO v_lent
    FROM savings_bucket_entries
    WHERE profile_id = p_profile_id AND bucket_id = b.id
    AND entry_type IN ('spend', 'repay');

    -- Clamp lent to >= 0
    IF v_lent < 0 THEN v_lent := 0; END IF;

    UPDATE savings_buckets
    SET cached_balance = v_balance, cached_amount_lent = v_lent
    WHERE id = b.id;
  END LOOP;
END;
$$;

-- ============================================================
-- FUNCTION: savings_get_emergency_balance
-- Returns the Emergency Fund core balance (sum of entries with bucket_id = NULL
-- and entry_type IN ('setup','deposit','repay','surplus','reversal'))
-- ============================================================

CREATE OR REPLACE FUNCTION savings_get_emergency_balance(p_profile_id uuid)
RETURNS numeric
LANGUAGE plpgsql
SECURITY DEFINER SET search_path = public
AS $$
DECLARE
  v_core numeric;
  v_surplus numeric;
BEGIN
  -- Core emergency = setup + deposit + repay entries with bucket_id IS NULL (excludes surplus)
  SELECT COALESCE(SUM(amount), 0) INTO v_core
  FROM savings_bucket_entries
  WHERE profile_id = p_profile_id
  AND bucket_id IS NULL
  AND entry_type IN ('setup', 'deposit', 'repay', 'reversal');

  -- Surplus = entries with entry_type = 'surplus'
  SELECT COALESCE(SUM(amount), 0) INTO v_surplus
  FROM savings_bucket_entries
  WHERE profile_id = p_profile_id
  AND bucket_id IS NULL
  AND entry_type = 'surplus';

  RETURN v_core + v_surplus;
END;
$$;

-- ============================================================
-- FUNCTION: savings_get_emergency_detail
-- Returns emergency core, surplus, available, and total_lent as a JSON object
-- ============================================================

CREATE OR REPLACE FUNCTION savings_get_emergency_detail(p_profile_id uuid)
RETURNS json
LANGUAGE plpgsql
SECURITY DEFINER SET search_path = public
AS $$
DECLARE
  v_core numeric;
  v_surplus numeric;
  v_total_lent numeric;
BEGIN
  SELECT COALESCE(SUM(amount), 0) INTO v_core
  FROM savings_bucket_entries
  WHERE profile_id = p_profile_id
  AND bucket_id IS NULL
  AND entry_type IN ('setup', 'deposit', 'repay', 'reversal');

  SELECT COALESCE(SUM(amount), 0) INTO v_surplus
  FROM savings_bucket_entries
  WHERE profile_id = p_profile_id
  AND bucket_id IS NULL
  AND entry_type = 'surplus';

  SELECT COALESCE(SUM(cached_amount_lent), 0) INTO v_total_lent
  FROM savings_buckets
  WHERE profile_id = p_profile_id;

  RETURN json_build_object(
    'core', v_core,
    'surplus', v_surplus,
    'total_lent', v_total_lent,
    'available', v_core + v_surplus - v_total_lent
  );
END;
$$;

-- ============================================================
-- FUNCTION: savings_setup
-- Called when user chooses their savings account.
-- Creates config, distributes existing balance to Emergency first up to target,
-- remainder to surplus.
-- ============================================================

CREATE OR REPLACE FUNCTION savings_setup(
  p_profile_id uuid,
  p_savings_account_id uuid,
  p_emergency_target numeric,
  p_existing_balance numeric
)
RETURNS json
LANGUAGE plpgsql
SECURITY DEFINER SET search_path = public
AS $$
DECLARE
  v_config savings_config%ROWTYPE;
  v_emergency_amount numeric;
  v_surplus_amount numeric;
  v_month text := to_char(now(), 'YYYY-MM');
BEGIN
  -- Upsert config
  INSERT INTO savings_config (profile_id, savings_account_id, emergency_target)
  VALUES (p_profile_id, p_savings_account_id, p_emergency_target)
  ON CONFLICT (profile_id)
  DO UPDATE SET savings_account_id = p_savings_account_id, emergency_target = p_emergency_target, updated_at = now()
  RETURNING * INTO v_config;

  -- Remove old setup entries if re-running setup
  DELETE FROM savings_bucket_entries
  WHERE profile_id = p_profile_id AND entry_type = 'setup';

  -- Distribute existing balance
  IF p_existing_balance <= p_emergency_target THEN
    v_emergency_amount := p_existing_balance;
    v_surplus_amount := 0;
  ELSE
    v_emergency_amount := p_emergency_target;
    v_surplus_amount := p_existing_balance - p_emergency_target;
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
    'config_id', v_config.id
  );
END;
$$;

-- ============================================================
-- FUNCTION: savings_process_deposit
-- Distributes a deposit: Emergency first (only if below target, NOT if lent
-- amounts reduced available), then buckets get monthly amount (recurring until
-- full, ongoing always), short deposits proportional to monthly amounts,
-- surplus to Emergency.
-- ============================================================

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
  v_emergency_surplus numeric;
  v_total_lent numeric;
  v_emergency_available numeric;
  v_emergency_refill numeric;
  v_remaining numeric := p_amount;
  b RECORD;
  v_monthly_total numeric := 0;
  v_share numeric;
  v_amount_to_bucket numeric;
  v_already_contributed numeric;
  v_bucket_balance numeric;
  v_bucket_full_amount numeric;
  v_inserted boolean;
BEGIN
  SELECT * INTO v_config FROM savings_config WHERE profile_id = p_profile_id;
  IF NOT FOUND THEN RETURN; END IF;

  -- Get emergency details
  v_emergency_detail := savings_get_emergency_detail(p_profile_id);
  v_emergency_core := (v_emergency_detail->>'core')::numeric;
  v_emergency_surplus := (v_emergency_detail->>'surplus')::numeric;
  v_total_lent := (v_emergency_detail->>'total_lent')::numeric;
  v_emergency_available := (v_emergency_detail->>'available')::numeric;

  -- 1. Emergency Fund first: only if core < target (lent amounts do NOT count as below target)
  IF v_emergency_core < v_config.emergency_target THEN
    v_emergency_refill := LEAST(v_remaining, v_config.emergency_target - v_emergency_core);

    -- Insert deposit entry for Emergency (bucket_id = NULL)
    INSERT INTO savings_bucket_entries (profile_id, bucket_id, transaction_id, entry_type, amount, period_month)
    VALUES (p_profile_id, NULL, p_transaction_id, 'deposit', v_emergency_refill, p_period_month);

    v_remaining := v_remaining - v_emergency_refill;
  END IF;

  IF v_remaining <= 0 THEN
    PERFORM savings_recalculate_balances(p_profile_id);
    RETURN;
  END IF;

  -- 2. Calculate total monthly amount for all active, non-full buckets
  FOR b IN
    SELECT id, monthly_amount, full_amount, bucket_type, cached_balance
    FROM savings_buckets
    WHERE profile_id = p_profile_id AND is_paused = false
    ORDER BY sort_order
  LOOP
    -- Check if bucket already received its monthly contribution this month
    SELECT COALESCE(SUM(CASE WHEN entry_type IN ('deposit','setup') THEN amount ELSE 0 END), 0)
    INTO v_already_contributed
    FROM savings_bucket_entries
    WHERE profile_id = p_profile_id AND bucket_id = b.id AND period_month = p_period_month;

    -- For recurring: skip if already contributed monthly_amount this month OR if full
    IF b.bucket_type = 'recurring' THEN
      IF v_already_contributed >= b.monthly_amount THEN CONTINUE; END IF;
      IF b.cached_balance >= b.full_amount THEN CONTINUE; END IF;
    END IF;

    v_monthly_total := v_monthly_total + b.monthly_amount;
  END LOOP;

  -- 3. Distribute remaining to buckets proportionally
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

      -- Proportional share
      v_share := b.monthly_amount / v_monthly_total;
      v_amount_to_bucket := LEAST(v_remaining * v_share, b.monthly_amount - v_already_contributed);

      -- For recurring, don't exceed full_amount
      IF b.bucket_type = 'recurring' AND b.cached_balance + v_amount_to_bucket > b.full_amount THEN
        v_amount_to_bucket := b.full_amount - b.cached_balance;
      END IF;

      IF v_amount_to_bucket > 0 THEN
        -- Check idempotency: don't insert if already exists
        BEGIN
          INSERT INTO savings_bucket_entries (profile_id, bucket_id, transaction_id, entry_type, amount, period_month)
          VALUES (p_profile_id, b.id, p_transaction_id, 'deposit', v_amount_to_bucket, p_period_month);
          v_inserted := true;
          v_remaining := v_remaining - v_amount_to_bucket;
        EXCEPTION WHEN unique_violation THEN
          v_inserted := false;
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

-- ============================================================
-- FUNCTION: savings_process_spend
-- Reduces a bucket's balance by the spend amount. If bucket goes negative,
-- tracks amount_lent from Emergency. For recurring buckets, advances
-- next_due_date by cadence_months when the bill posts.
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
  v_new_balance numeric;
BEGIN
  SELECT * INTO b FROM savings_buckets WHERE id = p_bucket_id AND profile_id = p_profile_id;
  IF NOT FOUND THEN RETURN; END IF;

  -- Insert spend entry (negative amount)
  BEGIN
    INSERT INTO savings_bucket_entries (profile_id, bucket_id, transaction_id, entry_type, amount, period_month)
    VALUES (p_profile_id, p_bucket_id, p_transaction_id, 'spend', -p_amount, p_period_month);
  EXCEPTION WHEN unique_violation THEN
    RETURN; -- already processed
  END;

  -- Advance next_due_date for recurring buckets when the bill posts
  -- Heuristic: spend amount >= 50% of full_amount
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

-- ============================================================
-- FUNCTION: savings_reverse_transaction
-- Reverses all entries for a transaction by inserting 'reversal' entries.
-- Then recalculates balances.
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
  -- Get profile_id from first entry
  SELECT profile_id INTO v_profile_id FROM savings_bucket_entries WHERE transaction_id = p_transaction_id LIMIT 1;
  IF v_profile_id IS NULL THEN RETURN; END IF;

  -- Insert reversal entries for each existing entry (that hasn't already been reversed)
  FOR e IN
    SELECT * FROM savings_bucket_entries
    WHERE transaction_id = p_transaction_id
    AND entry_type != 'reversal'
  LOOP
    -- Check if reversal already exists
    IF NOT EXISTS (
      SELECT 1 FROM savings_bucket_entries
      WHERE transaction_id = p_transaction_id
      AND bucket_id IS NOT DISTINCT FROM e.bucket_id
      AND entry_type = 'reversal'
    ) THEN
      INSERT INTO savings_bucket_entries (profile_id, bucket_id, transaction_id, entry_type, amount, period_month)
      VALUES (e.profile_id, e.bucket_id, p_transaction_id, 'reversal', -e.amount, e.period_month);
    END IF;
  END LOOP;

  PERFORM savings_recalculate_balances(v_profile_id);
END;
$$;

-- ============================================================
-- FUNCTION: savings_process_transaction
-- Core function called by trigger. Determines if transaction is a deposit
-- into savings account or a spend on a bucket's linked expense account.
-- Idempotent due to unique constraint.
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

  -- Only process posted transactions
  IF t.status != 'posted' THEN
    -- If not posted, reverse any prior entries for this transaction
    PERFORM savings_reverse_transaction(p_transaction_id);
    RETURN;
  END IF;

  -- Get config for this profile
  SELECT * INTO v_config FROM savings_config WHERE profile_id = t.profile_id;
  IF NOT FOUND THEN RETURN; END IF;

  -- If no savings account configured, nothing to do
  IF v_config.savings_account_id IS NULL THEN RETURN; END IF;

  v_period_month := to_char(COALESCE(t.user_date, t.date), 'YYYY-MM');

  -- CASE 1: Deposit INTO savings account (expense/income categorized to the savings account)
  -- This means category_account_id = savings_account_id and type = 'income'
  -- OR bank_account_id = savings_account_id and type = 'income' (money in)
  IF t.category_account_id = v_config.savings_account_id AND t.type = 'income' THEN
    -- Check if already processed
    SELECT COUNT(*) INTO v_existing_count
    FROM savings_bucket_entries
    WHERE transaction_id = p_transaction_id AND entry_type = 'deposit';

    IF v_existing_count = 0 THEN
      -- First reverse any prior entries (in case of recategorization)
      PERFORM savings_reverse_transaction(p_transaction_id);
      PERFORM savings_process_deposit(t.profile_id, p_transaction_id, t.amount, v_period_month);
    END IF;
    RETURN;
  END IF;

  -- CASE 2: Spend on a bucket's linked expense account
  -- The transaction's category_account_id matches a bucket's linked_expense_account_id
  SELECT * INTO v_bucket
  FROM savings_buckets
  WHERE profile_id = t.profile_id
  AND linked_expense_account_id = t.category_account_id
  LIMIT 1;

  IF FOUND THEN
    -- Check if already processed
    SELECT COUNT(*) INTO v_existing_count
    FROM savings_bucket_entries
    WHERE transaction_id = p_transaction_id AND entry_type = 'spend';

    IF v_existing_count = 0 THEN
      -- First reverse any prior entries (in case of recategorization)
      PERFORM savings_reverse_transaction(p_transaction_id);
      PERFORM savings_process_spend(t.profile_id, p_transaction_id, v_bucket.id, t.amount, v_period_month);
    END IF;
    RETURN;
  END IF;

  -- If transaction doesn't match anything, reverse any prior entries (recategorized away)
  PERFORM savings_reverse_transaction(p_transaction_id);
END;
$$;

-- ============================================================
-- TRIGGER: Process savings when transaction changes
-- ============================================================

CREATE OR REPLACE FUNCTION savings_transaction_trigger_fn()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER SET search_path = public
AS $$
BEGIN
  PERFORM savings_process_transaction(NEW.id);
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trigger_savings_transaction ON transactions;
CREATE TRIGGER trigger_savings_transaction
  AFTER INSERT OR UPDATE OF status, category_account_id, amount, bank_account_id ON transactions
  FOR EACH ROW
  EXECUTE FUNCTION savings_transaction_trigger_fn();

-- BEFORE DELETE trigger to reverse entries before the row is gone
CREATE OR REPLACE FUNCTION savings_transaction_delete_trigger_fn()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER SET search_path = public
AS $$
BEGIN
  PERFORM savings_reverse_transaction(OLD.id);
  RETURN OLD;
END;
$$;

DROP TRIGGER IF EXISTS trigger_savings_transaction_delete ON transactions;
CREATE TRIGGER trigger_savings_transaction_delete
  BEFORE DELETE ON transactions
  FOR EACH ROW
  EXECUTE FUNCTION savings_transaction_delete_trigger_fn();

-- ============================================================
-- FUNCTION: savings_get_summary
-- Returns a JSON summary for the frontend.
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
      'linked_expense_account_id', b.linked_expense_account_id
    )
    ORDER BY b.sort_order
  ) INTO v_buckets
  FROM savings_buckets b
  WHERE b.profile_id = p_profile_id;

  -- Total saved = emergency core + surplus + all bucket balances
  SELECT COALESCE(SUM(cached_balance), 0) INTO v_total_saved
  FROM savings_buckets WHERE profile_id = p_profile_id;
  v_total_saved := v_total_saved + (v_emergency_detail->>'core')::numeric + (v_emergency_detail->>'surplus')::numeric;

  -- Monthly set-aside = emergency refill needed + all non-full bucket monthly amounts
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
    'monthly_setaside', v_monthly_setaside
  );
END;
$$;

-- ============================================================
-- FUNCTION EXECUTE PERMISSIONS
-- ============================================================

REVOKE EXECUTE ON FUNCTION savings_setup(uuid, uuid, numeric, numeric) FROM anon;
GRANT EXECUTE ON FUNCTION savings_setup(uuid, uuid, numeric, numeric) TO authenticated;

REVOKE EXECUTE ON FUNCTION savings_process_transaction(uuid) FROM anon;
GRANT EXECUTE ON FUNCTION savings_process_transaction(uuid) TO authenticated;

REVOKE EXECUTE ON FUNCTION savings_process_deposit(uuid, uuid, numeric, text) FROM anon;
GRANT EXECUTE ON FUNCTION savings_process_deposit(uuid, uuid, numeric, text) TO authenticated;

REVOKE EXECUTE ON FUNCTION savings_process_spend(uuid, uuid, uuid, numeric, text) FROM anon;
GRANT EXECUTE ON FUNCTION savings_process_spend(uuid, uuid, uuid, numeric, text) TO authenticated;

REVOKE EXECUTE ON FUNCTION savings_reverse_transaction(uuid) FROM anon;
GRANT EXECUTE ON FUNCTION savings_reverse_transaction(uuid) TO authenticated;

REVOKE EXECUTE ON FUNCTION savings_recalculate_balances(uuid) FROM anon;
GRANT EXECUTE ON FUNCTION savings_recalculate_balances(uuid) TO authenticated;

REVOKE EXECUTE ON FUNCTION savings_get_emergency_balance(uuid) FROM anon;
GRANT EXECUTE ON FUNCTION savings_get_emergency_balance(uuid) TO authenticated;

REVOKE EXECUTE ON FUNCTION savings_get_emergency_detail(uuid) FROM anon;
GRANT EXECUTE ON FUNCTION savings_get_emergency_detail(uuid) TO authenticated;

REVOKE EXECUTE ON FUNCTION savings_get_summary(uuid) FROM anon;
GRANT EXECUTE ON FUNCTION savings_get_summary(uuid) TO authenticated;
