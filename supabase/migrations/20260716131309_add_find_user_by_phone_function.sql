
-- Add function to find a user by phone number
-- Searches user_settings.phone, normalized by stripping non-digits
CREATE OR REPLACE FUNCTION public.find_user_by_phone(p_phone text)
RETURNS TABLE(user_id uuid, email text, display_name text, full_name text, phone text)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Not authenticated';
  END IF;

  RETURN QUERY
  SELECT
    au.id AS user_id,
    au.email::text,
    COALESCE(us.display_name, us.full_name, au.email)::text AS display_name,
    COALESCE(us.full_name, '')::text AS full_name,
    COALESCE(us.phone, '')::text AS phone
  FROM auth.users au
  LEFT JOIN user_settings us ON us.id = au.id
  WHERE us.phone IS NOT NULL
    AND regexp_replace(us.phone, '[^0-9]', '', 'g') = regexp_replace(p_phone, '[^0-9]', '', 'g')
  LIMIT 1;
END;
$function$;

GRANT EXECUTE ON FUNCTION public.find_user_by_phone(text) TO authenticated;
