/*
  # Fix tasks RLS so children can read tasks assigned via task_assignments

  ## Problem
  The existing "Parents and children can view chores" policy checks `tasks.assigned_to_child_id`
  to grant child access. However, newer tasks use the `task_assignments` table for assignment
  and do NOT have `assigned_to_child_id` populated. This means when a child is logged in, they
  can only see tasks where the legacy column matches — causing a subset of their tasks to be
  invisible in their session.

  ## Fix
  Add a new SELECT policy that allows a child to read any task they have an active assignment
  for in the `task_assignments` table.
*/

CREATE POLICY "Children can view tasks assigned to them via task_assignments"
  ON tasks FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1
      FROM task_assignments ta
      JOIN child_profiles cp ON cp.id = ta.child_profile_id
      WHERE ta.task_id = tasks.id
        AND ta.is_active = true
        AND cp.user_id = auth.uid()
    )
  );
