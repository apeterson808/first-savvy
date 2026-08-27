
-- Step 1: Add entity_types array column to chart_of_accounts
ALTER TABLE chart_of_accounts ADD COLUMN IF NOT EXISTS entity_types TEXT[];

-- Step 2: Migrate boolean visibility into entity_types array
UPDATE chart_of_accounts
SET entity_types = ARRAY_REMOVE(ARRAY[
  CASE WHEN visible_personal THEN 'personal' ELSE NULL END,
  CASE WHEN visible_business THEN 'sole_prop' ELSE NULL END,
  CASE WHEN visible_business THEN 'partnership' ELSE NULL END,
  CASE WHEN visible_business THEN 's_corp' ELSE NULL END,
  CASE WHEN visible_business THEN 'c_corp' ELSE NULL END
]::TEXT[], NULL)
WHERE entity_types IS NULL;

UPDATE chart_of_accounts
SET entity_types = ARRAY['personal']::TEXT[]
WHERE entity_types IS NULL OR array_length(entity_types, 1) IS NULL;

-- Step 3: Drop the old boolean columns
ALTER TABLE chart_of_accounts DROP COLUMN IF EXISTS visible_personal;
ALTER TABLE chart_of_accounts DROP COLUMN IF EXISTS visible_business;

-- Step 4: Add entity_type to profiles
ALTER TABLE profiles ADD COLUMN IF NOT EXISTS entity_type TEXT DEFAULT 'personal';
UPDATE profiles SET entity_type = 'personal' WHERE entity_type IS NULL;

-- Step 5: Add new columns to user_chart_of_accounts
ALTER TABLE user_chart_of_accounts ADD COLUMN IF NOT EXISTS sub_account_order SMALLINT DEFAULT 1;
ALTER TABLE user_chart_of_accounts ADD COLUMN IF NOT EXISTS parent_id UUID REFERENCES user_chart_of_accounts(id);
ALTER TABLE user_chart_of_accounts ADD COLUMN IF NOT EXISTS depth SMALLINT DEFAULT 1;
ALTER TABLE user_chart_of_accounts ADD COLUMN IF NOT EXISTS is_custom BOOLEAN DEFAULT false;

-- Step 6: Backfill sub_account_order
WITH ranked AS (
  SELECT id,
    ROW_NUMBER() OVER (
      PARTITION BY profile_id, template_account_number
      ORDER BY account_number
    ) as rn
  FROM user_chart_of_accounts
  WHERE template_account_number IS NOT NULL
)
UPDATE user_chart_of_accounts u
SET sub_account_order = ranked.rn
FROM ranked
WHERE u.id = ranked.id;

UPDATE user_chart_of_accounts
SET sub_account_order = 1
WHERE sub_account_order IS NULL;

-- Step 7: Create account_templates table
CREATE TABLE IF NOT EXISTS account_templates (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  account_number INTEGER NOT NULL REFERENCES chart_of_accounts(account_number),
  sub_order SMALLINT NOT NULL,
  tier TEXT NOT NULL DEFAULT 'default' CHECK (tier IN ('default', 'library')),
  default_display_name TEXT NOT NULL,
  entity_types TEXT[] DEFAULT ARRAY['personal']::TEXT[],
  notes TEXT,
  sort_order SMALLINT DEFAULT 0,
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now(),
  UNIQUE(account_number, sub_order)
);

-- Step 8: Enable RLS on account_templates
ALTER TABLE account_templates ENABLE ROW LEVEL SECURITY;

CREATE POLICY "select_account_templates" ON account_templates
  FOR SELECT TO authenticated USING (true);

CREATE POLICY "admin_insert_account_templates" ON account_templates
  FOR INSERT TO authenticated
  WITH CHECK (
    EXISTS (SELECT 1 FROM user_access_levels WHERE user_id = auth.uid() AND access_level = 'admin')
  );

CREATE POLICY "admin_update_account_templates" ON account_templates
  FOR UPDATE TO authenticated
  USING (
    EXISTS (SELECT 1 FROM user_access_levels WHERE user_id = auth.uid() AND access_level = 'admin')
  )
  WITH CHECK (
    EXISTS (SELECT 1 FROM user_access_levels WHERE user_id = auth.uid() AND access_level = 'admin')
  );

CREATE POLICY "admin_delete_account_templates" ON account_templates
  FOR DELETE TO authenticated
  USING (
    EXISTS (SELECT 1 FROM user_access_levels WHERE user_id = auth.uid() AND access_level = 'admin')
  );

-- Step 9: Lock down chart_of_accounts writes to admin-only
DROP POLICY IF EXISTS "select_chart_of_accounts" ON chart_of_accounts;
DROP POLICY IF EXISTS "admin_insert_chart_of_accounts" ON chart_of_accounts;
DROP POLICY IF EXISTS "admin_update_chart_of_accounts" ON chart_of_accounts;
DROP POLICY IF EXISTS "admin_delete_chart_of_accounts" ON chart_of_accounts;

CREATE POLICY "select_chart_of_accounts" ON chart_of_accounts
  FOR SELECT TO authenticated USING (true);

CREATE POLICY "admin_insert_chart_of_accounts" ON chart_of_accounts
  FOR INSERT TO authenticated
  WITH CHECK (
    EXISTS (SELECT 1 FROM user_access_levels WHERE user_id = auth.uid() AND access_level = 'admin')
  );

CREATE POLICY "admin_update_chart_of_accounts" ON chart_of_accounts
  FOR UPDATE TO authenticated
  USING (
    EXISTS (SELECT 1 FROM user_access_levels WHERE user_id = auth.uid() AND access_level = 'admin')
  )
  WITH CHECK (
    EXISTS (SELECT 1 FROM user_access_levels WHERE user_id = auth.uid() AND access_level = 'admin')
  );

CREATE POLICY "admin_delete_chart_of_accounts" ON chart_of_accounts
  FOR DELETE TO authenticated
  USING (
    EXISTS (SELECT 1 FROM user_access_levels WHERE user_id = auth.uid() AND access_level = 'admin')
  );

GRANT SELECT ON account_templates TO authenticated;
