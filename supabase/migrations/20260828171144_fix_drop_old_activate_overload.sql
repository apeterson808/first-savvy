/*
# Fix: drop duplicate 10-param overload of activate_template_account

## Problem
Two overloads of `activate_template_account` exist:
  1. (uuid, integer, text, numeric, text, text, date, smallint, text, text)       — 10 params, no p_template_id
  2. (uuid, integer, text, numeric, text, text, date, smallint, text, text, uuid) — 11 params, with p_template_id

When the JS client calls the RPC with `p_template_id: null`, PostgreSQL cannot
decide which overload to invoke and throws:
  "Could not choose a best candidate function for activate_template_account"

This makes every account-creation attempt fail.

## Fix
Drop the old 10-param overload (the one WITHOUT p_template_id) so only the
11-param version remains. The 11-param version already handles
`p_template_id IS NULL` gracefully.

## Security
No RLS or policy changes. Only removes a stale function overload.
*/

DROP FUNCTION IF EXISTS public.activate_template_account(uuid, integer, text, numeric, text, text, date, smallint, text, text);
