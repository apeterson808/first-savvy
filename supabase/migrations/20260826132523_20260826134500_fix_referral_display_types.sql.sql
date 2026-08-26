/*
# Fix Referral Display Functions

## Summary
Fixes the referral lookup functions so Supabase returns every field using the
exact text types declared by each function. Previously, email values from
`auth.users` were returned as `varchar`, while the functions declared them as
`text`. That caused the referral list request to fail before the referral link
could be displayed in the dialog.

## Modified Functions
- `get_my_referrals()` — explicitly casts display name and email values to text.
- `admin_list_referrals_for_user(uuid)` — explicitly casts display name and
  email values to text.
- `admin_get_referrer_for_user(uuid)` — explicitly casts display name and email
  values to text.

## Security
- All functions remain SECURITY DEFINER with a fixed public search path.
- Existing authenticated and administrator execution permissions are preserved.
- No tables, referral codes, or referral relationships are changed.

## Important Notes
1. Existing referral codes remain permanent and unchanged.
2. Existing referral relationships remain unchanged.
3. This only corrects the returned data type so the frontend can load both the
   referral link and referral history successfully.
*/

CREATE OR REPLACE FUNCTION public.get_my_referrals()
RETURNS TABLE (
  referred_user_id uuid,
  display_name text,
  email text,
  status text,
  created_at timestamptz
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
BEGIN
  RETURN QUERY
  SELECT
    r.referred_user_id,
    COALESCE(us.display_name, us.full_name, split_part(au.email, '@', 1))::text,
    au.email::text,
    r.status::text,
    r.created_at
  FROM referrals r
  JOIN auth.users au ON au.id = r.referred_user_id
  LEFT JOIN user_settings us ON us.id = r.referred_user_id
  WHERE r.referrer_user_id = auth.uid()
  ORDER BY r.created_at DESC;
END;
$function$;

CREATE OR REPLACE FUNCTION public.admin_list_referrals_for_user(p_user_id uuid)
RETURNS TABLE (
  referred_user_id uuid,
  display_name text,
  email text,
  status text,
  created_at timestamptz
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
BEGIN
  IF public.get_current_user_access_level() != 'admin' THEN
    RAISE EXCEPTION 'Access denied: admin only';
  END IF;

  RETURN QUERY
  SELECT
    r.referred_user_id,
    COALESCE(us.display_name, us.full_name, split_part(au.email, '@', 1))::text,
    au.email::text,
    r.status::text,
    r.created_at
  FROM referrals r
  JOIN auth.users au ON au.id = r.referred_user_id
  LEFT JOIN user_settings us ON us.id = r.referred_user_id
  WHERE r.referrer_user_id = p_user_id
  ORDER BY r.created_at DESC;
END;
$function$;

CREATE OR REPLACE FUNCTION public.admin_get_referrer_for_user(p_user_id uuid)
RETURNS TABLE (
  referrer_user_id uuid,
  display_name text,
  email text,
  referral_code text,
  created_at timestamptz
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
BEGIN
  IF public.get_current_user_access_level() != 'admin' THEN
    RAISE EXCEPTION 'Access denied: admin only';
  END IF;

  RETURN QUERY
  SELECT
    r.referrer_user_id,
    COALESCE(us.display_name, us.full_name, split_part(au.email, '@', 1))::text,
    au.email::text,
    r.referral_code::text,
    r.created_at
  FROM referrals r
  JOIN auth.users au ON au.id = r.referrer_user_id
  LEFT JOIN user_settings us ON us.id = r.referrer_user_id
  WHERE r.referred_user_id = p_user_id
  LIMIT 1;
END;
$function$;

GRANT EXECUTE ON FUNCTION public.get_my_referrals() TO authenticated;
GRANT EXECUTE ON FUNCTION public.admin_list_referrals_for_user(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.admin_get_referrer_for_user(uuid) TO authenticated;
