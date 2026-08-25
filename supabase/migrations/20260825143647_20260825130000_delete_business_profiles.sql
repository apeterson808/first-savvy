/*
# Delete All Business Profiles

1. Purpose
   Completely remove all 10 business profiles and their related data across all tables.
   Business profiles currently have 0 transactions and 0 chart-of-accounts rows,
   so this is a clean deletion.

2. Tables Affected
   - business_tax_jurisdictions, business_ownerships, business_entities
   - transactions, transaction_splits, transaction_rules, budgets
   - journal_entries, journal_entry_lines, journal_entry_sequences, journal_entry_counters
   - user_chart_of_accounts, contacts, calendar_events, calendar_preferences
   - tasks, rewards, trips, vault items
   - profile_memberships, profile_tabs, profile_view_preferences
   - user_settings, profiles

3. Approach
   Delete child rows first using the correct FK column names, then delete profiles.
   Skip views (account_activity_summary is a view, not a table).
*/

-- Delete business-specific tables
DELETE FROM business_tax_jurisdictions WHERE business_profile_id IN (SELECT id FROM profiles WHERE profile_type = 'business');
DELETE FROM business_ownerships WHERE business_profile_id IN (SELECT id FROM profiles WHERE profile_type = 'business');
DELETE FROM business_ownerships WHERE owner_business_profile_id IN (SELECT id FROM profiles WHERE profile_type = 'business');
DELETE FROM business_ownerships WHERE household_profile_id IN (SELECT id FROM profiles WHERE profile_type = 'business');
DELETE FROM business_entities WHERE profile_id IN (SELECT id FROM profiles WHERE profile_type = 'business');

-- Delete financial data
DELETE FROM transaction_splits WHERE profile_id IN (SELECT id FROM profiles WHERE profile_type = 'business');
DELETE FROM transactions WHERE profile_id IN (SELECT id FROM profiles WHERE profile_type = 'business');
DELETE FROM transaction_rules WHERE profile_id IN (SELECT id FROM profiles WHERE profile_type = 'business');
DELETE FROM budgets WHERE profile_id IN (SELECT id FROM profiles WHERE profile_type = 'business');
DELETE FROM journal_entry_lines WHERE profile_id IN (SELECT id FROM profiles WHERE profile_type = 'business');
DELETE FROM journal_entries WHERE profile_id IN (SELECT id FROM profiles WHERE profile_type = 'business');
DELETE FROM journal_entry_sequences WHERE profile_id IN (SELECT id FROM profiles WHERE profile_type = 'business');
DELETE FROM journal_entry_counters WHERE profile_id IN (SELECT id FROM profiles WHERE profile_type = 'business');
DELETE FROM journal_entry_attachments WHERE profile_id IN (SELECT id FROM profiles WHERE profile_type = 'business');
DELETE FROM accounting_periods WHERE profile_id IN (SELECT id FROM profiles WHERE profile_type = 'business');

-- Delete user chart of accounts for business profiles
DELETE FROM user_chart_of_accounts WHERE profile_id IN (SELECT id FROM profiles WHERE profile_type = 'business');

-- Delete contacts, calendar, tasks, rewards, trips
DELETE FROM contacts WHERE profile_id IN (SELECT id FROM profiles WHERE profile_type = 'business');
DELETE FROM calendar_events WHERE profile_id IN (SELECT id FROM profiles WHERE profile_type = 'business');
DELETE FROM calendar_preferences WHERE profile_id IN (SELECT id FROM profiles WHERE profile_type = 'business');
DELETE FROM tasks WHERE profile_id IN (SELECT id FROM profiles WHERE profile_type = 'business');
DELETE FROM rewards WHERE profile_id IN (SELECT id FROM profiles WHERE profile_type = 'business');
DELETE FROM trips WHERE profile_id IN (SELECT id FROM profiles WHERE profile_type = 'business');

-- Delete vault data
DELETE FROM vault_items WHERE profile_id IN (SELECT id FROM profiles WHERE profile_type = 'business');
DELETE FROM vault_folders WHERE profile_id IN (SELECT id FROM profiles WHERE profile_type = 'business');
DELETE FROM vault_encryption_keys WHERE profile_id IN (SELECT id FROM profiles WHERE profile_type = 'business');

-- Delete other profile-scoped data
DELETE FROM csv_column_mapping_configs WHERE profile_id IN (SELECT id FROM profiles WHERE profile_type = 'business');
DELETE FROM transfer_match_suggestions WHERE profile_id IN (SELECT id FROM profiles WHERE profile_type = 'business');
DELETE FROM audit_logs WHERE profile_id IN (SELECT id FROM profiles WHERE profile_type = 'business');
DELETE FROM meal_plan_entries WHERE profile_id IN (SELECT id FROM profiles WHERE profile_type = 'business');
DELETE FROM meal_recipes WHERE profile_id IN (SELECT id FROM profiles WHERE profile_type = 'business');

-- Delete profile configuration
DELETE FROM profile_view_preferences WHERE profile_id IN (SELECT id FROM profiles WHERE profile_type = 'business');
DELETE FROM profile_tabs WHERE profile_id IN (SELECT id FROM profiles WHERE profile_type = 'business');
DELETE FROM profile_memberships WHERE profile_id IN (SELECT id FROM profiles WHERE profile_type = 'business');

-- Delete user_settings for business profiles (user_settings.id = profiles.user_id)
DELETE FROM user_settings WHERE id IN (SELECT user_id FROM profiles WHERE profile_type = 'business');

-- Finally delete the business profiles themselves
DELETE FROM profiles WHERE profile_type = 'business';
