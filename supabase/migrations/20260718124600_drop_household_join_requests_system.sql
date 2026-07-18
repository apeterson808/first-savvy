/*
# Drop household join requests system

## Summary
Removes the `household_join_requests` table and all its associated RPC functions,
plus the `auto_accept_pending_invitations` function. The join-by-request flow is
replaced by the single `household_invitations` system: an inviter sends an
invitation, and the invitee accepts it from the Family Web Canvas (grayed-out
node). New users who sign up after being invited also see the pending node and
accept manually — auto-accept on signup is removed.

## Changes
1. Drop RPC functions:
   - `request_join_household`
   - `approve_household_request`
   - `decline_household_request`
   - `cancel_household_request`
   - `auto_accept_pending_invitations`
2. Drop table:
   - `household_join_requests` (with CASCADE so dependent objects are removed)
3. Security:
   - Any RLS policies on `household_join_requests` are removed with the table.

## Notes
- `household_invitations` and its functions (`accept_household_invitation`,
  `decline_household_invitation`, `cancel_household_invitation`,
  `add_household_member_direct`) are kept untouched.
- This migration is idempotent — uses IF EXISTS everywhere.
*/

DROP FUNCTION IF EXISTS public.request_join_household;
DROP FUNCTION IF EXISTS public.approve_household_request;
DROP FUNCTION IF EXISTS public.decline_household_request;
DROP FUNCTION IF EXISTS public.cancel_household_request;
DROP FUNCTION IF EXISTS public.auto_accept_pending_invitations;

DROP TABLE IF EXISTS public.household_join_requests CASCADE;
