/*
  # Allow children to read trips they participate in

  ## Problem
  The trips and trip_participants tables only allow access via profile_memberships.
  Children logged in directly have no profile_memberships rows, so they cannot see
  any trips — including active vacation trips they're participating in.

  ## Fix
  Add SELECT policies on both tables that grant children read access to trips
  where they have a trip_participants record.
*/

-- Allow children to read trips they are a participant in
CREATE POLICY "Children can view trips they participate in"
  ON trips FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1
      FROM trip_participants tp
      JOIN child_profiles cp ON cp.id = tp.child_profile_id
      WHERE tp.trip_id = trips.id
        AND cp.user_id = auth.uid()
        AND cp.is_active = true
    )
  );

-- Allow children to read their own trip_participants rows
CREATE POLICY "Children can view own trip participants"
  ON trip_participants FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1
      FROM child_profiles cp
      WHERE cp.id = trip_participants.child_profile_id
        AND cp.user_id = auth.uid()
        AND cp.is_active = true
    )
  );
