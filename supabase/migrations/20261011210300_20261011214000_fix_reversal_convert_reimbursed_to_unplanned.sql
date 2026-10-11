/*
# Fix: reversing a reimbursed entry converts it to an unplanned withdrawal

## Problem
When a spend is deleted after it was already reimbursed by a transfer, reversing
the reimburse_owed entry also reverses the matched reimbursed entry. But the 
transfer still happened -- $2,650 left the savings account. Reversing the
reimbursed entry makes to_reimburse go back to $0 and total_saved goes back to
$14,000, but the real savings balance is $11,350. The invariant breaks.

## Fix
When reversing a reimbursed entry (because the original spend was deleted),
convert it to an unplanned withdrawal instead of simply negating it:
- Reduce Emergency surplus first, then Emergency core
- This preserves the invariant: the money really did leave savings

The reversal function already inserts a reversal of the reimburse_owed entry
(negating it). For the matched reimbursed entry, instead of a plain reversal,
insert a negative surplus entry (and negative deposit if surplus is exhausted)
to represent the unplanned withdrawal.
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
  v_surplus numeric;
  v_from_surplus numeric;
  v_from_core numeric;
BEGIN
  SELECT profile_id INTO v_profile_id FROM savings_bucket_entries WHERE transaction_id = p_transaction_id LIMIT 1;
  IF v_profile_id IS NULL THEN RETURN; END IF;

  FOR e IN
    SELECT * FROM savings_bucket_entries
    WHERE transaction_id = p_transaction_id
    AND entry_type != 'reversal'
    ORDER BY created_at
  LOOP
    IF NOT EXISTS (
      SELECT 1 FROM savings_bucket_entries
      WHERE transaction_id = p_transaction_id
      AND reversed_entry_id = e.id
    ) THEN
      INSERT INTO savings_bucket_entries (profile_id, bucket_id, transaction_id, entry_type, amount, period_month, reversed_entry_id)
      VALUES (e.profile_id, e.bucket_id, p_transaction_id, 'reversal', -e.amount, e.period_month, e.id);

      -- If this is a reimburse_owed entry being reversed, also handle matched reimbursed entries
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
            -- Reverse this reimbursed entry: convert to unplanned withdrawal
            -- Insert reversal of the reimbursed entry
            INSERT INTO savings_bucket_entries (profile_id, bucket_id, transaction_id, entry_type, amount, period_month, reversed_entry_id)
            VALUES (v_profile_id, NULL, p_transaction_id, 'reversal', -v_oldest_reimbursed.amount, v_oldest_reimbursed.period_month, v_oldest_reimbursed.id);

            -- Insert unplanned withdrawal: reduce surplus first, then core
            SELECT COALESCE(SUM(amount), 0) INTO v_surplus
            FROM savings_bucket_entries e2
            WHERE e2.profile_id = v_profile_id
            AND e2.bucket_id IS NULL
            AND (
              e2.entry_type = 'surplus'
              OR (e2.entry_type = 'reversal' AND e2.reversed_entry_id IS NOT NULL
                AND EXISTS (SELECT 1 FROM savings_bucket_entries orig WHERE orig.id = e2.reversed_entry_id AND orig.entry_type = 'surplus'))
            );

            v_from_surplus := LEAST(v_oldest_reimbursed.amount, GREATEST(0, v_surplus));
            IF v_from_surplus > 0 THEN
              INSERT INTO savings_bucket_entries (profile_id, bucket_id, transaction_id, entry_type, amount, period_month)
              VALUES (v_profile_id, NULL, p_transaction_id, 'surplus', -v_from_surplus, v_oldest_reimbursed.period_month);
            END IF;

            v_from_core := v_oldest_reimbursed.amount - v_from_surplus;
            IF v_from_core > 0 THEN
              INSERT INTO savings_bucket_entries (profile_id, bucket_id, transaction_id, entry_type, amount, period_month)
              VALUES (v_profile_id, NULL, p_transaction_id, 'deposit', -v_from_core, v_oldest_reimbursed.period_month);
            END IF;

            v_reimburse_reversed := v_reimburse_reversed + v_oldest_reimbursed.amount;
            v_amount_to_reverse := v_amount_to_reverse - v_oldest_reimbursed.amount;
          ELSE
            -- Partial reversal
            INSERT INTO savings_bucket_entries (profile_id, bucket_id, transaction_id, entry_type, amount, period_month, reversed_entry_id)
            VALUES (v_profile_id, NULL, p_transaction_id, 'reversal', -v_amount_to_reverse, v_oldest_reimbursed.period_month, v_oldest_reimbursed.id);

            SELECT COALESCE(SUM(amount), 0) INTO v_surplus
            FROM savings_bucket_entries e2
            WHERE e2.profile_id = v_profile_id
            AND e2.bucket_id IS NULL
            AND (
              e2.entry_type = 'surplus'
              OR (e2.entry_type = 'reversal' AND e2.reversed_entry_id IS NOT NULL
                AND EXISTS (SELECT 1 FROM savings_bucket_entries orig WHERE orig.id = e2.reversed_entry_id AND orig.entry_type = 'surplus'))
            );

            v_from_surplus := LEAST(v_amount_to_reverse, GREATEST(0, v_surplus));
            IF v_from_surplus > 0 THEN
              INSERT INTO savings_bucket_entries (profile_id, bucket_id, transaction_id, entry_type, amount, period_month)
              VALUES (v_profile_id, NULL, p_transaction_id, 'surplus', -v_from_surplus, v_oldest_reimbursed.period_month);
            END IF;

            v_from_core := v_amount_to_reverse - v_from_surplus;
            IF v_from_core > 0 THEN
              INSERT INTO savings_bucket_entries (profile_id, bucket_id, transaction_id, entry_type, amount, period_month)
              VALUES (v_profile_id, NULL, p_transaction_id, 'deposit', -v_from_core, v_oldest_reimbursed.period_month);
            END IF;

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
