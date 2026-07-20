-- Backfill: promote Andrew Peterson's profile from personal to household
-- since it has children but was never promoted (children added before the trigger existed).
UPDATE profiles
SET profile_type = 'household'
WHERE id = '761b9597-16b7-454d-9a64-861b60cffe13'
  AND profile_type = 'personal'
  AND is_deleted = false;
