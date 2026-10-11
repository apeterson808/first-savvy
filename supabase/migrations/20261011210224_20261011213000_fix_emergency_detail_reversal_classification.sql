/*
# Fix emergency detail: classify reversal entries by their original entry type

## Problem
savings_get_emergency_detail counts all 'reversal' entries with bucket_id = NULL
as part of core. But reversals can negate any entry type (surplus, reimbursed,
deposit, etc.). A reversal of a 'reimbursed' entry was being incorrectly counted
as a core deduction, causing the core balance to drop by the reimbursed amount.

## Fix
Classify reversal entries by looking up the original entry's type via 
reversed_entry_id. A reversal of a 'surplus' entry counts as surplus, a reversal
of a 'deposit'/'setup'/'repay' entry counts as core, and a reversal of a
'reimbursed' or 'reimburse_owed' entry counts as neither (they affect to_reimburse,
not Emergency core or surplus).
*/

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
  -- Core = setup + deposit + repay entries (bucket_id IS NULL)
  -- PLUS reversals of those entry types (look up original via reversed_entry_id)
  SELECT COALESCE(SUM(amount), 0) INTO v_core
  FROM savings_bucket_entries e
  WHERE e.profile_id = p_profile_id
  AND e.bucket_id IS NULL
  AND (
    e.entry_type IN ('setup', 'deposit', 'repay')
    OR (
      e.entry_type = 'reversal' 
      AND e.reversed_entry_id IS NOT NULL
      AND EXISTS (
        SELECT 1 FROM savings_bucket_entries orig
        WHERE orig.id = e.reversed_entry_id
        AND orig.entry_type IN ('setup', 'deposit', 'repay')
      )
    )
  );

  -- Surplus = surplus entries (bucket_id IS NULL)
  -- PLUS reversals of surplus entries
  SELECT COALESCE(SUM(amount), 0) INTO v_surplus
  FROM savings_bucket_entries e
  WHERE e.profile_id = p_profile_id
  AND e.bucket_id IS NULL
  AND (
    e.entry_type = 'surplus'
    OR (
      e.entry_type = 'reversal'
      AND e.reversed_entry_id IS NOT NULL
      AND EXISTS (
        SELECT 1 FROM savings_bucket_entries orig
        WHERE orig.id = e.reversed_entry_id
        AND orig.entry_type = 'surplus'
      )
    )
  );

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

REVOKE EXECUTE ON FUNCTION savings_get_emergency_detail(uuid) FROM anon;
GRANT EXECUTE ON FUNCTION savings_get_emergency_detail(uuid) TO authenticated;

-- Also fix savings_get_emergency_balance the same way
CREATE OR REPLACE FUNCTION savings_get_emergency_balance(p_profile_id uuid)
RETURNS numeric
LANGUAGE plpgsql
SECURITY DEFINER SET search_path = public
AS $$
DECLARE
  v_core numeric;
  v_surplus numeric;
BEGIN
  SELECT COALESCE(SUM(amount), 0) INTO v_core
  FROM savings_bucket_entries e
  WHERE e.profile_id = p_profile_id
  AND e.bucket_id IS NULL
  AND (
    e.entry_type IN ('setup', 'deposit', 'repay')
    OR (
      e.entry_type = 'reversal'
      AND e.reversed_entry_id IS NOT NULL
      AND EXISTS (
        SELECT 1 FROM savings_bucket_entries orig
        WHERE orig.id = e.reversed_entry_id
        AND orig.entry_type IN ('setup', 'deposit', 'repay')
      )
    )
  );

  SELECT COALESCE(SUM(amount), 0) INTO v_surplus
  FROM savings_bucket_entries e
  WHERE e.profile_id = p_profile_id
  AND e.bucket_id IS NULL
  AND (
    e.entry_type = 'surplus'
    OR (
      e.entry_type = 'reversal'
      AND e.reversed_entry_id IS NOT NULL
      AND EXISTS (
        SELECT 1 FROM savings_bucket_entries orig
        WHERE orig.id = e.reversed_entry_id
        AND orig.entry_type = 'surplus'
      )
    )
  );

  RETURN v_core + v_surplus;
END;
$$;

REVOKE EXECUTE ON FUNCTION savings_get_emergency_balance(uuid) FROM anon;
GRANT EXECUTE ON FUNCTION savings_get_emergency_balance(uuid) TO authenticated;
