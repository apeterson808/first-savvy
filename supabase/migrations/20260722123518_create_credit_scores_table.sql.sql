/*
# Create credit_scores table

## Purpose
Credit scores are inherently per-individual (tied to each person's SSN and credit history).
This table stores credit score snapshots scoped to the authenticated user, NOT the shared
household profile. This allows co-owners of a household profile (e.g. Andrew and Jenna)
to each track their own credit score independently.

## New Tables
- `credit_scores`
  - `id` (uuid, primary key)
  - `user_id` (uuid, not null, defaults to auth.uid(), references auth.users ON DELETE CASCADE)
  - `score` (integer, not null, CHECK 300-850)
  - `credit_utilization` (integer, nullable, percentage 0-100)
  - `report_date` (date, not null — the date the score was reported/pulled)
  - `source` (text, nullable — e.g. "Experian", "Credit Karma", "Manual")
  - `notes` (text, nullable)
  - `created_at` (timestamptz, default now())

## Indexes
- `idx_credit_scores_user_id` on `user_id` for fast per-user queries
- `idx_credit_scores_user_report_date` on `(user_id, report_date DESC)` for latest-score lookups

## Security (RLS)
- Enable RLS on `credit_scores`.
- 4 owner-scoped policies (SELECT/INSERT/UPDATE/DELETE), all `TO authenticated`
  using `auth.uid() = user_id`.
- `user_id` defaults to `auth.uid()` so frontend inserts that omit it still pass WITH CHECK.
*/

CREATE TABLE IF NOT EXISTS credit_scores (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
  score integer NOT NULL CHECK (score >= 300 AND score <= 850),
  credit_utilization integer CHECK (credit_utilization IS NULL OR (credit_utilization >= 0 AND credit_utilization <= 100)),
  report_date date NOT NULL,
  source text,
  notes text,
  created_at timestamptz DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_credit_scores_user_id ON credit_scores(user_id);
CREATE INDEX IF NOT EXISTS idx_credit_scores_user_report_date ON credit_scores(user_id, report_date DESC);

ALTER TABLE credit_scores ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "select_own_credit_scores" ON credit_scores;
CREATE POLICY "select_own_credit_scores" ON credit_scores FOR SELECT
  TO authenticated USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "insert_own_credit_scores" ON credit_scores;
CREATE POLICY "insert_own_credit_scores" ON credit_scores FOR INSERT
  TO authenticated WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "update_own_credit_scores" ON credit_scores;
CREATE POLICY "update_own_credit_scores" ON credit_scores FOR UPDATE
  TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "delete_own_credit_scores" ON credit_scores;
CREATE POLICY "delete_own_credit_scores" ON credit_scores FOR DELETE
  TO authenticated USING (auth.uid() = user_id);
