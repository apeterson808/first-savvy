/*
# Auto-accept pending invitations and direct household member addition

## Summary
This migration adds two new RPCs to make household connections automatic:
1. `auto_accept_pending_invitations` — called when a new user signs up, finds
   any pending `contact_invitations` matching their email and auto-creates the
   household membership (so invited adults are connected as soon as they create
   an account, without manual acceptance).
2. `add_household_member_direct` — called by the inviter to directly add an
   existing user to their household without requiring the invitee to accept.

## New Functions

### auto_accept_pending_invitations(p_user_id uuid, p_email text)
- Finds all pending `contact_invitations` where `invited_email` matches `p_email`.
- For each, resolves the inviter's profile via the linked `contact`, creates a
  `profile_memberships` row for the new user on the inviter's profile, creates
  reciprocal contacts, and (for spouse/partner) converts the inviter's profile
  to `household` type and creates the reciprocal co-owner membership.
- Links the original `contact` to the new user (`linked_user_id`).
- Marks each `contact_invitation` as `accepted`.
- Returns a summary of accepted invitations.

### add_household_member_direct(p_invitation_id uuid)
- Called by the **inviter** (checks `auth.uid() = inviter_user_id`).
- Runs the same membership/contact creation logic as `accept_household_invitation`
  but does NOT require the invitee to accept — the inviter is granting access
  directly.
- Marks the `household_invitation` as `accepted`.
- Returns the membership role and profile IDs.

## Security
- `auto_accept_pending_invitations` is `SECURITY DEFINER` so it can read/write
  rows across profiles (the caller is the new user, but the invitation and
  inviter profile belong to someone else).
- `add_household_member_direct` is `SECURITY DEFINER` and checks that the
  caller is the inviter before proceeding.
- Both functions use `search_path = 'public'`.

## Important Notes
1. These functions complement the existing `accept_household_invitation` RPC
   (which remains for invitees who want to manually accept).
2. The `auto_accept_pending_invitations` function is idempotent — if no
   pending invitations match, it returns an empty array.
3. The `add_household_member_direct` function reuses the exact same role
   mapping as `accept_household_invitation` (spouse_partner → co_owner,
   sibling/child_of_member → member, parent/caregiver → viewer).
*/

-- ── auto_accept_pending_invitations ─────────────────────────────────────────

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
  -- Ensure the new user has a personal profile (create if missing)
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

  -- Iterate over all pending contact_invitations matching this email
  FOR v_invitations IN
    SELECT ci.*, c.profile_id AS inviter_profile_id, c.name AS contact_name
    FROM contact_invitations ci
    JOIN contacts c ON c.id = ci.contact_id
    WHERE ci.status = 'pending'
    AND ci.invited_email IS NOT NULL
    AND LOWER(ci.invited_email) = LOWER(p_email)
  LOOP
    -- Get inviter's profile
    SELECT * INTO v_inviter_profile
    FROM profiles WHERE id = v_invitations.inviter_profile_id;

    IF NOT FOUND THEN
      CONTINUE;
    END IF;

    -- Determine role and visibility (same mapping as accept_household_invitation)
    v_membership_role := CASE v_invitations.intended_relationship_type
      WHEN 'spouse_partner' THEN 'co_owner'
      WHEN 'sibling' THEN 'member'
      WHEN 'child_of_member' THEN 'member'
      WHEN 'parent_of_member' THEN 'viewer'
      WHEN 'caregiver_managed' THEN 'viewer'
      ELSE 'viewer'
    END;

    v_can_view := CASE v_invitations.intended_relationship_type
      WHEN 'spouse_partner' THEN true
      WHEN 'sibling' THEN true
      WHEN 'child_of_member' THEN true
      WHEN 'parent_of_member' THEN false
      WHEN 'caregiver_managed' THEN false
      ELSE true
    END;

    -- Create/update membership for invitee on inviter's profile
    INSERT INTO profile_memberships (profile_id, user_id, role, relationship_type, can_view_household_data)
    VALUES (v_inviter_profile.id, p_user_id, v_membership_role, v_invitations.intended_relationship_type, v_can_view)
    ON CONFLICT (profile_id, user_id) DO UPDATE
    SET role = EXCLUDED.role,
        relationship_type = EXCLUDED.relationship_type,
        can_view_household_data = EXCLUDED.can_view_household_data;

    -- If spouse_partner with co_owner, convert inviter's profile to household + reciprocal membership
    IF v_invitations.intended_relationship_type = 'spouse_partner' AND v_membership_role = 'co_owner' THEN
      UPDATE profiles SET profile_type = 'household'
      WHERE id = v_inviter_profile.id AND profile_type = 'personal';

      INSERT INTO profile_memberships (profile_id, user_id, role, relationship_type, can_view_household_data)
      VALUES (v_invitee_profile.id, v_invitations.invited_by_user_id, 'co_owner', 'spouse_partner', v_invitations.intended_i_can_view_their_data)
      ON CONFLICT (profile_id, user_id) DO UPDATE
      SET role = EXCLUDED.role,
          relationship_type = EXCLUDED.relationship_type,
          can_view_household_data = EXCLUDED.can_view_household_data;
    ELSIF v_invitations.intended_i_can_view_their_data THEN
      INSERT INTO profile_memberships (profile_id, user_id, role, relationship_type, can_view_household_data)
      VALUES (v_invitee_profile.id, v_invitations.invited_by_user_id, 'viewer', v_invitations.intended_relationship_type, true)
      ON CONFLICT (profile_id, user_id) DO UPDATE
      SET role = EXCLUDED.role,
          relationship_type = EXCLUDED.relationship_type,
          can_view_household_data = EXCLUDED.can_view_household_data;
    END IF;

    -- Link the original contact to the new user
    UPDATE contacts
    SET linked_user_id = p_user_id,
        connection_status = 'connected',
        merge_status = 'linked'
    WHERE id = v_invitations.contact_id;

    v_contact_id := v_invitations.contact_id;

    -- Create reciprocal contact on invitee's profile
    INSERT INTO contacts (profile_id, name, type, family_role, linked_user_id, connection_status, merge_status)
    VALUES (v_invitee_profile.id,
      COALESCE(v_inviter_profile.display_name, 'Household Member'),
      'person',
      v_invitations.intended_relationship_type,
      v_invitations.invited_by_user_id,
      'connected',
      'linked')
    ON CONFLICT DO NOTHING
    RETURNING id INTO v_reciprocal_contact_id;

    -- Mark invitation as accepted
    UPDATE contact_invitations
    SET status = 'accepted',
        accepted_at = now(),
        accepted_by_user_id = p_user_id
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

-- ── add_household_member_direct ──────────────────────────────────────────────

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

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Invitee has no personal profile';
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
