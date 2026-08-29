/*
# Add pending_category_id column to transactions

1. Changes
- Add `pending_category_id` (text, nullable) to `transactions` table.
- This stores a temporary library-only category ID (e.g. "library-4999-1")
  when a user selects a category from the library but hasn't posted yet.
- The column is text (not uuid) because library-only IDs are synthetic strings.
- When the transaction is posted, the app resolves the library ID to a real
  account UUID, writes it to category_account_id, and clears pending_category_id.

2. Security
- No new RLS policies needed — the column inherits the table's existing RLS policies.
- No new indexes needed — this column is not queried independently.
*/

ALTER TABLE transactions
  ADD COLUMN IF NOT EXISTS pending_category_id text;
