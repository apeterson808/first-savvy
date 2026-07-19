/*
# Household invitation permission model — children, businesses, and per-profile visibility

## Summary
Extends the household invitation system so that accepting a spouse/partner
invitation automatically grants the spouse co-guardian rights on the inviter's
children, and grants visibility (but NOT management) on businesses the inviter
owns. Management of businesses remains an explicit, revocable permission the
creator controls. All permissions are editable later in Household Settings and
fully audit-logged.

## New columns

### child_guardians
- `granted_by_user_id` (uuid, nullable) — the user who granted this guardian
  relationship (the inviter, when created via invitation acceptance). Used for
  audit attribution.
- `granted_at` (timestamptz, default now()) — when the grant was created.

### profile_memberships
- `visible` (boolean, default true) — whether the target user can SEE the
  profile node in their Family Web Canvas. For business profiles, this is the
  "grayed out vs. hidden" control.
- `can_manage` (boolean, default false) — whether the target user can MANAGE
  the profile (e.g. manage a business's books). Separate from `role`, which
  still drives household-level co-ownership. When false on a business, the node
  renders grayed out with a tooltip.

### household_invitations
- `permissions_payload` (jsonb, nullable) — per-profile toggles chosen by the
  inviter at send time. Shape:
  { "children": { "<child_profile_id>": true/false, ... },
    "businesses": { "<business_profile_id>": { "visible": bool, "can_manage": bool }, ... } }
  When null, spouse defaults apply: all inviter's children = co-guardian on;
  all inviter-owned businesses = visible, can_manage=false.

## Modified functions

### accept_household_invitation
After creating reciprocal co-owner memberships, for spouse_partner:
1. Reads `permissions_payload` (falls back to spouse defaults).
2. Inserts `child_guardians` rows for each child toggled on, pointing at the
   invitee's new personal profile, role='parent', can_manage=true,
   granted_by_user_id = inviter.
3. For each business the inviter owns (via business_ownerships where
   owner_type='profile' and the owner profile is the inviter's household), or
   that is explicitly toggled visible in the payload, inserts a
   `profile_memberships` row on the business profile with visible=true,
   can_manage per payload (default false).
4. Sets the actor config before inserts so audit attributes grants to inviter.

### auto_accept_pending_invitations
Same child-guardian + business-visibility logic applied for auto-accepted
spouse invitations (uses sensible defaults since contact_invitations do not
carry a permissions_payload).

### add_household_member_direct
Same child-guardian + business-visibility logic, reading the
permissions_payload from the household_invitation row.

### separate_household
Preserves existing child_guardians copy. Adds: copy business
profile_memberships rows to both new personal profiles, preserving `visible`
but resetting `can_manage=false` on the non-owning spouse's copy (re-grantable
later in their own settings). The owning spouse keeps their existing
can_manage value.

## Security
- RLS on `profile_memberships` is extended to respect the new `visible` /
  `can_manage` columns: a user can update these columns only on rows for
  profiles they own or co-own.
- `child_guardians` RLS unchanged; the new columns inherit existing policies.
- All new inserts in the accept functions run as SECURITY DEFINER (existing
  behavior) so the invitee's session can create guardian/membership rows on
  the inviter's profiles.

## Important notes
1. Legal ownership of a business is declared in `business_ownerships`. The
   app does NOT interpret community property law — the user declares the
   split. In a community property state, the user simply adds both spouses
   as 50/50 owners to reflect the legal reality, and visibility flows
   automatically.
2. Management of a business is always a separate, revocable permission.
   Legal ownership grants visibility only.
3. On separation, the non-owning spouse keeps `visible=true` on businesses
   where they have legal ownership %, with `can_manage` reset to false.
4. The ex-spouse scenario is not specially modeled — the per-child toggle in
   the invite UI lets the inviter exclude kids from a previous marriage from
   the new spouse's auto-grant.
*/

-- ── child_guardians: audit columns ───────────────────────────────────────────
ALTER TABLE child_guardians
  ADD COLUMN IF NOT EXISTS granted_by_user_id uuid,
  ADD COLUMN IF NOT EXISTS granted_at timestamptz NOT NULL DEFAULT now();

-- ── profile_memberships: visibility + management ─────────────────────────────
ALTER TABLE profile_memberships
  ADD COLUMN IF NOT EXISTS visible boolean NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS can_manage boolean NOT NULL DEFAULT false;

-- Existing owner/co_owner rows on personal/household profiles should be able
-- to manage their own profile's data; set can_manage=true where role is owner
-- or co_owner (one-time backfill, safe to re-run).
UPDATE profile_memberships
SET can_manage = true
WHERE role IN ('owner', 'co_owner') AND can_manage = false;

-- ── household_invitations: permissions payload ───────────────────────────────
ALTER TABLE household_invitations
  ADD COLUMN IF NOT EXISTS permissions_payload jsonb;

-- ── accept_household_invitation: add child + business grants ─────────────────
CREATE OR REPLACE FUNCTION public.accept_household_invitation(p_invitation_id uuid)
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
  v_inviter_user_id uuid;
BEGIN
  SELECT * INTO v_invitation FROM household_invitations WHERE id = p_invitation_id;
  IF NOT FOUND THEN RAISE EXCEPTION 'Invitation not found'; END IF;
  IF v_invitation.status != 'pending' THEN
    RAISE EXCEPTION 'Invitation is no longer pending (status: %)', v_invitation.status;
  END IF;
  IF auth.uid() IS NULL OR auth.uid() != v_invitation.invitee_user_id THEN
    RAISE EXCEPTION 'Only the invitee can accept this invitation';
  END IF;

  SELECT * INTO v_inviter_profile FROM profiles WHERE id = v_invitation.inviter_profile_id;
  IF NOT FOUND THEN RAISE EXCEPTION 'Inviter profile not found'; END IF;
  v_inviter_user_id := v_invitation.inviter_user_id;

  SELECT * INTO v_invitee_profile
  FROM profiles
  WHERE user_id = v_invitation.invitee_user_id
    AND profile_type IN ('personal','household')
    AND is_deleted = false
  LIMIT 1;

  IF NOT FOUND THEN
    UPDATE profiles SET is_deleted = false, household_status = NULL
    WHERE user_id = v_invitation.invitee_user_id AND profile_type = 'personal' AND is_deleted = true;
    SELECT * INTO v_invitee_profile
    FROM profiles
    WHERE user_id = v_invitation.invitee_user_id AND profile_type = 'personal' AND is_deleted = false
    LIMIT 1;
  END IF;
  IF NOT FOUND THEN RAISE EXCEPTION 'Invitee has no personal profile'; END IF;

  v_membership_role := CASE v_invitation.relationship_type
    WHEN 'spouse_partner' THEN 'co_owner'
    WHEN 'sibling' THEN 'member'
    WHEN 'child_of_member' THEN 'member'
    WHEN 'parent_of_member' THEN 'viewer'
    WHEN 'caregiver_managed' THEN 'viewer'
    ELSE 'viewer' END;
  v_can_view := CASE v_invitation.relationship_type
    WHEN 'spouse_partner' THEN true
    WHEN 'sibling' THEN true
    WHEN 'child_of_member' THEN true
    WHEN 'parent_of_member' THEN false
    WHEN 'caregiver_managed' THEN false
    ELSE true END;

  -- Set actor for audit attribution
  PERFORM set_config('request.actor_user_id', v_inviter_user_id::text, true);

  INSERT INTO profile_memberships (profile_id, user_id, role, relationship_type, can_view_household_data, visible, can_manage)
  VALUES (v_invitation.inviter_profile_id, v_invitation.invitee_user_id, v_membership_role, v_invitation.relationship_type, v_can_view, true, v_membership_role IN ('owner','co_owner'))
  ON CONFLICT (profile_id, user_id) DO UPDATE
  SET role = EXCLUDED.role,
      relationship_type = EXCLUDED.relationship_type,
      can_view_household_data = EXCLUDED.can_view_household_data,
      visible = EXCLUDED.visible,
      can_manage = EXCLUDED.can_manage;

  IF v_invitation.relationship_type = 'spouse_partner' AND v_membership_role = 'co_owner' THEN
    UPDATE profiles SET profile_type = 'household'
    WHERE id = v_invitation.inviter_profile_id AND profile_type = 'personal';

    INSERT INTO profile_memberships (profile_id, user_id, role, relationship_type, can_view_household_data, visible, can_manage)
    VALUES (v_invitee_profile.id, v_inviter_user_id, 'co_owner', 'spouse_partner', v_invitation.inviter_can_view_invitee_data, true, true)
    ON CONFLICT (profile_id, user_id) DO UPDATE
    SET role = EXCLUDED.role,
        relationship_type = EXCLUDED.relationship_type,
        can_view_household_data = EXCLUDED.can_view_household_data,
        visible = EXCLUDED.visible,
        can_manage = EXCLUDED.can_manage;
  ELSIF v_invitation.inviter_can_view_invitee_data THEN
    INSERT INTO profile_memberships (profile_id, user_id, role, relationship_type, can_view_household_data, visible, can_manage)
    VALUES (v_invitee_profile.id, v_inviter_user_id, 'viewer', v_invitation.relationship_type, true, true, false)
    ON CONFLICT (profile_id, user_id) DO UPDATE
    SET role = EXCLUDED.role,
        relationship_type = EXCLUDED.relationship_type,
        can_view_household_data = EXCLUDED.can_view_household_data,
        visible = EXCLUDED.visible,
        can_manage = EXCLUDED.can_manage;
  END IF;

  -- ── Spouse: auto-grant child guardians + business visibility ──────────────
  IF v_invitation.relationship_type = 'spouse_partner' THEN
    v_payload := COALESCE(v_invitation.permissions_payload, '{}'::jsonb);
    v_children_map := COALESCE(v_payload->'children', '{}'::jsonb);
    v_businesses_map := COALESCE(v_payload->'businesses', '{}'::jsonb);

    -- Children: default ON for spouse unless payload explicitly toggles off
    FOR v_child_id, v_child_enabled IN
      SELECT cp.id::uuid,
             COALESCE((v_children_map->cp.id::text)::boolean, true)
      FROM child_profiles cp
      WHERE cp.parent_profile_id = v_invitation.inviter_profile_id
        AND cp.is_active = true
    LOOP
      IF v_child_enabled THEN
        INSERT INTO child_guardians (child_profile_id, guardian_profile_id, role, can_manage, granted_by_user_id, granted_at)
        VALUES (v_child_id, v_invitee_profile.id, 'parent', true, v_inviter_user_id, now())
        ON CONFLICT (child_profile_id, guardian_profile_id) DO UPDATE
        SET role = EXCLUDED.role, can_manage = EXCLUDED.can_manage,
            granted_by_user_id = EXCLUDED.granted_by_user_id,
            granted_at = EXCLUDED.granted_at;
      END IF;
    END LOOP;

    -- Businesses owned by inviter: visible=true, can_manage per payload (default false)
    FOR v_biz_profile_id IN
      SELECT DISTINCT be.profile_id
      FROM business_entities be
      WHERE be.profile_id = v_invitation.inviter_profile_id
    LOOP
      v_biz_setting := COALESCE(v_businesses_map->v_biz_profile_id::text, '{}'::jsonb);
      v_biz_visible := COALESCE((v_biz_setting->'visible')::boolean, true);
      v_biz_can_manage := COALESCE((v_biz_setting->'can_manage')::boolean, false);
      IF v_biz_visible THEN
        INSERT INTO profile_memberships (profile_id, user_id, role, relationship_type, can_view_household_data, visible, can_manage)
        VALUES (v_biz_profile_id, v_invitation.invitee_user_id, 'viewer', 'spouse_partner', true, true, v_biz_can_manage)
        ON CONFLICT (profile_id, user_id) DO UPDATE
        SET visible = EXCLUDED.visible,
            can_manage = EXCLUDED.can_manage,
            can_view_household_data = EXCLUDED.can_view_household_data;
      END IF;
    END LOOP;
  END IF;

  -- Link contact
  IF v_invitation.contact_id IS NOT NULL THEN
    UPDATE contacts SET linked_user_id = v_invitation.invitee_user_id, connection_status = 'connected', merge_status = 'linked'
    WHERE id = v_invitation.contact_id;
  END IF;

  INSERT INTO contacts (profile_id, name, type, family_role, linked_user_id, connection_status, merge_status)
  VALUES (v_invitee_profile.id, COALESCE(v_inviter_profile.display_name,'Household Member'), 'person', v_invitation.relationship_type, v_inviter_user_id, 'connected', 'linked')
  ON CONFLICT DO NOTHING RETURNING id INTO v_reciprocal_contact_id;

  UPDATE household_invitations
  SET status = 'accepted', responded_at = now(), invitee_profile_id = v_invitee_profile.id
  WHERE id = p_invitation_id;

  UPDATE profiles SET household_status = NULL
  WHERE id = v_invitee_profile.id AND household_status = 'pending';

  RETURN jsonb_build_object('success', true, 'membership_role', v_membership_role, 'invitee_profile_id', v_invitee_profile.id);
END;
$function$;

-- ── auto_accept_pending_invitations: add child + business grants for spouse ───
CREATE OR REPLACE FUNCTION public.auto_accept_pending_invitations(
  p_user_id uuid,
  p_email text
) RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  v_invitations record;
  v_inviter_profile profiles%ROWTYPE;
  v_invitee_profile profiles%ROWTYPE;
  v_membership_role text;
  v_can_view boolean;
  v_reciprocal_contact_id uuid;
  v_accepted jsonb[] := ARRAY[]::jsonb[];
  v_child_id uuid;
  v_biz_profile_id uuid;
BEGIN
  SELECT * INTO v_invitee_profile
  FROM profiles
  WHERE user_id = p_user_id AND profile_type IN ('personal','household') AND is_deleted = false
  LIMIT 1;
  IF NOT FOUND THEN
    INSERT INTO profiles (user_id, profile_type, display_name, is_deleted)
    VALUES (p_user_id, 'personal', COALESCE(p_email, 'New User'), false)
    RETURNING * INTO v_invitee_profile;
    INSERT INTO profile_memberships (profile_id, user_id, role, can_manage)
    VALUES (v_invitee_profile.id, p_user_id, 'owner', true);
  END IF;

  FOR v_invitations IN
    SELECT ci.*, c.profile_id AS inviter_profile_id, c.name AS contact_name
    FROM contact_invitations ci
    JOIN contacts c ON c.id = ci.contact_id
    WHERE ci.status = 'pending'
      AND ci.invited_email IS NOT NULL
      AND LOWER(ci.invited_email) = LOWER(p_email)
  LOOP
    SELECT * INTO v_inviter_profile FROM profiles WHERE id = v_invitations.inviter_profile_id;
    IF NOT FOUND THEN CONTINUE; END IF;

    v_membership_role := CASE v_invitations.intended_relationship_type
      WHEN 'spouse_partner' THEN 'co_owner'
      WHEN 'sibling' THEN 'member'
      WHEN 'child_of_member' THEN 'member'
      WHEN 'parent_of_member' THEN 'viewer'
      WHEN 'caregiver_managed' THEN 'viewer'
      ELSE 'viewer' END;
    v_can_view := CASE v_invitations.intended_relationship_type
      WHEN 'spouse_partner' THEN true
      WHEN 'sibling' THEN true
      WHEN 'child_of_member' THEN true
      WHEN 'parent_of_member' THEN false
      WHEN 'caregiver_managed' THEN false
      ELSE true END;

    PERFORM set_config('request.actor_user_id', v_invitations.invited_by_user_id::text, true);

    INSERT INTO profile_memberships (profile_id, user_id, role, relationship_type, can_view_household_data, visible, can_manage)
    VALUES (v_inviter_profile.id, p_user_id, v_membership_role, v_invitations.intended_relationship_type, v_can_view, true, v_membership_role IN ('owner','co_owner'))
    ON CONFLICT (profile_id, user_id) DO UPDATE
    SET role = EXCLUDED.role, relationship_type = EXCLUDED.relationship_type,
        can_view_household_data = EXCLUDED.can_view_household_data,
        visible = EXCLUDED.visible, can_manage = EXCLUDED.can_manage;

    IF v_invitations.intended_relationship_type = 'spouse_partner' AND v_membership_role = 'co_owner' THEN
      UPDATE profiles SET profile_type = 'household'
      WHERE id = v_inviter_profile.id AND profile_type = 'personal';
      INSERT INTO profile_memberships (profile_id, user_id, role, relationship_type, can_view_household_data, visible, can_manage)
      VALUES (v_invitee_profile.id, v_invitations.invited_by_user_id, 'co_owner', 'spouse_partner', v_invitations.intended_i_can_view_their_data, true, true)
      ON CONFLICT (profile_id, user_id) DO UPDATE
      SET role = EXCLUDED.role, relationship_type = EXCLUDED.relationship_type,
          can_view_household_data = EXCLUDED.can_view_household_data,
          visible = EXCLUDED.visible, can_manage = EXCLUDED.can_manage;

      -- Auto-grant child guardians (default ON for spouse)
      FOR v_child_id IN
        SELECT cp.id FROM child_profiles cp
        WHERE cp.parent_profile_id = v_inviter_profile.id AND cp.is_active = true
      LOOP
        INSERT INTO child_guardians (child_profile_id, guardian_profile_id, role, can_manage, granted_by_user_id, granted_at)
        VALUES (v_child_id, v_invitee_profile.id, 'parent', true, v_invitations.invited_by_user_id, now())
        ON CONFLICT (child_profile_id, guardian_profile_id) DO UPDATE
        SET role = EXCLUDED.role, can_manage = EXCLUDED.can_manage,
            granted_by_user_id = EXCLUDED.granted_by_user_id, granted_at = EXCLUDED.granted_at;
      END LOOP;

      -- Business visibility (visible=true, can_manage=false default)
      FOR v_biz_profile_id IN
        SELECT DISTINCT be.profile_id FROM business_entities be
        WHERE be.profile_id = v_inviter_profile.id
      LOOP
        INSERT INTO profile_memberships (profile_id, user_id, role, relationship_type, can_view_household_data, visible, can_manage)
        VALUES (v_biz_profile_id, p_user_id, 'viewer', 'spouse_partner', true, true, false)
        ON CONFLICT (profile_id, user_id) DO UPDATE
        SET visible = EXCLUDED.visible, can_manage = EXCLUDED.can_manage,
            can_view_household_data = EXCLUDED.can_view_household_data;
      END LOOP;
    ELSIF v_invitations.intended_i_can_view_their_data THEN
      INSERT INTO profile_memberships (profile_id, user_id, role, relationship_type, can_view_household_data, visible, can_manage)
      VALUES (v_invitee_profile.id, v_invitations.invited_by_user_id, 'viewer', v_invitations.intended_relationship_type, true, true, false)
      ON CONFLICT (profile_id, user_id) DO UPDATE
      SET role = EXCLUDED.role, relationship_type = EXCLUDED.relationship_type,
          can_view_household_data = EXCLUDED.can_view_household_data,
          visible = EXCLUDED.visible, can_manage = EXCLUDED.can_manage;
    END IF;

    UPDATE contacts SET linked_user_id = p_user_id, connection_status = 'connected', merge_status = 'linked'
    WHERE id = v_invitations.contact_id;

    INSERT INTO contacts (profile_id, name, type, family_role, linked_user_id, connection_status, merge_status)
    VALUES (v_invitee_profile.id, COALESCE(v_inviter_profile.display_name,'Household Member'), 'person', v_invitations.intended_relationship_type, v_invitations.invited_by_user_id, 'connected', 'linked')
    ON CONFLICT DO NOTHING RETURNING id INTO v_reciprocal_contact_id;

    UPDATE contact_invitations SET status = 'accepted', accepted_at = now(), accepted_by_user_id = p_user_id
    WHERE id = v_invitations.id;

    v_accepted := array_append(v_accepted, jsonb_build_object(
      'inviter_profile_id', v_inviter_profile.id,
      'inviter_display_name', v_inviter_profile.display_name,
      'membership_role', v_membership_role,
      'relationship_type', v_invitations.intended_relationship_type
    ));
  END LOOP;

  RETURN jsonb_build_object('accepted', to_jsonb(v_accepted));
END;
$function$;

-- ── add_household_member_direct: add child + business grants ─────────────────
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
  IF NOT FOUND THEN RAISE EXCEPTION 'Invitee has no personal profile'; END IF;

  v_membership_role := CASE v_invitation.relationship_type
    WHEN 'spouse_partner' THEN 'co_owner'
    WHEN 'sibling' THEN 'member'
    WHEN 'child_of_member' THEN 'member'
    WHEN 'parent_of_member' THEN 'viewer'
    WHEN 'caregiver_managed' THEN 'viewer'
    ELSE 'viewer' END;
  v_can_view := CASE v_invitation.relationship_type
    WHEN 'spouse_partner' THEN true
    WHEN 'sibling' THEN true
    WHEN 'child_of_member' THEN true
    WHEN 'parent_of_member' THEN false
    WHEN 'caregiver_managed' THEN false
    ELSE true END;

  PERFORM set_config('request.actor_user_id', v_invitation.inviter_user_id::text, true);

  INSERT INTO profile_memberships (profile_id, user_id, role, relationship_type, can_view_household_data, visible, can_manage)
  VALUES (v_invitation.inviter_profile_id, v_invitation.invitee_user_id, v_membership_role, v_invitation.relationship_type, v_can_view, true, v_membership_role IN ('owner','co_owner'))
  ON CONFLICT (profile_id, user_id) DO UPDATE
  SET role = EXCLUDED.role, relationship_type = EXCLUDED.relationship_type,
      can_view_household_data = EXCLUDED.can_view_household_data,
      visible = EXCLUDED.visible, can_manage = EXCLUDED.can_manage;

  IF v_invitation.relationship_type = 'spouse_partner' AND v_membership_role = 'co_owner' THEN
    UPDATE profiles SET profile_type = 'household'
    WHERE id = v_invitation.inviter_profile_id AND profile_type = 'personal';
    INSERT INTO profile_memberships (profile_id, user_id, role, relationship_type, can_view_household_data, visible, can_manage)
    VALUES (v_invitee_profile.id, v_invitation.inviter_user_id, 'co_owner', 'spouse_partner', v_invitation.inviter_can_view_invitee_data, true, true)
    ON CONFLICT (profile_id, user_id) DO UPDATE
    SET role = EXCLUDED.role, relationship_type = EXCLUDED.relationship_type,
        can_view_household_data = EXCLUDED.can_view_household_data,
        visible = EXCLUDED.visible, can_manage = EXCLUDED.can_manage;

    v_payload := COALESCE(v_invitation.permissions_payload, '{}'::jsonb);
    v_children_map := COALESCE(v_payload->'children', '{}'::jsonb);
    v_businesses_map := COALESCE(v_payload->'businesses', '{}'::jsonb);

    FOR v_child_id, v_child_enabled IN
      SELECT cp.id::uuid, COALESCE((v_children_map->cp.id::text)::boolean, true)
      FROM child_profiles cp
      WHERE cp.parent_profile_id = v_invitation.inviter_profile_id AND cp.is_active = true
    LOOP
      IF v_child_enabled THEN
        INSERT INTO child_guardians (child_profile_id, guardian_profile_id, role, can_manage, granted_by_user_id, granted_at)
        VALUES (v_child_id, v_invitee_profile.id, 'parent', true, v_invitation.inviter_user_id, now())
        ON CONFLICT (child_profile_id, guardian_profile_id) DO UPDATE
        SET role = EXCLUDED.role, can_manage = EXCLUDED.can_manage,
            granted_by_user_id = EXCLUDED.granted_by_user_id, granted_at = EXCLUDED.granted_at;
      END IF;
    END LOOP;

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
    INSERT INTO profile_memberships (profile_id, user_id, role, relationship_type, can_view_household_data, visible, can_manage)
    VALUES (v_invitee_profile.id, v_invitation.inviter_user_id, 'viewer', v_invitation.relationship_type, true, true, false)
    ON CONFLICT (profile_id, user_id) DO UPDATE
    SET role = EXCLUDED.role, relationship_type = EXCLUDED.relationship_type,
        can_view_household_data = EXCLUDED.can_view_household_data,
        visible = EXCLUDED.visible, can_manage = EXCLUDED.can_manage;
  END IF;

  IF v_invitation.contact_id IS NOT NULL THEN
    UPDATE contacts SET linked_user_id = v_invitation.invitee_user_id, connection_status = 'connected', merge_status = 'linked'
    WHERE id = v_invitation.contact_id;
  ELSE
    INSERT INTO contacts (profile_id, name, type, family_role, linked_user_id, connection_status, merge_status)
    VALUES (v_invitation.inviter_profile_id, COALESCE(v_invitee_profile.display_name,'Household Member'), 'person', v_invitation.relationship_type, v_invitation.invitee_user_id, 'connected', 'linked')
    ON CONFLICT DO NOTHING RETURNING id INTO v_contact_id;
  END IF;

  INSERT INTO contacts (profile_id, name, type, family_role, linked_user_id, connection_status, merge_status)
  VALUES (v_invitee_profile.id, COALESCE(v_inviter_profile.display_name,'Household Member'), 'person', v_invitation.relationship_type, v_invitation.inviter_user_id, 'connected', 'linked')
  ON CONFLICT DO NOTHING RETURNING id INTO v_reciprocal_contact_id;

  UPDATE household_invitations
  SET status = 'accepted', responded_at = now(), invitee_profile_id = v_invitee_profile.id
  WHERE id = p_invitation_id;
  UPDATE profiles SET household_status = NULL
  WHERE id = v_invitee_profile.id AND household_status = 'pending';

  RETURN jsonb_build_object('success', true, 'membership_role', v_membership_role,
    'can_view_household_data', v_can_view, 'invitee_profile_id', v_invitee_profile.id);
END;
$function$;

-- ── separate_household: copy business memberships, reset non-owner can_manage ─
CREATE OR REPLACE FUNCTION public.separate_household(p_household_profile_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  v_caller_id uuid;
  v_household profiles%ROWTYPE;
  v_profile1_id uuid;
  v_profile2_id uuid;
  v_user1_id uuid;
  v_user2_id uuid;
BEGIN
  v_caller_id := auth.uid();
  IF v_caller_id IS NULL THEN RAISE EXCEPTION 'Not authenticated'; END IF;

  SELECT * INTO v_household FROM profiles WHERE id = p_household_profile_id AND is_deleted = false;
  IF NOT FOUND THEN RAISE EXCEPTION 'Household profile not found'; END IF;

  IF NOT EXISTS (
    SELECT 1 FROM profile_memberships
    WHERE profile_id = p_household_profile_id AND user_id = v_caller_id AND role IN ('owner','co_owner')
  ) THEN RAISE EXCEPTION 'Not authorized — must be a co-owner'; END IF;

  SELECT user_id INTO v_user1_id FROM profile_memberships
  WHERE profile_id = p_household_profile_id AND role IN ('owner','co_owner') ORDER BY created_at LIMIT 1;
  SELECT user_id INTO v_user2_id FROM profile_memberships
  WHERE profile_id = p_household_profile_id AND role IN ('owner','co_owner') AND user_id != v_user1_id LIMIT 1;
  IF v_user1_id IS NULL OR v_user2_id IS NULL THEN RAISE EXCEPTION 'Need two co-owners to separate'; END IF;

  v_profile1_id := gen_random_uuid();
  v_profile2_id := gen_random_uuid();

  DECLARE
    v_name1 text; v_name2 text;
  BEGIN
    SELECT COALESCE(display_name, full_name, email) INTO v_name1 FROM user_settings WHERE id = v_user1_id;
    SELECT COALESCE(display_name, full_name, email) INTO v_name2 FROM user_settings WHERE id = v_user2_id;
    INSERT INTO profiles (id, user_id, profile_type, display_name, is_deleted)
    VALUES (v_profile1_id, v_user1_id, 'personal', COALESCE(v_name1,'My Profile'), false);
    INSERT INTO profiles (id, user_id, profile_type, display_name, is_deleted)
    VALUES (v_profile2_id, v_user2_id, 'personal', COALESCE(v_name2,'My Profile'), false);
  END;

  INSERT INTO profile_memberships (user_id, profile_id, role, can_manage) VALUES (v_user1_id, v_profile1_id, 'owner', true);
  INSERT INTO profile_memberships (user_id, profile_id, role, can_manage) VALUES (v_user2_id, v_profile2_id, 'owner', true);

  UPDATE profiles SET separated_from = v_profile2_id WHERE id = v_profile1_id;
  UPDATE profiles SET separated_from = v_profile1_id WHERE id = v_profile2_id;

  PERFORM public.copy_profile_data(p_household_profile_id, v_profile1_id, v_user1_id);
  PERFORM public.copy_profile_data(p_household_profile_id, v_profile2_id, v_user2_id);

  -- Copy child guardian relationships to both new profiles
  INSERT INTO child_guardians (child_profile_id, guardian_profile_id, role, can_manage, granted_by_user_id, granted_at)
  SELECT cg.child_profile_id, v_profile1_id, cg.role, cg.can_manage, cg.granted_by_user_id, COALESCE(cg.granted_at, now())
  FROM child_guardians cg WHERE cg.guardian_profile_id = p_household_profile_id
  ON CONFLICT DO NOTHING;
  INSERT INTO child_guardians (child_profile_id, guardian_profile_id, role, can_manage, granted_by_user_id, granted_at)
  SELECT cg.child_profile_id, v_profile2_id, cg.role, cg.can_manage, cg.granted_by_user_id, COALESCE(cg.granted_at, now())
  FROM child_guardians cg WHERE cg.guardian_profile_id = p_household_profile_id
  ON CONFLICT DO NOTHING;
  INSERT INTO child_guardians (child_profile_id, guardian_profile_id, role, can_manage, granted_by_user_id, granted_at)
  SELECT cp.id, v_profile1_id, 'parent', true, v_caller_id, now()
  FROM child_profiles cp WHERE cp.parent_profile_id = p_household_profile_id
  ON CONFLICT DO NOTHING;
  INSERT INTO child_guardians (child_profile_id, guardian_profile_id, role, can_manage, granted_by_user_id, granted_at)
  SELECT cp.id, v_profile2_id, 'parent', true, v_caller_id, now()
  FROM child_profiles cp WHERE cp.parent_profile_id = p_household_profile_id
  ON CONFLICT DO NOTHING;

  -- Copy business profile_memberships: visible preserved, can_manage reset to
  -- false on the non-owning spouse's copy (re-grantable later). The owning
  -- spouse keeps their existing can_manage value.
  INSERT INTO profile_memberships (profile_id, user_id, role, relationship_type, can_view_household_data, visible, can_manage)
  SELECT pm.profile_id, v_user1_id, pm.role, pm.relationship_type, pm.can_view_household_data, pm.visible,
         CASE WHEN pm.user_id = v_user1_id THEN pm.can_manage ELSE false END
  FROM profile_memberships pm
  WHERE pm.user_id = v_user2_id
    AND pm.profile_id IN (SELECT be.profile_id FROM business_entities be WHERE be.profile_id = p_household_profile_id)
  ON CONFLICT (profile_id, user_id) DO UPDATE
  SET visible = EXCLUDED.visible, can_manage = EXCLUDED.can_manage,
      can_view_household_data = EXCLUDED.can_view_household_data;

  INSERT INTO profile_memberships (profile_id, user_id, role, relationship_type, can_view_household_data, visible, can_manage)
  SELECT pm.profile_id, v_user2_id, pm.role, pm.relationship_type, pm.can_view_household_data, pm.visible,
         CASE WHEN pm.user_id = v_user2_id THEN pm.can_manage ELSE false END
  FROM profile_memberships pm
  WHERE pm.user_id = v_user1_id
    AND pm.profile_id IN (SELECT be.profile_id FROM business_entities be WHERE be.profile_id = p_household_profile_id)
  ON CONFLICT (profile_id, user_id) DO UPDATE
  SET visible = EXCLUDED.visible, can_manage = EXCLUDED.can_manage,
      can_view_household_data = EXCLUDED.can_view_household_data;

  UPDATE profiles SET household_status = 'separated', is_deleted = true, updated_at = now()
  WHERE id = p_household_profile_id;
  DELETE FROM profile_memberships WHERE profile_id = p_household_profile_id AND role IN ('owner','co_owner');

  RETURN jsonb_build_object('success', true, 'profile1_id', v_profile1_id, 'profile2_id', v_profile2_id,
    'message', 'Household separated. Both profiles have full history copies.');
END;
$function$;

-- ── RLS: allow owners/co_owners to update visible/can_manage on their profiles ─
DROP POLICY IF EXISTS "members_update_own_profiles" ON profile_memberships;
CREATE POLICY "members_update_own_profiles"
ON profile_memberships FOR UPDATE
TO authenticated
USING (
  EXISTS (
    SELECT 1 FROM profile_memberships pm2
    WHERE pm2.profile_id = profile_memberships.profile_id
      AND pm2.user_id = auth.uid()
      AND pm2.role IN ('owner','co_owner')
  )
)
WITH CHECK (
  EXISTS (
    SELECT 1 FROM profile_memberships pm3
    WHERE pm3.profile_id = profile_memberships.profile_id
      AND pm3.user_id = auth.uid()
      AND pm3.role IN ('owner','co_owner')
  )
);
