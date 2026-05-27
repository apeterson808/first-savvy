/*
  # Add store_name and item_name to reward_redemptions

  ## Changes
  - Adds `item_name` (text, nullable) — what was purchased
  - Adds `store_name` (text, nullable) — where it was purchased
  - Adds `stars_from_normal` (integer, nullable) — how many stars came from normal balance
  - Adds `stars_from_trip` (integer, nullable) — how many stars came from trip star awards
  - Adds `trip_id` (uuid, nullable) — which trip stars were drawn from, if any

  ## Notes
  These columns support the new "Cash In Stars" flow that replaces the old
  "Spend Stars at a Store" dialog. The split tracking (normal vs trip) lets
  the activity feed show exactly where the stars came from.
*/

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'reward_redemptions' AND column_name = 'item_name'
  ) THEN
    ALTER TABLE reward_redemptions ADD COLUMN item_name text;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'reward_redemptions' AND column_name = 'store_name'
  ) THEN
    ALTER TABLE reward_redemptions ADD COLUMN store_name text;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'reward_redemptions' AND column_name = 'stars_from_normal'
  ) THEN
    ALTER TABLE reward_redemptions ADD COLUMN stars_from_normal integer;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'reward_redemptions' AND column_name = 'stars_from_trip'
  ) THEN
    ALTER TABLE reward_redemptions ADD COLUMN stars_from_trip integer;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'reward_redemptions' AND column_name = 'trip_id'
  ) THEN
    ALTER TABLE reward_redemptions ADD COLUMN trip_id uuid REFERENCES trips(id) ON DELETE SET NULL;
  END IF;
END $$;
