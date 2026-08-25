/*
# Fix COA Class Constraint and Push Function

## Summary
1. Updates the check constraint on user_chart_of_accounts.class to accept new section values
   (assets, liabilities, equity, revenue, cogs, expenses) alongside old values
   (asset, liability, equity, income, expense)
2. Updates admin_push_coa_to_existing_users to map new section names to old class values
   for backward compatibility with existing frontend code

## Changes
- Drop check_user_coa_class_values and user_chart_of_accounts_account_type_check constraints
- Create new constraint accepting both old and new class values
- Update push function to map: assets→asset, liabilities→liability, revenue→income, cogs→expense, expenses→expense
*/

-- Drop old constraints
ALTER TABLE user_chart_of_accounts DROP CONSTRAINT IF EXISTS check_user_coa_class_values;
ALTER TABLE user_chart_of_accounts DROP CONSTRAINT IF EXISTS user_chart_of_accounts_account_type_check;

-- Create new constraint accepting both old singular and new plural section names
ALTER TABLE user_chart_of_accounts
    ADD CONSTRAINT check_user_coa_class_values
    CHECK (class = ANY (ARRAY[
        'asset', 'liability', 'equity', 'income', 'expense',
        'assets', 'liabilities', 'revenue', 'cogs', 'expenses'
    ]));

-- ── Update push function to map section → class for backward compat ──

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

        -- Re-seed from master, mapping section → class for backward compat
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
            CASE m.section
                WHEN 'assets' THEN 'asset'
                WHEN 'liabilities' THEN 'liability'
                WHEN 'equity' THEN 'equity'
                WHEN 'revenue' THEN 'income'
                WHEN 'cogs' THEN 'expense'
                WHEN 'expenses' THEN 'expense'
                ELSE m.section
            END,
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

-- ── Also update seed_chart_of_accounts with same mapping ──

DROP FUNCTION IF EXISTS seed_chart_of_accounts(uuid);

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
        CASE m.section
            WHEN 'assets' THEN 'asset'
            WHEN 'liabilities' THEN 'liability'
            WHEN 'equity' THEN 'equity'
            WHEN 'revenue' THEN 'income'
            WHEN 'cogs' THEN 'expense'
            WHEN 'expenses' THEN 'expense'
            ELSE m.section
        END,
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

GRANT EXECUTE ON FUNCTION seed_chart_of_accounts(uuid) TO authenticated;
