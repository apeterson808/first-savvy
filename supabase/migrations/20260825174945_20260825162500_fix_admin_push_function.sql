/*
# Fix ambiguous column reference in admin_push_coa function

The PL/pgSQL variable `profile_type` conflicts with the table column `profiles.profile_type`.
Renaming the output columns to avoid ambiguity.
*/

DROP FUNCTION IF EXISTS admin_push_coa_to_existing_users();

CREATE OR REPLACE FUNCTION admin_push_coa_to_existing_users()
RETURNS TABLE(p_profile_id uuid, p_profile_name text, p_profile_type text, p_accounts_seeded integer)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_rec RECORD;
    v_count integer;
    v_total_profiles integer := 0;
    v_total_accounts integer := 0;
BEGIN
    FOR v_rec IN
        SELECT id, display_name, profile_type
        FROM profiles
        WHERE is_deleted = false
        ORDER BY display_name
    LOOP
        -- Delete existing accounts for this profile
        DELETE FROM user_chart_of_accounts
        WHERE profile_id = v_rec.id;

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
            v_rec.id,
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
                WHEN v_rec.profile_type IN ('personal', 'household', 'child', 'beginner') THEN
                    m.visible_personal = true OR m.is_bridge = true
                WHEN v_rec.profile_type = 'business' THEN
                    m.visible_business = true OR m.is_bridge = true
                ELSE
                    m.visible_personal = true OR m.is_bridge = true
            END
          )
        ON CONFLICT DO NOTHING;

        GET DIAGNOSTICS v_count = ROW_COUNT;
        v_total_profiles := v_total_profiles + 1;
        v_total_accounts := v_total_accounts + v_count;

        p_profile_id := v_rec.id;
        p_profile_name := v_rec.display_name;
        p_profile_type := v_rec.profile_type;
        p_accounts_seeded := v_count;
        RETURN NEXT;
    END LOOP;

    RAISE NOTICE 'Pushed COA to % profiles, total % accounts', v_total_profiles, v_total_accounts;
END;
$$;

GRANT EXECUTE ON FUNCTION admin_push_coa_to_existing_users() TO authenticated;
