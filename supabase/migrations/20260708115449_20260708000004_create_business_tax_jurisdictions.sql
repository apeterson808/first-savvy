/*
# Create business_tax_jurisdictions table

## Summary
Creates a `business_tax_jurisdictions` table to track all states where a business has
filing obligations, registrations, or nexus. This supports multi-state tax complexity including:
- State income tax returns
- Franchise taxes (TX, CA, DE)
- Gross receipts taxes (TX margin tax, NV, OH)
- Pass-Through Entity Tax (PTET) elections — a post-2017 SALT cap workaround
- Foreign qualification (registered in a state other than formation state)
- Economic nexus (remote sellers, service businesses)

Each business can have multiple rows — one per state with any obligation.

## New Tables

### `business_tax_jurisdictions`
Columns:
- `id` (uuid, PK)
- `business_profile_id` (uuid, FK → profiles.id)
- `user_id` (uuid, FK → auth.users) — for RLS
- `state` (text, 2-letter code)
- `is_formation_state` (boolean) — true if this is the state of incorporation/formation
- `registration_date` (date) — when it registered/qualified in this state
- `state_tax_id` (text) — state equivalent of EIN
- `files_state_return` (boolean, default true)
- `has_ptet_election` (boolean, default false) — Pass-Through Entity Tax election active
- `nexus_type` (text) — physical_presence, economic_nexus, registration, remote_seller
- `franchise_tax_applicable` (boolean, default false)
- `gross_receipts_tax` (boolean, default false)
- `foreign_qualification` (boolean, default false) — registered in a state other than formation
- `notes` (text)
- `created_at`, `updated_at` (timestamptz)

## Security
- RLS enabled, owner-scoped
*/

CREATE TABLE IF NOT EXISTS business_tax_jurisdictions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  business_profile_id uuid NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
  state text NOT NULL,
  is_formation_state boolean DEFAULT false,
  registration_date date,
  state_tax_id text,
  files_state_return boolean DEFAULT true,
  has_ptet_election boolean DEFAULT false,
  nexus_type text DEFAULT 'physical_presence',
  franchise_tax_applicable boolean DEFAULT false,
  gross_receipts_tax boolean DEFAULT false,
  foreign_qualification boolean DEFAULT false,
  notes text,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now(),
  UNIQUE(business_profile_id, state)
);

CREATE INDEX IF NOT EXISTS btj_business_profile_idx ON business_tax_jurisdictions(business_profile_id);
CREATE INDEX IF NOT EXISTS btj_user_id_idx ON business_tax_jurisdictions(user_id);

ALTER TABLE business_tax_jurisdictions ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "select_own_btj" ON business_tax_jurisdictions;
CREATE POLICY "select_own_btj" ON business_tax_jurisdictions FOR SELECT
TO authenticated
USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "insert_own_btj" ON business_tax_jurisdictions;
CREATE POLICY "insert_own_btj" ON business_tax_jurisdictions FOR INSERT
TO authenticated
WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "update_own_btj" ON business_tax_jurisdictions;
CREATE POLICY "update_own_btj" ON business_tax_jurisdictions FOR UPDATE
TO authenticated
USING (auth.uid() = user_id)
WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "delete_own_btj" ON business_tax_jurisdictions;
CREATE POLICY "delete_own_btj" ON business_tax_jurisdictions FOR DELETE
TO authenticated
USING (auth.uid() = user_id);
