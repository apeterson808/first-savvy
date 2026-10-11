/*
# Fix reversal: when a spend is reversed, also reverse matching reimbursed entries

## Problem
When a bucket spend is deleted or recategorized, the reversal negates the 'spend' 
and 'reimburse_owed' entries. But if a transfer already reimbursed that amount,
the 'reimbursed' entry (from a different transaction) remains. This makes
to_reimburse go negative, which is conceptually wrong.

## Fix
When reversing a 'reimburse_owed' entry, also reverse a matching 'reimbursed'
entry (from any transaction, oldest first) up to the reversed amount. This ensures
that deleting a spend after it was reimbursed restores both sides correctly.

The invariant still held even with the negative to_reimburse, but this fix
makes the state semantically correct: to_reimburse should never be negative.
*/

CREATE OR REPLACE FUNCTION savings_reverse_transaction(p_transaction_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER SET search_path = public
AS $$
DECLARE
  e RECORD;
  v_profile_id uuid;
  v_reimburse_reversed numeric := 0;
  v_amount_to_reverse numeric;
  v_oldest_reimbursed RECORD;
BEGIN
  SELECT profile_id INTO v_profile_id FROM savings_bucket_entries WHERE transaction_id = p_transaction_id LIMIT 1;
  IF v_profile_id IS NULL THEN RETURN; END IF;

  FOR e IN
    SELECT * FROM savings_bucket_entries
    WHERE transaction_id = p_transaction_id
    AND entry_type != 'reversal'
    ORDER BY created_at
  LOOP
    -- Check if a reversal already exists for this specific entry
    IF NOT EXISTS (
      SELECT 1 FROM savings_bucket_entries
      WHERE transaction_id = p_transaction_id
      AND reversed_entry_id = e.id
    ) THEN
      INSERT INTO savings_bucket_entries (profile_id, bucket_id, transaction_id, entry_type, amount, period_month, reversed_entry_id)
      VALUES (e.profile_id, e.bucket_id, p_transaction_id, 'reversal', -e.amount, e.period_month, e.id);

      -- If this is a reimburse_owed entry being reversed, also reverse matching reimbursed entries
      IF e.entry_type = 'reimburse_owed' AND e.amount > 0 THEN
        v_amount_to_reverse := e.amount - v_reimburse_reversed;
        WHILE v_amount_to_reverse > 0 LOOP
          -- Find the oldest unreversed reimbursed entry for this profile
          SELECT * INTO v_oldest_reimbursed
          FROM savings_bucket_entries
          WHERE profile_id = v_profile_id
          AND entry_type = 'reimbursed'
          AND id NOT IN (
            SELECT reversed_entry_id FROM savings_bucket_entries
            WHERE profile_id = v_profile_id AND entry_type = 'reversal'
          )
          ORDER BY created_at
          LIMIT 1;

          IF NOT FOUND THEN EXIT; END IF;

          IF v_oldest_reimbursed.amount <= v_amount_to_reverse THEN
            -- Reverse the entire reimbursed entry
            INSERT INTO savings_bucket_entries (profile_id, bucket_id, transaction_id, entry_type, amount, period_month, reversed_entry_id)
            VALUES (v_profile_id, NULL, p_transaction_id, 'reversal', -v_oldest_reimbursed.amount, v_oldest_reimbursed.period_month, v_oldest_reimbursed.id);
            v_reimburse_reversed := v_reimburse_reversed + v_oldest_reimbursed.amount;
            v_amount_to_reverse := v_amount_to_reverse - v_oldest_reimbursed.amount;
          ELSE
            -- Partial reversal: only reverse the needed amount
            INSERT INTO savings_bucket_entries (profile_id, bucket_id, transaction_id, entry_type, amount, period_month, reversed_entry_id)
            VALUES (v_profile_id, NULL, p_transaction_id, 'reversal', -v_amount_to_reverse, v_oldest_reimbursed.period_month, v_oldest_reimbursed.id);
            v_reimburse_reversed := v_reimburse_reversed + v_amount_to_reverse;
            v_amount_to_reverse := 0;
          END IF;
        END LOOP;
      END IF;
    END IF;
  END LOOP;

  PERFORM savings_recalculate_balances(v_profile_id);
END;
$$;

REVOKE EXECUTE ON FUNCTION savings_reverse_transaction(uuid) FROM anon;
GRANT EXECUTE ON FUNCTION savings_reverse_transaction(uuid) TO authenticated;
