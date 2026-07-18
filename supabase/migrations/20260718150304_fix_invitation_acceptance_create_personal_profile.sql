-- Fix: accept_household_invitation and add_household_member_direct raised
-- "Invitee has no personal profile" when the invitee had no personal/household
-- profile. Instead of erroring, create a personal profile for the invitee
-- (matching the behavior already in auto_accept_pending_invitations).

CREATE OR REPLACE FUNCTION public.accept_household_invitation(p_invitation_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_invitation household_invitations%ROWTYPE;
  v_inviter_profile profiles%ROWTYPE;
  v_invitee_profile profiles%ROWTYPE;
  v_invitee_email text;
  v_membership_role text;
  v_can_view boolean;
  v_contact_id uuid;
  v_reciprocal_contact_id uuid;
BEGIN
  -- Get the invitation
  SELECT * INTO v_invitation FROM household_invitations WHERE id = p_invitation_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Invitation not found';
  END IF;

  IF v_invitation.status != 'pending' THEN
    RAISE EXCEPTION 'Invitation is no longer pending (status: %)', v_invitation.status;
  END IF;

  -- Verify the caller is the invitee
  IF auth.uid() IS NULL OR auth.uid() != v_invitation.invitee_user_id THEN
    RAISE EXCEPTION 'Only the invitee can accept this invitation';
  END IF;

  -- Get the inviter's profile
  SELECT * INTO v_inviter_profile FROM profiles WHERE id = v_invitation.inviter_profile_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Inviter profile not found';
  END IF;

  -- Get the invitee's personal profile (non-deleted)
  SELECT * INTO v_invitee_profile
  FROM profiles
  WHERE user_id = v_invitation.invitee_user_id
    AND profile_type IN ('personal', 'household')
    AND is_deleted = false
  LIMIT 1;

  -- If invitee's profile is deleted, un-delete it
  IF NOT FOUND THEN
    UPDATE profiles SET is_deleted = false, household_status = NULL
    WHERE user_id = v_invitation.invitee_user_id
      AND profile_type = 'personal'
      AND is_deleted = true;

    SELECT * INTO v_invitee_profile
    FROM profiles
    WHERE user_id = v_invitation.invitee_user_id
      AND profile_type = 'personal'
      AND is_deleted = false
    LIMIT 1;
  END IF;

  -- If still no profile, create a personal profile for the invitee
  IF NOT FOUND THEN
    SELECT email INTO v_invitee_email
    FROM auth.users
    WHERE id = v_invitation.invitee_user_id;

    INSERT INTO profiles (user_id, profile_type, display_name, is_deleted)
    VALUES (v_invitation.invitee_user_id, 'personal', COALESCE(v_invitee_email, 'New User'), false)
    RETURNING * INTO v_invitee_profile;

    INSERT INTO profile_memberships (profile_id, user_id, role)
    VALUES (v_invitee_profile.id, v_invitation.invitee_user_id, 'owner');
  END IF;

  -- Determine membership role and visibility based on relationship type
  v_membership_role := CASE v_invitation.relationship_type
    WHEN 'spouse_partner' THEN 'co_owner'
    WHEN 'sibling' THEN 'member'
    WHEN 'child_of_member' THEN 'member'
    WHEN 'parent_of_member' THEN 'viewer'
    WHEN 'caregiver_managed' THEN 'viewer'
    ELSE 'viewer'
  END;

  v_can_view := CASE v_invitation.relationship_type
    WHEN 'spouse_partner' THEN true
    WHEN 'sibling' THEN true
    WHEN 'child_of_member' THEN true
    WHEN 'parent_of_member' THEN false
    WHEN 'caregiver_managed' THEN false
    ELSE true
  END;

  -- Create or update membership for invitee on inviter's profile
  INSERT INTO profile_memberships (profile_id, user_id, role, relationship_type, can_view_household_data)
  VALUES (v_invitation.inviter_profile_id, v_invitation.invitee_user_id, v_membership_role, v_invitation.relationship_type, v_can_view)
  ON CONFLICT (profile_id, user_id) DO UPDATE
    SET role = EXCLUDED.role,
        relationship_type = EXCLUDED.relationship_type,
        can_view_household_data = EXCLUDED.can_view_household_data;

  -- If spouse_partner with co_owner role, convert inviter's profile to household type
  IF v_invitation.relationship_type = 'spouse_partner' AND v_membership_role = 'co_owner' THEN
    UPDATE profiles SET profile_type = 'household' WHERE id = v_invitation.inviter_profile_id AND profile_type = 'personal';

    -- Also create reciprocal membership: inviter becomes co_owner on invitee's profile
    INSERT INTO profile_memberships (profile_id, user_id, role, relationship_type, can_view_household_data)
    VALUES (v_invitee_profile.id, v_invitation.inviter_user_id, 'co_owner', 'spouse_partner', v_invitation.inviter_can_view_invitee_data)
    ON CONFLICT (profile_id, user_id) DO UPDATE
      SET role = EXCLUDED.role,
          relationship_type = EXCLUDED.relationship_type,
          can_view_household_data = EXCLUDED.can_view_household_data;
  ELSIF v_invitation.inviter_can_view_invitee_data THEN
    -- For non-spouse relationships, create a viewer membership on the invitee's profile if they opted in
    INSERT INTO profile_memberships (profile_id, user_id, role, relationship_type, can_view_household_data)
    VALUES (v_invitee_profile.id, v_invitation.inviter_user_id, 'viewer', v_invitation.relationship_type, true)
    ON CONFLICT (profile_id, user_id) DO UPDATE
      SET role = EXCLUDED.role,
          relationship_type = EXCLUDED.relationship_type,
          can_view_household_data = EXCLUDED.can_view_household_data;
  END IF;

  -- Create reciprocal contacts if they don't already exist
  -- Contact for the invitee on the inviter's profile (if not already there)
  IF v_invitation.contact_id IS NOT NULL THEN
    -- Update the existing contact to be linked
    UPDATE contacts
    SET linked_user_id = v_invitation.invitee_user_id,
        connection_status = 'connected',
        merge_status = 'linked'
    WHERE id = v_invitation.contact_id;
  ELSE
    -- Create a contact for the invitee on the inviter's profile
    INSERT INTO contacts (profile_id, name, type, family_role, linked_user_id, connection_status, merge_status)
    VALUES (v_invitation.inviter_profile_id,
            COALESCE(v_invitee_profile.display_name, 'Household Member'),
            'person',
            v_invitation.relationship_type,
            v_invitation.invitee_user_id,
            'connected',
            'linked')
    ON CONFLICT DO NOTHING
    RETURNING id INTO v_contact_id;
  END IF;

  -- Create a contact for the inviter on the invitee's profile (reciprocal)
  INSERT INTO contacts (profile_id, name, type, family_role, linked_user_id, connection_status, merge_status)
  VALUES (v_invitee_profile.id,
          COALESCE(v_inviter_profile.display_name, 'Household Member'),
          'person',
          v_invitation.relationship_type,
          v_invitation.inviter_user_id,
          'connected',
          'linked')
  ON CONFLICT DO NOTHING
  RETURNING id INTO v_reciprocal_contact_id;

  -- Mark invitation as accepted
  UPDATE household_invitations
  SET status = 'accepted', responded_at = now(), invitee_profile_id = v_invitee_profile.id
  WHERE id = p_invitation_id;

  -- Clear invitee's household_status if it was pending
  UPDATE profiles SET household_status = NULL WHERE id = v_invitee_profile.id AND household_status = 'pending';

  RETURN jsonb_build_object(
    'success', true,
    'membership_role', v_membership_role,
    'can_view_household_data', v_can_view,
    'invitee_profile_id', v_invitee_profile.id
  );
END;
$$;

CREATE OR REPLACE FUNCTION public.add_household_member_direct(p_invitation_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = 'public'
AS $function$
DECLARE
  v_invitation household_invitations%ROWTYPE;
  v_inviter_profile profiles%ROWTYPE;
  v_invitee_profile profiles%ROWTYPE;
  v_invitee_email text;
  v_membership_role text;
  v_can_view boolean;
  v_contact_id uuid;
  v_reciprocal_contact_id uuid;
BEGIN
  -- Get the invitation
  SELECT * INTO v_invitation FROM household_invitations WHERE id = p_invitation_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Invitation not found';
  END IF;

  IF v_invitation.status != 'pending' THEN
    RAISE EXCEPTION 'Invitation is no longer pending (status: %)', v_invitation.status;
  END IF;

  -- Verify the caller is the inviter (not the invitee)
  IF auth.uid() IS NULL OR auth.uid() != v_invitation.inviter_user_id THEN
    RAISE EXCEPTION 'Only the inviter can directly add a household member';
  END IF;

  -- Get the inviter's profile
  SELECT * INTO v_inviter_profile FROM profiles WHERE id = v_invitation.inviter_profile_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Inviter profile not found';
  END IF;

  -- Get the invitee's personal profile
  SELECT * INTO v_invitee_profile
  FROM profiles
  WHERE user_id = v_invitation.invitee_user_id
  AND profile_type IN ('personal', 'household')
  AND is_deleted = false
  LIMIT 1;

  -- If invitee's profile is deleted, un-delete it
  IF NOT FOUND THEN
    UPDATE profiles SET is_deleted = false, household_status = NULL
    WHERE user_id = v_invitation.invitee_user_id
    AND profile_type = 'personal'
    AND is_deleted = true;

    SELECT * INTO v_invitee_profile
    FROM profiles
    WHERE user_id = v_invitation.invitee_user_id
    AND profile_type = 'personal'
    AND is_deleted = false
    LIMIT 1;
  END IF;

  -- If still no profile, create a personal profile for the invitee
  IF NOT FOUND THEN
    SELECT email INTO v_invitee_email
    FROM auth.users
    WHERE id = v_invitation.invitee_user_id;

    INSERT INTO profiles (user_id, profile_type, display_name, is_deleted)
    VALUES (v_invitation.invitee_user_id, 'personal', COALESCE(v_invitee_email, 'New User'), false)
    RETURNING * INTO v_invitee_profile;

    INSERT INTO profile_memberships (profile_id, user_id, role)
    VALUES (v_invitee_profile.id, v_invitation.invitee_user_id, 'owner');
  END IF;

  -- Determine role and visibility (same mapping as accept_household_invitation)
  v_membership_role := CASE v_invitation.relationship_type
    WHEN 'spouse_partner' THEN 'co_owner'
    WHEN 'sibling' THEN 'member'
    WHEN 'child_of_member' THEN 'member'
    WHEN 'parent_of_member' THEN 'viewer'
    WHEN 'caregiver_managed' THEN 'viewer'
    ELSE 'viewer'
  END;

  v_can_view := CASE v_invitation.relationship_type
    WHEN 'spouse_partner' THEN true
    WHEN 'sibling' THEN true
    WHEN 'child_of_member' THEN true
    WHEN 'parent_of_member' THEN false
    WHEN 'caregiver_managed' THEN false
    ELSE true
  END;

  -- Create or update membership for invitee on inviter's profile
  INSERT INTO profile_memberships (profile_id, user_id, role, relationship_type, can_view_household_data)
  VALUES (v_invitation.inviter_profile_id, v_invitation.invitee_user_id, v_membership_role, v_invitation.relationship_type, v_can_view)
  ON CONFLICT (profile_id, user_id) DO UPDATE
  SET role = EXCLUDED.role,
      relationship_type = EXCLUDED.relationship_type,
      can_view_household_data = EXCLUDED.can_view_household_data;

  -- If spouse_partner with co_owner, convert inviter's profile to household + reciprocal membership
  IF v_invitation.relationship_type = 'spouse_partner' AND v_membership_role = 'co_owner' THEN
    UPDATE profiles SET profile_type = 'household'
    WHERE id = v_invitation.inviter_profile_id AND profile_type = 'personal';

    INSERT INTO profile_memberships (profile_id, user_id, role, relationship_type, can_view_household_data)
    VALUES (v_invitee_profile.id, v_invitation.inviter_user_id, 'co_owner', 'spouse_partner', v_invitation.inviter_can_view_invitee_data)
    ON CONFLICT (profile_id, user_id) DO UPDATE
    SET role = EXCLUDED.role,
        relationship_type = EXCLUDED.relationship_type,
        can_view_household_data = EXCLUDED.can_view_household_data;
  ELSIF v_invitation.inviter_can_view_invitee_data THEN
    INSERT INTO profile_memberships (profile_id, user_id, role, relationship_type, can_view_household_data)
    VALUES (v_invitee_profile.id, v_invitation.inviter_user_id, 'viewer', v_invitation.relationship_type, true)
    ON CONFLICT (profile_id, user_id) DO UPDATE
    SET role = EXCLUDED.role,
        relationship_type = EXCLUDED.relationship_type,
        can_view_household_data = EXCLUDED.can_view_household_data;
  END IF;

  -- Link the existing contact to the invitee
  IF v_invitation.contact_id IS NOT NULL THEN
    UPDATE contacts
    SET linked_user_id = v_invitation.invitee_user_id,
        connection_status = 'connected',
        merge_status = 'linked'
    WHERE id = v_invitation.contact_id;
  ELSE
    INSERT INTO contacts (profile_id, name, type, family_role, linked_user_id, connection_status, merge_status)
    VALUES (v_invitation.inviter_profile_id,
      COALESCE(v_invitee_profile.display_name, 'Household Member'),
      'person',
      v_invitation.relationship_type,
      v_invitation.invitee_user_id,
      'connected',
      'linked')
    ON CONFLICT DO NOTHING
    RETURNING id INTO v_contact_id;
  END IF;

  -- Create reciprocal contact on invitee's profile
  INSERT INTO contacts (profile_id, name, type, family_role, linked_user_id, connection_status, merge_status)
  VALUES (v_invitee_profile.id,
    COALESCE(v_inviter_profile.display_name, 'Household Member'),
    'person',
    v_invitation.relationship_type,
    v_invitation.inviter_user_id,
    'connected',
    'linked')
  ON CONFLICT DO NOTHING
  RETURNING id INTO v_reciprocal_contact_id;

  -- Mark invitation as accepted
  UPDATE household_invitations
  SET status = 'accepted', responded_at = now(), invitee_profile_id = v_invitee_profile.id
  WHERE id = p_invitation_id;

  -- Clear invitee's pending household_status
  UPDATE profiles SET household_status = NULL
  WHERE id = v_invitee_profile.id AND household_status = 'pending';

  RETURN jsonb_build_object(
    'success', true,
    'membership_role', v_membership_role,
    'can_view_household_data', v_can_view,
    'invitee_profile_id', v_invitee_profile.id
  );
END;
$function$;
