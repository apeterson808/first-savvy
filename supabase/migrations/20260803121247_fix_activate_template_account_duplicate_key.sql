/*
# Fix activate_template_account duplicate key error

## Problem
When a user creates a new account via "Create Account and Import", the
`activate_template_account` function tries to INSERT a new row with
`account_number = template_account_number`. But every profile already has an
INACTIVE seeded row with that same (profile_id, account_number). The unique
index `idx_user_coa_unique_number` on (profile_id, account_number) then
rejects the insert with a duplicate key error.

## Fix
Before inserting, check for an existing INACTIVE row with the same template
account number for this profile. If found, UPDATE it to activate it (set
is_active = true, apply the custom display name / institution / last4 /
balance) and return its id — instead of trying to insert a new row that
collides with the unique index.

If no existing row (active or inactive) is found, fall through to the original
INSERT path.

## Security
No RLS or policy changes — this only modifies an existing SECURITY DEFINER
function's internal logic.
*/

CREATE OR REPLACE FUNCTION public.activate_template_account(
  p_profile_id uuid,
  p_template_account_number integer,
  p_custom_display_name text DEFAULT NULL,
  p_initial_balance numeric DEFAULT NULL,
  p_institution_name text DEFAULT NULL,
  p_account_number_last4 text DEFAULT NULL,
  p_opening_balance_date date DEFAULT NULL
)
RETURNS uuid
LANGUAGE plpgsql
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
BEGIN
  -- Get user_id from profiles table
  SELECT user_id INTO v_user_id
  FROM profiles
  WHERE id = p_profile_id;

  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Profile % not found or has no user_id', p_profile_id;
  END IF;

  -- Get template
  SELECT * INTO v_template
  FROM chart_of_accounts_templates
  WHERE account_number = p_template_account_number;

  IF v_template IS NULL THEN
    RAISE EXCEPTION 'Template account % not found', p_template_account_number;
  END IF;

  -- Check if an ACTIVE account already exists for this template
  SELECT id INTO v_account_id
  FROM user_chart_of_accounts
  WHERE profile_id = p_profile_id
    AND template_account_number = p_template_account_number
    AND is_active = true;

  IF v_account_id IS NOT NULL THEN
    RETURN v_account_id;
  END IF;

  -- Check for an existing INACTIVE row with the same account_number and reactivate it
  SELECT id INTO v_account_id
  FROM user_chart_of_accounts
  WHERE profile_id = p_profile_id
    AND template_account_number = p_template_account_number
    AND account_number = v_template.account_number
    AND is_active = false
  LIMIT 1;

  IF v_account_id IS NOT NULL THEN
    UPDATE user_chart_of_accounts
    SET
      is_active = true,
      display_name = COALESCE(p_custom_display_name, display_name),
      current_balance = COALESCE(p_initial_balance, current_balance),
      bank_balance = COALESCE(p_initial_balance, bank_balance),
      institution_name = COALESCE(p_institution_name, institution_name),
      account_number_last4 = COALESCE(p_account_number_last4, account_number_last4),
      is_user_created = false
    WHERE id = v_account_id;

    SELECT class, display_name INTO v_account_class, v_account_name
    FROM user_chart_of_accounts
    WHERE id = v_account_id;

    -- Create opening balance journal entry ONLY for Asset and Liability accounts
    IF p_initial_balance IS NOT NULL
      AND p_initial_balance != 0
      AND UPPER(v_account_class) IN ('ASSET', 'LIABILITY')
    THEN
      SELECT id INTO v_equity_account_id
      FROM user_chart_of_accounts
      WHERE profile_id = p_profile_id
        AND account_number = 3000;

      IF v_equity_account_id IS NULL THEN
        SELECT * INTO v_equity_template
        FROM chart_of_accounts_templates
        WHERE account_number = 3000;

        IF v_equity_template IS NOT NULL THEN
          INSERT INTO user_chart_of_accounts (
            profile_id, template_account_number, account_number,
            display_name, class, account_detail, account_type,
            icon, color, current_balance, is_active, is_user_created
          )
          VALUES (
            p_profile_id, v_equity_template.account_number, v_equity_template.account_number,
            v_equity_template.display_name, v_equity_template.class,
            v_equity_template.account_detail, v_equity_template.account_type,
            v_equity_template.icon, v_equity_template.color, 0, true, false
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
  END IF;

  -- No existing row at all — insert a new one from the template
  INSERT INTO user_chart_of_accounts (
    profile_id, template_account_number, account_number,
    display_name, class, account_type, account_detail,
    icon, color, current_balance, bank_balance,
    institution_name, account_number_last4, is_active, is_user_created
  )
  VALUES (
    p_profile_id, v_template.account_number, v_template.account_number,
    COALESCE(p_custom_display_name, v_template.display_name),
    v_template.class, v_template.account_type, v_template.account_detail,
    v_template.icon, v_template.color,
    COALESCE(p_initial_balance, 0), COALESCE(p_initial_balance, 0),
    p_institution_name, p_account_number_last4, true, false
  )
  RETURNING id INTO v_account_id;

  SELECT class, display_name INTO v_account_class, v_account_name
  FROM user_chart_of_accounts
  WHERE id = v_account_id;

  IF p_initial_balance IS NOT NULL
    AND p_initial_balance != 0
    AND UPPER(v_account_class) IN ('ASSET', 'LIABILITY')
  THEN
    SELECT id INTO v_equity_account_id
    FROM user_chart_of_accounts
    WHERE profile_id = p_profile_id
      AND account_number = 3000;

    IF v_equity_account_id IS NULL THEN
      SELECT * INTO v_equity_template
      FROM chart_of_accounts_templates
      WHERE account_number = 3000;

      IF v_equity_template IS NOT NULL THEN
        INSERT INTO user_chart_of_accounts (
          profile_id, template_account_number, account_number,
          display_name, class, account_detail, account_type,
          icon, color, current_balance, is_active, is_user_created
        )
        VALUES (
          p_profile_id, v_equity_template.account_number, v_equity_template.account_number,
          v_equity_template.display_name, v_equity_template.class,
          v_equity_template.account_detail, v_equity_template.account_type,
          v_equity_template.icon, v_equity_template.color, 0, true, false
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
