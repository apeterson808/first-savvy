/*
# Create contact_invitations table

## Summary
Creates a `contact_invitations` table to track outgoing invitations sent from a contact card.
When you create a contact with an email and they don't yet have an account, you can send
them an invite. The invite contains a token that, when used during signup, automatically
links the new account back to your contact card.

This closes the full lifecycle:
  manual contact → invite_sent → account created via invite → linked (merge_status updated)

## New Tables

### `contact_invitations`
Columns:
- `id` (uuid, PK)
- `contact_id` (uuid, FK → contacts.id) — the contact record this invite was sent for
- `invited_by_user_id` (uuid, FK → auth.users) — who sent the invite
- `invite_token` (uuid, unique) — random token embedded in the invite link
- `invited_email` (text) — email the invite was sent to
- `invited_phone` (text) — phone the invite was sent to (alternative)
- `status` (text) — pending, accepted, expired, cancelled
- `accepted_at` (timestamptz) — when the invite was accepted
- `accepted_by_user_id` (uuid) — the new user's id after they sign up
- `expires_at` (timestamptz) — 30 days from creation by default
- `created_at` (timestamptz)

## Security
- RLS enabled
- Inviter can CRUD their own invitations
- Token-based lookup must go through a security definer function (not direct anon access)
*/

CREATE TABLE IF NOT EXISTS contact_invitations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  contact_id uuid NOT NULL REFERENCES contacts(id) ON DELETE CASCADE,
  invited_by_user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id),
  invite_token uuid NOT NULL DEFAULT gen_random_uuid(),
  invited_email text,
  invited_phone text,
  status text NOT NULL DEFAULT 'pending',
  accepted_at timestamptz,
  accepted_by_user_id uuid,
  expires_at timestamptz DEFAULT (now() + interval '30 days'),
  created_at timestamptz DEFAULT now(),
  CONSTRAINT status_valid CHECK (status IN ('pending', 'accepted', 'expired', 'cancelled'))
);

CREATE UNIQUE INDEX IF NOT EXISTS contact_invitations_token_idx ON contact_invitations(invite_token);
CREATE INDEX IF NOT EXISTS contact_invitations_contact_id_idx ON contact_invitations(contact_id);
CREATE INDEX IF NOT EXISTS contact_invitations_inviter_idx ON contact_invitations(invited_by_user_id);
CREATE INDEX IF NOT EXISTS contact_invitations_email_idx ON contact_invitations(invited_email) WHERE invited_email IS NOT NULL;

ALTER TABLE contact_invitations ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "select_own_contact_invitations" ON contact_invitations;
CREATE POLICY "select_own_contact_invitations" ON contact_invitations FOR SELECT
TO authenticated
USING (auth.uid() = invited_by_user_id);

DROP POLICY IF EXISTS "insert_own_contact_invitations" ON contact_invitations;
CREATE POLICY "insert_own_contact_invitations" ON contact_invitations FOR INSERT
TO authenticated
WITH CHECK (auth.uid() = invited_by_user_id);

DROP POLICY IF EXISTS "update_own_contact_invitations" ON contact_invitations;
CREATE POLICY "update_own_contact_invitations" ON contact_invitations FOR UPDATE
TO authenticated
USING (auth.uid() = invited_by_user_id)
WITH CHECK (auth.uid() = invited_by_user_id);

DROP POLICY IF EXISTS "delete_own_contact_invitations" ON contact_invitations;
CREATE POLICY "delete_own_contact_invitations" ON contact_invitations FOR DELETE
TO authenticated
USING (auth.uid() = invited_by_user_id);

-- Function to accept an invitation by token (called during onboarding)
-- Runs as security definer to update the contact record without exposing other user data
CREATE OR REPLACE FUNCTION accept_contact_invitation(p_token uuid, p_user_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_invitation contact_invitations%ROWTYPE;
  v_contact contacts%ROWTYPE;
BEGIN
  SELECT * INTO v_invitation
  FROM contact_invitations
  WHERE invite_token = p_token
    AND status = 'pending'
    AND expires_at > now();

  IF NOT FOUND THEN
    RETURN jsonb_build_object('success', false, 'error', 'Invalid or expired invitation token');
  END IF;

  -- Link the contact to the new user's account
  UPDATE contacts
  SET linked_user_id = p_user_id,
      merge_status = 'linked'
  WHERE id = v_invitation.contact_id;

  -- Mark invitation as accepted
  UPDATE contact_invitations
  SET status = 'accepted',
      accepted_at = now(),
      accepted_by_user_id = p_user_id
  WHERE id = v_invitation.id;

  RETURN jsonb_build_object('success', true, 'contact_id', v_invitation.contact_id);
END;
$$;

GRANT EXECUTE ON FUNCTION accept_contact_invitation(uuid, uuid) TO authenticated;
