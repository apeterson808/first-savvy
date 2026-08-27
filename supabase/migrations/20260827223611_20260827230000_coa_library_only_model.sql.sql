/*
# COA Library-Only Model — Move All Templates to Library, Keep Only System Accounts

## Summary

This migration restructures the chart of accounts from "auto-seed everything at signup" to a clean
library model where users start with only system accounts (3000 Opening Balance Equity, 9999
Uncategorized Expense) and activate named accounts from the library as needed.

## Changes

### 1. account_templates table
- All 128 "default" tier templates are moved to "library" tier
- Only templates for account_number 3000 and 9999 remain as "default" (system accounts)
- The unique constraint (account_number, sub_order) is dropped since sub_order is no longer
  part of the identity — the UUID primary key is sufficient for uniqueness
- sub_order is kept as a sort-order column but is no longer part of any unique constraint

### 2. chart_of_accounts table
- default_icon and default_color columns are set to NULL for all root entries
- Root accounts are purely structural (number, type, sub_type, section) and never display
  icons, colors, or display names to users

### 3. user_chart_of_accounts table
- The unique index idx_user_coa_unique_number on (profile_id, account_number, sub_account_order)
  is dropped and replaced with a non-unique index on (profile_id, account_number) for query speed
- Multiple accounts can now share the same root 4-digit account_number, distinguished by
  their UUID primary key and parent_id hierarchy

### 4. get_profile_chart_of_accounts function
- Updated to return plain account_number instead of the .01/.02 suffix in full_account_number
- full_account_number now just shows the root 4-digit number

### 5. seed_chart_of_accounts function
- Rewritten to only seed system accounts (3000, 9999) instead of all default-tier templates
- No longer creates parent/child hierarchy — just flat system accounts

### 6. admin_push_coa_to_existing_users function
- Rewritten to only push system accounts (3000, 9999) to existing users
- Does not wipe existing user accounts — only ensures system accounts exist

### 7. activate_template_account function
- Updated to copy icon and color from the account_templates entry (via chart_of_accounts)
  rather than only from chart_of_accounts root
- When activating from a library template, the display name, icon, and color come from
  the template, with p_custom_display_name taking precedence

### 8. Data migration
- All existing non-system user accounts are deleted (1,674 accounts across 27 profiles)
- Only system accounts (account_number IN 3000, 9999) are preserved
- Users will re-activate accounts from the library as needed

## Security
- No RLS policy changes — existing policies remain intact
- All functions remain SECURITY DEFINER with search_path = 'public'
*/
