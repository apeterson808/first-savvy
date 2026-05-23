/*
  # Fix infinite recursion in tasks RLS policy

  ## Problem
  The policy "Children can view tasks assigned to them via task_assignments" joins
  task_assignments -> tasks, but task_assignments has a policy that joins tasks -> task_assignments,
  creating infinite recursion.

  ## Fix
  Drop the recursive policy and instead use a security-definer function that bypasses RLS
  to check assignment membership without triggering the recursive policy loop.
*/

-- Drop the recursive policy
DROP POLICY IF EXISTS "Children can view tasks assigned to them via task_assignments" ON tasks;

-- Create a security definer function to check assignment without triggering RLS recursion
CREATE OR REPLACE FUNCTION is_child_assigned_to_task(p_task_id uuid, p_user_id uuid)
RETURNS boolean
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
STABLE
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM task_assignments ta
    JOIN child_profiles cp ON cp.id = ta.child_profile_id
    WHERE ta.task_id = p_task_id
      AND ta.is_active = true
      AND cp.user_id = p_user_id
      AND cp.is_active = true
  );
$$;

-- Grant execute to authenticated users
GRANT EXECUTE ON FUNCTION is_child_assigned_to_task(uuid, uuid) TO authenticated;

-- Re-create the policy using the security definer function (no recursion)
CREATE POLICY "Children can view tasks assigned to them via task_assignments"
  ON tasks FOR SELECT
  TO authenticated
  USING (
    is_child_assigned_to_task(id, auth.uid())
  );
