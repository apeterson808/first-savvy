/*
# Create business_entities table (fixed RLS)

## Summary
Creates a new `business_entities` table that stores all tax-relevant metadata for business profiles.
This is a 1:1 extension of the `profiles` table for profiles with profile_type = 'business'.
All fields are optional so business profiles can be created immediately and filled in progressively.

RLS fix: uses target_profile_id (correct column name) on household_join_requests.

## New Tables

### `business_entities`
- `id` (uuid, PK)
- `profile_id` (uuid, FK → profiles.id, unique)
- `user_id` (uuid, FK → auth.users)
- `entity_type`, `tax_classification`, `ein`, `dba_name`, `formation_state`, `formation_date`
- `fiscal_year_end_month` (int, default 12)
- `accounting_method` (text, default 'cash')
- `naics_code`, `has_employees`, `files_payroll`, `s_corp_election_date`
- `has_ptet_election`, `business_activity_description`
- `created_at`, `updated_at`

## Security
- RLS enabled, owner-scoped with household member read access
*/

CREATE TABLE IF NOT EXISTS business_entities (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  profile_id uuid NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
  entity_type text,
  tax_classification text,
  ein text,
  dba_name text,
  formation_state text,
  formation_date date,
  fiscal_year_end_month int DEFAULT 12,
  accounting_method text DEFAULT 'cash',
  naics_code text,
  has_employees boolean DEFAULT false,
  files_payroll boolean DEFAULT false,
  s_corp_election_date date,
  has_ptet_election boolean DEFAULT false,
  business_activity_description text,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

CREATE UNIQUE INDEX IF NOT EXISTS business_entities_profile_id_idx ON business_entities(profile_id);
CREATE INDEX IF NOT EXISTS business_entities_user_id_idx ON business_entities(user_id);

ALTER TABLE business_entities ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "select_own_business_entities" ON business_entities;
CREATE POLICY "select_own_business_entities" ON business_entities FOR SELECT
TO authenticated
USING (
  auth.uid() = user_id
  OR EXISTS (
    SELECT 1 FROM household_join_requests hjr
    JOIN profiles p ON p.id = hjr.target_profile_id
    WHERE p.user_id = business_entities.user_id
    AND hjr.requester_user_id = auth.uid()
    AND hjr.status = 'approved'
  )
);

DROP POLICY IF EXISTS "insert_own_business_entities" ON business_entities;
CREATE POLICY "insert_own_business_entities" ON business_entities FOR INSERT
TO authenticated
WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "update_own_business_entities" ON business_entities;
CREATE POLICY "update_own_business_entities" ON business_entities FOR UPDATE
TO authenticated
USING (auth.uid() = user_id)
WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "delete_own_business_entities" ON business_entities;
CREATE POLICY "delete_own_business_entities" ON business_entities FOR DELETE
TO authenticated
USING (auth.uid() = user_id);
