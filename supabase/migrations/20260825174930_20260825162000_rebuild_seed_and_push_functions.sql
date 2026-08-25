/*
# Rebuild Seed and Push Functions for New COA

## Summary
Rebuilds the seed_chart_of_accounts function and admin_push_coa_to_existing_users function to work with the new 78-account, 3-layer COA schema.

## Functions

### seed_chart_of_accounts(p_profile_id uuid)
- Reads the profile's profile_type from the profiles table
- Seeds all 'current' status accounts where the visibility flag matches the profile type
- Bridge accounts (is_bridge=true) are always seeded regardless of profile type
- Catch-all accounts (4999, 9999) are always seeded (visible to both)
- 'recommended' accounts are NOT seeded by default
- Each seeded row copies the master's default_display_name, section, account_type, sub_type, is_bridge
- Maps old columns (class, account_detail) for backward compatibility

### admin_push_coa_to_existing_users()
- SECURITY DEFINER function callable by authenticated users
- Iterates all profiles in the profiles table
- For each profile, wipes existing user_chart_of_accounts rows and re-seeds from master
- Returns a summary of how many profiles were seeded and how many accounts per profile

## Security
- seed_chart_of_accounts: SECURITY DEFINER, callable by authenticated
- admin_push_coa_to_existing_users: SECURITY DEFINER, callable by authenticated
*/

-- ── seed_chart_of_accounts ──────────────────────────────────────────

CREATE OR REPLACE FUNCTION seed_chart_of_accounts(p_profile_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_profile_type text;
    v_count integer;
BEGIN
    SELECT profile_type INTO v_profile_type
    FROM profiles
    WHERE id = p_profile_id;

    IF v_profile_type IS NULL THEN
        RAISE EXCEPTION 'Profile % not found', p_profile_id;
    END IF;

    -- Insert accounts based on profile type
    -- Personal profiles: visible_personal = true OR is_bridge = true
    -- Business profiles: visible_business = true OR is_bridge = true
    -- Household profiles: all visible_personal accounts (personal + bridge)
    -- Child/beginner profiles: same as personal
    INSERT INTO user_chart_of_accounts (
        profile_id,
        template_account_number,
        account_number,
        display_name,
        class,
        account_type,
        account_detail,
        section,
        sub_type,
        is_bridge,
        is_active,
        is_user_created,
        is_system_account,
        current_balance
    )
    SELECT
        p_profile_id,
        m.account_number,
        m.account_number,
        m.default_display_name,
        m.section,
        m.account_type,
        m.sub_type,
        m.section,
        m.sub_type,
        m.is_bridge,
        true,
        false,
        false,
        0
    FROM chart_of_accounts m
    WHERE m.status = 'current'
      AND (
        CASE
            WHEN v_profile_type IN ('personal', 'household', 'child', 'beginner') THEN
                m.visible_personal = true OR m.is_bridge = true
            WHEN v_profile_type = 'business' THEN
                m.visible_business = true OR m.is_bridge = true
            ELSE
                m.visible_personal = true OR m.is_bridge = true
        END
      )
    ON CONFLICT DO NOTHING;

    GET DIAGNOSTICS v_count = ROW_COUNT;
    RAISE NOTICE 'Seeded % accounts for profile % (type: %)', v_count, p_profile_id, v_profile_type;
END;
$$;

-- Grant execute to authenticated
GRANT EXECUTE ON FUNCTION seed_chart_of_accounts(uuid) TO authenticated;

-- ── admin_push_coa_to_existing_users ─────────────────────────────────

CREATE OR REPLACE FUNCTION admin_push_coa_to_existing_users()
RETURNS TABLE(profile_id uuid, profile_name text, profile_type text, accounts_seeded integer)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_profile RECORD;
    v_count integer;
    v_total_profiles integer := 0;
    v_total_accounts integer := 0;
BEGIN
    FOR v_profile IN
        SELECT id, display_name, profile_type
        FROM profiles
        WHERE is_deleted = false
        ORDER BY display_name
    LOOP
        -- Delete existing accounts for this profile
        DELETE FROM user_chart_of_accounts
        WHERE profile_id = v_profile.id;

        -- Re-seed from master
        INSERT INTO user_chart_of_accounts (
            profile_id,
            template_account_number,
            account_number,
            display_name,
            class,
            account_type,
            account_detail,
            section,
            sub_type,
            is_bridge,
            is_active,
            is_user_created,
            is_system_account,
            current_balance
        )
        SELECT
            v_profile.id,
            m.account_number,
            m.account_number,
            m.default_display_name,
            m.section,
            m.account_type,
            m.sub_type,
            m.section,
            m.sub_type,
            m.is_bridge,
            true,
            false,
            false,
            0
        FROM chart_of_accounts m
        WHERE m.status = 'current'
          AND (
            CASE
                WHEN v_profile.profile_type IN ('personal', 'household', 'child', 'beginner') THEN
                    m.visible_personal = true OR m.is_bridge = true
                WHEN v_profile.profile_type = 'business' THEN
                    m.visible_business = true OR m.is_bridge = true
                ELSE
                    m.visible_personal = true OR m.is_bridge = true
            END
          )
        ON CONFLICT DO NOTHING;

        GET DIAGNOSTICS v_count = ROW_COUNT;
        v_total_profiles := v_total_profiles + 1;
        v_total_accounts := v_total_accounts + v_count;

        profile_id := v_profile.id;
        profile_name := v_profile.display_name;
        profile_type := v_profile.profile_type;
        accounts_seeded := v_count;
        RETURN NEXT;
    END LOOP;

    RAISE NOTICE 'Pushed COA to % profiles, total % accounts', v_total_profiles, v_total_accounts;
END;
$$;

GRANT EXECUTE ON FUNCTION admin_push_coa_to_existing_users() TO authenticated;
