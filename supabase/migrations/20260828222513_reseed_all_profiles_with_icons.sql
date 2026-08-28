-- Re-seed all profiles with the fixed function that now reads icons/colors
-- from account_templates instead of chart_of_accounts

SET session_replication_role = 'replica';
DELETE FROM user_chart_of_accounts;
SET session_replication_role = 'origin';

DO $$
DECLARE
  r_profile record;
BEGIN
  FOR r_profile IN
    SELECT id FROM profiles WHERE entity_type IS NOT NULL
  LOOP
    PERFORM seed_chart_of_accounts(r_profile.id);
  END LOOP;
END;
$$;