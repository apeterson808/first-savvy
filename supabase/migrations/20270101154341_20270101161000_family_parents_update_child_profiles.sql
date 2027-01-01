/*
# Allow owner/co_owner/admin parents to update their family's child profiles

1. Plain-English summary
   - Completes "any parent role can check off a child's task, including
     updating the pending stars": the pending-star total lives on the
     child profile, and its update rule previously only recognized the
     profile owner, so a second parent's check-off could silently fail
     to bump pending stars.
   - Adds one RLS policy on `child_profiles` letting any authenticated
     parent with membership role 'owner', 'co_owner' or 'admin' (with
     can_view_household_data) update child profiles of their family.
     Active children can still update their own rows via existing policies.

2. Modified Tables
   - `child_profiles`: new UPDATE policy "Family parents can update child profiles".

3. Security
   - Policy scoped TO authenticated, ownership/membership checked with
     auth.uid() against profile_memberships. No new grants (authenticated
     already has table UPDATE grant).
   - Idempotent: DROP POLICY IF EXISTS before CREATE.
*/

DROP POLICY IF EXISTS "Family parents can update child profiles" ON child_profiles;

CREATE POLICY "Family parents can update child profiles"
ON child_profiles FOR UPDATE
TO authenticated
USING (
  EXISTS (
    SELECT 1 FROM profile_memberships pm
    WHERE pm.profile_id = child_profiles.parent_profile_id
      AND pm.user_id = auth.uid()
      AND pm.role IN ('owner', 'co_owner', 'admin')
      AND pm.can_view_household_data = true
  )
)
WITH CHECK (
  EXISTS (
    SELECT 1 FROM profile_memberships pm
    WHERE pm.profile_id = child_profiles.parent_profile_id
      AND pm.user_id = auth.uid()
      AND pm.role IN ('owner', 'co_owner', 'admin')
      AND pm.can_view_household_data = true
  )
);
