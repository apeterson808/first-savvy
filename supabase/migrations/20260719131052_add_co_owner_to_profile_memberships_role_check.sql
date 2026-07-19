ALTER TABLE profile_memberships
  DROP CONSTRAINT profile_memberships_role_check,
  ADD CONSTRAINT profile_memberships_role_check
  CHECK (role = ANY (ARRAY['owner'::text, 'admin'::text, 'co_owner'::text, 'member'::text, 'viewer'::text]));