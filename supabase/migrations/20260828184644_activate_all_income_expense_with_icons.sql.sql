/*
# Activate all personal income/expense accounts in sample data + propagate icons

Previously the sample data loader only activated 18 of the 28 personal
income/expense library accounts. This update:

1. Activates ALL personal income and expense library accounts (28 total)
2. After activation, copies the library default_icon/default_color into
   each activated user_chart_of_accounts row so the dropdown renders icons.
3. Applies the Base44 palette to the 3 bank accounts as before.

## Accounts activated (full list)
Income:  4000, 4100, 4150, 4200, 4250, 4300, 4350, 4410, 4999
Expense: 6000, 6100, 6200, 6300, 6400, 6500, 6600, 6700, 6800, 6900,
         7000, 7100, 7200, 7300, 7400, 9200, 9210, 9220, 9999

## Security
- SECURITY DEFINER, authenticated-only execution, profile membership check.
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
  v_rec RECORD;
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

  -- Activate ALL personal income & expense template accounts with $0 balance
  FOR v_rec IN
    SELECT account_number
    FROM chart_of_accounts
    WHERE section IN ('income', 'expense')
      AND entity_types && ARRAY['personal']::text[]
    ORDER BY account_number
  LOOP
    SELECT activate_template_account(
      p_profile_id, v_rec.account_number,
      NULL::text, 0.00, NULL::text, NULL::text, v_opening_date,
      NULL::smallint, NULL::text, NULL::text, NULL::uuid, 0.00
    ) INTO v_acc_id;
  END LOOP;

  -- Propagate library default_icon/default_color to activated user accounts
  UPDATE user_chart_of_accounts u
  SET icon = c.default_icon,
      color = c.default_color
  FROM chart_of_accounts c
  WHERE u.profile_id = p_profile_id
    AND u.template_account_number = c.account_number
    AND u.class IN ('income', 'expense')
    AND u.icon IS NULL;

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
