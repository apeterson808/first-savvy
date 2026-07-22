/*
# Create self-contact entries for household members

## Summary
When users join a household profile, a contact card should be created for them
linked to their user_id. This allows other household members to see them in
the Contacts page, family connections card, and transaction linking — with
avatars resolving automatically from user_settings.avatar_url.

## Changes
1. Backfill: Create a contact entry for Andrew Peterson (the household owner)
   linked to his user_id, so Jenna can see him as a contact.
2. Trigger: Auto-create a self-contact when a new profile_memberships row is
   inserted (for any future household members). The trigger checks if a
   contact already exists for that user_id + profile_id before inserting.

## Notes
- The contacts table has no avatar_url column — avatars are resolved at
  query time via linked_user_id → user_settings.avatar_url, so avatar
  updates in settings automatically propagate everywhere.
- The trigger is SECURITY DEFINER so it can insert into contacts regardless
  of the calling user's RLS context.
*/

-- ============================================================
-- 1. Backfill: Create Andrew's self-contact
-- ============================================================
INSERT INTO contacts (
  profile_id, name, type, email, color, family_role,
  connection_status, linked_user_id
)
SELECT
  '761b9597-16b7-454d-9a64-861b60cffe13',
  'Andrew',
  'person',
  'petersonandrew@hotmail.com',
  '#6B7280',
  'spouse_partner',
  'connected',
  '63ce77df-c1b4-41c5-938c-10ffb5b14c8c'
WHERE NOT EXISTS (
  SELECT 1 FROM contacts
  WHERE linked_user_id = '63ce77df-c1b4-41c5-938c-10ffb5b14c8c'
    AND profile_id = '761b9597-16b7-454d-9a64-861b60cffe13'
);

-- ============================================================
-- 2. Trigger: Auto-create self-contact on new household membership
-- ============================================================

CREATE OR REPLACE FUNCTION public.create_self_contact_on_membership()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_display_name text;
  v_email text;
  v_profile_type text;
BEGIN
  -- Only create contacts for household profiles
  SELECT profile_type INTO v_profile_type
  FROM profiles WHERE id = NEW.profile_id;

  IF v_profile_type IS NULL OR v_profile_type <> 'household' THEN
    RETURN NEW;
  END IF;

  -- Check if a contact already exists for this user + profile
  IF EXISTS (
    SELECT 1 FROM contacts
    WHERE linked_user_id = NEW.user_id AND profile_id = NEW.profile_id
  ) THEN
    RETURN NEW;
  END IF;

  -- Get display name and email from user_settings / auth.users
  SELECT us.full_name, au.email
  INTO v_display_name, v_email
  FROM auth.users au
  LEFT JOIN user_settings us ON us.id = au.id
  WHERE au.id = NEW.user_id;

  INSERT INTO contacts (
    profile_id, name, type, email, color, family_role,
    connection_status, linked_user_id
  )
  VALUES (
    NEW.profile_id,
    COALESCE(SPLIT_PART(v_display_name, ' ', 1), 'Member'),
    'person',
    v_email,
    '#6B7280',
    COALESCE(NEW.relationship_type, 'family'),
    'connected',
    NEW.user_id
  );

  RETURN NEW;
END;
$$;

-- Drop existing trigger if any, then create
DROP TRIGGER IF EXISTS trg_create_self_contact_on_membership ON profile_memberships;
CREATE TRIGGER trg_create_self_contact_on_membership
  AFTER INSERT ON profile_memberships
  FOR EACH ROW
  EXECUTE FUNCTION public.create_self_contact_on_membership();
