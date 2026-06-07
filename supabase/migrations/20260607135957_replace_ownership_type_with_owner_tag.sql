-- Step 1: Add owner_tag as nullable text (no enum — must support 'child:isabella' etc.)
ALTER TABLE user_chart_of_accounts
  ADD COLUMN IF NOT EXISTS owner_tag text;

-- Step 2: Backfill 'joint' accounts → 'household'
UPDATE user_chart_of_accounts
  SET owner_tag = 'household'
  WHERE ownership_type = 'joint';

-- Step 3: Backfill 'owner' accounts → owner's actual display name
UPDATE user_chart_of_accounts uca
  SET owner_tag = COALESCE(us.display_name, us.first_name, 'household')
  FROM profile_memberships pm
  JOIN user_settings us ON us.id = pm.user_id
  WHERE uca.profile_id = pm.profile_id
    AND pm.role = 'owner'
    AND uca.ownership_type = 'owner';

-- Step 4: Backfill 'member' accounts → member's actual display name
UPDATE user_chart_of_accounts uca
  SET owner_tag = COALESCE(us.display_name, us.first_name, 'household')
  FROM profile_memberships pm
  JOIN user_settings us ON us.id = pm.user_id
  WHERE uca.profile_id = pm.profile_id
    AND pm.role = 'member'
    AND uca.ownership_type = 'member';

-- Step 5: Safety fallback — any remaining NULLs fall back to 'household'
UPDATE user_chart_of_accounts
  SET owner_tag = 'household'
  WHERE owner_tag IS NULL;

-- Step 6: Drop ownership_type (superseded by owner_tag)
ALTER TABLE user_chart_of_accounts
  DROP COLUMN IF EXISTS ownership_type;

-- Step 7: Add is_custodial — all existing accounts default to false
ALTER TABLE user_chart_of_accounts
  ADD COLUMN IF NOT EXISTS is_custodial boolean NOT NULL DEFAULT false;

-- Step 8: Drop include_in_net_worth — never used in calculations
ALTER TABLE user_chart_of_accounts
  DROP COLUMN IF EXISTS include_in_net_worth;
