/*
# Add owner_user_id to business_ownerships

## Purpose
When two spouses share a single household profile, the `household_profile_id`
column alone cannot distinguish which user owns a given percentage of a
business.  Both Andrew and Jenna share profile `761b9597…`, so ownership rows
for each spouse end up referencing the same profile ID and become
indistinguishable.

## Changes
1. Add `owner_user_id` (uuid, nullable) to `business_ownerships`.
   - References `auth.users(id)` with `ON DELETE SET NULL`.
   - When `owner_type = 'profile'`, this column identifies the specific
     household member who owns the slice, complementing `household_profile_id`
     (which still points to the shared household profile).
2. Add a SELECT policy so household members can read ownership rows for
   businesses they co-own (the existing policies only covered insert/update/
   delete — SELECT was missing, which would have prevented the frontend from
   loading existing ownerships).

## Security
- New SELECT policy: allows any authenticated user who is a member of the
  business's profile to read its ownership rows.
- Existing insert/update/delete policies unchanged.

## Notes
- `owner_user_id` is nullable for backward compatibility with existing rows
  and with `owner_type = 'business'` / `owner_type = 'outside_contact'` rows
  where a user ID doesn't apply.
- No data migration needed — the column starts NULL and the frontend will
  populate it for new `owner_type = 'profile'` rows.
*/

ALTER TABLE business_ownerships
  ADD COLUMN IF NOT EXISTS owner_user_id uuid REFERENCES auth.users(id) ON DELETE SET NULL;

-- SELECT policy (was missing)
DROP POLICY IF EXISTS "select_business_ownerships" ON business_ownerships;
CREATE POLICY "select_business_ownerships"
ON business_ownerships FOR SELECT
TO authenticated
USING (
  EXISTS (
    SELECT 1 FROM profiles
    WHERE profiles.id = business_ownerships.business_profile_id
      AND profiles.user_id = auth.uid()
  )
  OR EXISTS (
    SELECT 1 FROM profile_memberships pm
    WHERE pm.profile_id = business_ownerships.business_profile_id
      AND pm.user_id = auth.uid()
  )
);
