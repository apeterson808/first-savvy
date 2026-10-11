/*
# Fix: Change transaction_id FK from CASCADE to SET NULL

## Problem
savings_bucket_entries.transaction_id has ON DELETE CASCADE. When a transaction
is deleted, the BEFORE DELETE trigger inserts reversal entries, but then CASCADE
removes ALL entries for that transaction_id -- including the originals AND the
newly inserted reversals. This destroys the audit trail and breaks balance
calculations.

## Fix
Change the FK to ON DELETE SET NULL. The BEFORE DELETE trigger already runs
savings_reverse_transaction, which inserts reversal entries that negate the
originals. After the transaction row is deleted, the entries survive with
transaction_id = NULL, preserving the full history.

The unique index already has `WHERE transaction_id IS NOT NULL`, so setting
it to NULL won't cause conflicts.
*/

ALTER TABLE savings_bucket_entries DROP CONSTRAINT IF EXISTS savings_bucket_entries_transaction_id_fkey;
ALTER TABLE savings_bucket_entries ADD CONSTRAINT savings_bucket_entries_transaction_id_fkey
  FOREIGN KEY (transaction_id) REFERENCES transactions(id) ON DELETE SET NULL;
