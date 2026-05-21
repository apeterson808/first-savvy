/*
  # Create Trips System

  ## Summary
  Adds a family trip system that integrates with the existing calendar events.
  Trips are multi-day events that allow parents to award stars to participating children.

  ## New Tables

  ### trips
  - `id` (uuid, PK) - unique trip identifier
  - `profile_id` (uuid, FK → profiles) - owning household profile
  - `name` (text) - trip name/title
  - `destination` (text, nullable) - optional destination label
  - `start_date` (date) - first day of trip
  - `end_date` (date) - last day of trip
  - `status` (text) - 'active' | 'completed'
  - `stars_enabled` (boolean) - whether star earning is enabled for this trip
  - `color` (text) - calendar color for trip events
  - `notes` (text, nullable) - optional notes
  - `created_at`, `updated_at` (timestamptz)

  ### trip_participants
  - `id` (uuid, PK)
  - `trip_id` (uuid, FK → trips)
  - `child_profile_id` (uuid, FK → child_profiles)
  - `stars_banked` (boolean) - whether this child's stars have been transferred to their balance

  ### trip_star_awards
  - `id` (uuid, PK)
  - `trip_id` (uuid, FK → trips)
  - `child_profile_id` (uuid, FK → child_profiles)
  - `stars` (integer) - number of stars awarded
  - `reason` (text, nullable) - reason for award
  - `awarded_by` (uuid, FK → auth.users) - parent who awarded
  - `awarded_at` (timestamptz)

  ## Modified Tables

  ### calendar_events
  - Add `trip_id` (uuid, nullable, FK → trips) - links auto-generated trip day events back to their trip

  ## Security
  - RLS enabled on all new tables
  - Policies use profile_memberships pattern consistent with rest of app
*/

-- trips table
CREATE TABLE IF NOT EXISTS trips (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  profile_id uuid NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  name text NOT NULL DEFAULT '',
  destination text,
  start_date date NOT NULL,
  end_date date NOT NULL,
  status text NOT NULL DEFAULT 'active',
  stars_enabled boolean NOT NULL DEFAULT true,
  color text NOT NULL DEFAULT '#f59e0b',
  notes text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE trips ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Household members can select trips"
  ON trips FOR SELECT
  TO authenticated
  USING (
    profile_id IN (
      SELECT profile_id FROM profile_memberships WHERE user_id = auth.uid()
    )
  );

CREATE POLICY "Household members can insert trips"
  ON trips FOR INSERT
  TO authenticated
  WITH CHECK (
    profile_id IN (
      SELECT profile_id FROM profile_memberships WHERE user_id = auth.uid()
    )
  );

CREATE POLICY "Household members can update trips"
  ON trips FOR UPDATE
  TO authenticated
  USING (
    profile_id IN (
      SELECT profile_id FROM profile_memberships WHERE user_id = auth.uid()
    )
  )
  WITH CHECK (
    profile_id IN (
      SELECT profile_id FROM profile_memberships WHERE user_id = auth.uid()
    )
  );

CREATE POLICY "Household members can delete trips"
  ON trips FOR DELETE
  TO authenticated
  USING (
    profile_id IN (
      SELECT profile_id FROM profile_memberships WHERE user_id = auth.uid()
    )
  );

-- trip_participants table
CREATE TABLE IF NOT EXISTS trip_participants (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  trip_id uuid NOT NULL REFERENCES trips(id) ON DELETE CASCADE,
  child_profile_id uuid NOT NULL REFERENCES child_profiles(id) ON DELETE CASCADE,
  stars_banked boolean NOT NULL DEFAULT false,
  UNIQUE(trip_id, child_profile_id)
);

ALTER TABLE trip_participants ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Trip participants select via memberships"
  ON trip_participants FOR SELECT
  TO authenticated
  USING (
    trip_id IN (
      SELECT t.id FROM trips t
      JOIN profile_memberships pm ON pm.profile_id = t.profile_id
      WHERE pm.user_id = auth.uid()
    )
  );

CREATE POLICY "Trip participants insert via memberships"
  ON trip_participants FOR INSERT
  TO authenticated
  WITH CHECK (
    trip_id IN (
      SELECT t.id FROM trips t
      JOIN profile_memberships pm ON pm.profile_id = t.profile_id
      WHERE pm.user_id = auth.uid()
    )
  );

CREATE POLICY "Trip participants update via memberships"
  ON trip_participants FOR UPDATE
  TO authenticated
  USING (
    trip_id IN (
      SELECT t.id FROM trips t
      JOIN profile_memberships pm ON pm.profile_id = t.profile_id
      WHERE pm.user_id = auth.uid()
    )
  )
  WITH CHECK (
    trip_id IN (
      SELECT t.id FROM trips t
      JOIN profile_memberships pm ON pm.profile_id = t.profile_id
      WHERE pm.user_id = auth.uid()
    )
  );

CREATE POLICY "Trip participants delete via memberships"
  ON trip_participants FOR DELETE
  TO authenticated
  USING (
    trip_id IN (
      SELECT t.id FROM trips t
      JOIN profile_memberships pm ON pm.profile_id = t.profile_id
      WHERE pm.user_id = auth.uid()
    )
  );

-- trip_star_awards table
CREATE TABLE IF NOT EXISTS trip_star_awards (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  trip_id uuid NOT NULL REFERENCES trips(id) ON DELETE CASCADE,
  child_profile_id uuid NOT NULL REFERENCES child_profiles(id) ON DELETE CASCADE,
  stars integer NOT NULL CHECK (stars > 0),
  reason text,
  awarded_by uuid REFERENCES auth.users(id),
  awarded_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE trip_star_awards ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Trip star awards select via memberships"
  ON trip_star_awards FOR SELECT
  TO authenticated
  USING (
    trip_id IN (
      SELECT t.id FROM trips t
      JOIN profile_memberships pm ON pm.profile_id = t.profile_id
      WHERE pm.user_id = auth.uid()
    )
  );

CREATE POLICY "Trip star awards insert via memberships"
  ON trip_star_awards FOR INSERT
  TO authenticated
  WITH CHECK (
    trip_id IN (
      SELECT t.id FROM trips t
      JOIN profile_memberships pm ON pm.profile_id = t.profile_id
      WHERE pm.user_id = auth.uid()
    )
  );

CREATE POLICY "Trip star awards delete via memberships"
  ON trip_star_awards FOR DELETE
  TO authenticated
  USING (
    trip_id IN (
      SELECT t.id FROM trips t
      JOIN profile_memberships pm ON pm.profile_id = t.profile_id
      WHERE pm.user_id = auth.uid()
    )
  );

-- Add trip_id to calendar_events
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'calendar_events' AND column_name = 'trip_id'
  ) THEN
    ALTER TABLE calendar_events ADD COLUMN trip_id uuid REFERENCES trips(id) ON DELETE CASCADE;
  END IF;
END $$;

-- Indexes
CREATE INDEX IF NOT EXISTS idx_trips_profile_id ON trips(profile_id);
CREATE INDEX IF NOT EXISTS idx_trips_status ON trips(status);
CREATE INDEX IF NOT EXISTS idx_trips_dates ON trips(start_date, end_date);
CREATE INDEX IF NOT EXISTS idx_trip_participants_trip_id ON trip_participants(trip_id);
CREATE INDEX IF NOT EXISTS idx_trip_participants_child_id ON trip_participants(child_profile_id);
CREATE INDEX IF NOT EXISTS idx_trip_star_awards_trip_id ON trip_star_awards(trip_id);
CREATE INDEX IF NOT EXISTS idx_trip_star_awards_child_id ON trip_star_awards(child_profile_id);
CREATE INDEX IF NOT EXISTS idx_calendar_events_trip_id ON calendar_events(trip_id);
