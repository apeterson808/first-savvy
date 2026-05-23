/*
  # Allow children to read their own trip star awards

  ## Problem
  trip_star_awards only allows access via profile_memberships.
  Children logged in directly cannot read their own star awards,
  so getTripStarTotals silently fails and the trip banner never renders.

  ## Fix
  Add a SELECT policy using a security definer function to avoid recursion.
*/

CREATE OR REPLACE FUNCTION child_has_trip_award(p_trip_id uuid, p_child_profile_id uuid, p_user_id uuid)
RETURNS boolean
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
STABLE
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM child_profiles cp
    WHERE cp.id = p_child_profile_id
      AND cp.user_id = p_user_id
      AND cp.is_active = true
  );
$$;

GRANT EXECUTE ON FUNCTION child_has_trip_award(uuid, uuid, uuid) TO authenticated;

CREATE POLICY "Children can view own trip star awards"
  ON trip_star_awards FOR SELECT
  TO authenticated
  USING (child_has_trip_award(trip_id, child_profile_id, auth.uid()));
