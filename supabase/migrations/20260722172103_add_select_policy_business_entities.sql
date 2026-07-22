CREATE POLICY "select_own_business_entities" ON business_entities FOR SELECT
  TO authenticated USING (auth.uid() = user_id);