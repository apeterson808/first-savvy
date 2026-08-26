/*
# Create Referral Tracking System

## Summary
Creates a secure referral tracking system. Each user gets a stable personal
referral code. When a new user signs up using a referral link, the relationship
is recorded permanently. Admins can see who referred whom and who a user has
referred. No rewards, payments, or subscription credits are added yet — the
schema is designed so future reward logic can be layered on without changes.

## New Tables
- `referral_codes`
  - `user_id` (uuid, PK, references auth.users ON DELETE CASCADE)
  - `referral_code` (text, NOT NULL, UNIQUE) — stable per-user code
  - `created_at` (timestamptz, DEFAULT now())
- `referrals`
  - `id` (uuid, PK)
  - `referrer_user_id` (uuid, NOT NULL, references auth.users ON DELETE CASCADE)
  - `referred_user_id` (uuid, NOT NULL, references auth.users ON DELETE CASCADE)
  - `referral_code` (text, NOT NULL) — the code on the link that was used
  - `status` (text, NOT NULL DEFAULT 'registered', CHECK: registered | active | churned)
  - `created_at` (timestamptz, DEFAULT now())
  - UNIQUE on `referred_user_id` — a user can only be referred once
  - UNIQUE on `(referrer_user_id, referred_user_id)` — no duplicate pairs
  - CHECK that referrer and referred are different users

## Security
- RLS enabled on both tables.
- referral_codes: owner can SELECT/INSERT only their own row.
- referrals: a user can SELECT only referrals where they are the referrer.
- All privileged mutations go through SECURITY DEFINER functions.

## Important Notes
1. Every existing auth.user gets a referral code backfilled.
2. A trigger on auth.users auto-creates a referral code for every new signup.
3. claim_referral(p_referral_code) records the relationship; rejects self-referrals,
   unknown codes, and already-referred users.
4. get_or_create_my_referral_code() returns the current user's code.
5. get_my_referrals() returns people the current user has referred.
6. Admin functions return referral info for any user.
*/

-- ============================================================
-- 1. referral_codes table
-- ============================================================
CREATE TABLE IF NOT EXISTS referral_codes (
  user_id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  referral_code text NOT NULL UNIQUE,
  created_at timestamptz DEFAULT now()
);

ALTER TABLE referral_codes ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "select_own_referral_code" ON referral_codes;
CREATE POLICY "select_own_referral_code"
  ON referral_codes FOR SELECT
  TO authenticated
  USING (user_id = auth.uid());

DROP POLICY IF EXISTS "insert_own_referral_code" ON referral_codes;
CREATE POLICY "insert_own_referral_code"
  ON referral_codes FOR INSERT
  TO authenticated
  WITH CHECK (user_id = auth.uid());

-- ============================================================
-- 2. referrals table
-- ============================================================
CREATE TABLE IF NOT EXISTS referrals (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  referrer_user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  referred_user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  referral_code text NOT NULL,
  status text NOT NULL DEFAULT 'registered'
    CHECK (status IN ('registered', 'active', 'churned')),
  created_at timestamptz DEFAULT now(),
  UNIQUE (referred_user_id),
  UNIQUE (referrer_user_id, referred_user_id),
  CHECK (referrer_user_id <> referred_user_id)
);

ALTER TABLE referrals ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "select_own_referrals_as_referrer" ON referrals;
CREATE POLICY "select_own_referrals_as_referrer"
  ON referrals FOR SELECT
  TO authenticated
  USING (referrer_user_id = auth.uid());

-- ============================================================
-- 3. Helper: generate a short unique referral code
-- Uses gen_random_uuid() (built-in) as the entropy source.
-- ============================================================
CREATE OR REPLACE FUNCTION public.generate_unique_referral_code()
RETURNS text
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  v_code text;
  v_attempts integer := 0;
BEGIN
  LOOP
    v_code := substr(replace(gen_random_uuid()::text, '-', ''), 1, 8);
    EXIT WHEN NOT EXISTS (SELECT 1 FROM referral_codes WHERE referral_code = v_code);
    v_attempts := v_attempts + 1;
    IF v_attempts > 50 THEN
      v_code := 'r' || substr(md5(random()::text), 1, 10);
      EXIT;
    END IF;
  END LOOP;
  RETURN v_code;
END;
$function$;

-- ============================================================
-- 4. Backfill referral codes for all existing users
-- ============================================================
DO $$
DECLARE
  u record;
  v_code text;
BEGIN
  FOR u IN SELECT id FROM auth.users WHERE id NOT IN (SELECT user_id FROM referral_codes) LOOP
    v_code := public.generate_unique_referral_code();
    INSERT INTO referral_codes (user_id, referral_code) VALUES (u.id, v_code);
  END LOOP;
END $$;

-- ============================================================
-- 5. Trigger: auto-create referral code on new auth.users insert
-- ============================================================
CREATE OR REPLACE FUNCTION public.handle_new_user_referral_code()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM referral_codes WHERE user_id = NEW.id) THEN
    INSERT INTO referral_codes (user_id, referral_code)
    VALUES (NEW.id, public.generate_unique_referral_code());
  END IF;
  RETURN NEW;
END;
$function$;

DROP TRIGGER IF EXISTS on_auth_user_created_referral_code ON auth.users;
CREATE TRIGGER on_auth_user_created_referral_code
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user_referral_code();

-- ============================================================
-- 6. Function: get or create the current user's referral code
-- ============================================================
CREATE OR REPLACE FUNCTION public.get_or_create_my_referral_code()
RETURNS text
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  v_code text;
BEGIN
  SELECT referral_code INTO v_code FROM referral_codes WHERE user_id = auth.uid();
  IF v_code IS NULL THEN
    v_code := public.generate_unique_referral_code();
    INSERT INTO referral_codes (user_id, referral_code) VALUES (auth.uid(), v_code);
  END IF;
  RETURN v_code;
END;
$function$;

GRANT EXECUTE ON FUNCTION public.get_or_create_my_referral_code() TO authenticated;

-- ============================================================
-- 7. Function: claim a referral (called after signup)
-- ============================================================
CREATE OR REPLACE FUNCTION public.claim_referral(p_referral_code text)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  v_referrer_id uuid;
  v_referred_id uuid;
BEGIN
  v_referred_id := auth.uid();
  IF v_referred_id IS NULL THEN
    RAISE EXCEPTION 'Must be signed in to claim a referral';
  END IF;

  SELECT user_id INTO v_referrer_id FROM referral_codes WHERE referral_code = p_referral_code;
  IF v_referrer_id IS NULL THEN
    RETURN false;
  END IF;

  IF v_referrer_id = v_referred_id THEN
    RETURN false;
  END IF;

  IF EXISTS (SELECT 1 FROM referrals WHERE referred_user_id = v_referred_id) THEN
    RETURN false;
  END IF;

  INSERT INTO referrals (referrer_user_id, referred_user_id, referral_code, status)
  VALUES (v_referrer_id, v_referred_id, p_referral_code, 'registered');

  RETURN true;
END;
$function$;

GRANT EXECUTE ON FUNCTION public.claim_referral(text) TO authenticated;

-- ============================================================
-- 8. Function: get the current user's referrals (people they referred)
-- ============================================================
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
    COALESCE(us.display_name, us.full_name, split_part(au.email, '@', 1)) as display_name,
    au.email,
    r.status,
    r.created_at
  FROM referrals r
  JOIN auth.users au ON au.id = r.referred_user_id
  LEFT JOIN user_settings us ON us.id = r.referred_user_id
  WHERE r.referrer_user_id = auth.uid()
  ORDER BY r.created_at DESC;
END;
$function$;

GRANT EXECUTE ON FUNCTION public.get_my_referrals() TO authenticated;

-- ============================================================
-- 9. Admin function: list referrals made BY a given user
-- ============================================================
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
    COALESCE(us.display_name, us.full_name, split_part(au.email, '@', 1)) as display_name,
    au.email,
    r.status,
    r.created_at
  FROM referrals r
  JOIN auth.users au ON au.id = r.referred_user_id
  LEFT JOIN user_settings us ON us.id = r.referred_user_id
  WHERE r.referrer_user_id = p_user_id
  ORDER BY r.created_at DESC;
END;
$function$;

GRANT EXECUTE ON FUNCTION public.admin_list_referrals_for_user(uuid) TO authenticated;

-- ============================================================
-- 10. Admin function: who referred a given user (referred_by)
-- ============================================================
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
    COALESCE(us.display_name, us.full_name, split_part(au.email, '@', 1)) as display_name,
    au.email,
    r.referral_code,
    r.created_at
  FROM referrals r
  JOIN auth.users au ON au.id = r.referrer_user_id
  LEFT JOIN user_settings us ON us.id = r.referrer_user_id
  WHERE r.referred_user_id = p_user_id
  LIMIT 1;
END;
$function$;

GRANT EXECUTE ON FUNCTION public.admin_get_referrer_for_user(uuid) TO authenticated;

-- ============================================================
-- 11. Admin function: overall referral stats
-- ============================================================
CREATE OR REPLACE FUNCTION public.admin_get_referral_stats()
RETURNS TABLE (
  total_referrals bigint,
  registered_count bigint,
  active_count bigint,
  churned_count bigint,
  unique_referrers bigint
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
    COUNT(*)::bigint as total_referrals,
    COUNT(*) FILTER (WHERE status = 'registered')::bigint as registered_count,
    COUNT(*) FILTER (WHERE status = 'active')::bigint as active_count,
    COUNT(*) FILTER (WHERE status = 'churned')::bigint as churned_count,
    COUNT(DISTINCT referrer_user_id)::bigint as unique_referrers
  FROM referrals;
END;
$function$;

GRANT EXECUTE ON FUNCTION public.admin_get_referral_stats() TO authenticated;
