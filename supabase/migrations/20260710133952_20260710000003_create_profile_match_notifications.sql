/*
  # Profile Match Notifications

  ## Overview
  When a new user signs up and creates a profile, we want to notify any existing users
  who have a contact with a matching email address. This lets them know "Hey, someone
  you already know just joined — do you want to link your contact to their profile?"

  ## New Tables

  ### profile_match_notifications
  - `id` (uuid, primary key)
  - `recipient_user_id` (uuid) — the existing user who gets notified
  - `recipient_profile_id` (uuid) — their profile (for RLS)
  - `matched_user_id` (uuid) — the new user who just joined
  - `matched_email` (text) — the email that matched
  - `matched_display_name` (text) — the new user's display name (if available)
  - `contact_id` (uuid) — the existing contact record that matched
  - `status` (text) — pending / dismissed / linked
  - `created_at` (timestamptz)
  - `acted_at` (timestamptz)

  ## Trigger
  A function `notify_contacts_on_signup` runs AFTER INSERT on user_settings (which is
  populated when a user first sets up their display name / email link). It searches
  contacts.email across all profiles and inserts a notification for each match found.

  ## Security
  - RLS enabled, recipients can only see their own notifications
*/

CREATE TABLE IF NOT EXISTS profile_match_notifications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  recipient_user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  recipient_profile_id uuid NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  matched_user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  matched_email text NOT NULL,
  matched_display_name text,
  contact_id uuid REFERENCES contacts(id) ON DELETE CASCADE,
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'dismissed', 'linked')),
  created_at timestamptz NOT NULL DEFAULT now(),
  acted_at timestamptz,
  CONSTRAINT unique_match_notification UNIQUE (recipient_profile_id, matched_user_id)
);

CREATE INDEX IF NOT EXISTS idx_match_notif_recipient ON profile_match_notifications(recipient_user_id);
CREATE INDEX IF NOT EXISTS idx_match_notif_status ON profile_match_notifications(status);

ALTER TABLE profile_match_notifications ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "select_own_match_notifications" ON profile_match_notifications;
CREATE POLICY "select_own_match_notifications" ON profile_match_notifications FOR SELECT
  TO authenticated USING (auth.uid() = recipient_user_id);

DROP POLICY IF EXISTS "update_own_match_notifications" ON profile_match_notifications;
CREATE POLICY "update_own_match_notifications" ON profile_match_notifications FOR UPDATE
  TO authenticated USING (auth.uid() = recipient_user_id) WITH CHECK (auth.uid() = recipient_user_id);

-- Function called by trigger: find contacts whose email matches the new user's email
-- and insert notifications for those contact owners
CREATE OR REPLACE FUNCTION public.notify_contacts_on_signup()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  v_new_email text;
  v_new_user_id uuid;
  v_new_display_name text;
  rec RECORD;
BEGIN
  v_new_user_id := NEW.id;
  v_new_email := NEW.email;
  v_new_display_name := NEW.display_name;

  IF v_new_email IS NULL THEN
    RETURN NEW;
  END IF;

  -- Find all contacts (owned by other users) that match the email of the new user
  FOR rec IN
    SELECT
      c.id AS contact_id,
      pm.user_id AS owner_user_id,
      pm.profile_id AS owner_profile_id
    FROM contacts c
    JOIN profile_memberships pm ON pm.profile_id = c.profile_id AND pm.role = 'owner'
    WHERE LOWER(c.email) = LOWER(v_new_email)
      AND pm.user_id <> v_new_user_id
      AND c.linked_user_id IS NULL  -- only unlinked contacts
  LOOP
    INSERT INTO profile_match_notifications
      (recipient_user_id, recipient_profile_id, matched_user_id, matched_email, matched_display_name, contact_id)
    VALUES
      (rec.owner_user_id, rec.owner_profile_id, v_new_user_id, v_new_email, v_new_display_name, rec.contact_id)
    ON CONFLICT (recipient_profile_id, matched_user_id) DO NOTHING;
  END LOOP;

  RETURN NEW;
END;
$$;

-- Trigger fires after user_settings is inserted (first time a user saves their profile)
DROP TRIGGER IF EXISTS trg_notify_contacts_on_signup ON user_settings;
CREATE TRIGGER trg_notify_contacts_on_signup
  AFTER INSERT ON user_settings
  FOR EACH ROW
  EXECUTE FUNCTION public.notify_contacts_on_signup();
