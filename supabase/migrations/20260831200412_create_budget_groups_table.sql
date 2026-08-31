/*
# Create budget_groups table and add group_id to budgets

## Purpose
Allows users to organize budget categories into collapsible "master category" groups
within the Income and Expense cards on the Budgeting page.

## New Tables
- `budget_groups`
  - `id` (uuid, primary key)
  - `profile_id` (uuid, references profiles, scoped per profile)
  - `name` (text, not null — the group label, e.g. "Fixed Expenses")
  - `class` (text, not null — 'income' or 'expense', determines which card it appears in)
  - `sort_order` (integer, default 0 — ordering within the card)
  - `is_collapsed` (boolean, default false — whether the group is collapsed in the UI)
  - `created_at` (timestamptz, default now())
  - `updated_at` (timestamptz, default now())

## Modified Tables
- `budgets`
  - Added `group_id` (uuid, nullable, references budget_groups.id ON DELETE SET NULL)
    so removing a group doesn't delete the budget categories — they just become ungrouped.

## Security
- RLS enabled on `budget_groups`.
- 4 CRUD policies scoped to `authenticated` with `auth.uid()` ownership via `profile_id`.
  Ownership is verified through the `profiles` table: the user must own the profile
  that the group belongs to.
- `budgets.group_id` is covered by existing budgets RLS — no new policy needed since
  it's just a nullable FK column.

## Notes
1. The `budget_groups` table uses `profile_id` for isolation, matching the existing
   pattern used by `budgets`, `transactions`, etc.
2. `ON DELETE SET NULL` on the FK from `budgets.group_id` ensures budgets are never
   lost when a group is deleted — they simply become ungrouped.
3. A trigger updates `updated_at` automatically.
*/

CREATE TABLE IF NOT EXISTS budget_groups (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  profile_id uuid NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  name text NOT NULL,
  class text NOT NULL CHECK (class IN ('income', 'expense')),
  sort_order integer NOT NULL DEFAULT 0,
  is_collapsed boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE budget_groups ENABLE ROW LEVEL SECURITY;

-- Ownership check: user owns the profile that owns the group
DROP POLICY IF EXISTS "select_own_budget_groups" ON budget_groups;
CREATE POLICY "select_own_budget_groups"
ON budget_groups FOR SELECT
TO authenticated
USING (
  EXISTS (
    SELECT 1 FROM profiles
    WHERE profiles.id = budget_groups.profile_id
    AND profiles.user_id = auth.uid()
  )
);

DROP POLICY IF EXISTS "insert_own_budget_groups" ON budget_groups;
CREATE POLICY "insert_own_budget_groups"
ON budget_groups FOR INSERT
TO authenticated
WITH CHECK (
  EXISTS (
    SELECT 1 FROM profiles
    WHERE profiles.id = budget_groups.profile_id
    AND profiles.user_id = auth.uid()
  )
);

DROP POLICY IF EXISTS "update_own_budget_groups" ON budget_groups;
CREATE POLICY "update_own_budget_groups"
ON budget_groups FOR UPDATE
TO authenticated
USING (
  EXISTS (
    SELECT 1 FROM profiles
    WHERE profiles.id = budget_groups.profile_id
    AND profiles.user_id = auth.uid()
  )
)
WITH CHECK (
  EXISTS (
    SELECT 1 FROM profiles
    WHERE profiles.id = budget_groups.profile_id
    AND profiles.user_id = auth.uid()
  )
);

DROP POLICY IF EXISTS "delete_own_budget_groups" ON budget_groups;
CREATE POLICY "delete_own_budget_groups"
ON budget_groups FOR DELETE
TO authenticated
USING (
  EXISTS (
    SELECT 1 FROM profiles
    WHERE profiles.id = budget_groups.profile_id
    AND profiles.user_id = auth.uid()
  )
);

-- Add group_id to budgets (nullable, SET NULL on group deletion)
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'budgets' AND column_name = 'group_id'
  ) THEN
    ALTER TABLE budgets ADD COLUMN group_id uuid REFERENCES budget_groups(id) ON DELETE SET NULL;
  END IF;
END $$;

-- Auto-update trigger for updated_at
CREATE OR REPLACE FUNCTION update_budget_groups_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trigger_budget_groups_updated_at ON budget_groups;
CREATE TRIGGER trigger_budget_groups_updated_at
  BEFORE UPDATE ON budget_groups
  FOR EACH ROW
  EXECUTE FUNCTION update_budget_groups_updated_at();

-- Index for efficient lookups
CREATE INDEX IF NOT EXISTS idx_budget_groups_profile_id ON budget_groups(profile_id);
CREATE INDEX IF NOT EXISTS idx_budgets_group_id ON budgets(group_id);
