/*
# Add spouse tax details to contact_invitations

## Purpose
When a user adds a spouse/partner, we now capture marriage date, tax filing status,
and spouse's state of residence. These fields drive community-property splits
and joint-vs-separate asset reporting. They are only populated for spouse_partner
relationships; all other relationship types leave them null.

## Changes
1. New columns on `contact_invitations`:
   - `marriage_date` (date, nullable) — date of marriage to the invited spouse
   - `filing_status` (text, nullable) — tax filing status: 'married_filing_jointly',
     'married_filing_separately', 'head_of_household', 'qualifying_surviving_spouse'
   - `spouse_state_of_residence` (text, nullable) — 2-letter state code if different
     from the inviter's state

2. RLS: No policy changes needed. The existing policies on contact_invitations
   already scope all CRUD to `auth.uid() = invited_by_user_id`, which covers
   the new columns automatically.

## Important notes
- All three columns are nullable so non-spouse invitations are unaffected.
- `filing_status` is free-text (not a CHECK constraint) to allow future status
  types without a migration.
- On invitation acceptance, the inviter's `user_settings.marriage_date` should
  be backfilled if empty — this is handled in application code.
*/

ALTER TABLE contact_invitations
  ADD COLUMN IF NOT EXISTS marriage_date date,
  ADD COLUMN IF NOT EXISTS filing_status text,
  ADD COLUMN IF NOT EXISTS spouse_state_of_residence text;
