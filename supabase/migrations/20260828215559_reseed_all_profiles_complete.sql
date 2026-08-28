/*
# Complete Reseed: Activate All COA Templates for All Profiles

The first attempt had issues with exception handling swallowing errors.
This version runs the activation loop directly without wrapping in a function.
*/

SET role = 'service_role';

DO $$
DECLARE
    v_profile RECORD;
    v_template RECORD;
    v_account_id uuid;
    v_count int := 0;
    v_profiles_wiped int := 0;
BEGIN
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
            SELECT account_number, default_display_name, default_icon, default_color
            FROM chart_of_accounts
            WHERE status = 'active'
            ORDER BY account_number
        LOOP
            -- Check if account already exists for this profile
            IF NOT EXISTS (
                SELECT 1 FROM user_chart_of_accounts
                WHERE profile_id = v_profile.id
                  AND template_account_number = v_template.account_number
                  AND account_number = v_template.account_number
            ) THEN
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
            END IF;
        END LOOP;
    END LOOP;

    RAISE NOTICE 'Wiped % profiles, activated % accounts', v_profiles_wiped, v_count;
END;
$$;

RESET role;
