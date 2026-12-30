/*
# Add plan column to profiles (Family / Money plans)

1. New Columns
- `profiles.plan` (text, NOT NULL, default 'family', CHECK constraint limiting values to 'family' or 'money')
  - 'family' = free Family plan (household system only: kids, tasks, stars, rewards, calendar)
  - 'money' = paid Money plan (everything: banking, budgeting, investments, etc.)
2. Data Changes
- Set plan='money' on the existing active household profile ("The Peterson's", user id 761b9597-...). No other rows are modified.
- All pre-existing profiles get the column default 'family' applied on ADD COLUMN (existing rows backfilled with 'family'). Per the product decision, only the household profile "The Peterson's" is promoted to 'money'; other existing rows stay 'family' by default.
3. Security
- No RLS or grant changes: the new column is automatically covered by the table's existing SELECT policies; UPDATE policies are unchanged (profile owners can already update their rows, which is what the Upgrade flow needs).
- Do NOT run: UPDATE ... WHERE entity_type='personal' ... beyond the single household profile named above. No other data is touched.
*/

ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS plan text NOT NULL DEFAULT 'family'
  CONSTRAINT plan_allowed_values CHECK (plan IN ('family', 'money'));

UPDATE public.profiles
SET plan = 'money'
WHERE user_id = '761b9597-16b7-454d-9a64-861b60cffe13'
  AND profile_type = 'household'
  AND NOT is_deleted;