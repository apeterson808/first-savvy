ALTER TABLE profiles
  DROP CONSTRAINT profiles_profile_type_check,
  ADD CONSTRAINT profiles_profile_type_check
  CHECK (profile_type = ANY (ARRAY['personal'::text, 'family'::text, 'household'::text, 'business'::text]));