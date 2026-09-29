/*
# Create contact entries for household children (Tucker, Isabella, Malachi)

1. Changes
- Creates real contact rows in the contacts table for the three child_profiles
  belonging to this household that don't yet have contact entries.
- Each contact is linked to the child's user_id via linked_user_id so the
  platform recognizes them as connected household members.
- Sets family_role = 'child' and status = 'active' so they appear in the
  contact dropdown and on the Contacts page.

2. Safety
- This only inserts new rows; it does not modify or delete any existing data.
- The child_profiles rows remain unchanged; these are just contact entries
  that reference the same user_id.
*/

INSERT INTO contacts (name, profile_id, linked_user_id, family_role, status, connection_status, contact_category, merge_status)
SELECT
  cp.display_name,
  cp.parent_profile_id,
  cp.user_id,
  'child',
  'active',
  'connected',
  'person',
  'manual'
FROM child_profiles cp
WHERE cp.parent_profile_id = '761b9597-16b7-454d-9a64-861b60cffe13'
  AND cp.is_active = true
  AND cp.user_id IS NOT NULL
  AND NOT EXISTS (
    SELECT 1 FROM contacts c
    WHERE c.linked_user_id = cp.user_id
      AND c.profile_id = cp.parent_profile_id
  );
