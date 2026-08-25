/*
# Fix get_profile_chart_of_accounts to return bank_balance and available_balance

## Problem
The RPC function `get_profile_chart_of_accounts` returned `current_balance` (the Savvy/ledger balance)
but omitted `bank_balance` and `available_balance` from the `user_chart_of_accounts` table.
The AccountsTable component checks `account.bank_balance != null` and shows a dash (—)
when the field is missing, so the Bank Balance column appeared blank for every account.

## Changes
- Drop and recreate `get_profile_chart_of_accounts` with 2 additional output columns:
  `bank_balance numeric` and `available_balance numeric`.
- The SELECT now includes `u.bank_balance` and `u.available_balance`.

## Affected objects
- Function: `public.get_profile_chart_of_accounts(uuid)` — returns 2 additional columns.

## Security
- No RLS or policy changes. The function is SECURITY INVOKER and already scoped to the
  caller's profile via `p_profile_id`, so no new access is granted.
*/

DROP FUNCTION IF EXISTS public.get_profile_chart_of_accounts(uuid);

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
$function$;
