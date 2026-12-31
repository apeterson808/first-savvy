/*
# Migration C — child sign-in and PIN management functions

1. Summary
- Moves all child PIN checking and PIN setting into the database, server-side.
- PINs are checked with pgcrypt's salted hash. Wrong attempts are counted and
  the account locks at 5 failures. Every attempt is written to child_login_audit_log
  inside the same transaction, so the count and audit trail cannot be skipped.
- No function trusts a client-supplied hash, stores a plain-text PIN, or accepts
  a platform-admin bypass. Parent-side functions require the caller to be the
  household's owner, co_owner, or a membership with role 'admin'.

2. New functions (all SECURITY DEFINER, search_path pinned to public, extensions)
- `child_login_lookup(p_username text)` — finds a child by username for the
  sign-in server. Returns id, user_id, display_name, login_enabled,
  account_locked, pin_hash. Callable only by service_role (edge functions).
- `verify_child_login(p_username text, p_pin text)` — full child sign-in check.
  Returns jsonb {valid, locked, message, child_profile_id, user_id, display_name}.
  Never raises on a wrong PIN, so the attempt count and audit row always commit.
  Callable only by service_role (the child-sign-in edge function).
- `set_child_pin(p_child_profile_id uuid, p_pin text)` — sets a 4-digit PIN.
  Hashes with extensions.crypt/extensions.gen_salt('bf'), clears pin_plaintext,
  resets failed_login_attempts and account_locked. Returns the updated row.
  Caller must be the household owner, co_owner, or role 'admin'. Callable only
  by authenticated.
- `unlock_child_login(p_child_profile_id uuid)` — clears the lock and attempt
  count. Same caller rule. Callable only by authenticated.
- `verify_child_pin_for_parent(p_child_profile_id uuid, p_pin text)` — PIN check
  used by the parent "view as child" flow. Counts and locks like sign-in.
  Returns jsonb {valid, locked, message, attempts_remaining}. Callable only by
  authenticated.

3. Security
- EXECUTE revoked from PUBLIC and anon on all five functions.
- `child_login_lookup` and `verify_child_login`: granted to service_role only.
- `set_child_pin`, `unlock_child_login`, `verify_child_pin_for_parent`:
  granted to authenticated only.
- No table data is changed by this migration; it only adds functions.
*/

CREATE OR REPLACE FUNCTION public.child_login_lookup(p_username text)
RETURNS TABLE (
  id uuid,
  user_id uuid,
  display_name text,
  login_enabled boolean,
  account_locked boolean,
  pin_hash text
)
LANGUAGE sql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
  SELECT cp.id, cp.user_id, cp.display_name, cp.login_enabled, cp.account_locked, cp.pin_hash
  FROM public.child_profiles cp
  WHERE cp.username = lower(p_username)
    AND cp.is_active IS TRUE
  LIMIT 1;
$$;

CREATE OR REPLACE FUNCTION public.verify_child_login(p_username text, p_pin text)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_child public.child_profiles%ROWTYPE;
  v_new_attempts integer;
  v_locked boolean;
BEGIN
  IF p_username IS NULL OR p_pin IS NULL OR length(p_pin) <> 4 THEN
    RETURN jsonb_build_object('valid', false, 'locked', false, 'message', 'Invalid username or PIN');
  END IF;

  SELECT * INTO v_child
  FROM public.child_profiles cp
  WHERE cp.username = lower(p_username)
    AND cp.is_active IS TRUE
  LIMIT 1;

  IF NOT FOUND THEN
    RETURN jsonb_build_object('valid', false, 'locked', false, 'message', 'Invalid username or PIN');
  END IF;

  IF v_child.account_locked IS TRUE THEN
    INSERT INTO public.child_login_audit_log (child_profile_id, success, failure_reason)
    VALUES (v_child.id, false, 'Sign-in attempt on locked account');
    RETURN jsonb_build_object(
      'valid', false,
      'locked', true,
      'message', 'Account is locked. Please ask your parent to unlock it.'
    );
  END IF;

  IF v_child.login_enabled IS NOT TRUE OR v_child.pin_hash IS NULL OR v_child.user_id IS NULL THEN
    INSERT INTO public.child_login_audit_log (child_profile_id, success, failure_reason)
    VALUES (v_child.id, false, 'Sign-in attempt before account is set up');
    RETURN jsonb_build_object(
      'valid', false,
      'locked', false,
      'message', 'This account has not been set up yet. Please contact your parent.'
    );
  END IF;

  IF extensions.crypt(p_pin, v_child.pin_hash) = v_child.pin_hash THEN
    UPDATE public.child_profiles
    SET failed_login_attempts = 0,
        account_locked = false,
        last_login_at = now(),
        updated_at = now()
    WHERE id = v_child.id;

    INSERT INTO public.child_login_audit_log (child_profile_id, success)
    VALUES (v_child.id, true);

    RETURN jsonb_build_object(
      'valid', true,
      'locked', false,
      'message', 'Signed in',
      'child_profile_id', v_child.id,
      'user_id', v_child.user_id,
      'display_name', coalesce(v_child.display_name, v_child.child_name)
    );
  END IF;

  v_new_attempts := coalesce(v_child.failed_login_attempts, 0) + 1;
  v_locked := v_new_attempts >= 5;

  UPDATE public.child_profiles
  SET failed_login_attempts = v_new_attempts,
      account_locked = v_locked,
      updated_at = now()
  WHERE id = v_child.id;

  INSERT INTO public.child_login_audit_log (child_profile_id, success, failure_reason)
  VALUES (v_child.id, false, 'Invalid PIN (attempt ' || v_new_attempts || ')');

  IF v_locked THEN
    RETURN jsonb_build_object(
      'valid', false,
      'locked', true,
      'message', 'Too many attempts. Account is locked. Please ask your parent to unlock it.'
    );
  END IF;

  RETURN jsonb_build_object(
    'valid', false,
    'locked', false,
    'message', 'Incorrect PIN. ' || (5 - v_new_attempts) || ' attempt' ||
      (CASE WHEN 5 - v_new_attempts = 1 THEN '' ELSE 's' END) || ' remaining.'
  );
END;
$$;

CREATE OR REPLACE FUNCTION public.set_child_pin(p_child_profile_id uuid, p_pin text)
RETURNS public.child_profiles
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_child public.child_profiles%ROWTYPE;
  v_updated public.child_profiles%ROWTYPE;
BEGIN
  IF p_pin IS NULL OR length(p_pin) <> 4 OR p_pin !~ '^[0-9]{4}$' THEN
    RAISE EXCEPTION 'PIN must be exactly 4 digits';
  END IF;

  SELECT * INTO v_child
  FROM public.child_profiles cp
  WHERE cp.id = p_child_profile_id
  LIMIT 1;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Child profile not found';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM public.profile_memberships pm
    WHERE pm.profile_id IN (v_child.parent_profile_id, v_child.owned_by_profile_id)
      AND pm.user_id = auth.uid()
      AND pm.role IN ('owner', 'co_owner', 'admin')
  ) THEN
    RAISE EXCEPTION 'Not authorized to set this PIN';
  END IF;

  UPDATE public.child_profiles
  SET pin_hash = extensions.crypt(p_pin, extensions.gen_salt('bf')),
      pin_plaintext = NULL,
      pin_last_changed = now(),
      failed_login_attempts = 0,
      account_locked = false,
      updated_at = now()
  WHERE id = p_child_profile_id
  RETURNING * INTO v_updated;

  RETURN v_updated;
END;
$$;

CREATE OR REPLACE FUNCTION public.unlock_child_login(p_child_profile_id uuid)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_child public.child_profiles%ROWTYPE;
BEGIN
  SELECT * INTO v_child
  FROM public.child_profiles cp
  WHERE cp.id = p_child_profile_id
  LIMIT 1;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Child profile not found';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM public.profile_memberships pm
    WHERE pm.profile_id IN (v_child.parent_profile_id, v_child.owned_by_profile_id)
      AND pm.user_id = auth.uid()
      AND pm.role IN ('owner', 'co_owner', 'admin')
  ) THEN
    RAISE EXCEPTION 'Not authorized to unlock this account';
  END IF;

  UPDATE public.child_profiles
  SET account_locked = false,
      failed_login_attempts = 0,
      updated_at = now()
  WHERE id = p_child_profile_id;

  RETURN true;
END;
$$;

CREATE OR REPLACE FUNCTION public.verify_child_pin_for_parent(p_child_profile_id uuid, p_pin text)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_child public.child_profiles%ROWTYPE;
  v_new_attempts integer;
  v_locked boolean;
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM public.profile_memberships pm
    WHERE pm.profile_id = (
      SELECT cp.parent_profile_id FROM public.child_profiles cp WHERE cp.id = p_child_profile_id
    )
      AND pm.user_id = auth.uid()
      AND pm.role IN ('owner', 'co_owner', 'admin')
  ) THEN
    RAISE EXCEPTION 'Not authorized';
  END IF;

  SELECT * INTO v_child
  FROM public.child_profiles cp
  WHERE cp.id = p_child_profile_id
    AND cp.is_active IS TRUE
  LIMIT 1;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Child profile not found';
  END IF;

  IF v_child.account_locked IS TRUE THEN
    RETURN jsonb_build_object(
      'valid', false,
      'locked', true,
      'attempts_remaining', 0,
      'message', 'Account is locked. Please unlock it from Settings.'
    );
  END IF;

  IF v_child.login_enabled IS NOT TRUE OR v_child.pin_hash IS NULL THEN
    RETURN jsonb_build_object(
      'valid', false,
      'locked', false,
      'attempts_remaining', 5,
      'message', 'No PIN has been set for this account yet.'
    );
  END IF;

  IF extensions.crypt(p_pin, v_child.pin_hash) = v_child.pin_hash THEN
    UPDATE public.child_profiles
    SET failed_login_attempts = 0,
        account_locked = false,
        last_login_at = now(),
        updated_at = now()
    WHERE id = v_child.id;

    INSERT INTO public.child_login_audit_log (child_profile_id, success)
    VALUES (v_child.id, true);

    RETURN jsonb_build_object('valid', true, 'locked', false, 'attempts_remaining', 5, 'message', 'Verified');
  END IF;

  v_new_attempts := coalesce(v_child.failed_login_attempts, 0) + 1;
  v_locked := v_new_attempts >= 5;

  UPDATE public.child_profiles
  SET failed_login_attempts = v_new_attempts,
      account_locked = v_locked,
      updated_at = now()
  WHERE id = v_child.id;

  INSERT INTO public.child_login_audit_log (child_profile_id, success, failure_reason)
  VALUES (v_child.id, false, 'Invalid PIN (parent check, attempt ' || v_new_attempts || ')');

  IF v_locked THEN
    RETURN jsonb_build_object(
      'valid', false,
      'locked', true,
      'attempts_remaining', 0,
      'message', 'Account is now locked. Please unlock it from Settings.'
    );
  END IF;

  RETURN jsonb_build_object(
    'valid', false,
    'locked', false,
    'attempts_remaining', 5 - v_new_attempts,
    'message', 'Incorrect PIN. ' || (5 - v_new_attempts) || ' attempt' ||
      (CASE WHEN 5 - v_new_attempts = 1 THEN '' ELSE 's' END) || ' remaining.'
  );
END;
$$;

REVOKE EXECUTE ON FUNCTION public.child_login_lookup(text) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.verify_child_login(text, text) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.set_child_pin(uuid, text) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.unlock_child_login(uuid) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.verify_child_pin_for_parent(uuid, text) FROM PUBLIC, anon;

GRANT EXECUTE ON FUNCTION public.child_login_lookup(text) TO service_role;
GRANT EXECUTE ON FUNCTION public.verify_child_login(text, text) TO service_role;
GRANT EXECUTE ON FUNCTION public.set_child_pin(uuid, text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.unlock_child_login(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.verify_child_pin_for_parent(uuid, text) TO authenticated;
