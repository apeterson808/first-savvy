/*
# Add employment_type and income_range to user_settings

1. Modified Tables
- `user_settings`
  - `employment_type` (text, nullable) — stores the user's employment status
    collected during signup wizard. Values: 'w2_employee', 'self_employed',
    'both', 'retired', 'student'.
  - `income_range` (text, nullable) — stores the user's estimated annual
    household income bracket collected during signup wizard. Values are
    bracket identifiers like 'under_25k', '25k_50k', '50k_100k', '100k_200k',
    'over_200k'.

2. Security
- No RLS changes — user_settings already has appropriate policies.
- Both columns are nullable so existing rows are unaffected.

3. Notes
- These columns are the single source of truth for employment/income data
  collected during the signup wizard. The Settings page reads from
  user_settings so the data is pre-filled automatically.
- Idempotent: uses DO $$ ... IF NOT EXISTS ... END $$ to safely re-run.
*/

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'user_settings' AND column_name = 'employment_type'
  ) THEN
    ALTER TABLE public.user_settings ADD COLUMN employment_type text;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'user_settings' AND column_name = 'income_range'
  ) THEN
    ALTER TABLE public.user_settings ADD COLUMN income_range text;
  END IF;
END $$;
