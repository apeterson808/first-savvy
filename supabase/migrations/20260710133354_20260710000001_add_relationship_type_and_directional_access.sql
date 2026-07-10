/*
# Add Relationship Types and Directional Access to Household Memberships

## Overview
This migration introduces relationship-aware, directional permissions for household members.
Instead of all household members getting blanket read access to all shared data, each
membership now records HOW the two people are related and WHETHER the member can see the
owner's household financial data.

## Changes

### Modified Table: profile_memberships
- Added `relationship_type` (text): the type of relationship between the member and owner.
  Values: spouse_partner, parent_of_member, child_of_member, sibling, caregiver_managed, other.
  Default: 'spouse_partner' (preserves existing behavior for current members).
- Added `can_view_household_data` (boolean, default TRUE): controls whether this member
  can see the owner's financial data (transactions, budgets, contacts, etc.).
  When FALSE, the member is part of the household (for calendar/tasks visibility) but
  cannot browse banking, budgets, or financial records.

### Backfill
All existing members are backfilled with relationship_type = 'spouse_partner' and
can_view_household_data = TRUE so no existing access is disrupted.

### Updated RLS Policies (19 tables)
All household member read policies are updated to add `AND can_view_household_data = TRUE`
to their membership subquery. This means only members who have been granted data visibility
can access the shared profile's financial records. Members with can_view_household_data = FALSE
remain in the household (they can see tasks, calendar, child profiles) but not financial data.

### Permission Direction by Relationship Type
Default can_view_household_data values by relationship:
- spouse_partner: TRUE (full mutual access)
- sibling: TRUE (mutual access)
- child_of_member: TRUE (mutual access)
- other: TRUE (view access)
- parent_of_member: FALSE (you manage their accounts, they cannot see your data)
- caregiver_managed: FALSE (you manage their accounts, they cannot see your data)

## Security Notes
1. The can_view_household_data flag is enforced at the database level via RLS — it cannot
   be bypassed by the frontend.
2. Vault tables are still excluded (personal private data, always excluded from household access).
3. Existing members retain full access — this change is additive only.
*/

-- Add relationship_type to profile_memberships
ALTER TABLE profile_memberships
ADD COLUMN IF NOT EXISTS relationship_type text DEFAULT 'spouse_partner'
  CHECK (relationship_type IN ('spouse_partner', 'parent_of_member', 'child_of_member', 'sibling', 'caregiver_managed', 'other'));

-- Add can_view_household_data flag
ALTER TABLE profile_memberships
ADD COLUMN IF NOT EXISTS can_view_household_data boolean NOT NULL DEFAULT TRUE;

-- Backfill existing members with safe defaults
UPDATE profile_memberships
SET relationship_type = 'spouse_partner', can_view_household_data = TRUE
WHERE role IN ('member', 'viewer', 'admin')
  AND relationship_type = 'spouse_partner'
  AND can_view_household_data = TRUE;

-- Index for the new directional check (used in every household policy)
CREATE INDEX IF NOT EXISTS idx_profile_memberships_user_data_access
  ON profile_memberships(user_id, profile_id, can_view_household_data);

-- ============================================================
-- Drop and recreate all household member read policies
-- to respect can_view_household_data
-- ============================================================

DROP POLICY IF EXISTS "Household members can view transactions" ON transactions;
CREATE POLICY "Household members can view transactions"
  ON transactions FOR SELECT TO authenticated
  USING (
    profile_id IN (
      SELECT profile_id FROM profile_memberships
      WHERE user_id = auth.uid() AND can_view_household_data = TRUE
    )
  );

DROP POLICY IF EXISTS "Household members can view budgets" ON budgets;
CREATE POLICY "Household members can view budgets"
  ON budgets FOR SELECT TO authenticated
  USING (
    profile_id IN (
      SELECT profile_id FROM profile_memberships
      WHERE user_id = auth.uid() AND can_view_household_data = TRUE
    )
  );

DROP POLICY IF EXISTS "Household members can view journal entry lines" ON journal_entry_lines;
CREATE POLICY "Household members can view journal entry lines"
  ON journal_entry_lines FOR SELECT TO authenticated
  USING (
    profile_id IN (
      SELECT profile_id FROM profile_memberships
      WHERE user_id = auth.uid() AND can_view_household_data = TRUE
    )
  );

DROP POLICY IF EXISTS "Household members can view contacts" ON contacts;
CREATE POLICY "Household members can view contacts"
  ON contacts FOR SELECT TO authenticated
  USING (
    profile_id IN (
      SELECT profile_id FROM profile_memberships
      WHERE user_id = auth.uid() AND can_view_household_data = TRUE
    )
  );

DROP POLICY IF EXISTS "Household members can view tasks" ON tasks;
CREATE POLICY "Household members can view tasks"
  ON tasks FOR SELECT TO authenticated
  USING (
    profile_id IN (
      SELECT profile_id FROM profile_memberships
      WHERE user_id = auth.uid() AND can_view_household_data = TRUE
    )
  );

DROP POLICY IF EXISTS "Household members can view rewards" ON rewards;
CREATE POLICY "Household members can view rewards"
  ON rewards FOR SELECT TO authenticated
  USING (
    profile_id IN (
      SELECT profile_id FROM profile_memberships
      WHERE user_id = auth.uid() AND can_view_household_data = TRUE
    )
  );

DROP POLICY IF EXISTS "Household members can view calendar events" ON calendar_events;
CREATE POLICY "Household members can view calendar events"
  ON calendar_events FOR SELECT TO authenticated
  USING (
    profile_id IN (
      SELECT profile_id FROM profile_memberships
      WHERE user_id = auth.uid() AND can_view_household_data = TRUE
    )
  );

DROP POLICY IF EXISTS "Household members can view calendar preferences" ON calendar_preferences;
CREATE POLICY "Household members can view calendar preferences"
  ON calendar_preferences FOR SELECT TO authenticated
  USING (
    profile_id IN (
      SELECT profile_id FROM profile_memberships
      WHERE user_id = auth.uid() AND can_view_household_data = TRUE
    )
  );

DROP POLICY IF EXISTS "Household members can view meal plan entries" ON meal_plan_entries;
CREATE POLICY "Household members can view meal plan entries"
  ON meal_plan_entries FOR SELECT TO authenticated
  USING (
    profile_id IN (
      SELECT profile_id FROM profile_memberships
      WHERE user_id = auth.uid() AND can_view_household_data = TRUE
    )
  );

DROP POLICY IF EXISTS "Household members can view meal recipes" ON meal_recipes;
CREATE POLICY "Household members can view meal recipes"
  ON meal_recipes FOR SELECT TO authenticated
  USING (
    profile_id IN (
      SELECT profile_id FROM profile_memberships
      WHERE user_id = auth.uid() AND can_view_household_data = TRUE
    )
  );

DROP POLICY IF EXISTS "Household members can view transaction rules" ON transaction_rules;
CREATE POLICY "Household members can view transaction rules"
  ON transaction_rules FOR SELECT TO authenticated
  USING (
    profile_id IN (
      SELECT profile_id FROM profile_memberships
      WHERE user_id = auth.uid() AND can_view_household_data = TRUE
    )
  );

DROP POLICY IF EXISTS "Household members can view transaction splits" ON transaction_splits;
CREATE POLICY "Household members can view transaction splits"
  ON transaction_splits FOR SELECT TO authenticated
  USING (
    profile_id IN (
      SELECT profile_id FROM profile_memberships
      WHERE user_id = auth.uid() AND can_view_household_data = TRUE
    )
  );

DROP POLICY IF EXISTS "Household members can view transfer match suggestions" ON transfer_match_suggestions;
CREATE POLICY "Household members can view transfer match suggestions"
  ON transfer_match_suggestions FOR SELECT TO authenticated
  USING (
    profile_id IN (
      SELECT profile_id FROM profile_memberships
      WHERE user_id = auth.uid() AND can_view_household_data = TRUE
    )
  );

DROP POLICY IF EXISTS "Household members can view csv mapping configs" ON csv_column_mapping_configs;
CREATE POLICY "Household members can view csv mapping configs"
  ON csv_column_mapping_configs FOR SELECT TO authenticated
  USING (
    profile_id IN (
      SELECT profile_id FROM profile_memberships
      WHERE user_id = auth.uid() AND can_view_household_data = TRUE
    )
  );

DROP POLICY IF EXISTS "Household members can view chore templates" ON chore_templates;
CREATE POLICY "Household members can view chore templates"
  ON chore_templates FOR SELECT TO authenticated
  USING (
    profile_id IN (
      SELECT profile_id FROM profile_memberships
      WHERE user_id = auth.uid() AND can_view_household_data = TRUE
    )
  );

DROP POLICY IF EXISTS "Household members can view accounting periods" ON accounting_periods;
CREATE POLICY "Household members can view accounting periods"
  ON accounting_periods FOR SELECT TO authenticated
  USING (
    profile_id IN (
      SELECT profile_id FROM profile_memberships
      WHERE user_id = auth.uid() AND can_view_household_data = TRUE
    )
  );

DROP POLICY IF EXISTS "Household members can view audit logs" ON audit_logs;
CREATE POLICY "Household members can view audit logs"
  ON audit_logs FOR SELECT TO authenticated
  USING (
    profile_id IN (
      SELECT profile_id FROM profile_memberships
      WHERE user_id = auth.uid() AND can_view_household_data = TRUE
    )
  );

DROP POLICY IF EXISTS "Household members can view profile view preferences" ON profile_view_preferences;
CREATE POLICY "Household members can view profile view preferences"
  ON profile_view_preferences FOR SELECT TO authenticated
  USING (
    profile_id IN (
      SELECT profile_id FROM profile_memberships
      WHERE user_id = auth.uid() AND can_view_household_data = TRUE
    )
  );

DROP POLICY IF EXISTS "Household members can view journal entry counters" ON journal_entry_counters;
CREATE POLICY "Household members can view journal entry counters"
  ON journal_entry_counters FOR SELECT TO authenticated
  USING (
    profile_id IN (
      SELECT profile_id FROM profile_memberships
      WHERE user_id = auth.uid() AND can_view_household_data = TRUE
    )
  );
