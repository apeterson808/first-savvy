/*
# Step 1: Update rpc_post_transaction to set journal entry source

Adds `source` column to the INSERT INTO journal_entries statement in
rpc_post_transaction. Sets source to 'import' when the transaction source
is 'api' (imported from Plaid/CSV/PDF/demo), and 'manual' otherwise.
*/

-- First, get the function signature so we can recreate it
-- The function is rpc_post_transaction(p_transaction_id uuid)

CREATE OR REPLACE FUNCTION rpc_post_transaction(p_transaction_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_tx             record;
  v_paired_tx      record;
  v_je_id          uuid;
  v_entry_number   text;
  v_bank_class     text;
  v_paired_bank_class text;
  v_suspense_id    uuid;
  v_category_id    uuid;
  v_paired_category_id uuid;
  v_amount         numeric;
  v_paired_amount  numeric;
  v_description    text;
  v_entry_type     text;
  v_bank_is_debit  boolean;
  v_line_num       integer;
  v_total_debits   numeric;
  v_total_credits  numeric;
  v_actor_user_id  uuid;
  v_actor_display_name text;
  v_split          record;
  v_je_source      text;
BEGIN
  SELECT * INTO v_tx FROM transactions WHERE id = p_transaction_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Transaction not found: %', p_transaction_id;
  END IF;

  IF NOT has_profile_access(v_tx.profile_id) THEN
    RAISE EXCEPTION 'Access denied';
  END IF;

  IF v_tx.status = 'voided' THEN
    RAISE EXCEPTION 'Cannot post a voided transaction';
  END IF;

  IF v_tx.status = 'posted' THEN
    RAISE EXCEPTION 'Transaction is already posted';
  END IF;

  -- Get bank account class
  SELECT class INTO v_bank_class
  FROM user_chart_of_accounts WHERE id = v_tx.bank_account_id;

  IF v_bank_class IS NULL THEN
    RAISE EXCEPTION 'Bank account not found or has no class';
  END IF;

  -- Category required (except transfers, credit card payments, splits)
  IF v_tx.type NOT IN ('transfer', 'credit_card_payment')
  AND v_tx.paired_transfer_id IS NULL
  AND COALESCE(v_tx.is_transfer_pair, false) = false
  AND COALESCE(v_tx.is_split, false) = false
  AND v_tx.category_account_id IS NULL THEN
    IF v_tx.type = 'income' AND v_bank_class = 'liability' THEN
      RAISE EXCEPTION 'Cannot post credit card payment: must be categorized or marked as a transfer first';
    ELSE
      RAISE EXCEPTION 'Cannot post transaction without a category. Please assign a category first.';
    END IF;
  END IF;

  -- Determine entry type
  v_entry_type := CASE v_tx.type
    WHEN 'income' THEN 'deposit'
    WHEN 'expense' THEN 'withdrawal'
    WHEN 'transfer' THEN 'transfer'
    WHEN 'credit_card_payment' THEN 'transfer'
    ELSE 'adjustment'
  END;

  -- Determine description
  v_description := COALESCE(v_tx.description, v_tx.original_description, 'Transaction');

  -- Determine actor
  v_actor_user_id := auth.uid();
  SELECT COALESCE(d.display_name, split_part(u.email, '@', 1)) INTO v_actor_display_name
  FROM auth.users u
  LEFT JOIN profiles d ON d.user_id = u.id
  WHERE u.id = v_actor_user_id;

  -- Determine journal entry source based on transaction source
  v_je_source := CASE WHEN v_tx.source = 'api' THEN 'import' ELSE 'manual' END;

  -- Generate entry number
  v_entry_number := get_next_je_number(v_tx.profile_id);

  -- Insert journal entry with explicit source
  INSERT INTO journal_entries (
    profile_id, user_id, entry_number, entry_date,
    description, status, entry_type, source,
    posted_at, posted_by, created_by_user_id
  ) VALUES (
    v_tx.profile_id, v_tx.user_id, v_entry_number,
    COALESCE(v_tx.date, CURRENT_DATE),
    v_description, 'posted', v_entry_type, v_je_source,
    now(), v_actor_user_id, v_tx.user_id
  ) RETURNING id INTO v_je_id;

  v_line_num := 0;

  IF v_tx.paired_transfer_id IS NOT NULL THEN
    -- Paired transfer: single shared JE with 4 lines
    SELECT * INTO v_paired_tx FROM transactions WHERE id = v_tx.paired_transfer_id;

    IF NOT FOUND THEN
      RAISE EXCEPTION 'Paired transaction not found';
    END IF;

    SELECT class INTO v_paired_bank_class
    FROM user_chart_of_accounts WHERE id = v_paired_tx.bank_account_id;

    v_amount := ABS(v_tx.amount);
    v_paired_amount := ABS(v_paired_tx.amount);

    -- Determine debit/credit for each bank account based on class
    -- Asset accounts: debit increases (money in), credit decreases (money out)
    -- Liability accounts (credit cards): credit increases (charge), debit decreases (payment)
    -- For transfers: money leaves one account, arrives at the other

    -- Line 1: From account (v_tx side)
    IF v_bank_class IN ('asset', 'expense') THEN
      -- Money leaving this account = credit
      v_line_num := v_line_num + 1;
      INSERT INTO journal_entry_lines (
        journal_entry_id, profile_id, user_id, account_id, line_number,
        debit_amount, credit_amount, description
      ) VALUES (
        v_je_id, v_tx.profile_id, v_tx.user_id, v_tx.bank_account_id, v_line_num,
        NULL, v_amount, v_description
      );
    ELSE
      -- Liability: money leaving = debit (paying down card)
      v_line_num := v_line_num + 1;
      INSERT INTO journal_entry_lines (
        journal_entry_id, profile_id, user_id, account_id, line_number,
        debit_amount, credit_amount, description
      ) VALUES (
        v_je_id, v_tx.profile_id, v_tx.user_id, v_tx.bank_account_id, v_line_num,
        v_amount, NULL, v_description
      );
    END IF;

    -- Line 2: To account (paired side)
    IF v_paired_bank_class IN ('asset', 'expense') THEN
      -- Money arriving = debit
      v_line_num := v_line_num + 1;
      INSERT INTO journal_entry_lines (
        journal_entry_id, profile_id, user_id, account_id, line_number,
        debit_amount, credit_amount, description
      ) VALUES (
        v_je_id, v_tx.profile_id, v_tx.user_id, v_paired_tx.bank_account_id, v_line_num,
        v_paired_amount, NULL, v_description
      );
    ELSE
      -- Liability: money arriving = credit (charge on card)
      v_line_num := v_line_num + 1;
      INSERT INTO journal_entry_lines (
        journal_entry_id, profile_id, user_id, account_id, line_number,
        debit_amount, credit_amount, description
      ) VALUES (
        v_je_id, v_tx.profile_id, v_tx.user_id, v_paired_tx.bank_account_id, v_line_num,
        NULL, v_paired_amount, v_description
      );
    END IF;

  ELSE
    -- Regular transaction (not paired transfer)
    v_amount := ABS(v_tx.amount);

    -- Line 1: Bank account
    IF v_tx.type IN ('income', 'transfer') AND v_bank_class = 'asset' THEN
      -- Income to asset account: debit bank
      v_line_num := v_line_num + 1;
      INSERT INTO journal_entry_lines (
        journal_entry_id, profile_id, user_id, account_id, line_number,
        debit_amount, credit_amount, description
      ) VALUES (
        v_je_id, v_tx.profile_id, v_tx.user_id, v_tx.bank_account_id, v_line_num,
        v_amount, NULL, v_description
      );
    ELSIF v_tx.type = 'expense' AND v_bank_class = 'asset' THEN
      -- Expense from asset account: credit bank
      v_line_num := v_line_num + 1;
      INSERT INTO journal_entry_lines (
        journal_entry_id, profile_id, user_id, account_id, line_number,
        debit_amount, credit_amount, description
      ) VALUES (
        v_je_id, v_tx.profile_id, v_tx.user_id, v_tx.bank_account_id, v_line_num,
        NULL, v_amount, v_description
      );
    ELSIF v_tx.type = 'income' AND v_bank_class = 'liability' THEN
      -- Credit card payment (income type on liability account): debit bank (paying down)
      v_line_num := v_line_num + 1;
      INSERT INTO journal_entry_lines (
        journal_entry_id, profile_id, user_id, account_id, line_number,
        debit_amount, credit_amount, description
      ) VALUES (
        v_je_id, v_tx.profile_id, v_tx.user_id, v_tx.bank_account_id, v_line_num,
        v_amount, NULL, v_description
      );
    ELSIF v_tx.type = 'expense' AND v_bank_class = 'liability' THEN
      -- Charge on credit card: credit bank
      v_line_num := v_line_num + 1;
      INSERT INTO journal_entry_lines (
        journal_entry_id, profile_id, user_id, account_id, line_number,
        debit_amount, credit_amount, description
      ) VALUES (
        v_je_id, v_tx.profile_id, v_tx.user_id, v_tx.bank_account_id, v_line_num,
        NULL, v_amount, v_description
      );
    ELSE
      -- Fallback: expense = credit bank, income = debit bank
      IF v_tx.type = 'income' THEN
        v_line_num := v_line_num + 1;
        INSERT INTO journal_entry_lines (
          journal_entry_id, profile_id, user_id, account_id, line_number,
          debit_amount, credit_amount, description
        ) VALUES (
          v_je_id, v_tx.profile_id, v_tx.user_id, v_tx.bank_account_id, v_line_num,
          v_amount, NULL, v_description
        );
      ELSE
        v_line_num := v_line_num + 1;
        INSERT INTO journal_entry_lines (
          journal_entry_id, profile_id, user_id, account_id, line_number,
          debit_amount, credit_amount, description
        ) VALUES (
          v_je_id, v_tx.profile_id, v_tx.user_id, v_tx.bank_account_id, v_line_num,
          NULL, v_amount, v_description
        );
      END IF;
    END IF;

    -- Line 2: Category account (or suspense if no category)
    IF v_tx.category_account_id IS NOT NULL THEN
      v_category_id := v_tx.category_account_id;
    ELSE
      -- Use suspense account
      SELECT id INTO v_suspense_id FROM user_chart_of_accounts
      WHERE profile_id = v_tx.profile_id AND account_number = '9990'
      LIMIT 1;
      v_category_id := COALESCE(v_suspense_id, v_tx.bank_account_id);
    END IF;

    IF v_tx.type = 'income' THEN
      -- Income: credit category
      v_line_num := v_line_num + 1;
      INSERT INTO journal_entry_lines (
        journal_entry_id, profile_id, user_id, account_id, line_number,
        debit_amount, credit_amount, description
      ) VALUES (
        v_je_id, v_tx.profile_id, v_tx.user_id, v_category_id, v_line_num,
        NULL, v_amount, v_description
      );
    ELSIF v_tx.type = 'expense' THEN
      -- Expense: debit category
      v_line_num := v_line_num + 1;
      INSERT INTO journal_entry_lines (
        journal_entry_id, profile_id, user_id, account_id, line_number,
        debit_amount, credit_amount, description
      ) VALUES (
        v_je_id, v_tx.profile_id, v_tx.user_id, v_category_id, v_line_num,
        v_amount, NULL, v_description
      );
    END IF;

    -- Handle splits
    IF COALESCE(v_tx.is_split, false) = true THEN
      FOR v_split IN SELECT * FROM transaction_splits WHERE transaction_id = p_transaction_id ORDER BY created_at
      LOOP
        v_line_num := v_line_num + 1;
        IF v_tx.type = 'income' THEN
          INSERT INTO journal_entry_lines (
            journal_entry_id, profile_id, user_id, account_id, line_number,
            debit_amount, credit_amount, description
          ) VALUES (
            v_je_id, v_tx.profile_id, v_tx.user_id, v_split.category_account_id, v_line_num,
            NULL, ABS(v_split.amount), v_split.description
          );
        ELSE
          INSERT INTO journal_entry_lines (
            journal_entry_id, profile_id, user_id, account_id, line_number,
            debit_amount, credit_amount, description
          ) VALUES (
            v_je_id, v_tx.profile_id, v_tx.user_id, v_split.category_account_id, v_line_num,
            ABS(v_split.amount), NULL, v_split.description
          );
        END IF;
      END LOOP;
    END IF;
  END IF;

  -- Validate balance
  SELECT COALESCE(SUM(debit_amount), 0), COALESCE(SUM(credit_amount), 0)
  INTO v_total_debits, v_total_credits
  FROM journal_entry_lines WHERE journal_entry_id = v_je_id;

  IF ABS(v_total_debits - v_total_credits) >= 0.01 THEN
    RAISE EXCEPTION 'Journal entry not balanced. Debits: %, Credits: %', v_total_debits, v_total_credits;
  END IF;

  -- Update transaction with journal entry id and set status to posted
  UPDATE transactions
  SET current_journal_entry_id = v_je_id,
      status = 'posted',
      posted_at = now(),
      posted_by = v_actor_user_id
  WHERE id = p_transaction_id;

  -- If paired, update paired transaction too
  IF v_tx.paired_transfer_id IS NOT NULL THEN
    UPDATE transactions
    SET current_journal_entry_id = v_je_id,
        status = 'posted',
        posted_at = now(),
        posted_by = v_actor_user_id
    WHERE id = v_tx.paired_transfer_id;
  END IF;

  -- Audit log
  INSERT INTO audit_logs (profile_id, user_id, actor_display_name, action, entity_type, entity_id, description, metadata)
  VALUES (
    v_tx.profile_id, v_actor_user_id, v_actor_display_name, 'post_transaction',
    'transaction', p_transaction_id,
    v_entry_number || ': ' || v_description,
    jsonb_build_object('entry_number', v_entry_number, 'journal_entry_id', v_je_id, 'transaction_id', p_transaction_id, 'amount', v_tx.amount)
  );

  RETURN jsonb_build_object('success', true, 'journal_entry_id', v_je_id, 'entry_number', v_entry_number);
END;
$$;