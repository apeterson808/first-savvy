-- Create seed_chart_of_accounts function for new profiles
CREATE OR REPLACE FUNCTION public.seed_chart_of_accounts(p_profile_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
BEGIN
  -- Create chart of accounts from templates
  INSERT INTO user_chart_of_accounts (
    profile_id,
    account_number,
    template_account_number,
    account_type,
    account_detail,
    display_name,
    class,
    current_balance,
    is_active,
    is_user_created,
    icon,
    color,
    parent_account_id
  )
  SELECT
    p_profile_id,
    account_number,
    account_number,
    account_type,
    account_detail,
    display_name,
    class,
    0,
    false,
    false,
    icon,
    color,
    NULL
  FROM chart_of_accounts_templates
  ORDER BY account_number;

  -- Seed Uncategorized Transactions system account
  INSERT INTO user_chart_of_accounts (
    profile_id, account_number, template_account_number, account_type, account_detail,
    display_name, class, current_balance, is_active, is_user_created, is_system_account, icon, color
  ) VALUES (
    p_profile_id, 9999, 9999, 'uncategorized', 'uncategorized',
    'Uncategorized Transactions', 'expense', 0, true, false, true, 'HelpCircle', '#94a3b8'
  )
  ON CONFLICT DO NOTHING;
END;
$function$;
