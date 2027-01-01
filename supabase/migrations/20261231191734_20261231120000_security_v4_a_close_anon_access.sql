/*
# Close anonymous access to child data and anon-callable functions

1. Security changes
- Drops the anon SELECT policy on child_profiles (exposed pin_hash, pin_plaintext, date of birth).
- Revokes EXECUTE from PUBLIC and anon on every function in the public schema.
  Needed functions are re-granted precisely in later migrations.
- Grants service_role full table access so edge functions keep working.
*/

DROP POLICY IF EXISTS "Allow anonymous login lookups for child profiles"
  ON public.child_profiles;

DO $$
DECLARE fn record;
BEGIN
  FOR fn IN
    SELECT p.oid, pg_get_function_identity_arguments(p.oid) AS args, p.proname
    FROM pg_proc p
    JOIN pg_namespace n ON n.oid = p.pronamespace
    WHERE n.nspname = 'public'
  LOOP
    EXECUTE format('REVOKE EXECUTE ON FUNCTION public.%I(%s) FROM PUBLIC, anon', fn.proname, fn.args);
  END LOOP;
END $$;

GRANT ALL ON ALL TABLES IN SCHEMA public TO service_role;
GRANT ALL ON ALL SEQUENCES IN SCHEMA public TO service_role;
