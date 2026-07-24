/*
# Revoke EXECUTE from authenticated on two additional internal functions

## Summary
`apply_transfer_match` and `create_reversal_entry` are not called from the frontend
but retained authenticated EXECUTE from before the cleanup. Revoke that access.
*/

REVOKE EXECUTE ON FUNCTION public.apply_transfer_match(uuid, uuid) FROM authenticated;
REVOKE EXECUTE ON FUNCTION public.create_reversal_entry(uuid, date, text) FROM authenticated;
