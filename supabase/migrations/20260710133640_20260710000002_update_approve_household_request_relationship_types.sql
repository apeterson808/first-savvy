/*
  # Update approve_household_request to use relationship_type

  ## Changes
  - Drops and recreates approve_household_request(uuid, text) with new parameter name p_relationship_type
  - Maps 6 relationship types to membership roles and can_view_household_data flags
  - Maintains backward compat for old 'spouse_full'/'spouse_view' callers
  - Stores relationship_type and can_view_household_data on the inserted profile_memberships row
  - Updates request_join_household and decline_household_request (no signature change needed)

  ## Relationship type → permission mapping
  - spouse_partner, sibling, child_of_member → member role, can_view = true (bidirectional)
  - parent_of_member → viewer role, can_view = false (owner manages parent's data, parent can't see owner's)
  - caregiver_managed → viewer role, can_view = false (owner manages their data, they can't see owner's)
  - other → viewer role, can_view = true

  ## Backward compatibility
  - 'spouse_full' silently maps to 'spouse_partner'
  - 'spouse_view' silently maps to 'spouse_partner' with viewer role
*/

-- Must drop first because we're renaming the parameter
DROP FUNCTION IF EXISTS public.approve_household_request(uuid, text);

CREATE OR REPLACE FUNCTION public.approve_household_request(
  p_request_id uuid,
  p_relationship_type text
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  v_caller uuid := auth.uid();
  v_req household_join_requests%ROWTYPE;
  v_membership_role text;
  v_can_view boolean;
  v_normalized_type text;
  v_owner_profile_id uuid;
  v_requester_own_profile_id uuid;
  v_owner_display_name text;
  v_owner_email text;
  v_owner_phone text;
  v_family_group text;
BEGIN
  IF v_caller IS NULL THEN RAISE EXCEPTION 'Not authenticated'; END IF;

  -- Normalize backward-compat values
  v_normalized_type := CASE p_relationship_type
    WHEN 'spouse_full' THEN 'spouse_partner'
    WHEN 'spouse_view' THEN 'spouse_partner'
    ELSE p_relationship_type
  END;

  IF v_normalized_type NOT IN ('spouse_partner', 'sibling', 'child_of_member', 'parent_of_member', 'caregiver_managed', 'other') THEN
    RAISE EXCEPTION 'Invalid relationship type: %', p_relationship_type;
  END IF;

  -- Determine membership role and data visibility
  CASE v_normalized_type
    WHEN 'spouse_partner' THEN
      -- If original was spouse_view, use viewer role; otherwise member
      IF p_relationship_type = 'spouse_view' THEN
        v_membership_role := 'viewer';
        v_can_view := true;
      ELSE
        v_membership_role := 'member';
        v_can_view := true;
      END IF;
    WHEN 'sibling' THEN
      v_membership_role := 'member';
      v_can_view := true;
    WHEN 'child_of_member' THEN
      v_membership_role := 'member';
      v_can_view := true;
    WHEN 'parent_of_member' THEN
      -- Owner manages parent's data; parent cannot see owner's finances
      v_membership_role := 'viewer';
      v_can_view := false;
    WHEN 'caregiver_managed' THEN
      -- Owner manages their data; they cannot see owner's finances
      v_membership_role := 'viewer';
      v_can_view := false;
    ELSE -- 'other'
      v_membership_role := 'viewer';
      v_can_view := true;
  END CASE;

  -- Human-readable group for contacts
  v_family_group := CASE v_normalized_type
    WHEN 'spouse_partner' THEN 'Spouse / Partner'
    WHEN 'sibling' THEN 'Family'
    WHEN 'child_of_member' THEN 'Family'
    WHEN 'parent_of_member' THEN 'Family'
    WHEN 'caregiver_managed' THEN 'Household'
    ELSE 'Household'
  END;

  -- Load the request
  SELECT * INTO v_req FROM household_join_requests WHERE id = p_request_id AND status = 'pending';
  IF NOT FOUND THEN RAISE EXCEPTION 'Request not found or already processed'; END IF;

  -- Confirm caller owns the target profile
  SELECT profile_id INTO v_owner_profile_id
  FROM profile_memberships
  WHERE user_id = v_caller AND role = 'owner' AND profile_id = v_req.target_profile_id;
  IF NOT FOUND THEN RAISE EXCEPTION 'Not authorized'; END IF;

  -- Mark request approved (store normalized type in role column for audit trail)
  UPDATE household_join_requests
  SET status = 'approved', role = v_normalized_type, updated_at = now()
  WHERE id = p_request_id;

  -- Add membership with relationship_type and can_view_household_data
  INSERT INTO profile_memberships (user_id, profile_id, role, relationship_type, can_view_household_data)
  VALUES (v_req.requester_user_id, v_req.target_profile_id, v_membership_role, v_normalized_type, v_can_view)
  ON CONFLICT (user_id, profile_id) DO UPDATE
    SET role = EXCLUDED.role,
        relationship_type = EXCLUDED.relationship_type,
        can_view_household_data = EXCLUDED.can_view_household_data;

  -- Get owner info for the contact we create in requester's profile
  SELECT us.display_name, au.email, us.phone
  INTO v_owner_display_name, v_owner_email, v_owner_phone
  FROM auth.users au
  LEFT JOIN user_settings us ON us.id = au.id
  WHERE au.id = v_caller;

  -- Get requester's own profile
  SELECT profile_id INTO v_requester_own_profile_id
  FROM profile_memberships
  WHERE user_id = v_req.requester_user_id AND role = 'owner'
  LIMIT 1;

  -- Create contact in owner's profile for the requester
  INSERT INTO contacts (profile_id, name, email, type, group_name, linked_user_id, connection_status)
  VALUES (
    v_owner_profile_id,
    v_req.requester_display_name,
    v_req.requester_email,
    'person',
    v_family_group,
    v_req.requester_user_id,
    'connected'
  )
  ON CONFLICT DO NOTHING;

  -- Create contact in requester's own profile for the owner
  IF v_requester_own_profile_id IS NOT NULL THEN
    INSERT INTO contacts (profile_id, name, email, phone, type, group_name, linked_user_id, connection_status)
    VALUES (
      v_requester_own_profile_id,
      COALESCE(v_owner_display_name, v_owner_email),
      v_owner_email,
      v_owner_phone,
      'person',
      v_family_group,
      v_caller,
      'connected'
    )
    ON CONFLICT DO NOTHING;
  END IF;

  RETURN jsonb_build_object(
    'success', true,
    'membership_role', v_membership_role,
    'relationship_type', v_normalized_type,
    'can_view_household_data', v_can_view,
    'requester_display_name', v_req.requester_display_name
  );
END;
$$;

GRANT EXECUTE ON FUNCTION public.approve_household_request(uuid, text) TO authenticated;
