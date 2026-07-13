/*
# Add owner-based SELECT policy to profiles table

## Problem
Creating a new profile (business or family) was failing with a 403 RLS error
when trying to insert into `profile_memberships`. The root cause is a circular
dependency:

1. profiles INSERT succeeds (policy: user_id = auth.uid())
2. profile_memberships INSERT policy checks: EXISTS (SELECT 1 FROM profiles
   WHERE profiles.id = ... AND profiles.user_id = auth.uid())
3. That SELECT on profiles hits the profiles SELECT RLS policy: has_profile_access(id)
4. has_profile_access() queries profile_memberships for the new profile_id
5. No membership exists yet → returns false → profiles SELECT returns nothing
6. profile_memberships INSERT CHECK fails with 403 (circular deadlock)

## Fix
Add a second SELECT policy on profiles that allows users to see profiles where
they are the owner (user_id = auth.uid()) directly, without requiring a
profile_memberships record. This breaks the circular dependency so that the
profile_memberships INSERT policy can verify ownership during bootstrapping.

## Changes
- profiles: new SELECT policy "Owners can view their own profiles"
  USING (user_id = auth.uid())

This policy runs in addition to the existing "Users can view profiles they
have access to" policy (membership-based). Any row matching EITHER policy
is visible.
*/

DROP POLICY IF EXISTS "Owners can view their own profiles" ON profiles;
CREATE POLICY "Owners can view their own profiles"
  ON profiles FOR SELECT
  TO authenticated
  USING (user_id = auth.uid());
