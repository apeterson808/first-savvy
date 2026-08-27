/*
# COA Library-Only Model — Step 5: Update activate_template_account

## Changes
- Updated to accept p_custom_icon and p_custom_color parameters
- When activating from a library template, the icon and color can be passed from the frontend
- Falls back to NULL if not provided (roots no longer have icon/color)
- The display name comes from p_custom_display_name or the template's default_display_name
*/

CREATE OR REPLACE FUNCTION public.activate_template_account(
  p_profile_id uuid,
  p_template_account_number integer,
  p_custom_display_name text DEFAULT NULL,
  p_initial_balance numeric DEFAULT NULL,
  p_institution_name text DEFAULT NULL,
  p_account_number_last4 text DEFAULT NULL,
  p_opening_balance_date date DEFAULT NULL,
  p_custom_sub_order smallint DEFAULT NULL,
  p_custom_icon text DEFAULT NULL,
  p_custom_color text DEFAULT NULL
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  v_account_id uuid;
  v_template RECORD;
  v_account_class text;
  v_account_name text;
  v_opening_date date;
  v_equity_account_id uuid;
  v_equity_template RECORD;
  v_user_id uuid;
  v_next_sub_order smallint;
  v_display_name text;
  v_icon text;
  v_color text;
BEGIN
  SELECT user_id INTO v_user_id FROM profiles WHERE id = p_profile_id;
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Profile % not found or has no user_id', p_profile_id;
  END IF;

  SELECT * INTO v_template FROM chart_of_accounts WHERE account_number = p_template_account_number;
  IF v_template IS NULL THEN
    RAISE EXCEPTION 'Master account % not found', p_template_account_number;
  END IF;

  -- Determine display name: custom > template default
  v_display_name := COALESCE(p_custom_display_name, v_template.default_display_name);

  -- Determine icon/color: custom > root defaults (now NULL) > NULL
  v_icon := COALESCE(p_custom_icon, v_template.default_icon);
  v_color := COALESCE(p_custom_color, v_template.default_color);

  IF p_custom_sub_order IS NOT NULL THEN
    v_next_sub_order := p_custom_sub_order;
  ELSE
    SELECT COALESCE(MAX(sub_account_order), 0) + 1 INTO v_next_sub_order
    FROM user_chart_of_accounts
    WHERE profile_id = p_profile_id AND template_account_number = p_template_account_number;
  END IF;

  INSERT INTO user_chart_of_accounts (
    profile_id, template_account_number, account_number,
    display_name, class, account_type, account_detail,
    icon, color, current_balance, bank_balance,
    institution_name, account_number_last4, is_active, is_user_created,
    sub_account_order, depth, is_custom,
    section, sub_type
  ) VALUES (
    p_profile_id, v_template.account_number, v_template.account_number,
    v_display_name,
    CASE v_template.section
      WHEN 'assets' THEN 'asset'
      WHEN 'liabilities' THEN 'liability'
      WHEN 'revenue' THEN 'income'
      WHEN 'expenses' THEN 'expense'
      WHEN 'cogs' THEN 'expense'
      ELSE v_template.section
    END,
    v_template.account_type, v_template.sub_type,
    v_icon, v_color,
    COALESCE(p_initial_balance, 0), COALESCE(p_initial_balance, 0),
    p_institution_name, p_account_number_last4, true, false,
    v_next_sub_order, 1, false,
    v_template.section, v_template.sub_type
  )
  RETURNING id INTO v_account_id;

  SELECT class, display_name INTO v_account_class, v_account_name
  FROM user_chart_of_accounts WHERE id = v_account_id;

  IF p_initial_balance IS NOT NULL AND p_initial_balance != 0
    AND UPPER(v_account_class) IN ('ASSET', 'LIABILITY')
  THEN
    SELECT id INTO v_equity_account_id
    FROM user_chart_of_accounts
    WHERE profile_id = p_profile_id AND account_number = 3000 AND is_active = true;

    IF v_equity_account_id IS NULL THEN
      SELECT * INTO v_equity_template FROM chart_of_accounts WHERE account_number = 3000;
      IF v_equity_template IS NOT NULL THEN
        INSERT INTO user_chart_of_accounts (
          profile_id, template_account_number, account_number,
          display_name, class, account_type, account_detail,
          icon, color, current_balance, is_active, is_user_created,
          sub_account_order, depth, is_custom,
          section, sub_type
        ) VALUES (
          p_profile_id, v_equity_template.account_number, v_equity_template.account_number,
          v_equity_template.default_display_name,
          CASE v_equity_template.section
            WHEN 'assets' THEN 'asset'
            WHEN 'liabilities' THEN 'liability'
            WHEN 'revenue' THEN 'income'
            WHEN 'expenses' THEN 'expense'
            ELSE v_equity_template.section
          END,
          v_equity_template.account_type, v_equity_template.sub_type,
          NULL, NULL, 0, true, false,
          1, 1, false,
          v_equity_template.section, v_equity_template.sub_type
        )
        RETURNING id INTO v_equity_account_id;
      END IF;
    END IF;

    v_opening_date := COALESCE(p_opening_balance_date, CURRENT_DATE);
    PERFORM create_opening_balance_journal_entry(
      p_profile_id := p_profile_id,
      p_user_id := v_user_id,
      p_account_id := v_account_id,
      p_opening_balance := p_initial_balance,
      p_opening_date := v_opening_date,
      p_account_name := v_account_name,
      p_account_class := v_account_class
    );
  END IF;

  RETURN v_account_id;
END;
$function$;
