-- Add ownership_type to user_chart_of_accounts
-- Replaces household_visibility (shared/private) with a 3-way ownership tag
ALTER TABLE user_chart_of_accounts
  ADD COLUMN IF NOT EXISTS ownership_type text NOT NULL DEFAULT 'joint'
    CHECK (ownership_type IN ('joint', 'owner', 'member'));

-- Add acquired_before_marriage flag for future community property calculations
ALTER TABLE user_chart_of_accounts
  ADD COLUMN IF NOT EXISTS acquired_before_marriage boolean NOT NULL DEFAULT false;

-- Backfill all existing accounts to joint (they were all shared before)
UPDATE user_chart_of_accounts
  SET ownership_type = 'joint'
  WHERE ownership_type IS NULL OR ownership_type NOT IN ('joint', 'owner', 'member');

-- Add state_of_residence to user_settings for future community property rules
ALTER TABLE user_settings
  ADD COLUMN IF NOT EXISTS state_of_residence text;

-- Drop the old household_visibility column (safe — no logic depends on it going forward)
ALTER TABLE user_chart_of_accounts
  DROP COLUMN IF EXISTS household_visibility;
