/*
# Lock Down Referral Functions

## Summary
Removes default public and anonymous execution privileges from the referral
functions. Referral data and administrative referral lookups are only available
to signed-in users, with admin functions performing their own admin checks.

## Modified Functions
- `generate_unique_referral_code()` — internal helper; no client execution.
- `handle_new_user_referral_code()` — trigger-only function; no client execution.
- `get_or_create_my_referral_code()` — authenticated users only.
- `claim_referral(text)` — authenticated users only.
- `get_my_referrals()` — authenticated users only.
- `admin_list_referrals_for_user(uuid)` — authenticated users only, with an
  internal administrator check.
- `admin_get_referrer_for_user(uuid)` — authenticated users only, with an
  internal administrator check.
- `admin_get_referral_stats()` — authenticated users only, with an internal
  administrator check.

## Security
- Revoke EXECUTE from `public` and `anon` for every referral function.
- Preserve authenticated execution only where the frontend needs it.
*/

REVOKE EXECUTE ON FUNCTION public.generate_unique_referral_code() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.handle_new_user_referral_code() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.get_or_create_my_referral_code() FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.claim_referral(text) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.get_my_referrals() FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.admin_list_referrals_for_user(uuid) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.admin_get_referrer_for_user(uuid) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.admin_get_referral_stats() FROM PUBLIC, anon;

GRANT EXECUTE ON FUNCTION public.get_or_create_my_referral_code() TO authenticated;
GRANT EXECUTE ON FUNCTION public.claim_referral(text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_my_referrals() TO authenticated;
GRANT EXECUTE ON FUNCTION public.admin_list_referrals_for_user(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.admin_get_referrer_for_user(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.admin_get_referral_stats() TO authenticated;
