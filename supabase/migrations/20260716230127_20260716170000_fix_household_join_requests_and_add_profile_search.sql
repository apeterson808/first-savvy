/*
# Fix household_join_requests constraints and add profile search function

## Summary

This migration does two things:
1. Drops the overly restrictive CHECK constraints on `household_join_requests`
   that prevent the `role` column from storing normalized relationship types
   (e.g. `spouse_partner`, `sibling`) and prevent `status = 'cancelled'`.
2. Adds a new `search_profiles_by_email` SECURITY DEFINER function that lets
   an authenticated user search for another user's personal/household profile
   by email address, so they can request to join that household.

## Changes

### 1. household_join_requests table — constraint fixes
- Drop `household_join_requests_role_check` (was: role IN ('spouse_full','spouse_view'))
  The `role` column now accepts any text value, matching the normalized
  relationship types used by `approve_household_request` (spouse_partner,
  sibling, child_of_member, parent_of_member, caregiver_managed, other).
- Drop `household_join_requests_status_check` (was: status IN
  ('pending','approved','declined'))
  The `cancel_household_request` function sets status = 'cancelled', which
  the old constraint rejected. New constraint allows 'cancelled' too.

### 2. New function: search_profiles_by_email(p_email text)
- Returns: TABLE(profile_id uuid, display_name text, profile_type text,
  household_name text, owner_user_id uuid)
- Searches `auth.users` by email (case-insensitive), joins to
  `profile_memberships` + `profiles` to find the target user's
  personal or household profile (not deleted).
- SECURITY DEFINER so it can read auth.users.
- Only returns profiles the searcher is NOT already a member of.
- Only returns personal/household profiles (not business).
- Granted to authenticated role.

## Security
- No RLS changes needed (function is SECURITY DEFINER with explicit auth check).
- The function only exposes profile_id, display_name, profile_type,
  household_name, and owner_user_id — no sensitive data.
*/

-- ── 1. Fix CHECK constraints ──────────────────────────────────────────────

ALTER TABLE household_join_requests DROP CONSTRAINT IF EXISTS household_join_requests_role_check;
ALTER TABLE household_join_requests DROP CONSTRAINT IF EXISTS household_join_requests_status_check;

ALTER TABLE household_join_requests ADD CONSTRAINT household_join_requests_status_check
  CHECK (status IN ('pending', 'approved', 'declined', 'cancelled'));

-- ── 2. Profile search function ────────────────────────────────────────────

CREATE OR REPLACE FUNCTION public.search_profiles_by_email(p_email text)
RETURNS TABLE(
  profile_id uuid,
  display_name text,
  profile_type text,
  household_name text,
  owner_user_id uuid
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  v_searcher_id uuid := auth.uid();
  v_target_user_id uuid;
BEGIN
  IF v_searcher_id IS NULL THEN
    RAISE EXCEPTION 'Not authenticated';
  END IF;

  -- Find the target user by email (case-insensitive)
  SELECT au.id INTO v_target_user_id
  FROM auth.users au
  WHERE lower(au.email) = lower(p_email)
  LIMIT 1;

  IF v_target_user_id IS NULL THEN
    RETURN;
  END IF;

  -- Prevent self-search
  IF v_target_user_id = v_searcher_id THEN
    RETURN;
  END IF;

  -- Return the target user's personal or household profile (not deleted, not business)
  RETURN QUERY
  SELECT
    p.id AS profile_id,
    p.display_name,
    p.profile_type,
    p.household_name,
    pm.user_id AS owner_user_id
  FROM profiles p
  JOIN profile_memberships pm ON pm.profile_id = p.id
  WHERE pm.user_id = v_target_user_id
    AND pm.role = 'owner'
    AND p.is_deleted = false
    AND p.profile_type IN ('personal', 'household')
    -- Exclude profiles the searcher is already a member of
    AND NOT EXISTS (
      SELECT 1 FROM profile_memberships pm2
      WHERE pm2.profile_id = p.id AND pm2.user_id = v_searcher_id
    );
END;
$$;

GRANT EXECUTE ON FUNCTION public.search_profiles_by_email(text) TO authenticated;
