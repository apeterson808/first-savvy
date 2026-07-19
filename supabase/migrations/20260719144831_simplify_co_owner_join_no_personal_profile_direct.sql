CREATE OR REPLACE FUNCTION public.add_household_member_direct(p_invitation_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  v_invitation household_invitations%ROWTYPE;
  v_inviter_profile profiles%ROWTYPE;
  v_invitee_profile profiles%ROWTYPE;
  v_membership_role text;
  v_can_view boolean;
  v_contact_id uuid;
  v_reciprocal_contact_id uuid;
  v_payload jsonb;
  v_children_map jsonb;
  v_businesses_map jsonb;
  v_child_id uuid;
  v_child_enabled boolean;
  v_biz_profile_id uuid;
  v_biz_setting jsonb;
  v_biz_visible boolean;
  v_biz_can_manage boolean;
  v_is_co_owner_path boolean;
BEGIN
  SELECT * INTO v_invitation FROM household_invitations WHERE id = p_invitation_id;
  IF NOT FOUND THEN RAISE EXCEPTION 'Invitation not found'; END IF;
  IF v_invitation.status != 'pending' THEN
    RAISE EXCEPTION 'Invitation is no longer pending (status: %)', v_invitation.status;
  END IF;
  IF auth.uid() IS NULL OR auth.uid() != v_invitation.inviter_user_id THEN
    RAISE EXCEPTION 'Only the inviter can directly add a household member';
  END IF;

  SELECT * INTO v_inviter_profile FROM profiles WHERE id = v_invitation.inviter_profile_id;
  IF NOT FOUND THEN RAISE EXCEPTION 'Inviter profile not found'; END IF;

  v_membership_role := CASE v_invitation.relationship_type
    WHEN 'spouse_partner' THEN 'co_owner'
    WHEN 'sibling' THEN 'member'
    WHEN 'child_of_member' THEN 'member'
    WHEN 'parent_of_member' THEN 'viewer'
    WHEN 'caregiver_managed' THEN 'viewer'
    ELSE 'viewer' END;
  v_is_co_owner_path := (v_invitation.relationship_type = 'spouse_partner' AND v_membership_role = 'co_owner');

  -- Co-owner path does not require a personal profile for the invitee.
  IF NOT v_is_co_owner_path THEN
    SELECT * INTO v_invitee_profile
    FROM profiles
    WHERE user_id = v_invitation.invitee_user_id AND profile_type IN ('personal','household') AND is_deleted = false
    LIMIT 1;
    IF NOT FOUND THEN
      UPDATE profiles SET is_deleted = false, household_status = NULL
      WHERE user_id = v_invitation.invitee_user_id AND profile_type = 'personal' AND is_deleted = true;
      SELECT * INTO v_invitee_profile
      FROM profiles
      WHERE user_id = v_invitation.invitee_user_id AND profile_type = 'personal' AND is_deleted = false
      LIMIT 1;
    END IF;

    IF NOT FOUND THEN
      DECLARE
        v_display_name text;
      BEGIN
        SELECT COALESCE(display_name, full_name, email)
        INTO v_display_name
        FROM user_settings
        WHERE id = v_invitation.invitee_user_id;

        INSERT INTO profiles (user_id, profile_type, display_name, is_deleted)
        VALUES (v_invitation.invitee_user_id, 'personal', COALESCE(v_display_name, 'New User'), false)
        RETURNING * INTO v_invitee_profile;

        INSERT INTO profile_memberships (profile_id, user_id, role, can_manage)
        VALUES (v_invitee_profile.id, v_invitation.invitee_user_id, 'owner', true);
      END;
    END IF;
  END IF;

  v_can_view := CASE v_invitation.relationship_type
    WHEN 'spouse_partner' THEN true
    WHEN 'sibling' THEN true
    WHEN 'child_of_member' THEN true
    WHEN 'parent_of_member' THEN false
    WHEN 'caregiver_managed' THEN false
    ELSE true END;

  PERFORM set_config('request.actor_user_id', v_invitation.inviter_user_id::text, true);

  -- Core action: grant invitee membership on the inviter's (household) profile.
  INSERT INTO profile_memberships (profile_id, user_id, role, relationship_type, can_view_household_data, visible, can_manage)
  VALUES (v_invitation.inviter_profile_id, v_invitation.invitee_user_id, v_membership_role, v_invitation.relationship_type, v_can_view, true, v_membership_role IN ('owner','co_owner'))
  ON CONFLICT (profile_id, user_id) DO UPDATE
  SET role = EXCLUDED.role, relationship_type = EXCLUDED.relationship_type,
      can_view_household_data = EXCLUDED.can_view_household_data,
      visible = EXCLUDED.visible, can_manage = EXCLUDED.can_manage;

  IF v_is_co_owner_path THEN
    UPDATE profiles SET profile_type = 'household'
    WHERE id = v_invitation.inviter_profile_id AND profile_type = 'personal';

    -- Child guardians anchored to the shared household profile.
    v_payload := COALESCE(v_invitation.permissions_payload, '{}'::jsonb);
    v_children_map := COALESCE(v_payload->'children', '{}'::jsonb);

    FOR v_child_id, v_child_enabled IN
      SELECT cp.id::uuid, COALESCE((v_children_map->cp.id::text)::boolean, true)
      FROM child_profiles cp
      WHERE cp.parent_profile_id = v_invitation.inviter_profile_id AND cp.is_active = true
    LOOP
      IF v_child_enabled THEN
        INSERT INTO child_guardians (child_profile_id, guardian_profile_id, role, can_manage, granted_by_user_id, granted_at)
        VALUES (v_child_id, v_invitation.inviter_profile_id, 'parent', true, v_invitation.inviter_user_id, now())
        ON CONFLICT (child_profile_id, guardian_profile_id) DO UPDATE
        SET role = EXCLUDED.role, can_manage = EXCLUDED.can_manage,
            granted_by_user_id = EXCLUDED.granted_by_user_id, granted_at = EXCLUDED.granted_at;
      END IF;
    END LOOP;

    -- Business visibility keyed by user_id.
    v_businesses_map := COALESCE(v_payload->'businesses', '{}'::jsonb);
    FOR v_biz_profile_id IN
      SELECT DISTINCT be.profile_id FROM business_entities be
      WHERE be.profile_id = v_invitation.inviter_profile_id
    LOOP
      v_biz_setting := COALESCE(v_businesses_map->v_biz_profile_id::text, '{}'::jsonb);
      v_biz_visible := COALESCE((v_biz_setting->'visible')::boolean, true);
      v_biz_can_manage := COALESCE((v_biz_setting->'can_manage')::boolean, false);
      IF v_biz_visible THEN
        INSERT INTO profile_memberships (profile_id, user_id, role, relationship_type, can_view_household_data, visible, can_manage)
        VALUES (v_biz_profile_id, v_invitation.invitee_user_id, 'viewer', 'spouse_partner', true, true, v_biz_can_manage)
        ON CONFLICT (profile_id, user_id) DO UPDATE
        SET visible = EXCLUDED.visible, can_manage = EXCLUDED.can_manage,
            can_view_household_data = EXCLUDED.can_view_household_data;
      END IF;
    END LOOP;
  ELSIF v_invitation.inviter_can_view_invitee_data THEN
    -- Non-co_owner path: inviter becomes a viewer of the invitee's personal profile.
    INSERT INTO profile_memberships (profile_id, user_id, role, relationship_type, can_view_household_data, visible, can_manage)
    VALUES (v_invitee_profile.id, v_invitation.inviter_user_id, 'viewer', v_invitation.relationship_type, true, true, false)
    ON CONFLICT (profile_id, user_id) DO UPDATE
    SET role = EXCLUDED.role, relationship_type = EXCLUDED.relationship_type,
        can_view_household_data = EXCLUDED.can_view_household_data,
        visible = EXCLUDED.visible, can_manage = EXCLUDED.can_manage;
  END IF;

  -- Link the inviter's existing contact to the invitee user, if present.
  IF v_invitation.contact_id IS NOT NULL THEN
    UPDATE contacts SET linked_user_id = v_invitation.invitee_user_id, connection_status = 'connected', merge_status = 'linked'
    WHERE id = v_invitation.contact_id;
  ELSE
    -- Create a contact on the inviter's profile pointing at the invitee (household profile for co_owner path).
    INSERT INTO contacts (profile_id, name, type, family_role, linked_user_id, connection_status, merge_status)
    VALUES (v_invitation.inviter_profile_id, COALESCE(v_invitee_profile.display_name,'Household Member'), 'person', v_invitation.relationship_type, v_invitation.invitee_user_id, 'connected', 'linked')
    ON CONFLICT DO NOTHING RETURNING id INTO v_contact_id;
  END IF;

  -- Reciprocal contact only created on the invitee's personal profile (non-co_owner path).
  IF NOT v_is_co_owner_path THEN
    INSERT INTO contacts (profile_id, name, type, family_role, linked_user_id, connection_status, merge_status)
    VALUES (v_invitee_profile.id, COALESCE(v_inviter_profile.display_name,'Household Member'), 'person', v_invitation.relationship_type, v_invitation.inviter_user_id, 'connected', 'linked')
    ON CONFLICT DO NOTHING RETURNING id INTO v_reciprocal_contact_id;
  END IF;

  UPDATE household_invitations
  SET status = 'accepted', responded_at = now(),
      invitee_profile_id = COALESCE(v_invitee_profile.id, v_invitation.inviter_profile_id)
  WHERE id = p_invitation_id;

  IF NOT v_is_co_owner_path THEN
    UPDATE profiles SET household_status = NULL
    WHERE id = v_invitee_profile.id AND household_status = 'pending';
  END IF;

  RETURN jsonb_build_object(
    'success', true,
    'membership_role', v_membership_role,
    'can_view_household_data', v_can_view,
    'invitee_profile_id', COALESCE(v_invitee_profile.id, v_invitation.inviter_profile_id)
  );
END;
$function$;
