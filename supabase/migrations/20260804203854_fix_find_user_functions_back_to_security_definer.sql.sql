-- find_user_by_email and find_user_by_phone must read auth.users,
-- which the authenticated role cannot SELECT. They were incorrectly
-- switched to SECURITY INVOKER in a prior migration, causing permission
-- errors when the frontend calls them. Switch them back to SECURITY DEFINER.

ALTER FUNCTION public.find_user_by_email(text) SECURITY DEFINER;
ALTER FUNCTION public.find_user_by_phone(text) SECURITY DEFINER;

-- Ensure EXECUTE is granted to authenticated (grants carry over, but be explicit)
GRANT EXECUTE ON FUNCTION public.find_user_by_email(text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.find_user_by_phone(text) TO authenticated;
