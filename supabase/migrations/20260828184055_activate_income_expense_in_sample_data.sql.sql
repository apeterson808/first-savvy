/*
# Activate income & expense accounts in setup_sample_data

The category dropdown queries income/expense accounts by class. The sample
data function was only creating asset + liability accounts, so the dropdown
showed only transfer options. This update activates a comprehensive set of
personal income and expense template accounts with $0 opening balances so
the user can categorize transactions immediately.

Accounts activated:
  Income:  4000 Employment, 4100 Self-Employment, 4200 Investment, 4250 Interest, 4410 Other
  Expense: 6000 Housing, 6100 Utilities, 6200 Food & Drink, 6300 Transportation,
           6400 Insurance, 6500 Health, 6600 Family, 6700 Education, 6800 Shopping,
           6900 Travel, 7000 Meals & Entertainment, 7200 Personal Care, 7300 Giving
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
  v_acc_id uuid;
  v_opening_date date;
  v_acc_nums int[] := ARRAY[
    4000, 4100, 4200, 4250, 4410,
    6000, 6100, 6200, 6300, 6400,
    6500, 6600, 6700, 6800, 6900,
    7000, 7200, 7300
  ];
  v_num int;
BEGIN
  IF current_setting('role') <> 'service_role' THEN
    IF v_user_id IS NULL THEN
      RAISE EXCEPTION 'User must be authenticated';
    END IF;

    IF NOT EXISTS (
      SELECT 1 FROM profile_memberships
      WHERE profile_id = p_profile_id AND user_id = v_user_id
    ) THEN
      RAISE EXCEPTION 'You do not have access to this profile';
    END IF;
  END IF;

  -- Run the base sample data (wipes + creates 3 bank accounts + transactions)
  v_result := setup_sample_data(p_profile_id);

  v_opening_date := date_trunc('month', CURRENT_DATE) - INTERVAL '1 day';

  -- Activate income & expense template accounts with $0 balance
  FOREACH v_num IN ARRAY v_acc_nums LOOP
    SELECT activate_template_account(
      p_profile_id, v_num,
      NULL::text, 0.00, NULL::text, NULL::text, v_opening_date,
      NULL::smallint, NULL::text, NULL::text, NULL::uuid, 0.00
    ) INTO v_acc_id;
  END LOOP;

  -- Apply Base44 palette to bank accounts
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
