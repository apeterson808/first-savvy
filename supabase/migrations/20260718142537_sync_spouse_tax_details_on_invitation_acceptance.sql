/*
  Add marriage_date, filing_status, spouse_state_of_residence to household_invitations
  so they flow through the accept/direct-add paths, and sync them to the invitee's
  user_settings (only when those fields are currently null) on acceptance.

  Also updates auto_accept_pending_invitations to sync the same fields from
  contact_invitations into the new user's user_settings.
*/

-- 1. Add spouse tax columns to household_invitations
ALTER TABLE household_invitations
  ADD COLUMN IF NOT EXISTS marriage_date date,
  ADD COLUMN IF NOT EXISTS filing_status text,
  ADD COLUMN IF NOT EXISTS spouse_state_of_residence text;

-- Helper: sync spouse tax details to a user's user_settings (only fills nulls)
CREATE OR REPLACE FUNCTION public.sync_spouse_tax_to_user_settings(
  p_user_id uuid,
  p_marriage_date date,
  p_filing_status text,
  p_state_of_residence text
) RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $fn$
BEGIN
  UPDATE user_settings
  SET
    marriage_date      = COALESCE(marriage_date, p_marriage_date),
    filing_status      = COALESCE(filing_status, p_filing_status),
    state_of_residence = COALESCE(state_of_residence, p_state_of_residence)
  WHERE id = p_user_id;
END;
$fn$;

GRANT EXECUTE ON FUNCTION public.sync_spouse_tax_to_user_settings(uuid, date, text, text) TO authenticated;

-- 2. Update accept_household_invitation to sync spouse tax details
CREATE OR REPLACE FUNCTION accept_household_invitation(p_invitation_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_invitation household_invitations%ROWTYPE;
  v_inviter_profile profiles%ROWTYPE;
  v_invitee_profile profiles%ROWTYPE;
  v_membership_role text;
  v_can_view boolean;
  v_contact_id uuid;
  v_reciprocal_contact_id uuid;
BEGIN
  SELECT * INTO v_invitation FROM household_invitations WHERE id = p_invitation_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Invitation not found';
  END IF;

  IF v_invitation.status != 'pending' THEN
    RAISE EXCEPTION 'Invitation is no longer pending (status: %)', v_invitation.status;
  END IF;

  IF auth.uid() IS NULL OR auth.uid() != v_invitation.invitee_user_id THEN
    RAISE EXCEPTION 'Only the invitee can accept this invitation';
  END IF;

  SELECT * INTO v_inviter_profile FROM profiles WHERE id = v_invitation.inviter_profile_id;
  IF NOT FOUND THEN RAISE EXCEPTION 'Inviter profile not found'; END IF;

  SELECT * INTO v_invitee_profile
  FROM profiles
  WHERE user_id = v_invitation.invitee_user_id
    AND profile_type IN ('personal', 'household')
    AND is_deleted = false
  LIMIT 1;

  IF NOT FOUND THEN
    UPDATE profiles SET is_deleted = false, household_status = NULL
    WHERE user_id = v_invitation.invitee_user_id AND profile_type = 'personal' AND is_deleted = true;

    SELECT * INTO v_invitee_profile
    FROM profiles
    WHERE user_id = v_invitation.invitee_user_id AND profile_type = 'personal' AND is_deleted = false
    LIMIT 1;
  END IF;

  IF NOT FOUND THEN RAISE EXCEPTION 'Invitee has no personal profile'; END IF;

  v_membership_role := CASE v_invitation.relationship_type
    WHEN 'spouse_partner'    THEN 'co_owner'
    WHEN 'sibling'           THEN 'member'
    WHEN 'child_of_member'   THEN 'member'
    WHEN 'parent_of_member'  THEN 'viewer'
    WHEN 'caregiver_managed' THEN 'viewer'
    ELSE 'viewer'
  END;

  v_can_view := CASE v_invitation.relationship_type
    WHEN 'spouse_partner'    THEN true
    WHEN 'sibling'           THEN true
    WHEN 'child_of_member'   THEN true
    WHEN 'parent_of_member'  THEN false
    WHEN 'caregiver_managed' THEN false
    ELSE true
  END;

  INSERT INTO profile_memberships (profile_id, user_id, role, relationship_type, can_view_household_data)
  VALUES (v_invitation.inviter_profile_id, v_invitation.invitee_user_id, v_membership_role, v_invitation.relationship_type, v_can_view)
  ON CONFLICT (profile_id, user_id) DO UPDATE
    SET role = EXCLUDED.role, relationship_type = EXCLUDED.relationship_type, can_view_household_data = EXCLUDED.can_view_household_data;

  IF v_invitation.relationship_type = 'spouse_partner' AND v_membership_role = 'co_owner' THEN
    UPDATE profiles SET profile_type = 'household'
    WHERE id = v_invitation.inviter_profile_id AND profile_type = 'personal';

    INSERT INTO profile_memberships (profile_id, user_id, role, relationship_type, can_view_household_data)
    VALUES (v_invitee_profile.id, v_invitation.inviter_user_id, 'co_owner', 'spouse_partner', v_invitation.inviter_can_view_invitee_data)
    ON CONFLICT (profile_id, user_id) DO UPDATE
      SET role = EXCLUDED.role, relationship_type = EXCLUDED.relationship_type, can_view_household_data = EXCLUDED.can_view_household_data;

    -- Sync spouse tax details to BOTH users' settings (fill nulls only)
    PERFORM sync_spouse_tax_to_user_settings(
      v_invitation.invitee_user_id,
      v_invitation.marriage_date,
      v_invitation.filing_status,
      v_invitation.spouse_state_of_residence
    );
    PERFORM sync_spouse_tax_to_user_settings(
      v_invitation.inviter_user_id,
      v_invitation.marriage_date,
      v_invitation.filing_status,
      NULL  -- spouse_state_of_residence is the invitee's state, not the inviter's
    );

  ELSIF v_invitation.inviter_can_view_invitee_data THEN
    INSERT INTO profile_memberships (profile_id, user_id, role, relationship_type, can_view_household_data)
    VALUES (v_invitee_profile.id, v_invitation.inviter_user_id, 'viewer', v_invitation.relationship_type, true)
    ON CONFLICT (profile_id, user_id) DO UPDATE
      SET role = EXCLUDED.role, relationship_type = EXCLUDED.relationship_type, can_view_household_data = EXCLUDED.can_view_household_data;
  END IF;

  IF v_invitation.contact_id IS NOT NULL THEN
    UPDATE contacts SET linked_user_id = v_invitation.invitee_user_id, connection_status = 'connected', merge_status = 'linked'
    WHERE id = v_invitation.contact_id;
  ELSE
    INSERT INTO contacts (profile_id, name, type, family_role, linked_user_id, connection_status, merge_status)
    VALUES (v_invitation.inviter_profile_id, COALESCE(v_invitee_profile.display_name, 'Household Member'), 'person',
            v_invitation.relationship_type, v_invitation.invitee_user_id, 'connected', 'linked')
    ON CONFLICT DO NOTHING
    RETURNING id INTO v_contact_id;
  END IF;

  INSERT INTO contacts (profile_id, name, type, family_role, linked_user_id, connection_status, merge_status)
  VALUES (v_invitee_profile.id, COALESCE(v_inviter_profile.display_name, 'Household Member'), 'person',
          v_invitation.relationship_type, v_invitation.inviter_user_id, 'connected', 'linked')
  ON CONFLICT DO NOTHING
  RETURNING id INTO v_reciprocal_contact_id;

  UPDATE household_invitations
  SET status = 'accepted', responded_at = now(), invitee_profile_id = v_invitee_profile.id
  WHERE id = p_invitation_id;

  UPDATE profiles SET household_status = NULL
  WHERE id = v_invitee_profile.id AND household_status = 'pending';

  RETURN jsonb_build_object(
    'success', true,
    'membership_role', v_membership_role,
    'can_view_household_data', v_can_view,
    'invitee_profile_id', v_invitee_profile.id
  );
END;
$$;

-- 3. Update add_household_member_direct to sync spouse tax details
CREATE OR REPLACE FUNCTION public.add_household_member_direct(
  p_invitation_id uuid
) RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  v_invitation household_invitations%ROWTYPE;
  v_inviter_profile profiles%ROWTYPE;
  v_invitee_profile profiles%ROWTYPE;
  v_membership_role text;
  v_can_view boolean;
  v_contact_id uuid;
  v_reciprocal_contact_id uuid;
BEGIN
  SELECT * INTO v_invitation FROM household_invitations WHERE id = p_invitation_id;

  IF NOT FOUND THEN RAISE EXCEPTION 'Invitation not found'; END IF;
  IF v_invitation.status != 'pending' THEN RAISE EXCEPTION 'Invitation is no longer pending (status: %)', v_invitation.status; END IF;
  IF auth.uid() IS NULL OR auth.uid() != v_invitation.inviter_user_id THEN
    RAISE EXCEPTION 'Only the inviter can directly add a household member';
  END IF;

  SELECT * INTO v_inviter_profile FROM profiles WHERE id = v_invitation.inviter_profile_id;
  IF NOT FOUND THEN RAISE EXCEPTION 'Inviter profile not found'; END IF;

  SELECT * INTO v_invitee_profile
  FROM profiles
  WHERE user_id = v_invitation.invitee_user_id
    AND profile_type IN ('personal', 'household')
    AND is_deleted = false
  LIMIT 1;

  IF NOT FOUND THEN
    UPDATE profiles SET is_deleted = false, household_status = NULL
    WHERE user_id = v_invitation.invitee_user_id AND profile_type = 'personal' AND is_deleted = true;

    SELECT * INTO v_invitee_profile
    FROM profiles
    WHERE user_id = v_invitation.invitee_user_id AND profile_type = 'personal' AND is_deleted = false
    LIMIT 1;
  END IF;

  IF NOT FOUND THEN RAISE EXCEPTION 'Invitee has no personal profile'; END IF;

  v_membership_role := CASE v_invitation.relationship_type
    WHEN 'spouse_partner'    THEN 'co_owner'
    WHEN 'sibling'           THEN 'member'
    WHEN 'child_of_member'   THEN 'member'
    WHEN 'parent_of_member'  THEN 'viewer'
    WHEN 'caregiver_managed' THEN 'viewer'
    ELSE 'viewer'
  END;

  v_can_view := CASE v_invitation.relationship_type
    WHEN 'spouse_partner'    THEN true
    WHEN 'sibling'           THEN true
    WHEN 'child_of_member'   THEN true
    WHEN 'parent_of_member'  THEN false
    WHEN 'caregiver_managed' THEN false
    ELSE true
  END;

  INSERT INTO profile_memberships (profile_id, user_id, role, relationship_type, can_view_household_data)
  VALUES (v_invitation.inviter_profile_id, v_invitation.invitee_user_id, v_membership_role, v_invitation.relationship_type, v_can_view)
  ON CONFLICT (profile_id, user_id) DO UPDATE
    SET role = EXCLUDED.role, relationship_type = EXCLUDED.relationship_type, can_view_household_data = EXCLUDED.can_view_household_data;

  IF v_invitation.relationship_type = 'spouse_partner' AND v_membership_role = 'co_owner' THEN
    UPDATE profiles SET profile_type = 'household'
    WHERE id = v_invitation.inviter_profile_id AND profile_type = 'personal';

    INSERT INTO profile_memberships (profile_id, user_id, role, relationship_type, can_view_household_data)
    VALUES (v_invitee_profile.id, v_invitation.inviter_user_id, 'co_owner', 'spouse_partner', v_invitation.inviter_can_view_invitee_data)
    ON CONFLICT (profile_id, user_id) DO UPDATE
      SET role = EXCLUDED.role, relationship_type = EXCLUDED.relationship_type, can_view_household_data = EXCLUDED.can_view_household_data;

    -- Sync spouse tax details to BOTH users' settings (fill nulls only)
    PERFORM sync_spouse_tax_to_user_settings(
      v_invitation.invitee_user_id,
      v_invitation.marriage_date,
      v_invitation.filing_status,
      v_invitation.spouse_state_of_residence
    );
    PERFORM sync_spouse_tax_to_user_settings(
      v_invitation.inviter_user_id,
      v_invitation.marriage_date,
      v_invitation.filing_status,
      NULL  -- spouse_state_of_residence is the invitee's state, not the inviter's
    );

  ELSIF v_invitation.inviter_can_view_invitee_data THEN
    INSERT INTO profile_memberships (profile_id, user_id, role, relationship_type, can_view_household_data)
    VALUES (v_invitee_profile.id, v_invitation.inviter_user_id, 'viewer', v_invitation.relationship_type, true)
    ON CONFLICT (profile_id, user_id) DO UPDATE
      SET role = EXCLUDED.role, relationship_type = EXCLUDED.relationship_type, can_view_household_data = EXCLUDED.can_view_household_data;
  END IF;

  IF v_invitation.contact_id IS NOT NULL THEN
    UPDATE contacts SET linked_user_id = v_invitation.invitee_user_id, connection_status = 'connected', merge_status = 'linked'
    WHERE id = v_invitation.contact_id;
  ELSE
    INSERT INTO contacts (profile_id, name, type, family_role, linked_user_id, connection_status, merge_status)
    VALUES (v_invitation.inviter_profile_id, COALESCE(v_invitee_profile.display_name, 'Household Member'), 'person',
            v_invitation.relationship_type, v_invitation.invitee_user_id, 'connected', 'linked')
    ON CONFLICT DO NOTHING
    RETURNING id INTO v_contact_id;
  END IF;

  INSERT INTO contacts (profile_id, name, type, family_role, linked_user_id, connection_status, merge_status)
  VALUES (v_invitee_profile.id, COALESCE(v_inviter_profile.display_name, 'Household Member'), 'person',
          v_invitation.relationship_type, v_invitation.inviter_user_id, 'connected', 'linked')
  ON CONFLICT DO NOTHING
  RETURNING id INTO v_reciprocal_contact_id;

  UPDATE household_invitations
  SET status = 'accepted', responded_at = now(), invitee_profile_id = v_invitee_profile.id
  WHERE id = p_invitation_id;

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

-- 4. Update auto_accept_pending_invitations to sync from contact_invitations to user_settings
CREATE OR REPLACE FUNCTION public.auto_accept_pending_invitations(
  p_user_id uuid,
  p_email text
) RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  v_invitations record;
  v_inviter_profile profiles%ROWTYPE;
  v_invitee_profile profiles%ROWTYPE;
  v_membership_role text;
  v_can_view boolean;
  v_contact_id uuid;
  v_reciprocal_contact_id uuid;
  v_accepted jsonb[] := ARRAY[]::jsonb[];
BEGIN
  SELECT * INTO v_invitee_profile
  FROM profiles
  WHERE user_id = p_user_id
    AND profile_type IN ('personal', 'household')
    AND is_deleted = false
  LIMIT 1;

  IF NOT FOUND THEN
    INSERT INTO profiles (user_id, profile_type, display_name, is_deleted)
    VALUES (p_user_id, 'personal', COALESCE(p_email, 'New User'), false)
    RETURNING * INTO v_invitee_profile;

    INSERT INTO profile_memberships (profile_id, user_id, role)
    VALUES (v_invitee_profile.id, p_user_id, 'owner');
  END IF;

  FOR v_invitations IN
    SELECT ci.*, c.profile_id AS inviter_profile_id, c.name AS contact_name
    FROM contact_invitations ci
    JOIN contacts c ON c.id = ci.contact_id
    WHERE ci.status = 'pending'
      AND ci.invited_email IS NOT NULL
      AND LOWER(ci.invited_email) = LOWER(p_email)
  LOOP
    SELECT * INTO v_inviter_profile FROM profiles WHERE id = v_invitations.inviter_profile_id;
    IF NOT FOUND THEN CONTINUE; END IF;

    v_membership_role := CASE v_invitations.intended_relationship_type
      WHEN 'spouse_partner'    THEN 'co_owner'
      WHEN 'sibling'           THEN 'member'
      WHEN 'child_of_member'   THEN 'member'
      WHEN 'parent_of_member'  THEN 'viewer'
      WHEN 'caregiver_managed' THEN 'viewer'
      ELSE 'viewer'
    END;

    v_can_view := CASE v_invitations.intended_relationship_type
      WHEN 'spouse_partner'    THEN true
      WHEN 'sibling'           THEN true
      WHEN 'child_of_member'   THEN true
      WHEN 'parent_of_member'  THEN false
      WHEN 'caregiver_managed' THEN false
      ELSE true
    END;

    INSERT INTO profile_memberships (profile_id, user_id, role, relationship_type, can_view_household_data)
    VALUES (v_inviter_profile.id, p_user_id, v_membership_role, v_invitations.intended_relationship_type, v_can_view)
    ON CONFLICT (profile_id, user_id) DO UPDATE
      SET role = EXCLUDED.role, relationship_type = EXCLUDED.relationship_type, can_view_household_data = EXCLUDED.can_view_household_data;

    IF v_invitations.intended_relationship_type = 'spouse_partner' AND v_membership_role = 'co_owner' THEN
      UPDATE profiles SET profile_type = 'household'
      WHERE id = v_inviter_profile.id AND profile_type = 'personal';

      INSERT INTO profile_memberships (profile_id, user_id, role, relationship_type, can_view_household_data)
      VALUES (v_invitee_profile.id, v_invitations.invited_by_user_id, 'co_owner', 'spouse_partner', v_invitations.intended_i_can_view_their_data)
      ON CONFLICT (profile_id, user_id) DO UPDATE
        SET role = EXCLUDED.role, relationship_type = EXCLUDED.relationship_type, can_view_household_data = EXCLUDED.can_view_household_data;

      -- Sync spouse tax details to the new user's settings (fill nulls only)
      PERFORM sync_spouse_tax_to_user_settings(
        p_user_id,
        v_invitations.marriage_date,
        v_invitations.filing_status,
        v_invitations.spouse_state_of_residence
      );
      -- Also sync marriage date and filing status to the inviter's settings (fill nulls only)
      PERFORM sync_spouse_tax_to_user_settings(
        v_invitations.invited_by_user_id,
        v_invitations.marriage_date,
        v_invitations.filing_status,
        NULL
      );

    ELSIF v_invitations.intended_i_can_view_their_data THEN
      INSERT INTO profile_memberships (profile_id, user_id, role, relationship_type, can_view_household_data)
      VALUES (v_invitee_profile.id, v_invitations.invited_by_user_id, 'viewer', v_invitations.intended_relationship_type, true)
      ON CONFLICT (profile_id, user_id) DO UPDATE
        SET role = EXCLUDED.role, relationship_type = EXCLUDED.relationship_type, can_view_household_data = EXCLUDED.can_view_household_data;
    END IF;

    UPDATE contacts
    SET linked_user_id = p_user_id, connection_status = 'connected', merge_status = 'linked'
    WHERE id = v_invitations.contact_id;

    v_contact_id := v_invitations.contact_id;

    INSERT INTO contacts (profile_id, name, type, family_role, linked_user_id, connection_status, merge_status)
    VALUES (v_invitee_profile.id, COALESCE(v_inviter_profile.display_name, 'Household Member'), 'person',
            v_invitations.intended_relationship_type, v_invitations.invited_by_user_id, 'connected', 'linked')
    ON CONFLICT DO NOTHING
    RETURNING id INTO v_reciprocal_contact_id;

    UPDATE contact_invitations
    SET status = 'accepted', accepted_at = now(), accepted_by_user_id = p_user_id
    WHERE id = v_invitations.id;

    v_accepted := array_append(v_accepted, jsonb_build_object(
      'inviter_profile_id', v_inviter_profile.id,
      'inviter_display_name', v_inviter_profile.display_name,
      'membership_role', v_membership_role,
      'relationship_type', v_invitations.intended_relationship_type
    ));
  END LOOP;

  RETURN jsonb_build_object('accepted', to_jsonb(v_accepted));
END;
$function$;
