/*
# Make Referral Claims Atomic

## Summary
Updates the referral claim function so duplicate or concurrent claims cannot
create multiple referral relationships for one account. The database performs
the uniqueness check and insert as one operation.

## Modified Function
- `claim_referral(text)` now uses `INSERT ... ON CONFLICT DO NOTHING` and
  returns false when the account was already referred.

## Security
- The function remains SECURITY DEFINER with a fixed search path.
- Only authenticated users can execute it.
*/

CREATE OR REPLACE FUNCTION public.claim_referral(p_referral_code text)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  v_referrer_id uuid;
  v_referred_id uuid;
  v_claimed_id uuid;
BEGIN
  v_referred_id := auth.uid();
  IF v_referred_id IS NULL THEN
    RAISE EXCEPTION 'Must be signed in to claim a referral';
  END IF;

  SELECT user_id INTO v_referrer_id
  FROM referral_codes
  WHERE referral_code = p_referral_code;

  IF v_referrer_id IS NULL OR v_referrer_id = v_referred_id THEN
    RETURN false;
  END IF;

  INSERT INTO referrals (referrer_user_id, referred_user_id, referral_code, status)
  VALUES (v_referrer_id, v_referred_id, p_referral_code, 'registered')
  ON CONFLICT (referred_user_id) DO NOTHING
  RETURNING id INTO v_claimed_id;

  RETURN v_claimed_id IS NOT NULL;
END;
$function$;

REVOKE EXECUTE ON FUNCTION public.claim_referral(text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.claim_referral(text) TO authenticated;
