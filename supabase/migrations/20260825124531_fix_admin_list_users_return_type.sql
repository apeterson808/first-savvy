/*
# Fix admin_list_users return type mismatch

## Problem
The admin_list_users function declares email as return type text, but auth.users.email
is varchar(255). Postgres requires exact type matching between the function's declared
return columns and the actual query output, causing a 400 error:
"Returned type character varying(255) does not match expected type text"

## Fix
Cast u.email::text in the query so the return type matches the declared text type.
Also cast display_name and name fields to text for safety.
*/

CREATE OR REPLACE FUNCTION public.admin_list_users()
RETURNS TABLE (
  id uuid,
  email text,
  access_level text,
  last_sign_in_at timestamptz,
  created_at timestamptz,
  display_name text,
  first_name text,
  last_name text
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
    u.id,
    u.email::text,
    COALESCE(ual.access_level, 'free')::text,
    u.last_sign_in_at,
    u.created_at,
    COALESCE(us.display_name, us.full_name, split_part(u.email, '@', 1))::text,
    us.first_name::text,
    us.last_name::text
  FROM auth.users u
  LEFT JOIN user_access_levels ual ON ual.user_id = u.id
  LEFT JOIN user_settings us ON us.id = u.id
  ORDER BY u.created_at DESC;
END;
$function$;
