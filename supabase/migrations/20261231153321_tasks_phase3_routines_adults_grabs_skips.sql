/*
# Tasks Phase 3: routines, adult chores, Up for Grabs, day skips

1. Modified Tables
- `tasks`
  - `time_of_day` (text, default 'anytime'): morning / afternoon / evening / anytime
    grouping for daily routines. Existing tasks default to 'anytime' (unchanged behavior).
  - `up_for_grabs` (boolean, default false): when true the task shows in an
    "Up for Grabs" section on the Today view and any family member can claim it.

2. New Tables
- `household_task_adults`
  - Links a task to an adult household member (tasks previously could only be
    assigned to child_profiles). Columns: id, task_id (fk tasks, cascade),
    adult_user_id (fk auth.users, cascade), profile_id, created_at.
  - Unique on (task_id, adult_user_id).
- `household_task_completions`
  - Completion records for adults (adults do not earn stars, so these are simple
    check-off records). Columns: id, task_id, adult_user_id, profile_id,
    status (default 'approved'), note, completed_date (date, default today),
    created_at.
- `household_task_skips`
  - A per-person, per-day "skip this chore today" record with an undo (delete
    the row). Columns: id, task_id, child_profile_id (nullable),
    adult_user_id (nullable), profile_id, skip_date (date), created_by_user_id,
    created_at. Exactly one of child_profile_id / adult_user_id is set.
  - Partial unique indexes enforce one skip per person per task per day.

3. Security
- RLS enabled on all three new tables.
- Access is scoped to household membership via profile_memberships: any
  authenticated household member can view; inserts/updates/deletes are also
  household-member scoped (only parents reach these flows in the UI).
- GRANTs to authenticated for the operations the app performs.

4. Notes
- Fully idempotent: conditional column adds, DROP POLICY IF EXISTS before each
  CREATE POLICY, CREATE TABLE IF NOT EXISTS.
- No existing data is modified; all defaults preserve current behavior.
*/

-- 1. New task columns ------------------------------------------------------
DO $$ BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'tasks' AND column_name = 'time_of_day'
  ) THEN
    ALTER TABLE tasks
      ADD COLUMN time_of_day text NOT NULL DEFAULT 'anytime'
      CHECK (time_of_day IN ('morning', 'afternoon', 'evening', 'anytime'));
  END IF;
END $$;

DO $$ BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'tasks' AND column_name = 'up_for_grabs'
  ) THEN
    ALTER TABLE tasks ADD COLUMN up_for_grabs boolean NOT NULL DEFAULT false;
  END IF;
END $$;

-- 2. Adult task assignments ------------------------------------------------
CREATE TABLE IF NOT EXISTS household_task_adults (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  task_id uuid NOT NULL REFERENCES tasks(id) ON DELETE CASCADE,
  adult_user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  profile_id uuid NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (task_id, adult_user_id)
);

ALTER TABLE household_task_adults ENABLE ROW LEVEL SECURITY;

GRANT SELECT, INSERT, UPDATE, DELETE ON household_task_adults TO authenticated;

DROP POLICY IF EXISTS "Household members can view adult task assignments" ON household_task_adults;
CREATE POLICY "Household members can view adult task assignments"
ON household_task_adults FOR SELECT
TO authenticated
USING (
  profile_id IN (SELECT profile_id FROM profile_memberships WHERE user_id = auth.uid())
);

DROP POLICY IF EXISTS "Household members can manage adult task assignments" ON household_task_adults;
CREATE POLICY "Household members can manage adult task assignments"
ON household_task_adults FOR INSERT
TO authenticated
WITH CHECK (
  profile_id IN (SELECT profile_id FROM profile_memberships WHERE user_id = auth.uid())
);

DROP POLICY IF EXISTS "Household members can update adult task assignments" ON household_task_adults;
CREATE POLICY "Household members can update adult task assignments"
ON household_task_adults FOR UPDATE
TO authenticated
USING (
  profile_id IN (SELECT profile_id FROM profile_memberships WHERE user_id = auth.uid())
)
WITH CHECK (
  profile_id IN (SELECT profile_id FROM profile_memberships WHERE user_id = auth.uid())
);

DROP POLICY IF EXISTS "Household members can delete adult task assignments" ON household_task_adults;
CREATE POLICY "Household members can delete adult task assignments"
ON household_task_adults FOR DELETE
TO authenticated
USING (
  profile_id IN (SELECT profile_id FROM profile_memberships WHERE user_id = auth.uid())
);

-- 3. Adult task completions ------------------------------------------------
CREATE TABLE IF NOT EXISTS household_task_completions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  task_id uuid REFERENCES tasks(id) ON DELETE CASCADE,
  adult_user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  profile_id uuid NOT NULL,
  status text NOT NULL DEFAULT 'approved',
  note text,
  completed_date date NOT NULL DEFAULT CURRENT_DATE,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE household_task_completions ENABLE ROW LEVEL SECURITY;

GRANT SELECT, INSERT, UPDATE, DELETE ON household_task_completions TO authenticated;

DROP POLICY IF EXISTS "Household members can view adult task completions" ON household_task_completions;
CREATE POLICY "Household members can view adult task completions"
ON household_task_completions FOR SELECT
TO authenticated
USING (
  profile_id IN (SELECT profile_id FROM profile_memberships WHERE user_id = auth.uid())
);

DROP POLICY IF EXISTS "Household members can create adult task completions" ON household_task_completions;
CREATE POLICY "Household members can create adult task completions"
ON household_task_completions FOR INSERT
TO authenticated
WITH CHECK (
  profile_id IN (SELECT profile_id FROM profile_memberships WHERE user_id = auth.uid())
);

DROP POLICY IF EXISTS "Household members can update adult task completions" ON household_task_completions;
CREATE POLICY "Household members can update adult task completions"
ON household_task_completions FOR UPDATE
TO authenticated
USING (
  profile_id IN (SELECT profile_id FROM profile_memberships WHERE user_id = auth.uid())
)
WITH CHECK (
  profile_id IN (SELECT profile_id FROM profile_memberships WHERE user_id = auth.uid())
);

DROP POLICY IF EXISTS "Household members can delete adult task completions" ON household_task_completions;
CREATE POLICY "Household members can delete adult task completions"
ON household_task_completions FOR DELETE
TO authenticated
USING (
  profile_id IN (SELECT profile_id FROM profile_memberships WHERE user_id = auth.uid())
);

-- 4. Per-day task skips ----------------------------------------------------
CREATE TABLE IF NOT EXISTS household_task_skips (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  task_id uuid NOT NULL REFERENCES tasks(id) ON DELETE CASCADE,
  child_profile_id uuid REFERENCES child_profiles(id) ON DELETE CASCADE,
  adult_user_id uuid REFERENCES auth.users(id) ON DELETE CASCADE,
  profile_id uuid NOT NULL,
  skip_date date NOT NULL,
  created_by_user_id uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  CHECK (
    (child_profile_id IS NOT NULL AND adult_user_id IS NULL) OR
    (child_profile_id IS NULL AND adult_user_id IS NOT NULL)
  )
);

CREATE UNIQUE INDEX IF NOT EXISTS household_task_skips_child_unique
ON household_task_skips (task_id, child_profile_id, skip_date)
WHERE child_profile_id IS NOT NULL;

CREATE UNIQUE INDEX IF NOT EXISTS household_task_skips_adult_unique
ON household_task_skips (task_id, adult_user_id, skip_date)
WHERE adult_user_id IS NOT NULL;

ALTER TABLE household_task_skips ENABLE ROW LEVEL SECURITY;

GRANT SELECT, INSERT, DELETE ON household_task_skips TO authenticated;

DROP POLICY IF EXISTS "Household members can view task skips" ON household_task_skips;
CREATE POLICY "Household members can view task skips"
ON household_task_skips FOR SELECT
TO authenticated
USING (
  profile_id IN (SELECT profile_id FROM profile_memberships WHERE user_id = auth.uid())
);

DROP POLICY IF EXISTS "Household members can create task skips" ON household_task_skips;
CREATE POLICY "Household members can create task skips"
ON household_task_skips FOR INSERT
TO authenticated
WITH CHECK (
  profile_id IN (SELECT profile_id FROM profile_memberships WHERE user_id = auth.uid())
);

DROP POLICY IF EXISTS "Household members can delete task skips" ON household_task_skips;
CREATE POLICY "Household members can delete task skips"
ON household_task_skips FOR DELETE
TO authenticated
USING (
  profile_id IN (SELECT profile_id FROM profile_memberships WHERE user_id = auth.uid())
);
