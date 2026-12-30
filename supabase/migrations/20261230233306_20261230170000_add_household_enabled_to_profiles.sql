/*
# Add household_enabled preference to profiles

1. Summary
- Adds a per-household preference controlling whether the household
  (Family) system appears for paid "Money" accounts. When false, a Money
  account sees a standalone Calendar instead of the Family navigation
  group. Free (Family plan) accounts always have the household system;
  this setting only matters for paid accounts.

2. Modified Tables
- `profiles`: adds `household_enabled` (boolean, NOT NULL, default true).
  Default true means every existing household keeps the Family system —
  nothing changes for current users.

3. Security
- No RLS changes: the column is governed by the existing profiles RLS
  policies. Column-level SELECT/UPDATE grants are re-asserted for the
  authenticated role so the Data API can read and toggle the preference.
- No grants added for anon: household preference is only read by
  signed-in, authenticated users.

4. Notes
- Idempotent: uses a conditional DO block to add the column only when
  missing. Safe to re-run.
*/

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public'
      AND table_name = 'profiles'
      AND column_name = 'household_enabled'
  ) THEN
    ALTER TABLE public.profiles
      ADD COLUMN household_enabled boolean NOT NULL DEFAULT true;
  END IF;
END $$;

GRANT SELECT (household_enabled), UPDATE (household_enabled)
  ON public.profiles TO authenticated;
