-- Add household_name to profiles
ALTER TABLE profiles ADD COLUMN IF NOT EXISTS household_name text;

-- Add household_visibility to user_chart_of_accounts
ALTER TABLE user_chart_of_accounts ADD COLUMN IF NOT EXISTS household_visibility text NOT NULL DEFAULT 'shared' CHECK (household_visibility IN ('shared', 'private'));

-- Backfill all existing accounts to shared (default already handles new rows)
UPDATE user_chart_of_accounts SET household_visibility = 'shared' WHERE household_visibility IS NULL OR household_visibility != 'private';
