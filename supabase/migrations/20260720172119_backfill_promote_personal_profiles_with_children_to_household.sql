-- Backfill: promote any personal profile that has active children to household.
-- Catches profiles that predate the child-triggered promotion trigger.
UPDATE profiles p
SET profile_type = 'household'
WHERE p.profile_type = 'personal'
  AND p.is_deleted = false
  AND EXISTS (
    SELECT 1 FROM child_profiles c
    WHERE c.parent_profile_id = p.id AND c.is_active = true
  );
