-- Add relationship intent fields to contact_invitations so that when an
-- invitation is accepted the correct membership permissions are applied.
ALTER TABLE contact_invitations
  ADD COLUMN IF NOT EXISTS intended_relationship_type text
    CHECK (intended_relationship_type IN (
      'spouse_partner', 'parent_of_member', 'child_of_member',
      'sibling', 'caregiver_managed', 'other'
    )),
  ADD COLUMN IF NOT EXISTS intended_can_view_my_data boolean DEFAULT false,
  ADD COLUMN IF NOT EXISTS intended_i_can_view_their_data boolean DEFAULT true;
