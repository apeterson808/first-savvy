/*
# Lock down household_task_grabs: browser gets SELECT only

1. Plain-English summary
   - New tables in this database receive default table-level grants that
     include INSERT/UPDATE/DELETE for anon and authenticated. Combined
     with the read-only policy that is confusing, and while RLS would
     still block writes (no write policies exist), the requirement is
     explicit: no direct insert, update or delete on the claims table.
   - Revokes ALL write privileges from anon, authenticated (and public)
     on `household_task_grabs`, keeping only SELECT for authenticated.
     Writes happen exclusively through the four SECURITY DEFINER
     functions (claim / approve / reject / withdraw), which run as the
     table owner and are unaffected by these revokes.

2. Security
   - REVOKE ALL ON household_task_grabs FROM anon, authenticated;
   - GRANT SELECT only, to authenticated (same as before).
   - No policies change: the single SELECT policy remains the row filter.
   - Idempotent: revokes are safe to re-run.
*/

REVOKE ALL ON household_task_grabs FROM anon, authenticated;
GRANT SELECT ON household_task_grabs TO authenticated;
