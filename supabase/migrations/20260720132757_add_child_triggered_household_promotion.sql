/*
# Add Child-Triggered Household Promotion Trigger

## Purpose
When a child is added to a profile (via child_profiles insert), automatically
promote the parent profile from 'personal' to 'household' type. This ensures
that any profile with children is always a household profile, regardless of
which code path created the child (frontend, edge function, etc.).

## What This Does
1. Creates a trigger function `promote_profile_to_household_on_child_add()`
   that runs AFTER INSERT on `child_profiles`.
2. The function updates the parent profile's `profile_type` from 'personal'
   to 'household' if it is currently 'personal'.
3. The function is idempotent: if the profile is already 'household', it does
   nothing (no error, no unnecessary update).
4. Creates the trigger `on_child_insert_promote_household` on `child_profiles`.

## Safety
- Only promotes 'personal' profiles; leaves 'business' and 'household' profiles
  untouched.
- Idempotent: safe to re-run.
- Uses AFTER INSERT so the child_profiles row is committed before the trigger
  runs.
*/

CREATE OR REPLACE FUNCTION public.promote_profile_to_household_on_child_add()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
BEGIN
  -- Only promote personal profiles to household; skip if already household or business
  UPDATE profiles
  SET profile_type = 'household'
  WHERE id = NEW.parent_profile_id
    AND profile_type = 'personal'
    AND is_deleted = false;

  RETURN NEW;
END;
$function$;

DROP TRIGGER IF EXISTS on_child_insert_promote_household ON child_profiles;
CREATE TRIGGER on_child_insert_promote_household
  AFTER INSERT ON child_profiles
  FOR EACH ROW
  EXECUTE FUNCTION public.promote_profile_to_household_on_child_add();
