-- Drop dead functions that were created but never dropped, and are not referenced from the frontend.
-- These are remnants of old systems that were rebuilt or removed.

-- 1. Budget parent-child validation helpers (validation was removed in 20260220123819, but these 4 helpers were never dropped)
DROP FUNCTION IF EXISTS public.calculate_total_child_budget_allocations(UUID) CASCADE;
DROP FUNCTION IF EXISTS public.calculate_parent_and_children_spending(UUID) CASCADE;
DROP FUNCTION IF EXISTS public.get_parent_budget(UUID) CASCADE;
DROP FUNCTION IF EXISTS public.validate_child_budget_allocation(UUID, UUID, NUMERIC, TEXT) CASCADE;

-- 2. Old unified matching system functions (auto_detect_matches_unified was dropped in 20260227155005, but these two were never dropped)
DROP FUNCTION IF EXISTS public.reject_match_unified(UUID) CASCADE;
DROP FUNCTION IF EXISTS public.link_match_unified(UUID) CASCADE;

-- 3. Old transfer matching system (find_opposite_amount_matches was superseded by find_transfer_matches in 20260305053331)
DROP FUNCTION IF EXISTS public.find_opposite_amount_matches(UUID, UUID) CASCADE;
DROP FUNCTION IF EXISTS public.validate_transfer_pairing() CASCADE;
DROP TRIGGER IF EXISTS trg_validate_transfer_pairing ON public.transactions;
DROP FUNCTION IF EXISTS public.validate_transfer_pairing_trigger() CASCADE;

-- 4. Old household join function (replaced by household_invitations flow)
DROP FUNCTION IF EXISTS public.join_household(UUID, TEXT) CASCADE;

-- 5. Old profile invitation system (replaced by household_invitations)
-- These functions and tables are from the old profile_invitations/profile_shares system
-- that has been fully replaced by household_invitations + profile_memberships.
DROP FUNCTION IF EXISTS public.accept_invitation(TEXT, UUID) CASCADE;
DROP FUNCTION IF EXISTS public.expire_old_invitations() CASCADE;
DROP FUNCTION IF EXISTS public.check_adult_limit(UUID) CASCADE;

-- Drop the old tables (no longer referenced from frontend after cleanup)
DROP TABLE IF EXISTS public.profile_invitations CASCADE;
DROP TABLE IF EXISTS public.profile_shares CASCADE;

-- 6. Old auto_accept_pending_invitations (dropped in 20260718124600 but verify)
DROP FUNCTION IF EXISTS public.auto_accept_pending_invitations(UUID) CASCADE;
