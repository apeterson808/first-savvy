
-- Step 1: Schema prep
-- 1a. Add is_contra to chart_of_accounts
ALTER TABLE chart_of_accounts
  ADD COLUMN IF NOT EXISTS is_contra BOOLEAN NOT NULL DEFAULT false;

COMMENT ON COLUMN chart_of_accounts.is_contra IS
  'Contra accounts (1970 Accum. Depreciation, 3550 Treasury Stock, 4800 Contra Revenue).
   Values for these accounts MUST be stored as negative numbers so they auto-reduce
   the balance of the account they offset without special rendering logic.';

-- 1b. Add is_contra to user_chart_of_accounts
ALTER TABLE user_chart_of_accounts
  ADD COLUMN IF NOT EXISTS is_contra BOOLEAN NOT NULL DEFAULT false;

-- 1c. Make account_templates.sub_order nullable
--     NULL = library (inactive until user activates)
--     integer = default (seeded at profile creation)
ALTER TABLE account_templates
  ALTER COLUMN sub_order DROP NOT NULL;
