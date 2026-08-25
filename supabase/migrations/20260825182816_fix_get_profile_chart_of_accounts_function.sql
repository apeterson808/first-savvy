/*
# Fix get_profile_chart_of_accounts function

## Summary
The get_profile_chart_of_accounts RPC function was referencing columns that no longer exist
on the chart_of_accounts table (base_accounting_type, detail_type, is_visible_personal,
is_visible_business, default_personal_budget_tag). These columns were removed during the
COA rebuild migration. This caused a 400 error on every call, making the Accounts page
show no accounts.

## Changes
- Recreate get_profile_chart_of_accounts to reference the new chart_of_accounts columns:
  - c.base_accounting_type  ->  c.section
  - c.detail_type           ->  c.sub_type
  - c.is_visible_personal   ->  c.visible_personal
  - c.is_visible_business   ->  c.visible_business
  - c.default_personal_budget_tag -> NULL (column no longer exists)
- Return signature is unchanged so the frontend continues to work without modification.
- SECURITY INVOKER (same as before) so RLS on user_chart_of_accounts applies.

## Security
- No RLS or policy changes.
- Function remains SECURITY INVOKER (default), callable by authenticated users.
*/

CREATE OR REPLACE FUNCTION get_profile_chart_of_accounts(p_profile_id uuid)
RETURNS TABLE(
    id uuid,
    account_number integer,
    display_name text,
    class text,
    account_type text,
    account_detail text,
    is_active boolean,
    is_user_created boolean,
    is_system_account boolean,
    current_balance numeric,
    icon text,
    color text,
    base_accounting_type text,
    detail_type text,
    default_display_name text,
    is_visible_personal boolean,
    is_visible_business boolean,
    default_personal_budget_tag text,
    effective_display_name text,
    effective_budget_tag text,
    user_custom_display_name text,
    user_custom_budget_tag text
)
LANGUAGE sql
SET search_path TO 'public'
AS $$
  SELECT
    u.id,
    u.account_number,
    u.display_name,
    u.class,
    u.account_type,
    u.account_detail,
    u.is_active,
    u.is_user_created,
    u.is_system_account,
    u.current_balance,
    u.icon,
    u.color,
    c.section AS base_accounting_type,
    c.sub_type AS detail_type,
    c.default_display_name,
    c.visible_personal AS is_visible_personal,
    c.visible_business AS is_visible_business,
    NULL::text AS default_personal_budget_tag,
    COALESCE(uc.user_custom_display_name, c.default_display_name) AS effective_display_name,
    uc.user_custom_budget_tag AS effective_budget_tag,
    uc.user_custom_display_name,
    uc.user_custom_budget_tag
  FROM user_chart_of_accounts u
  INNER JOIN chart_of_accounts c ON u.account_number = c.account_number
  LEFT JOIN user_account_customizations uc ON uc.account_number = c.account_number AND uc.user_id = (
    SELECT user_id FROM profiles WHERE id = p_profile_id LIMIT 1
  )
  WHERE u.profile_id = p_profile_id
  ORDER BY u.account_number;
$$;

GRANT EXECUTE ON FUNCTION get_profile_chart_of_accounts(uuid) TO authenticated;
