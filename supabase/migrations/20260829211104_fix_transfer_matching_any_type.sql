/*
# Fix transfer matching to work on uncategorized transactions

## Problem
Demo data imports transactions as type='income' or type='expense'.
The find_transfer_matches and auto_match_transfers functions both
filter for type='transfer' only, so they never find matches on freshly
imported data. Additionally, auto_match_transfers sets
paired_transfer_id but doesn't set the type column, so the UI never
shows "Bank Transfer" or "Credit Card Payment" as the category.

## Changes

### 1. find_transfer_matches
- Removed the `t.type = 'transfer'` filter on the candidate query.
- Also removed the `type = 'transfer'` requirement on the source
  transaction lookup (now accepts any pending transaction).
- Still requires opposite amount, different bank account, within 7 days.

### 2. auto_match_transfers
- Removed the `t.type = 'transfer'` filter.
- When auto-matching, now sets type='transfer' on both transactions
  (so the UI shows "Bank Transfer" in the category column) and
  preserves the original type in original_type for unpairing.
- Determines if the match involves a credit card account and sets
  type='credit_card_payment' instead of 'transfer' in that case.

### 3. pair_transfer_transactions
- Now determines whether either account is a credit card and sets
  type='credit_card_payment' instead of always 'transfer'.
- Saves original_type for both transactions so unpairing can restore it.

## Security
- No security changes. Functions remain SECURITY DEFINER where they were,
  authenticated-only.
*/

-- =============================================================
-- 1. find_transfer_matches — accept any pending transaction
-- =============================================================
CREATE OR REPLACE FUNCTION public.find_transfer_matches(
  p_transaction_id uuid,
  p_profile_id uuid
)
RETURNS TABLE(
  match_transaction_id uuid,
  confidence_score numeric,
  match_reasons jsonb
)
LANGUAGE plpgsql
SET search_path TO 'public'
AS $function$
DECLARE
  v_transaction record;
  v_target_amount numeric;
BEGIN
  SELECT * INTO v_transaction
  FROM transactions
  WHERE id = p_transaction_id
    AND profile_id = p_profile_id
    AND status = 'pending';

  IF NOT FOUND THEN
    RETURN;
  END IF;

  IF v_transaction.paired_transfer_id IS NOT NULL THEN
    RETURN;
  END IF;

  v_target_amount := v_transaction.amount * -1;

  RETURN QUERY
  SELECT
    t.id as match_transaction_id,
    (
      100 -
      (ABS(t.date - v_transaction.date) * 2) -
      (CASE
        WHEN LOWER(t.description) = LOWER(v_transaction.description) THEN 0
        ELSE 5
      END)
    )::numeric as confidence_score,
    jsonb_build_array(
      jsonb_build_object('reason', 'opposite_amount', 'value', t.amount),
      jsonb_build_object('reason', 'date_difference_days', 'value', ABS(t.date - v_transaction.date)),
      jsonb_build_object('reason', 'different_accounts', 'value', true)
    ) as match_reasons
  FROM transactions t
  WHERE t.profile_id = p_profile_id
    AND t.id != p_transaction_id
    AND t.status = 'pending'
    AND t.bank_account_id != v_transaction.bank_account_id
    AND t.amount = v_target_amount
    AND t.paired_transfer_id IS NULL
    AND ABS(t.date - v_transaction.date) <= 7
  ORDER BY confidence_score DESC
  LIMIT 10;
END;
$function$;

REVOKE ALL ON FUNCTION public.find_transfer_matches(uuid, uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.find_transfer_matches(uuid, uuid) TO authenticated;

-- =============================================================
-- 2. auto_match_transfers — match any pending, set type on pair
-- =============================================================
CREATE OR REPLACE FUNCTION public.auto_match_transfers(
  p_profile_id uuid,
  p_min_confidence numeric DEFAULT 90
)
RETURNS TABLE(matched_count integer, suggestion_count integer)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  v_match record;
  v_matched_count integer := 0;
  v_suggestion_count integer := 0;
  v_tx1 record;
  v_tx2 record;
  v_acc1 record;
  v_acc2 record;
  v_pair_type text;
BEGIN
  FOR v_match IN
    SELECT
      t.id as transaction_id,
      m.match_transaction_id,
      m.confidence_score,
      m.match_reasons
    FROM transactions t
    CROSS JOIN LATERAL find_transfer_matches(t.id, p_profile_id) m
    WHERE t.profile_id = p_profile_id
      AND t.status = 'pending'
      AND t.paired_transfer_id IS NULL
      AND m.confidence_score >= 70
  LOOP
    IF v_match.confidence_score >= p_min_confidence THEN
      BEGIN
        -- Fetch both transactions to determine pair type
        SELECT * INTO v_tx1 FROM transactions WHERE id = v_match.transaction_id;
        SELECT * INTO v_tx2 FROM transactions WHERE id = v_match.match_transaction_id;

        -- Determine if this is a credit card payment or a bank transfer
        SELECT * INTO v_acc1 FROM user_chart_of_accounts WHERE id = v_tx1.bank_account_id;
        SELECT * INTO v_acc2 FROM user_chart_of_accounts WHERE id = v_tx2.bank_account_id;

        IF v_acc1.account_type = 'credit_card' OR v_acc1.account_type = 'Credit Card'
           OR v_acc2.account_type = 'credit_card' OR v_acc2.account_type = 'Credit Card' THEN
          v_pair_type := 'credit_card_payment';
        ELSE
          v_pair_type := 'transfer';
        END IF;

        -- Pair both transactions and set type
        UPDATE transactions
        SET paired_transfer_id = v_match.match_transaction_id,
            is_transfer_pair = true,
            type = v_pair_type,
            original_type = COALESCE(original_type,
              CASE WHEN amount > 0 THEN 'income' ELSE 'expense' END)
        WHERE id = v_match.transaction_id AND paired_transfer_id IS NULL;

        UPDATE transactions
        SET paired_transfer_id = v_match.transaction_id,
            is_transfer_pair = true,
            type = v_pair_type,
            original_type = COALESCE(original_type,
              CASE WHEN amount > 0 THEN 'income' ELSE 'expense' END)
        WHERE id = v_match.match_transaction_id AND paired_transfer_id IS NULL;

        INSERT INTO transfer_match_suggestions (
          profile_id, transaction_1_id, transaction_2_id,
          confidence_score, match_reasons, status, auto_matched_at
        ) VALUES (
          p_profile_id, v_match.transaction_id, v_match.match_transaction_id,
          v_match.confidence_score, v_match.match_reasons, 'auto_matched', now()
        ) ON CONFLICT (transaction_1_id, transaction_2_id) DO NOTHING;

        v_matched_count := v_matched_count + 1;
      EXCEPTION WHEN OTHERS THEN
        CONTINUE;
      END;
    ELSE
      INSERT INTO transfer_match_suggestions (
        profile_id, transaction_1_id, transaction_2_id,
        confidence_score, match_reasons, status
      ) VALUES (
        p_profile_id, v_match.transaction_id, v_match.match_transaction_id,
        v_match.confidence_score, v_match.match_reasons, 'pending'
      ) ON CONFLICT (transaction_1_id, transaction_2_id) DO NOTHING;

      v_suggestion_count := v_suggestion_count + 1;
    END IF;
  END LOOP;

  RETURN QUERY SELECT v_matched_count, v_suggestion_count;
END;
$function$;

REVOKE ALL ON FUNCTION public.auto_match_transfers(uuid, numeric) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.auto_match_transfers(uuid, numeric) TO authenticated;

-- =============================================================
-- 3. pair_transfer_transactions — set CC payment vs transfer
-- =============================================================
CREATE OR REPLACE FUNCTION public.pair_transfer_transactions(
  p_tx_id_1 uuid,
  p_tx_id_2 uuid
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  v_tx1 record;
  v_tx2 record;
  v_acc1 record;
  v_acc2 record;
  v_pair_type text;
BEGIN
  SELECT * INTO v_tx1 FROM transactions WHERE id = p_tx_id_1;
  SELECT * INTO v_tx2 FROM transactions WHERE id = p_tx_id_2;

  IF NOT FOUND OR v_tx1 IS NULL THEN
    RAISE EXCEPTION 'Transaction 1 not found';
  END IF;
  IF NOT FOUND OR v_tx2 IS NULL THEN
    RAISE EXCEPTION 'Transaction 2 not found';
  END IF;

  IF NOT has_profile_access(v_tx1.profile_id) OR NOT has_profile_access(v_tx2.profile_id) THEN
    RAISE EXCEPTION 'Access denied';
  END IF;

  IF v_tx1.status != 'pending' OR v_tx2.status != 'pending' THEN
    RAISE EXCEPTION 'Both transactions must be pending to pair';
  END IF;

  -- Determine if this is a credit card payment or a bank transfer
  SELECT * INTO v_acc1 FROM user_chart_of_accounts WHERE id = v_tx1.bank_account_id;
  SELECT * INTO v_acc2 FROM user_chart_of_accounts WHERE id = v_tx2.bank_account_id;

  IF v_acc1.account_type = 'credit_card' OR v_acc1.account_type = 'Credit Card'
     OR v_acc2.account_type = 'credit_card' OR v_acc2.account_type = 'Credit Card' THEN
    v_pair_type := 'credit_card_payment';
  ELSE
    v_pair_type := 'transfer';
  END IF;

  UPDATE transactions SET
    paired_transfer_id = p_tx_id_2,
    is_transfer_pair = true,
    type = v_pair_type,
    original_type = COALESCE(original_type,
      CASE WHEN amount > 0 THEN 'income' ELSE 'expense' END)
  WHERE id = p_tx_id_1;

  UPDATE transactions SET
    paired_transfer_id = p_tx_id_1,
    is_transfer_pair = true,
    type = v_pair_type,
    original_type = COALESCE(original_type,
      CASE WHEN amount > 0 THEN 'income' ELSE 'expense' END)
  WHERE id = p_tx_id_2;

  RETURN jsonb_build_object('success', true, 'paired', true, 'pair_type', v_pair_type);
END;
$function$;

REVOKE ALL ON FUNCTION public.pair_transfer_transactions(uuid, uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.pair_transfer_transactions(uuid, uuid) TO authenticated;
