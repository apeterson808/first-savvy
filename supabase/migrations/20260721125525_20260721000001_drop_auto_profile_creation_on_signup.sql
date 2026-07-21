-- Drop the signup trigger that auto-creates a personal profile, chart of
-- accounts, profile_memberships owner row, and profile_tabs row. Signup should
-- only create the user_profiles row (handled by create_user_profile_trigger).
DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;

-- Drop the now-unused function that performed the over-reaching provisioning.
DROP FUNCTION IF EXISTS public.handle_new_user_profile();
