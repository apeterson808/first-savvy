-- =============================================================
-- Fix: Re-seed all profiles with accounts as INACTIVE
-- =============================================================
-- Previous reseed migrations (20260828215506, 20260828215559,
-- 20260828215644) called activate_template_account() for ALL
-- templates, which marked every account as is_active = true.
-- This migration wipes all user_chart_of_accounts and re-seeds
-- using seed_chart_of_accounts(), which correctly sets accounts
-- to is_active = false (only bridge accounts and 3000/9999 are
-- active). After this, the accounts tab will be empty for all
-- profiles, matching the intended design.

-- Wipe all user accounts (clean slate for every profile)
-- session_replication_role bypasses FK triggers
SET session_replication_role = 'replica';
DELETE FROM user_chart_of_accounts;
SET session_replication_role = 'origin';

-- Re-seed each profile using the correct function
DO $$
DECLARE
  r_profile record;
  v_count int := 0;
BEGIN
  FOR r_profile IN
    SELECT id FROM profiles WHERE entity_type IS NOT NULL
  LOOP
    PERFORM seed_chart_of_accounts(r_profile.id);
    v_count := v_count + 1;
  END LOOP;
  RAISE NOTICE 'Re-seeded % profiles', v_count;
END;
$$;