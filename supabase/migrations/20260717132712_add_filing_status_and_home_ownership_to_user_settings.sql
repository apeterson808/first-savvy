/*
# Add filing_status and home_ownership to user_settings

1. Modified Tables
- `user_settings`
  - `filing_status` (text, nullable) — stores the user's tax filing status
    collected during signup wizard. Values: 'single', 'married_filing_jointly',
    'married_filing_separately', 'head_of_household'.
  - `home_ownership` (text, nullable) — stores whether the user owns or rents
    their home. Values: 'own', 'rent'.

2. Security
- No RLS changes — user_settings already has appropriate policies.
- Both columns are nullable so existing rows are unaffected.

3. Notes
- These columns are the single source of truth for filing status and home
  ownership data collected during the signup wizard. The Settings page reads
  from user_settings so the data is pre-filled automatically.
- Idempotent: uses DO $$ ... IF NOT EXISTS ... END $$ to safely re-run.
*/

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'user_settings' AND column_name = 'filing_status'
  ) THEN
    ALTER TABLE public.user_settings ADD COLUMN filing_status text;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'user_settings' AND column_name = 'home_ownership'
  ) THEN
    ALTER TABLE public.user_settings ADD COLUMN home_ownership text;
  END IF;
END $$;
