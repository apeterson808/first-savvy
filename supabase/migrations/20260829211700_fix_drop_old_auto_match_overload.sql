/*
# Drop old auto_match_transfers(uuid, integer) overload

## Problem
There are two overloads of auto_match_transfers:
- auto_match_transfers(uuid, numeric) — the new, fixed version
- auto_match_transfers(uuid, integer) — the old version that still
  requires type='transfer'

When called with an integer literal (e.g., 90), PostgreSQL resolves
to the integer overload, which is the old broken version.

## Fix
Drop the integer overload so only the numeric version remains.
*/

DROP FUNCTION IF EXISTS public.auto_match_transfers(uuid, integer);
