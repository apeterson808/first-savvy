/*
  # Trip Star Banking Improvements

  ## Summary
  Enables kids and parents to bank trip stars anytime (not just at trip end),
  supports multiple banking events per trip, and auto-banks stars when a trip completes.

  ## Changes

  ### Modified Tables
  - `trip_star_awards`: Added `banked_at` timestamptz column to track which individual
    awards have been transferred to a child's main balance. NULL = unbanked.

  ### New Audit Log Actions
  The `audit_logs.action` column now supports two new values:
  - `trip_stars_banked` — someone manually banked stars (parent or child)
  - `trip_stars_auto_banked` — stars auto-banked when trip was marked complete

  ### Notes
  - The existing `trip_participants.stars_banked` boolean is kept for backwards
    compatibility but is no longer used for banking logic. The new `banked_at`
    column on each award record is the source of truth.
  - RLS: trip_star_awards already has policies; the new column inherits them.
*/

ALTER TABLE trip_star_awards
  ADD COLUMN IF NOT EXISTS banked_at timestamptz DEFAULT NULL;

-- Index for efficient "unbanked awards" lookups
CREATE INDEX IF NOT EXISTS idx_trip_star_awards_banked_at
  ON trip_star_awards (trip_id, child_profile_id, banked_at)
  WHERE banked_at IS NULL;
