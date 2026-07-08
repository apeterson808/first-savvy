/*
# Create business_ownerships table (fixed RLS)

## Summary
Creates a `business_ownerships` table that models who owns what percentage of each business.
Supports three types of owners:
1. A household member (profile owner) — owner_type = 'profile'
2. Another business profile — owner_type = 'business'
3. An outside contact — owner_type = 'outside_contact'

RLS fix: uses target_profile_id (correct column name) on household_join_requests.

## New Tables

### `business_ownerships`
- `id` (uuid, PK)
- `business_profile_id` (uuid, FK → profiles.id)
- `household_profile_id` (uuid, FK → profiles.id, nullable)
- `owner_business_profile_id` (uuid, FK → profiles.id, nullable)
- `owner_contact_id` (uuid, FK → contacts.id, nullable)
- `owner_display_name` (text)
- `owner_type` (text) — profile, business, outside_contact
- `ownership_percentage` (numeric 0-100)
- `is_managing_member`, `receives_k1`, `ownership_class`, `notes`
- `created_by_user_id` (uuid, FK → auth.users)

## Security
- RLS enabled, scoped to business profile owner and household members
*/

CREATE TABLE IF NOT EXISTS business_ownerships (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  business_profile_id uuid NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  household_profile_id uuid REFERENCES profiles(id) ON DELETE SET NULL,
  owner_business_profile_id uuid REFERENCES profiles(id) ON DELETE SET NULL,
  owner_contact_id uuid REFERENCES contacts(id) ON DELETE SET NULL,
  owner_display_name text,
  owner_type text NOT NULL,
  ownership_percentage numeric(5,2) NOT NULL DEFAULT 0,
  is_managing_member boolean DEFAULT false,
  receives_k1 boolean DEFAULT false,
  ownership_class text DEFAULT 'common',
  notes text,
  created_by_user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id),
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now(),
  CONSTRAINT ownership_percentage_range CHECK (ownership_percentage >= 0 AND ownership_percentage <= 100),
  CONSTRAINT owner_type_valid CHECK (owner_type IN ('profile', 'business', 'outside_contact'))
);

CREATE INDEX IF NOT EXISTS business_ownerships_business_profile_idx ON business_ownerships(business_profile_id);
CREATE INDEX IF NOT EXISTS business_ownerships_household_profile_idx ON business_ownerships(household_profile_id);
CREATE INDEX IF NOT EXISTS business_ownerships_owner_business_idx ON business_ownerships(owner_business_profile_id);
CREATE INDEX IF NOT EXISTS business_ownerships_created_by_idx ON business_ownerships(created_by_user_id);

ALTER TABLE business_ownerships ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "select_business_ownerships" ON business_ownerships;
CREATE POLICY "select_business_ownerships" ON business_ownerships FOR SELECT
TO authenticated
USING (
  auth.uid() = created_by_user_id
  OR EXISTS (
    SELECT 1 FROM profiles
    WHERE profiles.id = business_ownerships.business_profile_id
    AND profiles.user_id = auth.uid()
  )
  OR EXISTS (
    SELECT 1 FROM household_join_requests hjr
    JOIN profiles p ON p.id = hjr.target_profile_id
    JOIN profiles bp ON bp.id = business_ownerships.business_profile_id
    WHERE bp.user_id = p.user_id
    AND hjr.requester_user_id = auth.uid()
    AND hjr.status = 'approved'
  )
);

DROP POLICY IF EXISTS "insert_business_ownerships" ON business_ownerships;
CREATE POLICY "insert_business_ownerships" ON business_ownerships FOR INSERT
TO authenticated
WITH CHECK (
  EXISTS (
    SELECT 1 FROM profiles
    WHERE profiles.id = business_profile_id
    AND profiles.user_id = auth.uid()
  )
);

DROP POLICY IF EXISTS "update_business_ownerships" ON business_ownerships;
CREATE POLICY "update_business_ownerships" ON business_ownerships FOR UPDATE
TO authenticated
USING (
  EXISTS (
    SELECT 1 FROM profiles
    WHERE profiles.id = business_profile_id
    AND profiles.user_id = auth.uid()
  )
)
WITH CHECK (
  EXISTS (
    SELECT 1 FROM profiles
    WHERE profiles.id = business_profile_id
    AND profiles.user_id = auth.uid()
  )
);

DROP POLICY IF EXISTS "delete_business_ownerships" ON business_ownerships;
CREATE POLICY "delete_business_ownerships" ON business_ownerships FOR DELETE
TO authenticated
USING (
  EXISTS (
    SELECT 1 FROM profiles
    WHERE profiles.id = business_profile_id
    AND profiles.user_id = auth.uid()
  )
);
