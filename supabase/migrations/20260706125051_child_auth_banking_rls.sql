
-- Allow a child auth user to update their own stars_balance
-- (child_profiles.user_id is the Supabase auth uid set when the child account is created)
CREATE POLICY "Children can update own stars_balance"
  ON child_profiles
  FOR UPDATE
  TO authenticated
  USING (user_id = auth.uid())
  WITH CHECK (user_id = auth.uid());

-- Allow a child auth user to stamp banked_at on their own trip star awards
CREATE POLICY "Children can update own trip star awards"
  ON trip_star_awards
  FOR UPDATE
  TO authenticated
  USING (child_profile_id IN (
    SELECT id FROM child_profiles WHERE user_id = auth.uid()
  ))
  WITH CHECK (child_profile_id IN (
    SELECT id FROM child_profiles WHERE user_id = auth.uid()
  ));
