/*
# Fix journal entry source for imported/demo transactions

## Problem
When transactions are imported (from Plaid, CSV, PDF statements, or demo data),
they have `source = 'api'` in the transactions table. However, when these
transactions are posted via `rpc_post_transaction`, the journal entry created
for them gets `source = 'manual'` (the column default) because the function
never explicitly sets the `source` column. This makes imported transaction
journal entries appear editable in the UI, which is wrong -- imported amounts
should never be editable since they represent what the bank says happened.

## Changes

### 1. Update `rpc_post_transaction` function
Add `source` to the INSERT INTO journal_entries statement, setting it to
`'import'` when the transaction's source is `'api'` (imported), and `'manual'`
otherwise. This ensures journal entries linked to imported transactions are
correctly marked as non-editable.

### 2. Update existing journal entries
Set `source = 'import'` for all journal entries that are linked to a
transaction (via `current_journal_entry_id` on the transactions table) whose
transaction source is `'api'`. This fixes existing demo data in place.

### 3. Update `update_journal_entry` function
Add a guard at the top of the function that rejects edits to journal entries
whose `source` is `'import'` or `'system'` (unless the caller is service_role).
This provides defense-in-depth: even if the UI allows editing, the database
rejects it.

## Security
- No RLS changes.
- The `update_journal_entry` guard uses `current_setting('role')` to allow
  service_role to bypass the check (needed for admin/maintenance operations).
*/