/*
# Add icon and color columns to account_templates

## Changes
1. Adds `default_icon` (text, nullable) and `default_color` (text, nullable) columns to `account_templates`.
   - These mirror the same columns on `chart_of_accounts` roots, but at the sub-account template level.
   - When a user activates a template, these values flow through to their `user_chart_of_accounts` row as starting icon/color.
   - Users can override them after activation; these are just sensible defaults.

2. Seeds icon/color for ALL existing templates (both default and library tier).
   - Icons are lucide-react component name strings (e.g. 'Wallet', 'CreditCard').
   - Colors are hex strings from the app's 19-color palette (e.g. '#52A5CE').
   - Default-tier templates inherit the icon/color that was previously set on their root account (from the remap migration).
   - Library-tier templates get contextually appropriate icons/colors based on the account type and display name.

3. Updates `activate_template_account` function to fall back to template icon/color when no custom icon/color is provided.
   - Previously: v_icon := COALESCE(p_custom_icon, v_template.default_icon) where v_template is the root.
   - Now: also checks the account_template row for default_icon/default_color.

## Security
- No RLS or policy changes. Only schema + data + function updates.
*/

-- Step 1: Add columns
ALTER TABLE account_templates
  ADD COLUMN IF NOT EXISTS default_icon text,
  ADD COLUMN IF NOT EXISTS default_color text;

-- Step 2: Seed icon/color for default-tier templates (inherit from root chart_of_accounts)
UPDATE account_templates t
SET
  default_icon = coa.default_icon,
  default_color = coa.default_color
FROM chart_of_accounts coa
WHERE t.account_number = coa.account_number
  AND t.tier = 'default'
  AND (t.default_icon IS NULL OR t.default_color IS NULL);

-- Step 3: Seed icon/color for ALL templates using a comprehensive mapping
-- This covers both default and library tiers with contextually appropriate values
-- Colors follow the section-based palette from the remap migration

UPDATE account_templates SET
  default_icon = CASE
    -- Assets
    WHEN account_number = 1000 THEN 'Wallet'
    WHEN account_number = 1100 THEN 'CreditCard'
    WHEN account_number = 1150 THEN 'PiggyBank'
    WHEN account_number = 1200 THEN 'TrendingUp'
    WHEN account_number = 1250 THEN 'Briefcase'
    WHEN account_number = 1260 THEN 'GraduationCap'
    WHEN account_number = 1270 THEN 'DollarSign'
    WHEN account_number = 1400 THEN 'Home'
    WHEN account_number = 1500 THEN 'Car'
    WHEN account_number = 1700 THEN 'Building'
    WHEN account_number = 1800 THEN 'CreditCard'
    WHEN account_number = 1850 THEN 'Mail'
    WHEN account_number = 1860 THEN 'Package'
    WHEN account_number = 1900 THEN 'ShoppingCart'
    WHEN account_number = 1950 THEN 'Wrench'
    WHEN account_number = 1960 THEN 'Calendar'
    WHEN account_number = 1965 THEN 'Building'
    WHEN account_number = 1970 THEN 'TrendingDown'
    WHEN account_number = 1980 THEN 'Star'
    -- Liabilities
    WHEN account_number = 2000 THEN 'CreditCard'
    WHEN account_number = 2100 THEN 'Home'
    WHEN account_number = 2200 THEN 'GraduationCap'
    WHEN account_number = 2250 THEN 'Car'
    WHEN account_number = 2750 THEN 'Briefcase'
    WHEN account_number = 2760 THEN 'DollarSign'
    WHEN account_number = 2770 THEN 'Clock'
    WHEN account_number = 2800 THEN 'Mail'
    WHEN account_number = 2850 THEN 'Receipt'
    WHEN account_number = 2900 THEN 'CreditCard'
    WHEN account_number = 2950 THEN 'DollarSign'
    -- Equity
    WHEN account_number = 3000 THEN 'Scale'
    WHEN account_number = 3100 THEN 'TrendingUp'
    WHEN account_number = 3200 THEN 'Briefcase'
    WHEN account_number = 3300 THEN 'Briefcase'
    WHEN account_number = 3400 THEN 'DollarSign'
    WHEN account_number = 3450 THEN 'DollarSign'
    WHEN account_number = 3500 THEN 'PiggyBank'
    WHEN account_number = 3550 THEN 'TrendingDown'
    WHEN account_number = 3600 THEN 'Gift'
    WHEN account_number = 3700 THEN 'Briefcase'
    WHEN account_number = 3800 THEN 'Wallet'
    WHEN account_number = 3900 THEN 'PiggyBank'
    -- Revenue
    WHEN account_number = 4000 THEN 'DollarSign'
    WHEN account_number = 4050 THEN 'Gift'
    WHEN account_number = 4100 THEN 'Briefcase'
    WHEN account_number = 4150 THEN 'Home'
    WHEN account_number = 4200 THEN 'TrendingUp'
    WHEN account_number = 4250 THEN 'PiggyBank'
    WHEN account_number = 4300 THEN 'Star'
    WHEN account_number = 4350 THEN 'Building'
    WHEN account_number = 4400 THEN 'Gift'
    WHEN account_number = 4700 THEN 'ShoppingCart'
    WHEN account_number = 4750 THEN 'Briefcase'
    WHEN account_number = 4800 THEN 'Receipt'
    WHEN account_number = 4850 THEN 'CreditCard'
    WHEN account_number = 4999 THEN 'Circle'
    -- COGS
    WHEN account_number = 5000 THEN 'Package'
    WHEN account_number = 5100 THEN 'CreditCard'
    WHEN account_number = 5200 THEN 'Package'
    WHEN account_number = 5300 THEN 'Briefcase'
    WHEN account_number = 5350 THEN 'Briefcase'
    WHEN account_number = 5400 THEN 'Cloud'
    -- Personal Expenses
    WHEN account_number = 6000 THEN 'Home'
    WHEN account_number = 6100 THEN 'Lightbulb'
    WHEN account_number = 6200 THEN 'ShoppingCart'
    WHEN account_number = 6300 THEN 'Fuel'
    WHEN account_number = 6400 THEN 'Shield'
    WHEN account_number = 6500 THEN 'Heart'
    WHEN account_number = 6600 THEN 'Baby'
    WHEN account_number = 6700 THEN 'GraduationCap'
    WHEN account_number = 6800 THEN 'ShoppingBag'
    WHEN account_number = 6900 THEN 'Plane'
    WHEN account_number = 7000 THEN 'Sparkles'
    WHEN account_number = 7100 THEN 'PawPrint'
    WHEN account_number = 7200 THEN 'Scissors'
    WHEN account_number = 7300 THEN 'Gift'
    WHEN account_number = 7400 THEN 'Building'
    -- Business Expenses
    WHEN account_number = 8000 THEN 'Store'
    WHEN account_number = 8050 THEN 'Package'
    WHEN account_number = 8100 THEN 'Briefcase'
    WHEN account_number = 8150 THEN 'Building'
    WHEN account_number = 8200 THEN 'Zap'
    WHEN account_number = 8250 THEN 'Scale'
    WHEN account_number = 8300 THEN 'Utensils'
    WHEN account_number = 8350 THEN 'Shield'
    WHEN account_number = 8400 THEN 'DollarSign'
    WHEN account_number = 8450 THEN 'Briefcase'
    WHEN account_number = 8500 THEN 'Plane'
    WHEN account_number = 8550 THEN 'Car'
    WHEN account_number = 8600 THEN 'Wrench'
    WHEN account_number = 8650 THEN 'GraduationCap'
    WHEN account_number = 8700 THEN 'Star'
    WHEN account_number = 8750 THEN 'TrendingDown'
    WHEN account_number = 8800 THEN 'TrendingDown'
    WHEN account_number = 8850 THEN 'CreditCard'
    WHEN account_number = 8900 THEN 'DollarSign'
    WHEN account_number = 8950 THEN 'Lightbulb'
    WHEN account_number = 9000 THEN 'Receipt'
    WHEN account_number = 9050 THEN 'Briefcase'
    WHEN account_number = 9100 THEN 'Gift'
    WHEN account_number = 9150 THEN 'Building'
    WHEN account_number = 9999 THEN 'Circle'
    ELSE default_icon
  END,
  default_color = CASE
    -- Assets (blues/teals)
    WHEN account_number BETWEEN 1000 AND 1999 THEN
      CASE
        WHEN account_number IN (1150, 1400, 1500, 1960, 1965, 1970) THEN '#B8CEE8'
        WHEN account_number IN (1260, 1270, 1860, 1900, 1950) THEN '#5B9EA6'
        ELSE '#52A5CE'
      END
    -- Liabilities (warm reds/oranges)
    WHEN account_number BETWEEN 2000 AND 2999 THEN
      CASE
        WHEN account_number IN (2750) THEN '#876029'
        WHEN account_number IN (2770, 2800) THEN '#F4BEAE'
        WHEN account_number IN (2100, 2200, 2250, 2760, 2950) THEN '#E8857A'
        ELSE '#EF6F3C'
      END
    -- Equity (plums/violets)
    WHEN account_number BETWEEN 3000 AND 3999 THEN
      CASE
        WHEN account_number IN (3100, 3700, 3800) THEN '#D3B6D3'
        WHEN account_number IN (3550, 3600, 3900) THEN '#6D1F42'
        ELSE '#5D3A5D'
      END
    -- Revenue (greens)
    WHEN account_number BETWEEN 4000 AND 4999 THEN
      CASE
        WHEN account_number IN (4050, 4150, 4200, 4250, 4400, 4850, 4999) THEN '#AACC96'
        WHEN account_number = 4300 THEN '#C9A961'
        WHEN account_number = 4800 THEN '#E8857A'
        ELSE '#25533F'
      END
    -- COGS (yellows/ambers)
    WHEN account_number BETWEEN 5000 AND 5499 THEN
      CASE
        WHEN account_number = 5200 THEN '#AFAB23'
        WHEN account_number = 5300 THEN '#876029'
        ELSE '#EFCE7B'
      END
    -- Personal Expenses
    WHEN account_number BETWEEN 6000 AND 7999 THEN
      CASE
        WHEN account_number = 6000 THEN '#52A5CE'
        WHEN account_number = 6100 THEN '#EFCE7B'
        WHEN account_number = 6200 THEN '#EF6F3C'
        WHEN account_number = 6300 THEN '#5B9EA6'
        WHEN account_number = 6400 THEN '#7B8A8E'
        WHEN account_number = 6500 THEN '#FF7BAC'
        WHEN account_number = 6600 THEN '#D3B6D3'
        WHEN account_number = 6700 THEN '#D3B6D3'
        WHEN account_number = 6800 THEN '#C08081'
        WHEN account_number = 6900 THEN '#52A5CE'
        WHEN account_number = 7000 THEN '#D3B6D3'
        WHEN account_number = 7100 THEN '#876029'
        WHEN account_number = 7200 THEN '#C08081'
        WHEN account_number = 7300 THEN '#AACC96'
        WHEN account_number = 7400 THEN '#7B8A8E'
        ELSE '#7B8A8E'
      END
    -- Business Expenses
    WHEN account_number BETWEEN 8000 AND 9999 THEN
      CASE
        WHEN account_number = 8000 THEN '#FF7BAC'
        WHEN account_number = 8050 THEN '#B8CEE8'
        WHEN account_number = 8100 THEN '#7B8A8E'
        WHEN account_number = 8150 THEN '#7B8A8E'
        WHEN account_number = 8200 THEN '#EFCE7B'
        WHEN account_number = 8250 THEN '#5D3A5D'
        WHEN account_number = 8300 THEN '#D3B6D3'
        WHEN account_number = 8350 THEN '#7B8A8E'
        WHEN account_number = 8400 THEN '#25533F'
        WHEN account_number = 8450 THEN '#8BA888'
        WHEN account_number = 8500 THEN '#52A5CE'
        WHEN account_number = 8550 THEN '#5B9EA6'
        WHEN account_number = 8600 THEN '#7B8A8E'
        WHEN account_number = 8650 THEN '#8BA888'
        WHEN account_number = 8700 THEN '#C9A961'
        WHEN account_number IN (8750, 8800) THEN '#7B8A8E'
        WHEN account_number = 8850 THEN '#E8857A'
        WHEN account_number = 8900 THEN '#EFCE7B'
        WHEN account_number = 8950 THEN '#D3B6D3'
        WHEN account_number = 9000 THEN '#6D1F42'
        WHEN account_number = 9050 THEN '#7B8A8E'
        WHEN account_number = 9100 THEN '#AACC96'
        WHEN account_number = 9150 THEN '#7B8A8E'
        WHEN account_number = 9999 THEN '#7B8A8E'
        ELSE '#7B8A8E'
      END
    ELSE default_color
  END
WHERE default_icon IS NULL OR default_color IS NULL;

-- Step 4: Override icons for specific library templates with more contextual choices
UPDATE account_templates SET default_icon = 'Plane' WHERE default_display_name = 'Flights' AND default_icon = 'Plane';
UPDATE account_templates SET default_icon = 'Hotel' WHERE default_display_name = 'Hotels & Lodging' AND default_icon = 'Plane';
UPDATE account_templates SET default_icon = 'Book' WHERE default_display_name = 'Books & Reading' AND default_icon = 'Sparkles';
UPDATE account_templates SET default_icon = 'Gamepad' WHERE default_display_name = 'Gaming' AND default_icon = 'Sparkles';
UPDATE account_templates SET default_icon = 'PawPrint' WHERE default_display_name = 'Pet Food' AND default_icon = 'PawPrint';
UPDATE account_templates SET default_icon = 'Heart' WHERE default_display_name = 'Vet Bills' AND default_icon = 'PawPrint';
UPDATE account_templates SET default_icon = 'Gift' WHERE default_display_name = 'Religious / Church Giving' AND default_icon = 'Gift';
UPDATE account_templates SET default_icon = 'DollarSign' WHERE default_display_name = 'Quarterly Estimated Taxes' AND default_icon = 'Building';
UPDATE account_templates SET default_icon = 'Pill' WHERE default_display_name = 'Prescriptions' AND default_icon = 'Heart';
UPDATE account_templates SET default_icon = 'Heart' WHERE default_display_name = 'Elder Care' AND default_icon = 'Baby';
UPDATE account_templates SET default_icon = 'GraduationCap' WHERE default_display_name = 'Online Courses & Certifications' AND default_icon = 'GraduationCap';
UPDATE account_templates SET default_icon = 'Wifi' WHERE default_display_name = 'Domain & Hosting' AND default_icon = 'Package';
UPDATE account_templates SET default_icon = 'Home' WHERE default_display_name = 'Home Office Deduction' AND default_icon = 'Building';
UPDATE account_templates SET default_icon = 'Phone' WHERE default_display_name = 'Phone & Internet (Business)' AND default_icon = 'Zap';
UPDATE account_templates SET default_icon = 'Shield' WHERE default_display_name = 'Workers Comp' AND default_icon = 'Shield';
UPDATE account_templates SET default_icon = 'Heart' WHERE default_display_name = 'Health Insurance (Business)' AND default_icon = 'Shield';
UPDATE account_templates SET default_icon = 'Briefcase' WHERE default_display_name = '401(k) Match / Employer Contributions' AND default_icon = 'DollarSign';
UPDATE account_templates SET default_icon = 'Car' WHERE default_display_name = 'Ground Transportation' AND default_icon = 'Plane';
UPDATE account_templates SET default_icon = 'Fuel' WHERE default_display_name = 'Vehicle Fuel' AND default_icon = 'Car';
UPDATE account_templates SET default_icon = 'Wrench' WHERE default_display_name = 'Vehicle Maintenance' AND default_icon = 'Car';
UPDATE account_templates SET default_icon = 'Book' WHERE default_display_name = 'Books & Publications' AND default_icon = 'GraduationCap';
UPDATE account_templates SET default_icon = 'Users' WHERE default_display_name = 'Conference & Event Registration' AND default_icon = 'GraduationCap';
UPDATE account_templates SET default_icon = 'Star' WHERE default_display_name = 'Trade Association Dues' AND default_icon = 'Star';
UPDATE account_templates SET default_icon = 'CreditCard' WHERE default_display_name = 'Credit Card Interest (Business)' AND default_icon = 'CreditCard';
UPDATE account_templates SET default_icon = 'Bitcoin' WHERE default_display_name = 'Bitcoin' AND default_icon = 'DollarSign';
UPDATE account_templates SET default_icon = 'DollarSign' WHERE default_display_name = 'Ethereum' AND default_icon = 'DollarSign';
UPDATE account_templates SET default_icon = 'PiggyBank' WHERE default_display_name = 'High-Yield Savings' AND default_icon = 'PiggyBank';
UPDATE account_templates SET default_icon = 'Home' WHERE default_display_name = 'Home Down Payment Fund' AND default_icon = 'PiggyBank';
UPDATE account_templates SET default_icon = 'Briefcase' WHERE default_display_name = 'SEP IRA' AND default_icon = 'Briefcase';
UPDATE account_templates SET default_icon = 'Briefcase' WHERE default_display_name = 'SIMPLE IRA' AND default_icon = 'Briefcase';
UPDATE account_templates SET default_icon = 'Car' WHERE default_display_name = 'RV / Boat Loan' AND default_icon = 'Car';

-- Step 5: Update activate_template_account to use template icon/color as fallback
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
  p_template_id uuid DEFAULT NULL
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
BEGIN
  SELECT user_id INTO v_user_id FROM profiles WHERE id = p_profile_id;
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Profile % not found or has no user_id', p_profile_id;
  END IF;

  SELECT * INTO v_template FROM chart_of_accounts WHERE account_number = p_template_account_number;
  IF v_template IS NULL THEN
    RAISE EXCEPTION 'Master account % not found', p_template_account_number;
  END IF;

  -- Try to load the specific account_template if p_template_id is provided
  IF p_template_id IS NOT NULL THEN
    SELECT * INTO v_account_template FROM account_templates WHERE id = p_template_id;
  END IF;

  -- Determine display name: custom > template default (from account_template if available, else root)
  v_display_name := COALESCE(
    p_custom_display_name,
    COALESCE(v_account_template.default_display_name, v_template.default_display_name)
  );

  -- Determine icon/color: custom > account_template default > root default > NULL
  v_icon := COALESCE(
    p_custom_icon,
    COALESCE(v_account_template.default_icon, v_template.default_icon)
  );
  v_color := COALESCE(
    p_custom_color,
    COALESCE(v_account_template.default_color, v_template.default_color)
  );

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