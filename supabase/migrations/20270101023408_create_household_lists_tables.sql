/*
# Create household lists (Grocery, packing, custom)

1. New Tables
- `household_lists` — a family's lists: Grocery (one per family, type 'grocery'), Packing per trip (type 'packing', linked to trips.id), and custom lists (type 'custom').
  - `id` (uuid, primary key)
  - `profile_id` (uuid, not null) — the household profile that owns the list
  - `name` (text, not null) — display name, e.g. "Grocery", "Beach trip packing"
  - `list_type` (text, not null, default 'custom') — one of 'grocery' | 'packing' | 'custom'
  - `trip_id` (uuid, nullable) — set for packing lists; references trips(id)
  - `created_at` (timestamptz)
  - `updated_at` (timestamptz)
- `household_list_items` — checklist rows inside a list.
  - `id` (uuid, primary key)
  - `list_id` (uuid, not null) — references household_lists(id) on delete cascade
  - `title` (text, not null) — the item text, e.g. "Milk"
  - `quantity` (text, nullable) — optional quantity text, e.g. "2" or "500 g"
  - `is_checked` (boolean, not null, default false)
  - `position` (integer, not null, default 0) — manual sort order
  - `source` (text, not null, default 'manual') — 'meal_plan' for items auto-filled from recipe ingredients, 'manual' otherwise; auto-filled rows are not lost when the meal plan changes
  - `added_by` (text, nullable) — display name of who added it (informational)
  - `created_at` (timestamptz)

2. Security
- RLS enabled on both tables.
- Policies mirror the existing household tables (meal_plan_entries, trips): authenticated household members (via profile_memberships) get SELECT; members who can access the profile get INSERT/UPDATE/DELETE.
- Grants: SELECT/INSERT/UPDATE/DELETE to `authenticated` (matching the app's sign-in model); `anon` gets no grants.

3. Notes
- The Grocery list is lazily created by the app on first use, so no seed data here.
- 'meal_plan' sourced items keep their checked state; the "fill from meal plan" action only adds missing items.
*/
CREATE TABLE IF NOT EXISTS household_lists (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  profile_id uuid NOT NULL,
  name text NOT NULL,
  list_type text NOT NULL DEFAULT 'custom',
  trip_id uuid REFERENCES trips(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS household_list_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  list_id uuid NOT NULL REFERENCES household_lists(id) ON DELETE CASCADE,
  title text NOT NULL,
  quantity text,
  is_checked boolean NOT NULL DEFAULT false,
  position integer NOT NULL DEFAULT 0,
  source text NOT NULL DEFAULT 'manual',
  added_by text,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_household_list_items_list ON household_list_items(list_id);
CREATE INDEX IF NOT EXISTS idx_household_lists_profile ON household_lists(profile_id);

ALTER TABLE household_lists ENABLE ROW LEVEL SECURITY;
ALTER TABLE household_list_items ENABLE ROW LEVEL SECURITY;

GRANT SELECT, INSERT, UPDATE, DELETE ON household_lists TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON household_list_items TO authenticated;

DROP POLICY IF EXISTS "Household members can view lists" ON household_lists;
CREATE POLICY "Household members can view lists"
ON household_lists FOR SELECT
TO authenticated
USING (
  profile_id IN (
    SELECT profile_memberships.profile_id FROM profile_memberships
    WHERE profile_memberships.user_id = auth.uid()
      AND profile_memberships.can_view_household_data = true
  )
);

DROP POLICY IF EXISTS "Users can insert lists" ON household_lists;
CREATE POLICY "Users can insert lists"
ON household_lists FOR INSERT
TO authenticated
WITH CHECK (
  profile_id IN (
    SELECT profile_memberships.profile_id FROM profile_memberships
    WHERE profile_memberships.user_id = auth.uid()
  )
);

DROP POLICY IF EXISTS "Users can update lists" ON household_lists;
CREATE POLICY "Users can update lists"
ON household_lists FOR UPDATE
TO authenticated
USING (
  profile_id IN (
    SELECT profile_memberships.profile_id FROM profile_memberships
    WHERE profile_memberships.user_id = auth.uid()
  )
)
WITH CHECK (
  profile_id IN (
    SELECT profile_memberships.profile_id FROM profile_memberships
    WHERE profile_memberships.user_id = auth.uid()
  )
);

DROP POLICY IF EXISTS "Users can delete lists" ON household_lists;
CREATE POLICY "Users can delete lists"
ON household_lists FOR DELETE
TO authenticated
USING (
  profile_id IN (
    SELECT profile_memberships.profile_id FROM profile_memberships
    WHERE profile_memberships.user_id = auth.uid()
  )
);

DROP POLICY IF EXISTS "Household members can view list items" ON household_list_items;
CREATE POLICY "Household members can view list items"
ON household_list_items FOR SELECT
TO authenticated
USING (
  EXISTS (
    SELECT 1 FROM household_lists l
    WHERE l.id = household_list_items.list_id
      AND l.profile_id IN (
        SELECT profile_memberships.profile_id FROM profile_memberships
        WHERE profile_memberships.user_id = auth.uid()
          AND profile_memberships.can_view_household_data = true
      )
  )
);

DROP POLICY IF EXISTS "Users can insert list items" ON household_list_items;
CREATE POLICY "Users can insert list items"
ON household_list_items FOR INSERT
TO authenticated
WITH CHECK (
  EXISTS (
    SELECT 1 FROM household_lists l
    WHERE l.id = household_list_items.list_id
      AND l.profile_id IN (
        SELECT profile_memberships.profile_id FROM profile_memberships
        WHERE profile_memberships.user_id = auth.uid()
      )
  )
);

DROP POLICY IF EXISTS "Users can update list items" ON household_list_items;
CREATE POLICY "Users can update list items"
ON household_list_items FOR UPDATE
TO authenticated
USING (
  EXISTS (
    SELECT 1 FROM household_lists l
    WHERE l.id = household_list_items.list_id
      AND l.profile_id IN (
        SELECT profile_memberships.profile_id FROM profile_memberships
        WHERE profile_memberships.user_id = auth.uid()
      )
  )
)
WITH CHECK (
  EXISTS (
    SELECT 1 FROM household_lists l
    WHERE l.id = household_list_items.list_id
      AND l.profile_id IN (
        SELECT profile_memberships.profile_id FROM profile_memberships
        WHERE profile_memberships.user_id = auth.uid()
      )
  )
);

DROP POLICY IF EXISTS "Users can delete list items" ON household_list_items;
CREATE POLICY "Users can delete list items"
ON household_list_items FOR DELETE
TO authenticated
USING (
  EXISTS (
    SELECT 1 FROM household_lists l
    WHERE l.id = household_list_items.list_id
      AND l.profile_id IN (
        SELECT profile_memberships.profile_id FROM profile_memberships
        WHERE profile_memberships.user_id = auth.uid()
      )
  )
);