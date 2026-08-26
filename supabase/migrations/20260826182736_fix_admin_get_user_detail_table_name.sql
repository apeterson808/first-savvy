-- Fix: admin_get_user_detail referenced non-existent table "user_access"
-- The actual table is "user_access_levels". This caused the function to
-- throw a 42P01 error every time an admin clicked on a user.

CREATE OR REPLACE FUNCTION public.admin_get_user_detail(p_user_id uuid)
RETURNS TABLE (
  id uuid,
  email text,
  first_name text,
  last_name text,
  display_name text,
  date_of_birth date,
  phone text,
  state_of_residence text,
  filing_status text,
  employment_type text,
  income_range text,
  home_ownership text,
  access_level text,
  profile_type text,
  referral_code text,
  created_at timestamptz,
  last_sign_in_at timestamptz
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
    au.id,
    au.email::text,
    COALESCE(us.first_name, '')::text,
    COALESCE(us.last_name, '')::text,
    COALESCE(us.display_name, us.full_name, '')::text,
    us.date_of_birth,
    COALESCE(us.phone, '')::text,
    COALESCE(us.state_of_residence, '')::text,
    COALESCE(us.filing_status, '')::text,
    COALESCE(us.employment_type, '')::text,
    COALESCE(us.income_range, '')::text,
    COALESCE(us.home_ownership, '')::text,
    COALESCE(ua.access_level, 'free')::text,
    COALESCE(us.profile_type, '')::text,
    COALESCE(rc.code, '')::text,
    au.created_at,
    au.last_sign_in_at
  FROM auth.users au
  LEFT JOIN user_settings us ON us.id = au.id
  LEFT JOIN user_access_levels ua ON ua.user_id = au.id
  LEFT JOIN referral_codes rc ON rc.user_id = au.id
  WHERE au.id = p_user_id;
END;
$function$;

GRANT EXECUTE ON FUNCTION public.admin_get_user_detail(uuid) TO authenticated;
