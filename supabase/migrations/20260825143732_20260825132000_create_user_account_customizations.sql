/*
# Create User Account Customizations Override Table

1. Purpose
   Create a secondary table that isolates user-specific display configurations
   so users can customize display names and budget tags WITHOUT mutating the
   master chart_of_accounts table.

2. New Table: user_account_customizations
   - user_id (UUID, part of PK) — references auth.users
   - account_number (INT, part of PK) — references chart_of_accounts.account_number
   - user_custom_display_name (VARCHAR, nullable) — cosmetic display name override
   - user_custom_budget_tag (VARCHAR, nullable) — overrides Fixed/Variable/Discretionary etc.
   - is_active (BOOLEAN, default true) — whether this account is active for the user
   - is_user_created (BOOLEAN, default false) — marks user-created custom accounts
   - created_at, updated_at — timestamps

3. Security
   - RLS enabled
   - Users can only read/write their own rows (auth.uid() = user_id)
   - 4 separate CRUD policies (select/insert/update/delete)
*/

CREATE TABLE IF NOT EXISTS user_account_customizations (
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  account_number INTEGER NOT NULL REFERENCES chart_of_accounts(account_number) ON DELETE CASCADE,
  user_custom_display_name VARCHAR(150),
  user_custom_budget_tag VARCHAR(50) CHECK (
    user_custom_budget_tag IS NULL OR user_custom_budget_tag IN ('Fixed', 'Variable', 'Discretionary', 'Active Income', 'Passive Income', 'Review', 'Suppress')
  ),
  is_active BOOLEAN NOT NULL DEFAULT true,
  is_user_created BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now(),
  PRIMARY KEY (user_id, account_number)
);

-- Enable RLS
ALTER TABLE user_account_customizations ENABLE ROW LEVEL SECURITY;

-- SELECT: users can read their own customizations
DROP POLICY IF EXISTS "select_own_customizations" ON user_account_customizations;
CREATE POLICY "select_own_customizations"
ON user_account_customizations FOR SELECT
TO authenticated
USING (auth.uid() = user_id);

-- INSERT: users can create their own customizations
DROP POLICY IF EXISTS "insert_own_customizations" ON user_account_customizations;
CREATE POLICY "insert_own_customizations"
ON user_account_customizations FOR INSERT
TO authenticated
WITH CHECK (auth.uid() = user_id);

-- UPDATE: users can update their own customizations
DROP POLICY IF EXISTS "update_own_customizations" ON user_account_customizations;
CREATE POLICY "update_own_customizations"
ON user_account_customizations FOR UPDATE
TO authenticated
USING (auth.uid() = user_id)
WITH CHECK (auth.uid() = user_id);

-- DELETE: users can delete their own customizations
DROP POLICY IF EXISTS "delete_own_customizations" ON user_account_customizations;
CREATE POLICY "delete_own_customizations"
ON user_account_customizations FOR DELETE
TO authenticated
USING (auth.uid() = user_id);

-- Add index for faster lookups
CREATE INDEX IF NOT EXISTS idx_user_account_customizations_user_id ON user_account_customizations(user_id);
