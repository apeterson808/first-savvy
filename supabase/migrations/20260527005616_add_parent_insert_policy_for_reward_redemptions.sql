/*
  # Add parent INSERT policy for reward_redemptions

  ## Problem
  Parents (household owners/admins) could not insert reward_redemptions rows
  because the only INSERT policy restricted inserts to the child's own auth.uid().
  This blocked the "Spend Stars at a Store" instant-spend feature entirely.

  ## Change
  Add an INSERT policy allowing household owners/admins to create redemption rows
  for any child profile belonging to their household.
*/

CREATE POLICY "Parents can create redemptions for their children"
  ON reward_redemptions
  FOR INSERT
  TO authenticated
  WITH CHECK (
    child_profile_id IN (
      SELECT cp.id
      FROM child_profiles cp
      JOIN profile_memberships pm ON pm.profile_id = cp.parent_profile_id
      WHERE pm.user_id = auth.uid()
        AND pm.role IN ('owner', 'admin')
    )
  );
