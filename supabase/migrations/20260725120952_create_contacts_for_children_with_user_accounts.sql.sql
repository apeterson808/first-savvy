/*
# Create contact records for children with user accounts

## Summary
Children who have their own login (user_id set in child_profiles) currently
only appear in the Contacts list as synthesized entries (id prefixed with
"child-"). Clicking them routes to the special child management page
(/contacts/family/:id) instead of the standard contact detail page
(/contacts/:id) that other household members like spouses use.

This migration creates real `contacts` rows for children who have a user_id,
linked to their parent's household profile, so they appear as normal contacts
and open the standard contact detail page — matching how adult household
members (spouses, etc.) already work.

## Changes
1. Backfill: Insert a `contacts` row for every active child_profile that has a
   user_id but no existing contact row for that user_id + parent_profile_id.
   Uses the child's display_name (or child_name as fallback), email from
   auth.users, family_role from child_profiles.
2. Trigger: Auto-create a contact row when a child_profile is updated to have
   a user_id (i.e. when a child gets their own login), if no contact exists yet.
   SECURITY DEFINER so it can insert regardless of the caller's RLS context.

## Notes
- Idempotent: uses WHERE NOT EXISTS checks so re-running is safe.
- Does NOT modify or delete any existing contacts.
- Children without a user_id are unaffected (they stay as synthesized entries).
- The contacts table already has RLS enabled; these rows inherit the existing
  household-scoped policies.
*/

-- ============================================================
-- 1. Backfill: Create contacts for children with user accounts
-- ============================================================
INSERT INTO contacts (
  profile_id, name, type, email, color, family_role,
  connection_status, linked_user_id
)
SELECT
  cp.parent_profile_id,
  COALESCE(cp.display_name, cp.child_name),
  'person',
  au.email,
  '#6B7280',
  COALESCE(cp.family_role, 'child'),
  'connected',
  cp.user_id
FROM child_profiles cp
JOIN auth.users au ON au.id = cp.user_id
WHERE cp.is_active = true
  AND cp.parent_profile_id IS NOT NULL
  AND NOT EXISTS (
    SELECT 1 FROM contacts c
    WHERE c.linked_user_id = cp.user_id
      AND c.profile_id = cp.parent_profile_id
  );

-- ============================================================
-- 2. Trigger: Auto-create contact when child gets a user account
-- ============================================================
CREATE OR REPLACE FUNCTION public.create_contact_for_child_with_login()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_email text;
BEGIN
  -- Only act when user_id is set (child has their own login)
  IF NEW.user_id IS NULL THEN
    RETURN NEW;
  END IF;

  -- Only act for active children with a parent profile
  IF NEW.is_active = false OR NEW.parent_profile_id IS NULL THEN
    RETURN NEW;
  END IF;

  -- Check if a contact already exists for this user + profile
  IF EXISTS (
    SELECT 1 FROM contacts
    WHERE linked_user_id = NEW.user_id AND profile_id = NEW.parent_profile_id
  ) THEN
    RETURN NEW;
  END IF;

  -- Get email from auth.users
  SELECT email INTO v_email FROM auth.users WHERE id = NEW.user_id;

  INSERT INTO contacts (
    profile_id, name, type, email, color, family_role,
    connection_status, linked_user_id
  )
  VALUES (
    NEW.parent_profile_id,
    COALESCE(NEW.display_name, NEW.child_name),
    'person',
    v_email,
    '#6B7280',
    COALESCE(NEW.family_role, 'child'),
    'connected',
    NEW.user_id
  );

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_create_contact_for_child_with_login ON child_profiles;
CREATE TRIGGER trg_create_contact_for_child_with_login
  AFTER INSERT OR UPDATE OF user_id, is_active ON child_profiles
  FOR EACH ROW
  EXECUTE FUNCTION public.create_contact_for_child_with_login();
