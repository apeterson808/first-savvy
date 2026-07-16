/*
# Create Household Invitations System

## Purpose
When a household owner invites an existing user to their household (via "link existing adult" flow),
this table records the invitation and creates a notification for the invitee. The invitee sees
the invitation on their Profiles page and can accept or decline it.

## New Tables
- `household_invitations`
  - `id` (uuid, primary key)
  - `inviter_profile_id` (uuid, FK to profiles) — the owner's profile
  - `inviter_user_id` (uuid) — the owner's user id
  - `invitee_user_id` (uuid) — the invited user's id
  - `invitee_profile_id` (uuid, FK to profiles, nullable) — the invitee's personal profile
  - `contact_id` (uuid, FK to contacts, nullable) — the contact record created for the invitee
  - `relationship_type` (text) — spouse_partner, sibling, child_of_member, parent_of_member, caregiver_managed, other
  - `can_view_household_data` (boolean) — whether the invitee can see the household's financial data
  - `inviter_can_view_invitee_data` (boolean) — whether the inviter can see the invitee's data
  - `status` (text) — pending, accepted, declined, cancelled
  - `responded_at` (timestamptz, nullable)
  - `created_at` (timestamptz, default now())
  - `updated_at` (timestamptz, default now())

## Security
- RLS enabled on `household_invitations`
- Inviter can SELECT, INSERT (for their own invitations), DELETE (cancel)
- Invitee can SELECT, UPDATE (accept/decline) their own invitations

## Functions
- `accept_household_invitation(p_invitation_id)` — creates profile_memberships, reciprocal contacts, converts to household if spouse
- `decline_household_invitation(p_invitation_id)` — marks as declined
- `cancel_household_invitation(p_invitation_id)` — marks as cancelled (by inviter)
*/

CREATE TABLE IF NOT EXISTS household_invitations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  inviter_profile_id uuid NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  inviter_user_id uuid NOT NULL,
  invitee_user_id uuid NOT NULL,
  invitee_profile_id uuid REFERENCES profiles(id) ON DELETE SET NULL,
  contact_id uuid REFERENCES contacts(id) ON DELETE SET NULL,
  relationship_type text NOT NULL DEFAULT 'other',
  can_view_household_data boolean NOT NULL DEFAULT true,
  inviter_can_view_invitee_data boolean NOT NULL DEFAULT false,
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'accepted', 'declined', 'cancelled')),
  responded_at timestamptz,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

-- Index for common queries
CREATE INDEX IF NOT EXISTS idx_household_invitations_invitee ON household_invitations(invitee_user_id);
CREATE INDEX IF NOT EXISTS idx_household_invitations_inviter ON household_invitations(inviter_user_id);
CREATE INDEX IF NOT EXISTS idx_household_invitations_status ON household_invitations(status);

-- Unique constraint: one pending invitation per invitee per inviter profile
CREATE UNIQUE INDEX IF NOT EXISTS idx_household_invitations_unique_pending
  ON household_invitations(inviter_profile_id, invitee_user_id)
  WHERE status = 'pending';

ALTER TABLE household_invitations ENABLE ROW LEVEL SECURITY;

-- Inviter can see invitations they sent
DROP POLICY IF EXISTS "select_own_sent_invitations" ON household_invitations;
CREATE POLICY "select_own_sent_invitations"
ON household_invitations FOR SELECT
TO authenticated
USING (inviter_user_id = auth.uid());

-- Invitee can see invitations they received
DROP POLICY IF EXISTS "select_received_invitations" ON household_invitations;
CREATE POLICY "select_received_invitations"
ON household_invitations FOR SELECT
TO authenticated
USING (invitee_user_id = auth.uid());

-- Inviter can create invitations
DROP POLICY IF EXISTS "insert_own_invitations" ON household_invitations;
CREATE POLICY "insert_own_invitations"
ON household_invitations FOR INSERT
TO authenticated
WITH CHECK (inviter_user_id = auth.uid());

-- Invitee can update (accept/decline) their received invitations
DROP POLICY IF EXISTS "update_received_invitations" ON household_invitations;
CREATE POLICY "update_received_invitations"
ON household_invitations FOR UPDATE
TO authenticated
USING (invitee_user_id = auth.uid())
WITH CHECK (invitee_user_id = auth.uid());

-- Inviter can cancel (delete) their own pending invitations
DROP POLICY IF EXISTS "delete_own_invitations" ON household_invitations;
CREATE POLICY "delete_own_invitations"
ON household_invitations FOR DELETE
TO authenticated
USING (inviter_user_id = auth.uid());

-- Updated_at trigger
CREATE OR REPLACE FUNCTION trg_household_invitations_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

DROP TRIGGER IF EXISTS trg_household_invitations_set_updated_at ON household_invitations;
CREATE TRIGGER trg_household_invitations_set_updated_at
  BEFORE UPDATE ON household_invitations
  FOR EACH ROW
  EXECUTE FUNCTION trg_household_invitations_updated_at();

-- ============================================================
-- Accept household invitation function
-- ============================================================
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

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Invitee has no personal profile';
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

-- ============================================================
-- Decline household invitation function
-- ============================================================
CREATE OR REPLACE FUNCTION decline_household_invitation(p_invitation_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_invitation household_invitations%ROWTYPE;
BEGIN
  SELECT * INTO v_invitation FROM household_invitations WHERE id = p_invitation_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Invitation not found';
  END IF;

  IF v_invitation.status != 'pending' THEN
    RAISE EXCEPTION 'Invitation is no longer pending';
  END IF;

  IF auth.uid() IS NULL OR auth.uid() != v_invitation.invitee_user_id THEN
    RAISE EXCEPTION 'Only the invitee can decline this invitation';
  END IF;

  UPDATE household_invitations
  SET status = 'declined', responded_at = now()
  WHERE id = p_invitation_id;

  RETURN jsonb_build_object('success', true);
END;
$$;

-- ============================================================
-- Cancel household invitation function (for inviter)
-- ============================================================
CREATE OR REPLACE FUNCTION cancel_household_invitation(p_invitation_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_invitation household_invitations%ROWTYPE;
BEGIN
  SELECT * INTO v_invitation FROM household_invitations WHERE id = p_invitation_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Invitation not found';
  END IF;

  IF v_invitation.status != 'pending' THEN
    RAISE EXCEPTION 'Invitation is no longer pending';
  END IF;

  IF auth.uid() IS NULL OR auth.uid() != v_invitation.inviter_user_id THEN
    RAISE EXCEPTION 'Only the inviter can cancel this invitation';
  END IF;

  UPDATE household_invitations
  SET status = 'cancelled', responded_at = now()
  WHERE id = p_invitation_id;

  RETURN jsonb_build_object('success', true);
END;
$$;

-- Grant execute to authenticated users
GRANT EXECUTE ON FUNCTION accept_household_invitation(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION decline_household_invitation(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION cancel_household_invitation(uuid) TO authenticated;
