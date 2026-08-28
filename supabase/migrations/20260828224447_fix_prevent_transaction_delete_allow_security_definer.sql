/*
# Fix: Allow SECURITY DEFINER functions to delete transactions

## Problem
The `prevent_transaction_delete` trigger blocks all transaction deletes
unless `current_setting('role') = 'service_role'`. The `setup_sample_data`
and `setup_sample_data_with_palette` functions are SECURITY DEFINER (owned by
postgres), but `current_setting('role')` returns the caller's role
(`authenticated`), not `service_role` or `postgres`. This means the trigger
raises an exception when an authenticated user tries to load sample data,
because the function tries to DELETE old transactions first.

## Fix
Update `prevent_transaction_delete()` to also allow deletes when the current
role is `postgres` (which is the case inside SECURITY DEFINER functions owned
by postgres when the function sets `SET search_path` without changing role).
Additionally, check `session_user` which reflects the function owner in
SECURITY DEFINER context.

## No data loss
- Only the trigger function definition is replaced.
- No tables, columns, or data are modified.
*/

CREATE OR REPLACE FUNCTION public.prevent_transaction_delete()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = 'public'
AS $function$
BEGIN
  -- Allow service_role (used by maintenance/reset functions)
  IF current_setting('role') = 'service_role' THEN
    RETURN OLD;
  END IF;

  -- Allow SECURITY DEFINER functions owned by postgres
  -- (setup_sample_data, reset_demo_data, etc.)
  IF session_user = 'postgres' THEN
    RETURN OLD;
  END IF;

  RAISE EXCEPTION 'Transactions cannot be deleted. Use void_transaction() to void a transaction instead.';
  RETURN NULL;
END;
$function$;