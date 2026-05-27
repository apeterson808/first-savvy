/*
  # Add UPDATE policy for trip_star_awards

  ## Problem
  There was no UPDATE RLS policy on trip_star_awards. When bankStarsForChild()
  tried to stamp banked_at on award rows, RLS silently blocked the update
  (0 rows affected, no error), so awards stayed with banked_at = NULL and
  the celebration kept reappearing on every login.

  ## Changes
  - Add UPDATE policy allowing household members (via profile_memberships) to
    update trip_star_awards rows for their trips — this covers both parents
    and child users whose auth.uid() is linked to the household.
  - Also allow child authenticated users to update their own award rows
    (needed when a child session calls bankStarsForChild directly).
*/

CREATE POLICY "Trip star awards update via memberships"
  ON trip_star_awards
  FOR UPDATE
  TO authenticated
  USING (
    trip_id IN (
      SELECT t.id
      FROM trips t
      JOIN profile_memberships pm ON pm.profile_id = t.profile_id
      WHERE pm.user_id = auth.uid()
    )
  )
  WITH CHECK (
    trip_id IN (
      SELECT t.id
      FROM trips t
      JOIN profile_memberships pm ON pm.profile_id = t.profile_id
      WHERE pm.user_id = auth.uid()
    )
  );
