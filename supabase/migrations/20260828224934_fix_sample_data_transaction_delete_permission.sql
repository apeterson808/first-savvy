/*
# Fix sample-data reset transaction permission

## Summary
The demo-data loader clears existing sample transactions before inserting fresh demo data. A transaction-protection trigger was correctly blocking ordinary user deletes, but it also blocked this specific internal maintenance flow.

## Changes
1. Modified `prevent_transaction_delete()` to permit deletion only when the current transaction contains the private internal maintenance flag.
2. Modified `setup_sample_data_with_palette()` to set that flag locally before calling the reset routine.

## Security
- Normal transaction deletion remains blocked.
- The permission is transaction-scoped and is set only inside the authenticated, profile-checked sample-data function.
- No tables, columns, policies, or user data are removed by this migration.
*/

CREATE OR REPLACE FUNCTION public.prevent_transaction_delete()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = 'public'
AS $function$
BEGIN
  IF current_setting('role') = 'service_role'
     OR current_setting('app.sample_data_reset', true) = 'true' THEN
    RETURN OLD;
  END IF;

  RAISE EXCEPTION 'Transactions cannot be deleted. Use void_transaction() to void a transaction instead.';
  RETURN NULL;
END;
$function$;

CREATE OR REPLACE FUNCTION public.setup_sample_data_with_palette(p_profile_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = 'public'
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

  PERFORM set_config('app.sample_data_reset', 'true', true);

  v_result := setup_sample_data(p_profile_id);

  v_opening_date := date_trunc('month', CURRENT_DATE) - INTERVAL '1 day';

  FOR v_rec IN
    SELECT account_number
    FROM chart_of_accounts
    WHERE section IN ('income', 'expense')
      AND entity_types && ARRAY['personal']::text[]
    ORDER BY account_number
  LOOP
    SELECT activate_template_account(
      p_profile_id,
      v_rec.account_number,
      NULL::text,
      0.00,
      NULL::text,
      NULL::text,
      v_opening_date,
      NULL::smallint,
      NULL::text,
      NULL::text,
      NULL::uuid,
      0.00
    ) INTO v_acc_id;
  END LOOP;

  UPDATE user_chart_of_accounts u
  SET icon = c.default_icon,
      color = c.default_color
  FROM chart_of_accounts c
  WHERE u.profile_id = p_profile_id
    AND u.template_account_number = c.account_number
    AND u.class IN ('income', 'expense')
    AND u.icon IS NULL;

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

GRANT EXECUTE ON FUNCTION public.setup_sample_data_with_palette(uuid) TO authenticated;