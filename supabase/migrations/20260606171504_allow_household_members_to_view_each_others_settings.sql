-- Allow users to view user_settings of people who share a profile with them
CREATE POLICY "Users can view settings of shared profile members"
ON user_settings FOR SELECT
TO authenticated
USING (
  id = auth.uid()
  OR EXISTS (
    SELECT 1
    FROM profile_memberships pm1
    JOIN profile_memberships pm2 ON pm1.profile_id = pm2.profile_id
    WHERE pm1.user_id = auth.uid()
      AND pm2.user_id = user_settings.id
  )
);
