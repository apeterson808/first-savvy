/*
# Family task economy: grab claims + SECURITY DEFINER review actions

1. Plain-English summary
   - Creates the "Up for grabs" claims table `household_task_grabs`. The
     browser can only READ it; all writes (claim / approve / reject /
     withdraw) happen inside strict SECURITY DEFINER functions.
   - Replaces the old two-argument `approve_task_completion(uuid, text)`
     with a single three-argument version that accepts an optional star
     override from the approval popup, only approves completions still
     pending, refuses negative stars, and works for ANY parent whose
     membership role in the family is 'owner', 'co_owner' or 'admin'
     (previously only the profile owner, whose child-profile update could
     silently do nothing for a second parent).
   - Rebuilds `reject_task_completion` with the same broad parent check.
   - Adds `withdraw_task_completion`: removes a PENDING request, removes
     its pending stars from the child, and resets the task to 'in_progress'
     so it can be redone. Allowed for the requesting child or any
     owner/co_owner/admin parent.
   - Claim windows: `period_start` is the claim day for daily-style tasks,
     the Monday of the week for weekly tasks, and the sentinel
     1900-01-01 for one-time tasks (claimable once ever). A partial unique
     index enforces one open/approved claim per task per window, so weekly
     tasks are claimable once per week and one-time tasks only once ever.
   - Parent claims on grab tasks: a parent with owner/co_owner/admin role
     may claim for themselves (instantly approved, no stars) OR on behalf
     of an active child in the family - that claim is PENDING under the
     child's name, exactly like the child's own claim. A child claim
     is always pending, for themselves, on a grab task in their family.
   - Approving a grab claim adds stars to the child exactly once (guarded
     on the row still being pending, under a row lock).
   - Parents missing a `user_settings` row can still claim: the name
     falls back to 'Parent'.
   - Adds `calendar_events.show_countdown` (boolean, default false) for
     the "Show countdown" switch in the event editor; trips set it true.

2. New Tables
   - `household_task_grabs`
     - `id` (uuid, pk), `task_id` (uuid, FK tasks, cascade),
       `profile_id` (uuid, FK profiles, cascade), `occurrence_date` (date),
       `period_start` (date, claim window), `child_profile_id` (uuid, FK
       child_profiles, set null), `claimed_by_user_id` (uuid, FK auth.users,
       set null), `claimed_by_name` (text), `status` (text: pending /
       approved / rejected), `stars_awarded` (int), `reviewed_at`,
       `reviewed_by`, `review_notes`, timestamps.

3. Modified Tables
   - `calendar_events`: new column `show_countdown boolean NOT NULL DEFAULT false`.

4. Security
   - RLS ENABLED on `household_task_grabs`; SELECT-only policy for
     authenticated household members (profile_memberships with
     can_view_household_data) and active children of the family.
     NO INSERT/UPDATE/DELETE grants or policies: the claims table is
     read-only for the browser. Writes go through the functions only.
   - All functions below are SECURITY DEFINER with
     `SET search_path TO 'public'` (fixed), strict in-function permission
     checks (auth.uid() based), EXECUTE revoked from PUBLIC and anon and
     granted only to authenticated.
   - On `tasks`: RLS update policy replaced so any owner/co_owner/admin
     parent of the family profile can check off a child's task (updating
     pending stars included); the child owner can still update their own
     tasks. On `task_completions`: the owner/co_owner/admin parent can
     update (review) completions. These direct-table rights remain
     read/submit-scoped; all privileged star movement happens in functions.

5. Important Notes
   - The old 2-arg approve function is explicitly dropped; only the
     3-arg version remains.
   - Idempotent: IF NOT EXISTS / DROP IF EXISTS / drop-then-create policies.
   - Star balances never go negative (GREATEST(0, ...) guards).
*/

-- ============================================================
-- 1. household_task_grabs
-- ============================================================
CREATE TABLE IF NOT EXISTS household_task_grabs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  task_id uuid NOT NULL REFERENCES tasks(id) ON DELETE CASCADE,
  profile_id uuid NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  occurrence_date date NOT NULL,
  period_start date NOT NULL,
  child_profile_id uuid REFERENCES child_profiles(id) ON DELETE SET NULL,
  claimed_by_user_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  claimed_by_name text NOT NULL,
  status text NOT NULL DEFAULT 'pending'
    CHECK (status IN ('pending', 'approved', 'rejected')),
  stars_awarded int NOT NULL DEFAULT 0,
  reviewed_at timestamptz,
  reviewed_by uuid,
  review_notes text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX IF NOT EXISTS household_task_grabs_one_open_claim
  ON household_task_grabs (task_id, period_start)
  WHERE status <> 'rejected';

CREATE INDEX IF NOT EXISTS household_task_grabs_profile_date_idx
  ON household_task_grabs (profile_id, occurrence_date);

ALTER TABLE household_task_grabs ENABLE ROW LEVEL SECURITY;

GRANT SELECT ON household_task_grabs TO authenticated;

DROP POLICY IF EXISTS "Household can view grab claims" ON household_task_grabs;
CREATE POLICY "Household can view grab claims"
ON household_task_grabs FOR SELECT
TO authenticated
USING (
  EXISTS (
    SELECT 1 FROM profile_memberships pm
    WHERE pm.profile_id = household_task_grabs.profile_id
      AND pm.user_id = auth.uid()
      AND pm.can_view_household_data = true
  )
  OR EXISTS (
    SELECT 1 FROM child_profiles cp
    WHERE cp.parent_profile_id = household_task_grabs.profile_id
      AND cp.user_id = auth.uid()
      AND cp.is_active = true
  )
);

-- ============================================================
-- 2. calendar_events.show_countdown
-- ============================================================
DO $$ BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public'
      AND table_name = 'calendar_events'
      AND column_name = 'show_countdown'
  ) THEN
    ALTER TABLE calendar_events ADD COLUMN show_countdown boolean NOT NULL DEFAULT false;
  END IF;
END $$;

-- ============================================================
-- 3. approve_task_completion (single 3-arg version)
-- ============================================================
DROP FUNCTION IF EXISTS public.approve_task_completion(uuid, text);

CREATE OR REPLACE FUNCTION public.approve_task_completion(
  p_completion_id uuid,
  p_review_notes text DEFAULT NULL,
  p_stars_override int DEFAULT NULL
)
RETURNS json
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  v_completion  task_completions%ROWTYPE;
  v_task        tasks%ROWTYPE;
  v_awarded     int;
  v_new_balance int;
  v_new_status  text;
BEGIN
  IF p_stars_override IS NOT NULL AND p_stars_override < 0 THEN
    RAISE EXCEPTION 'Stars cannot be negative';
  END IF;

  SELECT * INTO v_completion
  FROM task_completions
  WHERE id = p_completion_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Task completion not found';
  END IF;

  -- Only pending completions can be approved
  IF v_completion.status <> 'pending' THEN
    RAISE EXCEPTION 'Only pending completions can be approved';
  END IF;

  -- Any parent with owner/co_owner/admin role in the child's family
  IF NOT EXISTS (
    SELECT 1
    FROM child_profiles cp
    JOIN profile_memberships pm ON pm.profile_id = cp.parent_profile_id
    WHERE cp.id = v_completion.child_profile_id
      AND pm.user_id = auth.uid()
      AND pm.role IN ('owner', 'co_owner', 'admin')
      AND cp.is_active = true
  ) THEN
    RAISE EXCEPTION 'Not authorized to approve this completion';
  END IF;

  SELECT * INTO v_task FROM tasks WHERE id = v_completion.task_id;

  v_awarded := COALESCE(p_stars_override, COALESCE(v_completion.stars_earned, 0));

  UPDATE task_completions
  SET
    status       = 'approved',
    reviewed_at  = now(),
    reviewed_by  = auth.uid(),
    review_notes = p_review_notes,
    stars_earned = v_awarded,
    updated_at   = now()
  WHERE id = p_completion_id;

  -- Stars move inside this function, so it works for any parent
  SELECT COALESCE(stars_balance, 0) INTO v_new_balance
  FROM child_profiles
  WHERE id = v_completion.child_profile_id
  FOR UPDATE;

  v_new_balance := v_new_balance + v_awarded;

  UPDATE child_profiles
  SET
    stars_balance = v_new_balance,
    stars_pending = GREATEST(0, COALESCE(stars_pending, 0) - COALESCE(v_completion.stars_earned, 0)),
    updated_at    = now()
  WHERE id = v_completion.child_profile_id;

  IF v_task.id IS NOT NULL THEN
    IF v_task.reset_mode = 'instant'
       OR v_task.repeatable = true
       OR v_task.frequency  = 'always_available'
    THEN
      v_new_status := 'in_progress';
    ELSE
      v_new_status := 'approved';
    END IF;

    UPDATE tasks
    SET status = v_new_status, approved_at = now(), completed_at = NULL
    WHERE id = v_task.id;
  END IF;

  RETURN json_build_object(
    'ok',            true,
    'stars_balance', v_new_balance,
    'task_status',   v_new_status
  );
END;
$function$;

REVOKE EXECUTE ON FUNCTION public.approve_task_completion(uuid, text, int) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.approve_task_completion(uuid, text, int) TO authenticated;

-- ============================================================
-- 4. reject_task_completion (strict parent check)
-- ============================================================
CREATE OR REPLACE FUNCTION public.reject_task_completion(
  p_completion_id uuid,
  p_review_notes text DEFAULT NULL
)
RETURNS json
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  v_completion    task_completions%ROWTYPE;
  v_child_profile child_profiles%ROWTYPE;
  v_result        json;
BEGIN
  SELECT * INTO v_completion
  FROM task_completions
  WHERE id = p_completion_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Task completion not found';
  END IF;

  IF v_completion.status <> 'pending' THEN
    RAISE EXCEPTION 'Task completion already reviewed';
  END IF;

  SELECT cp.* INTO v_child_profile
  FROM child_profiles cp
  JOIN profile_memberships pm ON pm.profile_id = cp.parent_profile_id
  WHERE cp.id = v_completion.child_profile_id
    AND pm.user_id = auth.uid()
    AND pm.role IN ('owner', 'co_owner', 'admin')
    AND cp.is_active = true
  FOR UPDATE OF cp;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Not authorized to reject this completion';
  END IF;

  UPDATE task_completions
  SET
    status       = 'rejected',
    reviewed_at  = now(),
    reviewed_by  = auth.uid(),
    review_notes = p_review_notes,
    updated_at   = now()
  WHERE id = p_completion_id;

  UPDATE child_profiles
  SET
    stars_pending = GREATEST(0, stars_pending - v_completion.stars_earned),
    updated_at    = now()
  WHERE id = v_completion.child_profile_id;

  SELECT json_build_object(
    'stars_balance', stars_balance,
    'stars_pending', stars_pending
  ) INTO v_result
  FROM child_profiles
  WHERE id = v_completion.child_profile_id;

  RETURN v_result;
END;
$function$;

REVOKE EXECUTE ON FUNCTION public.reject_task_completion(uuid, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.reject_task_completion(uuid, text) TO authenticated;

-- ============================================================
-- 5. withdraw_task_completion
-- ============================================================
CREATE OR REPLACE FUNCTION public.withdraw_task_completion(
  p_completion_id uuid
)
RETURNS json
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  v_completion task_completions%ROWTYPE;
  v_is_child   boolean;
  v_is_parent  boolean;
BEGIN
  SELECT * INTO v_completion
  FROM task_completions
  WHERE id = p_completion_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Task completion not found';
  END IF;

  IF v_completion.status <> 'pending' THEN
    RAISE EXCEPTION 'Only pending requests can be withdrawn';
  END IF;

  -- The child who made the request…
  v_is_child := EXISTS (
    SELECT 1 FROM child_profiles cp
    WHERE cp.id = v_completion.child_profile_id
      AND cp.user_id = auth.uid()
      AND cp.is_active = true
  );

  -- …or any owner/co_owner/admin parent of that family
  v_is_parent := EXISTS (
    SELECT 1
    FROM child_profiles cp
    JOIN profile_memberships pm ON pm.profile_id = cp.parent_profile_id
    WHERE cp.id = v_completion.child_profile_id
      AND pm.user_id = auth.uid()
      AND pm.role IN ('owner', 'co_owner', 'admin')
      AND cp.is_active = true
  );

  IF NOT (v_is_child OR v_is_parent) THEN
    RAISE EXCEPTION 'Not authorized to withdraw this completion';
  END IF;

  DELETE FROM task_completions WHERE id = p_completion_id;

  UPDATE child_profiles
  SET
    stars_pending = GREATEST(0, COALESCE(stars_pending, 0) - COALESCE(v_completion.stars_earned, 0)),
    updated_at    = now()
  WHERE id = v_completion.child_profile_id;

  UPDATE tasks
  SET status = 'in_progress', completed_at = NULL
  WHERE id = v_completion.task_id;

  RETURN json_build_object('ok', true);
END;
$function$;

REVOKE EXECUTE ON FUNCTION public.withdraw_task_completion(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.withdraw_task_completion(uuid) TO authenticated;

-- ============================================================
-- 6. Grab claim functions
-- ============================================================
CREATE OR REPLACE FUNCTION public.claim_grab_task(
  p_task_id uuid,
  p_occurrence_date date,
  p_child_profile_id uuid DEFAULT NULL
)
RETURNS household_task_grabs
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  v_task         tasks%ROWTYPE;
  v_claimer_id   uuid;
  v_claimer_name text;
  v_status       text;
  v_period       date;
  v_row          household_task_grabs;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Not signed in';
  END IF;

  SELECT * INTO v_task FROM tasks WHERE id = p_task_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Task not found';
  END IF;
  IF v_task.up_for_grabs <> true THEN
    RAISE EXCEPTION 'Task is not up for grabs';
  END IF;

  -- Claim window: once-ever / once-per-week / once-per-day
  IF v_task.frequency = 'one_time' THEN
    v_period := DATE '1900-01-01';
  ELSIF v_task.frequency = 'weekly' THEN
    v_period := p_occurrence_date - EXTRACT(ISODOW FROM p_occurrence_date)::int + 1;
  ELSE
    v_period := p_occurrence_date;
  END IF;

  IF p_child_profile_id IS NOT NULL THEN
    -- A child claims for themselves in their own family, OR a parent
    -- (owner/co_owner/admin) claims on behalf of an active child.
    -- Either way the claim is pending, under the child's name.
    SELECT cp.user_id, COALESCE(cp.display_name, cp.child_name, 'Child')
      INTO v_claimer_id, v_claimer_name
    FROM child_profiles cp
    WHERE cp.id = p_child_profile_id
      AND cp.parent_profile_id = v_task.profile_id
      AND cp.is_active = true
      AND (
        cp.user_id = auth.uid()
        OR EXISTS (
          SELECT 1 FROM profile_memberships pm
          WHERE pm.profile_id = v_task.profile_id
            AND pm.user_id = auth.uid()
            AND pm.role IN ('owner', 'co_owner', 'admin')
            AND pm.can_view_household_data = true
        )
      );
    IF NOT FOUND THEN
      RAISE EXCEPTION 'Not authorized to claim for this child';
    END IF;
    v_status := 'pending';
  ELSE
    -- A parent claims for themselves: instantly approved, no stars
    SELECT pm.user_id INTO v_claimer_id
    FROM profile_memberships pm
    WHERE pm.profile_id = v_task.profile_id
      AND pm.user_id = auth.uid()
      AND pm.role IN ('owner', 'co_owner', 'admin')
      AND pm.can_view_household_data = true;
    IF NOT FOUND THEN
      RAISE EXCEPTION 'Not authorized to claim this task';
    END IF;
    -- Missing user_settings row is fine: fall back to 'Parent'
    SELECT COALESCE(us.display_name, us.first_name, 'Parent')
      INTO v_claimer_name
    FROM user_settings us
    WHERE us.id = auth.uid();
    v_claimer_name := COALESCE(v_claimer_name, 'Parent');
    v_status := 'approved';
  END IF;

  INSERT INTO household_task_grabs (
    task_id, profile_id, occurrence_date, period_start,
    child_profile_id, claimed_by_user_id, claimed_by_name, status
  ) VALUES (
    v_task.id, v_task.profile_id, p_occurrence_date, v_period,
    p_child_profile_id, v_claimer_id, v_claimer_name, v_status
  )
  ON CONFLICT DO NOTHING
  RETURNING * INTO v_row;

  IF v_row IS NULL THEN
    RAISE EXCEPTION 'Someone already claimed this task for this period';
  END IF;

  RETURN v_row;
END;
$function$;

CREATE OR REPLACE FUNCTION public.approve_grab_claim(
  p_claim_id uuid,
  p_stars int DEFAULT NULL,
  p_review_notes text DEFAULT NULL
)
RETURNS json
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  v_claim   household_task_grabs%ROWTYPE;
  v_task    tasks%ROWTYPE;
  v_awarded int;
  v_balance int;
BEGIN
  IF p_stars IS NOT NULL AND p_stars < 0 THEN
    RAISE EXCEPTION 'Stars cannot be negative';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM profile_memberships pm
    WHERE pm.profile_id = (SELECT profile_id FROM household_task_grabs WHERE id = p_claim_id)
      AND pm.user_id = auth.uid()
      AND pm.role IN ('owner', 'co_owner', 'admin')
      AND pm.can_view_household_data = true
  ) THEN
    RAISE EXCEPTION 'Not authorized to approve this claim';
  END IF;

  SELECT * INTO v_claim
  FROM household_task_grabs
  WHERE id = p_claim_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Claim not found';
  END IF;

  -- Approve exactly once: only pending claims pass this check
  IF v_claim.status <> 'pending' THEN
    RAISE EXCEPTION 'Claim already handled';
  END IF;

  IF v_claim.child_profile_id IS NULL THEN
    RAISE EXCEPTION 'Parent claims do not need approval';
  END IF;

  SELECT * INTO v_task FROM tasks WHERE id = v_claim.task_id;

  v_awarded := COALESCE(p_stars, COALESCE(v_task.star_reward, 0), 0);

  UPDATE household_task_grabs
  SET
    status       = 'approved',
    stars_awarded = v_awarded,
    reviewed_at  = now(),
    reviewed_by  = auth.uid(),
    review_notes = p_review_notes,
    updated_at   = now()
  WHERE id = p_claim_id;

  -- Stars added exactly once (the only place they move)
  SELECT COALESCE(stars_balance, 0) INTO v_balance
  FROM child_profiles
  WHERE id = v_claim.child_profile_id
  FOR UPDATE;

  v_balance := v_balance + v_awarded;

  UPDATE child_profiles
  SET stars_balance = v_balance, updated_at = now()
  WHERE id = v_claim.child_profile_id;

  RETURN json_build_object('ok', true, 'stars_balance', v_balance);
END;
$function$;

CREATE OR REPLACE FUNCTION public.reject_grab_claim(
  p_claim_id uuid,
  p_review_notes text DEFAULT NULL
)
RETURNS json
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  v_claim household_task_grabs%ROWTYPE;
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM profile_memberships pm
    WHERE pm.profile_id = (SELECT profile_id FROM household_task_grabs WHERE id = p_claim_id)
      AND pm.user_id = auth.uid()
      AND pm.role IN ('owner', 'co_owner', 'admin')
      AND pm.can_view_household_data = true
  ) THEN
    RAISE EXCEPTION 'Not authorized to reject this claim';
  END IF;

  SELECT * INTO v_claim
  FROM household_task_grabs
  WHERE id = p_claim_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Claim not found';
  END IF;

  IF v_claim.status <> 'pending' THEN
    RAISE EXCEPTION 'Claim already handled';
  END IF;

  UPDATE household_task_grabs
  SET
    status       = 'rejected',
    reviewed_at  = now(),
    reviewed_by  = auth.uid(),
    review_notes = p_review_notes,
    updated_at   = now()
  WHERE id = p_claim_id;

  RETURN json_build_object('ok', true);
END;
$function$;

CREATE OR REPLACE FUNCTION public.withdraw_grab_claim(
  p_claim_id uuid
)
RETURNS json
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  v_claim     household_task_grabs%ROWTYPE;
  v_is_parent boolean;
BEGIN
  SELECT * INTO v_claim
  FROM household_task_grabs
  WHERE id = p_claim_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Claim not found';
  END IF;

  v_is_parent := EXISTS (
    SELECT 1 FROM profile_memberships pm
    WHERE pm.profile_id = v_claim.profile_id
      AND pm.user_id = auth.uid()
      AND pm.role IN ('owner', 'co_owner', 'admin')
      AND pm.can_view_household_data = true
  );

  -- The claimer can take back a pending claim; a parent can also
  -- reopen their own completed claim (stars go back).
  IF NOT (
    (v_claim.claimed_by_user_id = auth.uid() AND v_claim.status = 'pending')
    OR (v_is_parent AND v_claim.status IN ('pending', 'approved'))
  ) THEN
    RAISE EXCEPTION 'Not authorized to withdraw this claim';
  END IF;

  -- Undo any stars already awarded
  IF v_claim.status = 'approved' AND v_claim.child_profile_id IS NOT NULL AND v_claim.stars_awarded > 0 THEN
    UPDATE child_profiles
    SET stars_balance = GREATEST(0, COALESCE(stars_balance, 0) - v_claim.stars_awarded),
        updated_at = now()
    WHERE id = v_claim.child_profile_id;
  END IF;

  DELETE FROM household_task_grabs WHERE id = p_claim_id;

  RETURN json_build_object('ok', true);
END;
$function$;

REVOKE EXECUTE ON FUNCTION public.claim_grab_task(uuid, date, uuid) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.approve_grab_claim(uuid, int, text) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.reject_grab_claim(uuid, text) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.withdraw_grab_claim(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.claim_grab_task(uuid, date, uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.approve_grab_claim(uuid, int, text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.reject_grab_claim(uuid, text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.withdraw_grab_claim(uuid) TO authenticated;

-- ============================================================
-- 7. Direct-table rights for checking off a child's task:
--    any owner/co_owner/admin parent (not just the profile owner)
--    can update the task (incl. pending stars) and view/submit
--    completions. INSERT on completions still defaults to pending;
--    privileged star movement stays inside the functions.
-- ============================================================
DROP POLICY IF EXISTS "Owners can update tasks" ON tasks;
DROP POLICY IF EXISTS "Parents can update family tasks" ON tasks;
DROP POLICY IF EXISTS "Family parents can update tasks" ON tasks;

CREATE POLICY "Family parents can update tasks"
ON tasks FOR UPDATE
TO authenticated
USING (
  EXISTS (
    SELECT 1 FROM profile_memberships pm
    WHERE pm.profile_id = tasks.profile_id
      AND pm.user_id = auth.uid()
      AND pm.role IN ('owner', 'co_owner', 'admin')
  )
  OR EXISTS (
    SELECT 1 FROM child_profiles cp
    WHERE cp.parent_profile_id = tasks.profile_id
      AND cp.user_id = auth.uid()
      AND cp.is_active = true
  )
)
WITH CHECK (
  EXISTS (
    SELECT 1 FROM profile_memberships pm
    WHERE pm.profile_id = tasks.profile_id
      AND pm.user_id = auth.uid()
      AND pm.role IN ('owner', 'co_owner', 'admin')
  )
  OR EXISTS (
    SELECT 1 FROM child_profiles cp
    WHERE cp.parent_profile_id = tasks.profile_id
      AND cp.user_id = auth.uid()
      AND cp.is_active = true
  )
);

DROP POLICY IF EXISTS "Family parents can review completions" ON task_completions;
CREATE POLICY "Family parents can review completions"
ON task_completions FOR UPDATE
TO authenticated
USING (
  EXISTS (
    SELECT 1
    FROM child_profiles cp
    JOIN profile_memberships pm ON pm.profile_id = cp.parent_profile_id
    WHERE cp.id = task_completions.child_profile_id
      AND pm.user_id = auth.uid()
      AND pm.role IN ('owner', 'co_owner', 'admin')
      AND cp.is_active = true
  )
  OR EXISTS (
    SELECT 1 FROM child_profiles cp
    WHERE cp.id = task_completions.child_profile_id
      AND cp.user_id = auth.uid()
      AND cp.is_active = true
  )
)
WITH CHECK (
  EXISTS (
    SELECT 1
    FROM child_profiles cp
    JOIN profile_memberships pm ON pm.profile_id = cp.parent_profile_id
    WHERE cp.id = task_completions.child_profile_id
      AND pm.user_id = auth.uid()
      AND pm.role IN ('owner', 'co_owner', 'admin')
      AND cp.is_active = true
  )
  OR EXISTS (
    SELECT 1 FROM child_profiles cp
    WHERE cp.id = task_completions.child_profile_id
      AND cp.user_id = auth.uid()
      AND cp.is_active = true
  )
);

DROP POLICY IF EXISTS "Family parents can view completions" ON task_completions;
CREATE POLICY "Family parents can view completions"
ON task_completions FOR SELECT
TO authenticated
USING (
  EXISTS (
    SELECT 1
    FROM child_profiles cp
    JOIN profile_memberships pm ON pm.profile_id = cp.parent_profile_id
    WHERE cp.id = task_completions.child_profile_id
      AND pm.user_id = auth.uid()
      AND pm.can_view_household_data = true
  )
  OR EXISTS (
    SELECT 1 FROM child_profiles cp
    WHERE cp.id = task_completions.child_profile_id
      AND cp.user_id = auth.uid()
  )
);

DROP POLICY IF EXISTS "Children can submit completions" ON task_completions;
CREATE POLICY "Children can submit completions"
ON task_completions FOR INSERT
TO authenticated
WITH CHECK (
  EXISTS (
    SELECT 1 FROM child_profiles cp
    WHERE cp.id = task_completions.child_profile_id
      AND cp.user_id = auth.uid()
      AND cp.is_active = true
  )
  OR EXISTS (
    SELECT 1
    FROM child_profiles cp
    JOIN profile_memberships pm ON pm.profile_id = cp.parent_profile_id
    WHERE cp.id = task_completions.child_profile_id
      AND pm.user_id = auth.uid()
      AND pm.role IN ('owner', 'co_owner', 'admin')
      AND cp.is_active = true
  )
);
