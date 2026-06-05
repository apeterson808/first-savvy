-- leave_household: removes the caller from a household they joined as a member/viewer.
-- Restores their own profile (un-soft-deletes it) and cleans up the membership.
CREATE OR REPLACE FUNCTION leave_household()
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user_id uuid;
  v_own_profile_id uuid;
BEGIN
  v_user_id := auth.uid();
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Not authenticated';
  END IF;

  -- Find the caller's own owner profile (the one that was soft-deleted when they joined)
  SELECT id INTO v_own_profile_id
  FROM profiles
  WHERE user_id = v_user_id
    AND role = 'owner'
  LIMIT 1;

  IF v_own_profile_id IS NULL THEN
    RAISE EXCEPTION 'No personal profile found';
  END IF;

  -- Remove membership rows for this user (non-owner roles)
  DELETE FROM profile_memberships
  WHERE user_id = v_user_id
    AND role IN ('member', 'viewer');

  -- Restore their own profile
  UPDATE profiles
  SET is_deleted = false,
      household_status = NULL,
      updated_at = now()
  WHERE id = v_own_profile_id;

  -- Mark the join request as cancelled so it doesn't re-trigger pending state
  UPDATE household_join_requests
  SET status = 'declined',
      updated_at = now()
  WHERE requester_user_id = v_user_id
    AND status = 'approved';

  RETURN jsonb_build_object('success', true);
END;
$$;

GRANT EXECUTE ON FUNCTION leave_household() TO authenticated;
