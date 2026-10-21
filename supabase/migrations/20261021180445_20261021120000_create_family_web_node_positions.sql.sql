/*
# Create family web canvas position and edge-side tables

Stores draggable node positions and connection-side overrides for the
Profiles page family web canvas, so layout persists across sessions.

1. New Tables
- `family_web_node_positions`
  - `id` (uuid, PK)
  - `profile_id` (uuid, FK to profiles.id, CASCADE) — which household profile this layout belongs to
  - `node_id` (text) — the canvas node id (e.g. "person-abc", "couple-xyz", "child-123", "biz-456", "add-789")
  - `node_type` (text) — one of: person, couple, business, add
  - `entity_id` (text, nullable) — the underlying entity id (contact id, child profile id, business profile id, etc.)
  - `pos_x` (integer) — x position in pixels (snapped to 20px grid)
  - `pos_y` (integer) — y position in pixels (snapped to 20px grid)
  - `updated_at` (timestamptz, defaults now())
  - Unique constraint on (profile_id, node_id) so upserts work cleanly

- `family_web_edge_sides`
  - `id` (uuid, PK)
  - `profile_id` (uuid, FK to profiles.id, CASCADE)
  - `edge_id` (text) — unique identifier for the relationship (e.g. "parent-child-abc-123")
  - `source_node_id` (text)
  - `target_node_id` (text)
  - `source_side` (text) — top, bottom, left, right (nullable = use auto-routing)
  - `target_side` (text) — top, bottom, left, right (nullable = use auto-routing)
  - `updated_at` (timestamptz, defaults now())
  - Unique constraint on (profile_id, edge_id)

2. Security
- RLS enabled on both tables.
- Access scoped through profile_memberships: a user can read/write positions
  and edge sides for any profile where they are a member (owner or co_owner).
*/

CREATE TABLE IF NOT EXISTS family_web_node_positions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  profile_id uuid NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  node_id text NOT NULL,
  node_type text NOT NULL DEFAULT 'person',
  entity_id text,
  pos_x integer NOT NULL DEFAULT 0,
  pos_y integer NOT NULL DEFAULT 0,
  updated_at timestamptz DEFAULT now(),
  UNIQUE (profile_id, node_id)
);

ALTER TABLE family_web_node_positions ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "fw_positions_select_members" ON family_web_node_positions;
CREATE POLICY "fw_positions_select_members"
  ON family_web_node_positions FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM profile_memberships pm
      WHERE pm.profile_id = family_web_node_positions.profile_id
        AND pm.user_id = auth.uid()
    )
  );

DROP POLICY IF EXISTS "fw_positions_upsert_members" ON family_web_node_positions;
CREATE POLICY "fw_positions_upsert_members"
  ON family_web_node_positions FOR INSERT
  TO authenticated
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM profile_memberships pm
      WHERE pm.profile_id = family_web_node_positions.profile_id
        AND pm.user_id = auth.uid()
    )
  );

DROP POLICY IF EXISTS "fw_positions_update_members" ON family_web_node_positions;
CREATE POLICY "fw_positions_update_members"
  ON family_web_node_positions FOR UPDATE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM profile_memberships pm
      WHERE pm.profile_id = family_web_node_positions.profile_id
        AND pm.user_id = auth.uid()
    )
  ) WITH CHECK (
    EXISTS (
      SELECT 1 FROM profile_memberships pm
      WHERE pm.profile_id = family_web_node_positions.profile_id
        AND pm.user_id = auth.uid()
    )
  );

DROP POLICY IF EXISTS "fw_positions_delete_members" ON family_web_node_positions;
CREATE POLICY "fw_positions_delete_members"
  ON family_web_node_positions FOR DELETE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM profile_memberships pm
      WHERE pm.profile_id = family_web_node_positions.profile_id
        AND pm.user_id = auth.uid()
    )
  );

CREATE TABLE IF NOT EXISTS family_web_edge_sides (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  profile_id uuid NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  edge_id text NOT NULL,
  source_node_id text NOT NULL,
  target_node_id text NOT NULL,
  source_side text,
  target_side text,
  updated_at timestamptz DEFAULT now(),
  UNIQUE (profile_id, edge_id)
);

ALTER TABLE family_web_edge_sides ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "fw_edges_select_members" ON family_web_edge_sides;
CREATE POLICY "fw_edges_select_members"
  ON family_web_edge_sides FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM profile_memberships pm
      WHERE pm.profile_id = family_web_edge_sides.profile_id
        AND pm.user_id = auth.uid()
    )
  );

DROP POLICY IF EXISTS "fw_edges_upsert_members" ON family_web_edge_sides;
CREATE POLICY "fw_edges_upsert_members"
  ON family_web_edge_sides FOR INSERT
  TO authenticated
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM profile_memberships pm
      WHERE pm.profile_id = family_web_edge_sides.profile_id
        AND pm.user_id = auth.uid()
    )
  );

DROP POLICY IF EXISTS "fw_edges_update_members" ON family_web_edge_sides;
CREATE POLICY "fw_edges_update_members"
  ON family_web_edge_sides FOR UPDATE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM profile_memberships pm
      WHERE pm.profile_id = family_web_edge_sides.profile_id
        AND pm.user_id = auth.uid()
    )
  ) WITH CHECK (
    EXISTS (
      SELECT 1 FROM profile_memberships pm
      WHERE pm.profile_id = family_web_edge_sides.profile_id
        AND pm.user_id = auth.uid()
    )
  );

DROP POLICY IF EXISTS "fw_edges_delete_members" ON family_web_edge_sides;
CREATE POLICY "fw_edges_delete_members"
  ON family_web_edge_sides FOR DELETE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM profile_memberships pm
      WHERE pm.profile_id = family_web_edge_sides.profile_id
        AND pm.user_id = auth.uid()
    )
  );
