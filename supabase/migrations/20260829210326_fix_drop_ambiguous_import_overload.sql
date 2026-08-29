/*
# Fix: drop ambiguous 4-param import_demo_transactions overload

## Problem
The previous migration created a 4-parameter version of
import_demo_transactions (with p_category_account_id) but the revert
migration created a new 3-parameter version without dropping the
4-param one. PostgreSQL now sees two functions with the same name
and can't resolve which to call when setup_sample_data invokes it
with 3 arguments.

## Fix
Drop the 4-parameter overload so only the 3-parameter version remains.
*/

DROP FUNCTION IF EXISTS public.import_demo_transactions(uuid, uuid, jsonb, uuid);
