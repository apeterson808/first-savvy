/*
# Fix Reseed: Include All Current Templates

Previous migrations only activated templates with status='active'.
Most templates have status='current'. This activates all templates with
status IN ('active', 'current') for all profiles.
*/

SET role = 'service_role';

DO $$
DECLARE
    v_profile RECORD;
    v_template RECORD;
    v_account_id uuid;
    v_count int := 0;
BEGIN
    FOR v_profile IN SELECT id FROM profiles LOOP
        FOR v_template IN
            SELECT account_number, default_display_name, default_icon, default_color
            FROM chart_of_accounts
            WHERE status IN ('active', 'current')
            ORDER BY account_number
        LOOP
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
    RAISE NOTICE 'Activated % additional accounts', v_count;
END;
$$;

RESET role;
