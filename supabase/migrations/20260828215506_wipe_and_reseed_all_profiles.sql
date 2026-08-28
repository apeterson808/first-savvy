/*
# Wipe and Reseed All Profiles with Master COA Library

This migration creates a function that:
1. Wipes all user_chart_of_accounts (except system accounts 3000, 3200), transactions, journal entries for ALL profiles
2. Activates all template accounts from the master COA library for each profile

This is a one-time operation requested by the user to reset all profiles.
*/

CREATE OR REPLACE FUNCTION public.reseed_all_profiles_coa()
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
    v_profile RECORD;
    v_template RECORD;
    v_account_id uuid;
    v_count int := 0;
    v_profiles_wiped int := 0;
BEGIN
    -- Iterate over all profiles
    FOR v_profile IN SELECT id FROM profiles LOOP
        -- Wipe all financial data for this profile
        DELETE FROM transaction_splits WHERE profile_id = v_profile.id;
        DELETE FROM transactions WHERE profile_id = v_profile.id;
        DELETE FROM journal_entry_lines WHERE profile_id = v_profile.id;
        DELETE FROM journal_entries WHERE profile_id = v_profile.id;
        DELETE FROM audit_logs WHERE profile_id = v_profile.id;

        -- Delete all user accounts except system accounts (3000, 3200)
        DELETE FROM user_chart_of_accounts
        WHERE profile_id = v_profile.id
          AND template_account_number NOT IN (3000, 3200);

        -- Reset system account balances to 0
        UPDATE user_chart_of_accounts
        SET current_balance = 0, bank_balance = 0
        WHERE profile_id = v_profile.id
          AND template_account_number IN (3000, 3200);

        v_profiles_wiped := v_profiles_wiped + 1;

        -- Activate all template accounts from the master COA library
        FOR v_template IN
            SELECT account_number, default_display_name, section, account_type, sub_type,
                   default_icon, default_color
            FROM chart_of_accounts
            WHERE status = 'active'
            ORDER BY account_number
        LOOP
            BEGIN
                v_account_id := activate_template_account(
                    v_profile.id,
                    v_template.account_number,
                    v_template.default_display_name,
                    0.00,
                    NULL::text,
                    NULL::text,
                    CURRENT_DATE,
                    NULL::smallint,
                    v_template.default_icon,
                    v_template.default_color,
                    NULL::uuid,
                    0.0
                );
                v_count := v_count + 1;
            EXCEPTION WHEN OTHERS THEN
                -- Skip if account already exists or other error
                CONTINUE;
            END;
        END LOOP;
    END LOOP;

    RETURN jsonb_build_object(
        'profiles_wiped', v_profiles_wiped,
        'accounts_activated', v_count
    );
END;
$function$;

-- Execute the function with service_role to bypass triggers
SET role = 'service_role';
SELECT public.reseed_all_profiles_coa();
RESET role;

-- Drop the function since it's a one-time operation
DROP FUNCTION IF EXISTS public.reseed_all_profiles_coa();
