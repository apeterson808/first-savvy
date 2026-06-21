-- Add marriage_date and networth_preferences to user_settings
ALTER TABLE user_settings
  ADD COLUMN IF NOT EXISTS marriage_date date,
  ADD COLUMN IF NOT EXISTS networth_preferences jsonb DEFAULT '{}';

-- Add separate property fields to user_chart_of_accounts
ALTER TABLE user_chart_of_accounts
  ADD COLUMN IF NOT EXISTS separate_property_reason text CHECK (
    separate_property_reason IS NULL OR
    separate_property_reason IN ('pre_marital', 'gift', 'inheritance', 'personal_injury_award', 'other')
  ),
  ADD COLUMN IF NOT EXISTS separate_property_notes text,
  ADD COLUMN IF NOT EXISTS community_property_override_pct numeric CHECK (
    community_property_override_pct IS NULL OR
    (community_property_override_pct >= 0 AND community_property_override_pct <= 100)
  );

-- Backfill: accounts with acquired_before_marriage = true get reason 'pre_marital'
UPDATE user_chart_of_accounts
SET separate_property_reason = 'pre_marital'
WHERE acquired_before_marriage = true
  AND separate_property_reason IS NULL;
