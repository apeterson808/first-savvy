/*
# Drop old activate_template_account overload

The old 11-argument version (without p_bank_balance) shadows the new 12-argument version.
PostgreSQL resolves to the old one when the client calls the RPC with 11 named params.
Drop it so only the new version with p_bank_balance remains.
*/

DROP FUNCTION IF EXISTS public.activate_template_account(
  uuid, integer, text, numeric, text, text, date, smallint, text, text, uuid
);
