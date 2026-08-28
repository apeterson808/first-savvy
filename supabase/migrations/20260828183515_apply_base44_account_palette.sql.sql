/*
# Apply Base44 account palette

1. Account styling
- Chase Checking uses the Base44 `skyBlue` color (#52A5CE) with a Wallet icon.
- Chase Savings uses the Base44 `softGreen` color (#AACC96) with a PiggyBank icon.
- Citi Credit Card uses the Base44 `peach` color (#F4BEAE) with a CreditCard icon.

2. Reusable sample-data setup
- Adds `setup_sample_data_with_palette(uuid)`, which runs the existing sample-data reset and applies the Base44 palette afterward.
- Future sample-data resets made through the app will keep the correct icons and colors.

3. Existing data
- Updates the current matching sample accounts for the active profile-independent account names.

4. Security
- The new function is SECURITY DEFINER and repeats the authenticated profile-membership check before changing profile data.
- Execution is granted only to authenticated users.
*/

CREATE OR REPLACE FUNCTION public.setup_sample_data_with_palette(p_profile_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  v_user_id uuid := auth.uid();
  v_result jsonb;
BEGIN
  IF current_setting('role') <> 'service_role' THEN
    IF v_user_id IS NULL THEN
      RAISE EXCEPTION 'User must be authenticated';
    END IF;

    IF NOT EXISTS (
      SELECT 1
      FROM profile_memberships
      WHERE profile_id = p_profile_id
        AND user_id = v_user_id
    ) THEN
      RAISE EXCEPTION 'You do not have access to this profile';
    END IF;
  END IF;

  v_result := setup_sample_data(p_profile_id);

  UPDATE user_chart_of_accounts
  SET icon = CASE display_name
    WHEN 'Chase Checking' THEN 'Wallet'
    WHEN 'Chase Savings' THEN 'PiggyBank'
    WHEN 'Citi Credit Card' THEN 'CreditCard'
  END,
  color = CASE display_name
    WHEN 'Chase Checking' THEN '#52A5CE'
    WHEN 'Chase Savings' THEN '#AACC96'
    WHEN 'Citi Credit Card' THEN '#F4BEAE'
  END
  WHERE profile_id = p_profile_id
    AND display_name IN ('Chase Checking', 'Chase Savings', 'Citi Credit Card');

  RETURN v_result;
END;
$function$;

REVOKE ALL ON FUNCTION public.setup_sample_data_with_palette(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.setup_sample_data_with_palette(uuid) TO authenticated;

UPDATE user_chart_of_accounts
SET icon = CASE display_name
  WHEN 'Chase Checking' THEN 'Wallet'
  WHEN 'Chase Savings' THEN 'PiggyBank'
  WHEN 'Citi Credit Card' THEN 'CreditCard'
END,
color = CASE display_name
  WHEN 'Chase Checking' THEN '#52A5CE'
  WHEN 'Chase Savings' THEN '#AACC96'
  WHEN 'Citi Credit Card' THEN '#F4BEAE'
END
WHERE display_name IN ('Chase Checking', 'Chase Savings', 'Citi Credit Card');
