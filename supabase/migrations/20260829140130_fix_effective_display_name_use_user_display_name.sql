/*
# Fix effective_display_name to prioritize user account's display_name

## Problem
The `get_profile_chart_of_accounts` function computed `effective_display_name`
as `COALESCE(uc.user_custom_display_name, c.default_display_name)`. When a user
activated a sub-account (e.g., "Coffee & Drinks"), the function fell back to the
root account's `default_display_name` (e.g., "Food & Drink") instead of the
user account's own `display_name`. This caused the category dropdown to show
root account names instead of sub-account names.

## Fix
Change `effective_display_name` to `COALESCE(uc.user_custom_display_name, u.display_name, c.default_display_name)`
so the user account's own display name is used before the root's default name.

## No data loss
This only changes a computed column in a function return — no table data is modified.
*/

CREATE OR REPLACE FUNCTION public.get_profile_chart_of_accounts(p_profile_id uuid)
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
  bank_balance numeric,
  available_balance numeric,
  icon text,
  color text,
  base_accounting_type text,
  detail_type text,
  default_display_name text,
  entity_types text[],
  is_bridge boolean,
  is_register_account boolean,
  default_personal_budget_tag text,
  effective_display_name text,
  effective_budget_tag text,
  user_custom_display_name text,
  user_custom_budget_tag text,
  sub_account_order smallint,
  parent_id uuid,
  depth smallint,
  is_custom boolean,
  full_account_number text
)
LANGUAGE sql
SET search_path TO 'public'
AS $function$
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
  u.bank_balance,
  u.available_balance,
  u.icon,
  u.color,
  c.section AS base_accounting_type,
  c.sub_type AS detail_type,
  c.default_display_name,
  c.entity_types,
  c.is_bridge,
  COALESCE(u.is_register_account, c.is_register_account, false) AS is_register_account,
  NULL::text AS default_personal_budget_tag,
  COALESCE(uc.user_custom_display_name, u.display_name, c.default_display_name) AS effective_display_name,
  uc.user_custom_budget_tag AS effective_budget_tag,
  uc.user_custom_display_name,
  uc.user_custom_budget_tag,
  u.sub_account_order,
  u.parent_id,
  u.depth,
  u.is_custom,
  u.account_number::text AS full_account_number
FROM user_chart_of_accounts u
INNER JOIN chart_of_accounts c ON u.account_number = c.account_number
LEFT JOIN user_account_customizations uc ON uc.account_number = c.account_number
  AND uc.user_id = (SELECT user_id FROM profiles WHERE id = p_profile_id LIMIT 1)
WHERE u.profile_id = p_profile_id
ORDER BY u.account_number, u.sub_account_order;
$function$;
