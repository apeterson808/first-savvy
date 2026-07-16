-- =============================================================
-- Household profiles, co-owner role, child guardians, separation
-- =============================================================

-- 1. Add separated_from column to profiles (links separated co-parents)
ALTER TABLE profiles ADD COLUMN IF NOT EXISTS separated_from uuid;

-- 2. Create child_guardians table (many-to-many: children <-> guardian profiles)
CREATE TABLE IF NOT EXISTS child_guardians (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  child_profile_id uuid NOT NULL REFERENCES child_profiles(id) ON DELETE CASCADE,
  guardian_profile_id uuid NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  role text NOT NULL DEFAULT 'parent',
  can_manage boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE(child_profile_id, guardian_profile_id)
);

ALTER TABLE child_guardians ENABLE ROW LEVEL SECURITY;

-- RLS for child_guardians: a user can see/manage guardian rows for profiles they belong to
CREATE POLICY "select_own_child_guardians" ON child_guardians FOR SELECT
  TO authenticated USING (
    EXISTS (
      SELECT 1 FROM profile_memberships pm
      WHERE pm.profile_id = child_guardians.guardian_profile_id
      AND pm.user_id = auth.uid()
    )
  );

CREATE POLICY "insert_own_child_guardians" ON child_guardians FOR INSERT
  TO authenticated WITH CHECK (
    EXISTS (
      SELECT 1 FROM profile_memberships pm
      WHERE pm.profile_id = child_guardians.guardian_profile_id
      AND pm.user_id = auth.uid()
      AND pm.role IN ('owner', 'co_owner')
    )
  );

CREATE POLICY "update_own_child_guardians" ON child_guardians FOR UPDATE
  TO authenticated USING (
    EXISTS (
      SELECT 1 FROM profile_memberships pm
      WHERE pm.profile_id = child_guardians.guardian_profile_id
      AND pm.user_id = auth.uid()
      AND pm.role IN ('owner', 'co_owner')
    )
  ) WITH CHECK (
    EXISTS (
      SELECT 1 FROM profile_memberships pm
      WHERE pm.profile_id = child_guardians.guardian_profile_id
      AND pm.user_id = auth.uid()
      AND pm.role IN ('owner', 'co_owner')
    )
  );

CREATE POLICY "delete_own_child_guardians" ON child_guardians FOR DELETE
  TO authenticated USING (
    EXISTS (
      SELECT 1 FROM profile_memberships pm
      WHERE pm.profile_id = child_guardians.guardian_profile_id
      AND pm.user_id = auth.uid()
      AND pm.role IN ('owner', 'co_owner')
    )
  );

-- 3. Backfill child_guardians from existing child_profiles parent_profile_id
INSERT INTO child_guardians (child_profile_id, guardian_profile_id, role, can_manage)
SELECT cp.id, cp.parent_profile_id, 'parent', true
FROM child_profiles cp
WHERE cp.parent_profile_id IS NOT NULL
ON CONFLICT DO NOTHING;

-- 4. Update has_profile_access to treat co_owner same as owner (already works since it checks membership existence)
-- No change needed — has_profile_access already checks EXISTS on membership regardless of role.

-- 5. Update the "Household members can view transactions" policy to include co_owner
-- The existing policy already checks can_view_household_data = true, which co_owners will have.
-- But co_owners should have full access (not just view). The has_profile_access function already
-- grants this since it checks membership existence regardless of role.

-- 6. Modify manual_provision_current_user to NOT auto-create a profile
-- Instead, it just ensures user_settings exist and returns success without creating a profile.
CREATE OR REPLACE FUNCTION public.manual_provision_current_user()
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  v_user_id uuid;
  v_settings_exists boolean;
BEGIN
  v_user_id := auth.uid();

  IF v_user_id IS NULL THEN
    RETURN jsonb_build_object('success', false, 'error', 'Not authenticated');
  END IF;

  -- Check if user_settings exist, create if not
  SELECT EXISTS(SELECT 1 FROM user_settings WHERE id = v_user_id) INTO v_settings_exists;
  IF NOT v_settings_exists THEN
    INSERT INTO user_settings (id) VALUES (v_user_id) ON CONFLICT DO NOTHING;
  END IF;

  -- Return success — user can now create profiles explicitly from the Profiles page
  RETURN jsonb_build_object(
    'success', true,
    'message', 'User settings ready. Create a profile from the Profiles page.'
  );
END;
$function$;

-- 7. Create convert_to_household function
-- Converts a personal profile to a household profile and optionally invites a co-owner
CREATE OR REPLACE FUNCTION public.convert_to_household(
  p_profile_id uuid,
  p_household_name text DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  v_user_id uuid;
  v_profile profiles%ROWTYPE;
BEGIN
  v_user_id := auth.uid();
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Not authenticated';
  END IF;

  -- Verify caller is owner of this profile
  SELECT * INTO v_profile FROM profiles WHERE id = p_profile_id AND is_deleted = false;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Profile not found';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM profile_memberships
    WHERE profile_id = p_profile_id AND user_id = v_user_id AND role = 'owner'
  ) THEN
    RAISE EXCEPTION 'Not authorized — must be profile owner';
  END IF;

  IF v_profile.profile_type != 'personal' THEN
    RAISE EXCEPTION 'Only personal profiles can be converted to household';
  END IF;

  -- Convert profile type
  UPDATE profiles
  SET profile_type = 'household',
      household_name = COALESCE(p_household_name, household_name, v_profile.display_name || ' Household'),
      updated_at = now()
  WHERE id = p_profile_id;

  RETURN jsonb_build_object(
    'success', true,
    'profile_id', p_profile_id,
    'message', 'Profile converted to household. Invite a co-owner from the Profiles page.'
  );
END;
$function$;

-- 8. Create separate_household function
-- Duplicates the household profile into two personal profiles (one for each co-owner),
-- copies all financial data, copies child guardian relationships, archives the household.
CREATE OR REPLACE FUNCTION public.separate_household(
  p_household_profile_id uuid
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  v_caller_id uuid;
  v_household profiles%ROWTYPE;
  v_co_owners record;
  v_profile1_id uuid;
  v_profile2_id uuid;
  v_user1_id uuid;
  v_user2_id uuid;
  v_count integer;
BEGIN
  v_caller_id := auth.uid();
  IF v_caller_id IS NULL THEN
    RAISE EXCEPTION 'Not authenticated';
  END IF;

  -- Load household profile
  SELECT * INTO v_household FROM profiles
  WHERE id = p_household_profile_id AND is_deleted = false;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Household profile not found';
  END IF;

  -- Verify caller is a co_owner or owner
  IF NOT EXISTS (
    SELECT 1 FROM profile_memberships
    WHERE profile_id = p_household_profile_id
    AND user_id = v_caller_id
    AND role IN ('owner', 'co_owner')
  ) THEN
    RAISE EXCEPTION 'Not authorized — must be a co-owner';
  END IF;

  -- Get both co-owners
  SELECT user_id INTO v_user1_id
  FROM profile_memberships
  WHERE profile_id = p_household_profile_id AND role IN ('owner', 'co_owner')
  ORDER BY created_at
  LIMIT 1;

  SELECT user_id INTO v_user2_id
  FROM profile_memberships
  WHERE profile_id = p_household_profile_id AND role IN ('owner', 'co_owner')
  AND user_id != v_user1_id
  LIMIT 1;

  IF v_user1_id IS NULL OR v_user2_id IS NULL THEN
    RAISE EXCEPTION 'Need two co-owners to separate';
  END IF;

  -- Create two new personal profiles
  v_profile1_id := gen_random_uuid();
  v_profile2_id := gen_random_uuid();

  -- Get display names from user_settings
  DECLARE
    v_name1 text;
    v_name2 text;
  BEGIN
    SELECT COALESCE(display_name, full_name, email) INTO v_name1
    FROM user_settings WHERE id = v_user1_id;
    SELECT COALESCE(display_name, full_name, email) INTO v_name2
    FROM user_settings WHERE id = v_user2_id;

    INSERT INTO profiles (id, user_id, profile_type, display_name, is_deleted)
    VALUES (v_profile1_id, v_user1_id, 'personal', COALESCE(v_name1, 'My Profile'), false);

    INSERT INTO profiles (id, user_id, profile_type, display_name, is_deleted)
    VALUES (v_profile2_id, v_user2_id, 'personal', COALESCE(v_name2, 'My Profile'), false);
  END;

  -- Create owner memberships for both
  INSERT INTO profile_memberships (user_id, profile_id, role)
  VALUES (v_user1_id, v_profile1_id, 'owner');

  INSERT INTO profile_memberships (user_id, profile_id, role)
  VALUES (v_user2_id, v_profile2_id, 'owner');

  -- Set separated_from on both profiles
  UPDATE profiles SET separated_from = v_profile2_id WHERE id = v_profile1_id;
  UPDATE profiles SET separated_from = v_profile1_id WHERE id = v_profile2_id;

  -- Deep-copy financial data to both profiles
  -- Using a helper to copy to each profile
  PERFORM public.copy_profile_data(p_household_profile_id, v_profile1_id, v_user1_id);
  PERFORM public.copy_profile_data(p_household_profile_id, v_profile2_id, v_user2_id);

  -- Copy child guardian relationships to both new profiles
  INSERT INTO child_guardians (child_profile_id, guardian_profile_id, role, can_manage)
  SELECT cg.child_profile_id, v_profile1_id, cg.role, cg.can_manage
  FROM child_guardians cg
  WHERE cg.guardian_profile_id = p_household_profile_id
  ON CONFLICT DO NOTHING;

  INSERT INTO child_guardians (child_profile_id, guardian_profile_id, role, can_manage)
  SELECT cg.child_profile_id, v_profile2_id, cg.role, cg.can_manage
  FROM child_guardians cg
  WHERE cg.guardian_profile_id = p_household_profile_id
  ON CONFLICT DO NOTHING;

  -- Also copy children whose parent_profile_id is the household
  INSERT INTO child_guardians (child_profile_id, guardian_profile_id, role, can_manage)
  SELECT cp.id, v_profile1_id, 'parent', true
  FROM child_profiles cp
  WHERE cp.parent_profile_id = p_household_profile_id
  ON CONFLICT DO NOTHING;

  INSERT INTO child_guardians (child_profile_id, guardian_profile_id, role, can_manage)
  SELECT cp.id, v_profile2_id, 'parent', true
  FROM child_profiles cp
  WHERE cp.parent_profile_id = p_household_profile_id
  ON CONFLICT DO NOTHING;

  -- Archive the household profile
  UPDATE profiles
  SET household_status = 'separated',
      is_deleted = true,
      updated_at = now()
  WHERE id = p_household_profile_id;

  -- Remove co-owner memberships from the household
  DELETE FROM profile_memberships
  WHERE profile_id = p_household_profile_id
  AND role IN ('owner', 'co_owner');

  RETURN jsonb_build_object(
    'success', true,
    'profile1_id', v_profile1_id,
    'profile2_id', v_profile2_id,
    'message', 'Household separated. Both profiles have full history copies.'
  );
END;
$function$;

-- 9. Create copy_profile_data helper function
-- Copies all financial data from one profile to another
CREATE OR REPLACE FUNCTION public.copy_profile_data(
  p_source_profile_id uuid,
  p_target_profile_id uuid,
  p_target_user_id uuid
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
BEGIN
  -- Chart of accounts
  INSERT INTO user_chart_of_accounts (
    profile_id, account_number, template_account_number, account_type, account_detail,
    display_name, class, current_balance, is_active, is_user_created, is_system_account,
    icon, color, parent_account_id, include_in_cash_balance, owner_tag
  )
  SELECT
    p_target_profile_id, account_number, template_account_number, account_type, account_detail,
    display_name, class, current_balance, is_active, is_user_created, is_system_account,
    icon, color, parent_account_id, include_in_cash_balance, owner_tag
  FROM user_chart_of_accounts
  WHERE profile_id = p_source_profile_id;

  -- Contacts
  INSERT INTO contacts (
    profile_id, name, email, phone, type, group_name, notes, avatar_url,
    linked_user_id, connection_status, merge_status, family_role,
    account_detection_enabled, account_detection_data
  )
  SELECT
    p_target_profile_id, name, email, phone, type, group_name, notes, avatar_url,
    linked_user_id, connection_status, merge_status, family_role,
    account_detection_enabled, account_detection_data
  FROM contacts
  WHERE profile_id = p_source_profile_id;

  -- Budgets
  INSERT INTO budgets (
    profile_id, category_account_id, amount, cadence, is_active,
    icon, color, parent_budget_id, rollover_enabled, rollover_balance
  )
  SELECT
    p_target_profile_id, category_account_id, amount, cadence, is_active,
    icon, color, parent_budget_id, rollover_enabled, rollover_balance
  FROM budgets
  WHERE profile_id = p_source_profile_id;

  -- Transaction rules
  INSERT INTO transaction_rules (
    profile_id, pattern_field, pattern_value, category_account_id,
    contact_id, transaction_type, is_active, priority
  )
  SELECT
    p_target_profile_id, pattern_field, pattern_value, category_account_id,
    contact_id, transaction_type, is_active, priority
  FROM transaction_rules
  WHERE profile_id = p_source_profile_id;

  -- Transactions (the big one)
  INSERT INTO transactions (
    profile_id, user_id, date, description, amount, notes, status, type,
    payment_method, contact_id, original_type, category_account_id,
    bank_account_id, include_in_reports, is_split, original_description,
    contact_manually_set, source, cleared_status, cleared_date,
    is_transfer_pair, last_modified_by_user_id
  )
  SELECT
    p_target_profile_id, p_target_user_id, date, description, amount, notes, status, type,
    payment_method, contact_id, original_type, category_account_id,
    bank_account_id, include_in_reports, is_split, original_description,
    contact_manually_set, source, cleared_status, cleared_date,
    is_transfer_pair, p_target_user_id
  FROM transactions
  WHERE profile_id = p_source_profile_id;

  -- Calendar preferences
  INSERT INTO calendar_preferences (profile_id, week_start, default_view)
  SELECT p_target_profile_id, week_start, default_view
  FROM calendar_preferences
  WHERE profile_id = p_source_profile_id
  ON CONFLICT DO NOTHING;

  -- CSV column mapping configs
  INSERT INTO csv_column_mapping_configs (
    profile_id, config_name, column_mappings, is_default
  )
  SELECT
    p_target_profile_id, config_name, column_mappings, is_default
  FROM csv_column_mapping_configs
  WHERE profile_id = p_source_profile_id;

  -- Profile view preferences
  INSERT INTO profile_view_preferences (profile_id, preferences)
  SELECT p_target_profile_id, preferences
  FROM profile_view_preferences
  WHERE profile_id = p_source_profile_id
  ON CONFLICT DO NOTHING;

END;
$function$;

-- 10. Update approve_household_request to support co_owner role for spouse_partner
CREATE OR REPLACE FUNCTION public.approve_household_request(p_request_id uuid, p_relationship_type text)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  v_caller uuid := auth.uid();
  v_req household_join_requests%ROWTYPE;
  v_membership_role text;
  v_can_view boolean;
  v_normalized_type text;
  v_owner_profile_id uuid;
  v_requester_own_profile_id uuid;
  v_owner_display_name text;
  v_owner_email text;
  v_owner_phone text;
  v_family_group text;
BEGIN
  IF v_caller IS NULL THEN RAISE EXCEPTION 'Not authenticated'; END IF;

  v_normalized_type := CASE p_relationship_type
    WHEN 'spouse_full' THEN 'spouse_partner'
    WHEN 'spouse_view' THEN 'spouse_partner'
    ELSE p_relationship_type
  END;

  IF v_normalized_type NOT IN ('spouse_partner', 'sibling', 'child_of_member', 'parent_of_member', 'caregiver_managed', 'other') THEN
    RAISE EXCEPTION 'Invalid relationship type: %', p_relationship_type;
  END IF;

  -- Determine membership role and data visibility
  CASE v_normalized_type
  WHEN 'spouse_partner' THEN
    IF p_relationship_type = 'spouse_view' THEN
      v_membership_role := 'viewer';
      v_can_view := true;
    ELSE
      v_membership_role := 'co_owner';
      v_can_view := true;
    END IF;
  WHEN 'sibling' THEN
    v_membership_role := 'member';
    v_can_view := true;
  WHEN 'child_of_member' THEN
    v_membership_role := 'member';
    v_can_view := true;
  WHEN 'parent_of_member' THEN
    v_membership_role := 'viewer';
    v_can_view := false;
  WHEN 'caregiver_managed' THEN
    v_membership_role := 'viewer';
    v_can_view := false;
  ELSE
    v_membership_role := 'viewer';
    v_can_view := true;
  END CASE;

  v_family_group := CASE v_normalized_type
    WHEN 'spouse_partner' THEN 'Spouse / Partner'
    WHEN 'sibling' THEN 'Family'
    WHEN 'child_of_member' THEN 'Family'
    WHEN 'parent_of_member' THEN 'Family'
    WHEN 'caregiver_managed' THEN 'Household'
    ELSE 'Household'
  END;

  SELECT * INTO v_req FROM household_join_requests WHERE id = p_request_id AND status = 'pending';
  IF NOT FOUND THEN RAISE EXCEPTION 'Request not found or already processed'; END IF;

  SELECT profile_id INTO v_owner_profile_id
  FROM profile_memberships
  WHERE user_id = v_caller AND role IN ('owner', 'co_owner') AND profile_id = v_req.target_profile_id;
  IF NOT FOUND THEN RAISE EXCEPTION 'Not authorized'; END IF;

  UPDATE household_join_requests
  SET status = 'approved', role = v_normalized_type, updated_at = now()
  WHERE id = p_request_id;

  INSERT INTO profile_memberships (user_id, profile_id, role, relationship_type, can_view_household_data)
  VALUES (v_req.requester_user_id, v_req.target_profile_id, v_membership_role, v_normalized_type, v_can_view)
  ON CONFLICT (user_id, profile_id) DO UPDATE
  SET role = EXCLUDED.role,
      relationship_type = EXCLUDED.relationship_type,
      can_view_household_data = EXCLUDED.can_view_household_data;

  -- If joining as co_owner, convert profile to household if it's still personal
  IF v_membership_role = 'co_owner' THEN
    UPDATE profiles
    SET profile_type = 'household',
        updated_at = now()
    WHERE id = v_req.target_profile_id AND profile_type = 'personal';
  END IF;

  SELECT us.display_name, au.email, us.phone
  INTO v_owner_display_name, v_owner_email, v_owner_phone
  FROM auth.users au
  LEFT JOIN user_settings us ON us.id = au.id
  WHERE au.id = v_caller;

  SELECT profile_id INTO v_requester_own_profile_id
  FROM profile_memberships
  WHERE user_id = v_req.requester_user_id AND role = 'owner'
  LIMIT 1;

  INSERT INTO contacts (profile_id, name, email, type, group_name, linked_user_id, connection_status)
  VALUES (
    v_owner_profile_id,
    v_req.requester_display_name,
    v_req.requester_email,
    'person',
    v_family_group,
    v_req.requester_user_id,
    'connected'
  )
  ON CONFLICT DO NOTHING;

  IF v_requester_own_profile_id IS NOT NULL THEN
    INSERT INTO contacts (profile_id, name, email, phone, type, group_name, linked_user_id, connection_status)
    VALUES (
      v_requester_own_profile_id,
      COALESCE(v_owner_display_name, v_owner_email),
      v_owner_email, v_owner_phone,
      'person',
      v_family_group,
      v_caller,
      'connected'
    )
    ON CONFLICT DO NOTHING;
  END IF;

  RETURN jsonb_build_object(
    'success', true,
    'membership_role', v_membership_role,
    'relationship_type', v_normalized_type,
    'can_view_household_data', v_can_view,
    'requester_display_name', v_req.requester_display_name
  );
END;
$function$;
