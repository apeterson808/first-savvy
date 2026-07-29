/*
# Create parental consent records table (COPPA compliance)

1. Purpose
   When a parent creates a child profile, COPPA requires verifiable parental
   consent. This table stores a record of each consent event so we can
   demonstrate compliance if asked. The record captures which parent (auth user)
   consented, which child profile the consent covers, the policy version they
   agreed to, and when it happened.

2. New Tables
   - `parental_consent_records`
     - `id` uuid primary key
     - `parent_user_id` uuid NOT NULL — the auth user who gave consent (FK auth.users)
     - `child_profile_id` uuid NOT NULL — the child profile the consent covers (FK child_profiles, ON DELETE CASCADE)
     - `policy_version` text NOT NULL — the "Last updated" date of the privacy policy they agreed to
     - `consent_text` text NOT NULL — the exact consent statement they checked
     - `consented_at` timestamptz NOT NULL default now()

3. Security (RLS)
   - Enable RLS on the table.
   - Only the parent who gave consent (parent_user_id = auth.uid()) can SELECT
     their own consent records.
   - Only authenticated parents can INSERT their own consent records.
   - No UPDATE or DELETE policies — consent records are immutable once written,
     and they cascade away when the child profile is deleted.

4. Important notes
   - The INSERT policy uses WITH CHECK (auth.uid() = parent_user_id) so a parent
     can only record consent for themselves.
   - ON DELETE CASCADE on child_profile_id means deleting a child profile also
     removes its consent record — this matches the privacy policy's data
     retention schedule (consent records are deleted within 30 days of profile
     deletion / account closure).
*/

CREATE TABLE IF NOT EXISTS parental_consent_records (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  parent_user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  child_profile_id uuid NOT NULL REFERENCES child_profiles(id) ON DELETE CASCADE,
  policy_version text NOT NULL,
  consent_text text NOT NULL,
  consented_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE parental_consent_records ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "select_own_consent_records" ON parental_consent_records;
CREATE POLICY "select_own_consent_records"
ON parental_consent_records FOR SELECT
TO authenticated USING (auth.uid() = parent_user_id);

DROP POLICY IF EXISTS "insert_own_consent_records" ON parental_consent_records;
CREATE POLICY "insert_own_consent_records"
ON parental_consent_records FOR INSERT
TO authenticated WITH CHECK (auth.uid() = parent_user_id);

CREATE INDEX IF NOT EXISTS idx_parental_consent_child_profile
ON parental_consent_records(child_profile_id);

CREATE INDEX IF NOT EXISTS idx_parental_consent_parent_user
ON parental_consent_records(parent_user_id);