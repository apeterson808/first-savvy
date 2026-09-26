-- Update activate_template_account to store template_id in the INSERT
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
  p_custom_color text DEFAULT NULL,
  p_template_id uuid DEFAULT NULL,
  p_bank_balance numeric DEFAULT NULL,
  p_parent_account_id uuid DEFAULT NULL
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
v_account_id uuid;
v_template RECORD;
v_account_template RECORD;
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
v_bank_balance numeric;
v_is_register boolean;
BEGIN
SELECT user_id INTO v_user_id FROM profiles WHERE id = p_profile_id;
IF v_user_id IS NULL THEN
RAISE EXCEPTION 'Profile % not found or has no user_id', p_profile_id;
END IF;

SELECT * INTO v_template FROM chart_of_accounts WHERE account_number = p_template_account_number;
IF v_template IS NULL THEN
RAISE EXCEPTION 'Master account % not found', p_template_account_number;
END IF;

SELECT * INTO v_account_template FROM account_templates WHERE id = p_template_id;

v_display_name := COALESCE(
p_custom_display_name,
COALESCE(v_account_template.default_display_name, v_template.default_display_name)
);

v_icon := COALESCE(
p_custom_icon,
COALESCE(v_account_template.default_icon, v_template.default_icon)
);

v_color := COALESCE(
p_custom_color,
COALESCE(v_account_template.default_color, v_template.default_color)
);

v_is_register := COALESCE(v_template.is_register_account, false);

-- Determine sub_account_order
IF p_template_id IS NOT NULL THEN
SELECT sub_order INTO v_next_sub_order
FROM account_templates
WHERE id = p_template_id;
ELSIF p_custom_sub_order IS NOT NULL THEN
v_next_sub_order := p_custom_sub_order;
ELSE
SELECT COALESCE(MAX(sub_account_order), 0) + 1 INTO v_next_sub_order
FROM user_chart_of_accounts
WHERE profile_id = p_profile_id AND template_account_number = p_template_account_number;
END IF;

v_bank_balance := COALESCE(p_bank_balance, COALESCE(p_initial_balance, 0));

-- Always INSERT a new row (or upsert on conflict)
INSERT INTO user_chart_of_accounts (
profile_id, template_account_number, account_number,
display_name, class, account_type, account_detail,
icon, color, current_balance, bank_balance,
institution_name, account_number_last4, is_active, is_user_created,
sub_account_order, depth, is_custom,
section, sub_type, is_register_account,
parent_account_id, template_id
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
COALESCE(p_initial_balance, 0), v_bank_balance,
p_institution_name, p_account_number_last4, true, false,
v_next_sub_order, 1, false,
v_template.section, v_template.sub_type, v_is_register,
p_parent_account_id, p_template_id
)
ON CONFLICT (profile_id, account_number, sub_account_order) DO UPDATE SET
is_active = true,
display_name = EXCLUDED.display_name,
icon = COALESCE(EXCLUDED.icon, user_chart_of_accounts.icon),
color = COALESCE(EXCLUDED.color, user_chart_of_accounts.color),
is_register_account = EXCLUDED.is_register_account,
current_balance = COALESCE(EXCLUDED.current_balance, user_chart_of_accounts.current_balance),
bank_balance = COALESCE(EXCLUDED.bank_balance, user_chart_of_accounts.bank_balance),
institution_name = COALESCE(EXCLUDED.institution_name, user_chart_of_accounts.institution_name),
account_number_last4 = COALESCE(EXCLUDED.account_number_last4, user_chart_of_accounts.account_number_last4),
parent_account_id = COALESCE(EXCLUDED.parent_account_id, user_chart_of_accounts.parent_account_id),
template_id = COALESCE(EXCLUDED.template_id, user_chart_of_accounts.template_id),
updated_at = now()
RETURNING id INTO v_account_id;

-- Create opening balance journal entry if needed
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
section, sub_type, is_register_account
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
v_equity_template.section, v_equity_template.sub_type,
COALESCE(v_equity_template.is_register_account, false)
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
