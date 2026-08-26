/*
# Create Admin User Detail Function

## Summary
Adds a new SECURITY DEFINER function that returns comprehensive details
about a single user for the admin panel. This powers the "user detail"
view when an admin clicks on a user in the admin panel — showing the
information the user filled out during signup (name, DOB, phone, state
of residence, employment, income, filing status, home ownership), their
account metadata (email, access level, creation date, last sign-in,
profile type), and their referral code.

## New Functions
- `admin_get_user_detail(p_user_id uuid)` — returns a single row with:
  - Identity: id, email, first_name, last_name, display_name, date_of_birth, phone
  - Location: state_of_residence
  - Tax/Financial: filing_status, employment_type, income_range, home_ownership
  - Account: access_level, profile_type, created_at (account signup date),
    last_sign_in_at
  - Referral: referral_code

## Security
- SECURITY DEFINER with fixed `public` search_path.
- Admin-only: checks `get_current_user_access_level() = 'admin'`.
- Granted EXECUTE to `authenticated` role.

## Important Notes
1. No tables or columns are created or modified.
2. No existing data is changed.
3. The function is read-only — it only SELECTs from existing tables.
*/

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
  LEFT JOIN user_access ua ON ua.user_id = au.id
  LEFT JOIN referral_codes rc ON rc.user_id = au.id
  WHERE au.id = p_user_id;
END;
$function$;

GRANT EXECUTE ON FUNCTION public.admin_get_user_detail(uuid) TO authenticated;
