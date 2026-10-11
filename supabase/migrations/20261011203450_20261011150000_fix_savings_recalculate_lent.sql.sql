/*
# Fix savings_recalculate_balances: correct amount_lent calculation

## Problem
The amount_lent calculation was summing all negative spend entries, which
overstated the lent amount. It should be: if the bucket's total balance is
negative, amount_lent = abs(balance). If balance is positive, amount_lent = 0.

## Fix
Simplify: amount_lent = GREATEST(0, -cached_balance). This is the actual
amount the bucket has borrowed from Emergency (its negative balance).
*/

CREATE OR REPLACE FUNCTION savings_recalculate_balances(p_profile_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER SET search_path = public
AS $$
DECLARE
  b RECORD;
  v_balance numeric;
BEGIN
  FOR b IN SELECT id FROM savings_buckets WHERE profile_id = p_profile_id LOOP
    SELECT COALESCE(SUM(amount), 0) INTO v_balance
    FROM savings_bucket_entries
    WHERE profile_id = p_profile_id AND bucket_id = b.id;

    UPDATE savings_buckets
    SET cached_balance = v_balance,
        cached_amount_lent = GREATEST(0, -v_balance)
    WHERE id = b.id;
  END LOOP;
END;
$$;

REVOKE EXECUTE ON FUNCTION savings_recalculate_balances(uuid) FROM anon;
GRANT EXECUTE ON FUNCTION savings_recalculate_balances(uuid) TO authenticated;

-- Recalculate with the fix
SELECT savings_recalculate_balances('761b9597-16b7-454d-9a64-861b60cffe13');
