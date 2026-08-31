/*
# Fix ambiguous activate_template_account overload

## Problem
Two overloads of `activate_template_account` exist:
- 12 params (no p_parent_account_id)
- 13 params (with p_parent_account_id DEFAULT NULL)

The 13-param version has a DEFAULT on the last arg, so calling with 12 args
matches both overloads, causing "function is not unique" errors in
`setup_sample_data` and anywhere else that calls the 12-param form.

## Fix
Drop the 12-param overload. The 13-param overload already handles the
12-arg case via its DEFAULT, so all existing callers continue to work.
*/

DROP FUNCTION IF EXISTS public.activate_template_account(
  uuid, integer, text, numeric, text, text, date, smallint, text, text, uuid, numeric
);
