/*
# Fix credit card account template and CC detection in transfer matching

## Problem 1
The sample data function activates the Citi Credit Card using template
account number 2100 (Mortgage) instead of 2000 (Credit Card). This gives
the credit card account_type='Long-Term Liability' and
account_detail='Mortgage', so the transfer matching logic can't detect
it as a credit card.

## Problem 2
The CC detection in pair_transfer_transactions and auto_match_transfers
only checks for account_type='credit_card' or 'Credit Card'. It should
also check account_detail for credit card-related values and check the
chart_of_accounts_templates table for the original template's
account_type.

## Fix
1. Update setup_sample_data to use account_number 2000 for the credit card.
2. Make CC detection in both functions check account_detail as well.
*/

-- =============================================================
-- 1. Update CC detection in pair_transfer_transactions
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
  v_is_cc boolean;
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

  SELECT * INTO v_acc1 FROM user_chart_of_accounts WHERE id = v_tx1.bank_account_id;
  SELECT * INTO v_acc2 FROM user_chart_of_accounts WHERE id = v_tx2.bank_account_id;

  v_is_cc := (
    v_acc1.account_type ILIKE '%credit card%' OR
    v_acc1.account_detail ILIKE '%credit card%' OR
    v_acc1.account_detail ILIKE '%credit%' OR
    v_acc2.account_type ILIKE '%credit card%' OR
    v_acc2.account_detail ILIKE '%credit card%' OR
    v_acc2.account_detail ILIKE '%credit%'
  );

  IF v_is_cc THEN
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

-- =============================================================
-- 2. Update CC detection in auto_match_transfers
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
  v_is_cc boolean;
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
        SELECT * INTO v_tx1 FROM transactions WHERE id = v_match.transaction_id;
        SELECT * INTO v_tx2 FROM transactions WHERE id = v_match.match_transaction_id;

        SELECT * INTO v_acc1 FROM user_chart_of_accounts WHERE id = v_tx1.bank_account_id;
        SELECT * INTO v_acc2 FROM user_chart_of_accounts WHERE id = v_tx2.bank_account_id;

        v_is_cc := (
          v_acc1.account_type ILIKE '%credit card%' OR
          v_acc1.account_detail ILIKE '%credit card%' OR
          v_acc1.account_detail ILIKE '%credit%' OR
          v_acc2.account_type ILIKE '%credit card%' OR
          v_acc2.account_detail ILIKE '%credit card%' OR
          v_acc2.account_detail ILIKE '%credit%'
        );

        IF v_is_cc THEN
          v_pair_type := 'credit_card_payment';
        ELSE
          v_pair_type := 'transfer';
        END IF;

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
-- 3. Fix setup_sample_data to use account_number 2000 for credit card
-- =============================================================
CREATE OR REPLACE FUNCTION public.setup_sample_data(p_profile_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  v_user_id uuid := auth.uid();
  v_has_access boolean;
  v_equity_id uuid;
  v_checking_id uuid;
  v_savings_id uuid;
  v_credit_id uuid;
  v_opening_date date;
  v_count int;
  v_chk_sum numeric;
  v_sav_sum numeric;
  v_cc_sum numeric;
BEGIN
  IF current_setting('role') <> 'service_role' THEN
    IF v_user_id IS NULL THEN
      RAISE EXCEPTION 'User must be authenticated';
    END IF;

    SELECT EXISTS(
      SELECT 1 FROM profile_memberships
      WHERE profile_id = p_profile_id AND user_id = v_user_id
    ) INTO v_has_access;

    IF NOT v_has_access THEN
      RAISE EXCEPTION 'You do not have access to this profile';
    END IF;
  END IF;

  PERFORM set_config('app.sample_data_reset', 'true', true);

  -- Full wipe
  DELETE FROM transfer_match_suggestions WHERE profile_id = p_profile_id;
  DELETE FROM profile_match_notifications WHERE recipient_profile_id = p_profile_id;

  DELETE FROM transaction_splits WHERE profile_id = p_profile_id;
  DELETE FROM transactions WHERE profile_id = p_profile_id;
  DELETE FROM journal_entry_lines WHERE profile_id = p_profile_id;
  DELETE FROM journal_entries WHERE profile_id = p_profile_id;
  DELETE FROM journal_entry_counters WHERE profile_id = p_profile_id;
  DELETE FROM audit_logs WHERE profile_id = p_profile_id;

  DELETE FROM budgets WHERE profile_id = p_profile_id;
  DELETE FROM transaction_rules WHERE profile_id = p_profile_id;

  DELETE FROM user_chart_of_accounts WHERE profile_id = p_profile_id;

  -- Create equity account (3000) fresh
  v_equity_id := activate_template_account(
    p_profile_id, 3000,
    NULL, 0, NULL, NULL, NULL,
    NULL::smallint, NULL, NULL, NULL::uuid, 0
  );

  v_opening_date := date_trunc('month', CURRENT_DATE) - INTERVAL '1 day';

  -- Activate the three bank accounts with opening balances
  v_checking_id := activate_template_account(
    p_profile_id, 1100,
    'Chase Checking', 5184.00, 'Chase', '1234', v_opening_date,
    NULL::smallint, 'Wallet', '#117ACA', NULL::uuid, 0.00
  );

  v_savings_id := activate_template_account(
    p_profile_id, 1100,
    'Chase Savings', 11800.00, 'Chase', '5678', v_opening_date,
    2::smallint, 'PiggyBank', '#0B7A3B', NULL::uuid, 0.00
  );

  -- Use account_number 2000 (Credit Card) instead of 2100 (Mortgage)
  v_credit_id := activate_template_account(
    p_profile_id, 2000,
    'Citi Credit Card', 2697.00, 'Citi', '9012', v_opening_date,
    NULL::smallint, 'CreditCard', '#003B70', NULL::uuid, 0.00
  );

  UPDATE user_chart_of_accounts SET credit_limit = 10000.00 WHERE id = v_credit_id;

  -- Chase Checking transactions (15)
  PERFORM import_demo_transactions(p_profile_id, v_checking_id,
    jsonb_build_array(
      jsonb_build_object('txn_date', CURRENT_DATE - 33, 'description', 'ACME CORP PAYROLL', 'amount', 3200.00, 'fitid', 'chk-lm-1'),
      jsonb_build_object('txn_date', CURRENT_DATE - 31, 'description', 'TRADER JOES', 'amount', -42.18, 'fitid', 'chk-lm-2'),
      jsonb_build_object('txn_date', CURRENT_DATE - 28, 'description', 'CITI CARD PAYMENT', 'amount', -850.00, 'fitid', 'chk-lm-3'),
      jsonb_build_object('txn_date', CURRENT_DATE - 25, 'description', 'TRANSFER TO SAVINGS', 'amount', -500.00, 'fitid', 'chk-lm-4'),
      jsonb_build_object('txn_date', CURRENT_DATE - 22, 'description', 'VERIZON WIRELESS', 'amount', -85.00, 'fitid', 'chk-lm-5'),
      jsonb_build_object('txn_date', CURRENT_DATE - 19, 'description', 'COSTCO WHOLESALE', 'amount', -156.32, 'fitid', 'chk-lm-6'),
      jsonb_build_object('txn_date', CURRENT_DATE - 17, 'description', 'ACME CORP PAYROLL', 'amount', 3200.00, 'fitid', 'chk-lm-7'),
      jsonb_build_object('txn_date', CURRENT_DATE - 14, 'description', 'CHEVRON GAS', 'amount', -48.75, 'fitid', 'chk-lm-8'),
      jsonb_build_object('txn_date', CURRENT_DATE - 10, 'description', 'COMED ELECTRIC BILL', 'amount', -124.50, 'fitid', 'chk-lm-9'),
      jsonb_build_object('txn_date', CURRENT_DATE - 6,  'description', 'AMAZON.COM PURCHASE', 'amount', -34.99, 'fitid', 'chk-lm-10'),
      jsonb_build_object('txn_date', CURRENT_DATE - 5,  'description', 'TRANSFER TO SAVINGS', 'amount', -500.00, 'fitid', 'chk-lm-11'),
      jsonb_build_object('txn_date', CURRENT_DATE - 3,  'description', 'WHOLE FOODS MARKET', 'amount', -87.43, 'fitid', 'chk-lm-12'),
      jsonb_build_object('txn_date', CURRENT_DATE - 2,  'description', 'ACME CORP PAYROLL', 'amount', 3200.00, 'fitid', 'chk-tm-1'),
      jsonb_build_object('txn_date', CURRENT_DATE - 1,  'description', 'SHELL GAS STATION', 'amount', -52.10, 'fitid', 'chk-tm-2'),
      jsonb_build_object('txn_date', CURRENT_DATE,      'description', 'NETFLIX SUBSCRIPTION', 'amount', -15.49, 'fitid', 'chk-tm-3')
    )
  );

  -- Chase Savings transactions (5)
  PERFORM import_demo_transactions(p_profile_id, v_savings_id,
    jsonb_build_array(
      jsonb_build_object('txn_date', CURRENT_DATE - 25, 'description', 'TRANSFER FROM CHECKING', 'amount', 500.00, 'fitid', 'sav-lm-1'),
      jsonb_build_object('txn_date', CURRENT_DATE - 20, 'description', 'INTEREST PAYMENT', 'amount', 12.83, 'fitid', 'sav-lm-2'),
      jsonb_build_object('txn_date', CURRENT_DATE - 10, 'description', 'INTEREST PAYMENT', 'amount', 13.41, 'fitid', 'sav-lm-3'),
      jsonb_build_object('txn_date', CURRENT_DATE - 5,  'description', 'TRANSFER FROM CHECKING', 'amount', 500.00, 'fitid', 'sav-tm-1'),
      jsonb_build_object('txn_date', CURRENT_DATE - 2,  'description', 'INTEREST PAYMENT', 'amount', 14.76, 'fitid', 'sav-tm-2')
    )
  );

  -- Citi Credit Card transactions (12)
  PERFORM import_demo_transactions(p_profile_id, v_credit_id,
    jsonb_build_array(
      jsonb_build_object('txn_date', CURRENT_DATE - 32, 'description', 'APPLE STORE PURCHASE', 'amount', -129.99, 'fitid', 'cc-lm-1'),
      jsonb_build_object('txn_date', CURRENT_DATE - 29, 'description', 'DOORDASH DELIVERY', 'amount', -28.45, 'fitid', 'cc-lm-2'),
      jsonb_build_object('txn_date', CURRENT_DATE - 28, 'description', 'PAYMENT FROM CHECKING', 'amount', 850.00, 'fitid', 'cc-lm-3'),
      jsonb_build_object('txn_date', CURRENT_DATE - 24, 'description', 'AMAZON PRIME', 'amount', -14.99, 'fitid', 'cc-lm-4'),
      jsonb_build_object('txn_date', CURRENT_DATE - 20, 'description', 'OLIVE GARDEN', 'amount', -62.30, 'fitid', 'cc-lm-5'),
      jsonb_build_object('txn_date', CURRENT_DATE - 16, 'description', 'BEST BUY', 'amount', -89.99, 'fitid', 'cc-lm-6'),
      jsonb_build_object('txn_date', CURRENT_DATE - 12, 'description', 'MARRIOTT HOTEL', 'amount', -245.00, 'fitid', 'cc-lm-7'),
      jsonb_build_object('txn_date', CURRENT_DATE - 8,  'description', 'COSTCO GAS', 'amount', -52.40, 'fitid', 'cc-lm-8'),
      jsonb_build_object('txn_date', CURRENT_DATE - 4,  'description', 'PANERA BREAD', 'amount', -16.85, 'fitid', 'cc-lm-9'),
      jsonb_build_object('txn_date', CURRENT_DATE - 3,  'description', 'ADOBE CREATIVE CLOUD', 'amount', -54.99, 'fitid', 'cc-tm-1'),
      jsonb_build_object('txn_date', CURRENT_DATE - 1,  'description', 'TARGET ONLINE', 'amount', -43.21, 'fitid', 'cc-tm-2'),
      jsonb_build_object('txn_date', CURRENT_DATE,      'description', 'UBER EATS', 'amount', -22.18, 'fitid', 'cc-tm-3')
    )
  );

  -- Recalculate bank balances
  SELECT COALESCE(sum(amount), 0) INTO v_chk_sum
  FROM transactions WHERE bank_account_id = v_checking_id;
  UPDATE user_chart_of_accounts SET bank_balance = 5184.00 + v_chk_sum
  WHERE id = v_checking_id;

  SELECT COALESCE(sum(amount), 0) INTO v_sav_sum
  FROM transactions WHERE bank_account_id = v_savings_id;
  UPDATE user_chart_of_accounts SET bank_balance = 11800.00 + v_sav_sum
  WHERE id = v_savings_id;

  SELECT COALESCE(sum(amount), 0) INTO v_cc_sum
  FROM transactions WHERE bank_account_id = v_credit_id;
  UPDATE user_chart_of_accounts SET bank_balance = -2697.00 + v_cc_sum
  WHERE id = v_credit_id;

  SELECT count(*) INTO v_count FROM transactions WHERE profile_id = p_profile_id;

  RETURN jsonb_build_object(
    'accounts_created', 4,
    'transactions_created', v_count,
    'checking_id', v_checking_id,
    'savings_id', v_savings_id,
    'credit_card_id', v_credit_id,
    'equity_id', v_equity_id
  );
END;
$function$;

REVOKE ALL ON FUNCTION public.setup_sample_data(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.setup_sample_data(uuid) TO authenticated;
