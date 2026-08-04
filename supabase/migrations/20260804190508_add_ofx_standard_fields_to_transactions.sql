/*
# Add OFX standard fields to transactions table

## Purpose
Aligns the transactions table with the OFX (Open Financial Exchange) industry standard
so that bank-assigned transaction IDs (FITID) can be used for reliable duplicate detection,
and additional OFX fields are captured for richer transaction data.

## New Columns on `transactions`
1. `fitid` (text, nullable) — Financial Institution Transaction ID.
   A unique, persistent ID assigned by the bank per transaction per account.
   Used as the primary duplicate-detection key when present.
2. `user_date` (date, nullable) — DTUSER from OFX: the date the user initiated the
   transaction, as opposed to the posting date (DTPOSTED). Falls back to `date` in the UI.
3. `extended_name` (text, nullable) — EXTDNAME from OFX: extended payee name,
   often the full merchant name when NAME is truncated.
4. `corrected_fitid` (text, nullable) — CORRECTFITID from OFX: references the FITID
   of a transaction this one corrects or replaces.
5. `correct_action` (text, nullable) — CORRECTACTION from OFX: REPLACE or DELETE,
   indicating what correction action applies to the referenced transaction.
6. `transaction_subtype` (text, nullable) — Stores the raw OFX TRNTYPE value
   (e.g. POS, XFER, CHECK, CASH, DIRECTDEP, DIRECTDEBIT) for finer-grained
   classification beyond income/expense.

## Index
- Unique partial index on (bank_account_id, fitid) WHERE fitid IS NOT NULL,
  so the same transaction cannot be imported twice for the same account.

## Security
- No RLS changes. The table already has RLS enabled with existing policies.
- No data is modified or lost — all new columns are nullable with no defaults.

## Notes
1. The unique index is a safety net: even if the frontend duplicate check misses
   a duplicate, the database will reject the insert. The frontend should still
   check first to give the user a clean "duplicates skipped" message.
2. CSV imports will have NULL fitid — they fall back to date+amount+description
   matching in the frontend duplicate detection logic.
*/

ALTER TABLE transactions
  ADD COLUMN IF NOT EXISTS fitid text,
  ADD COLUMN IF NOT EXISTS user_date date,
  ADD COLUMN IF NOT EXISTS extended_name text,
  ADD COLUMN IF NOT EXISTS corrected_fitid text,
  ADD COLUMN IF NOT EXISTS correct_action text,
  ADD COLUMN IF NOT EXISTS transaction_subtype text;

CREATE UNIQUE INDEX IF NOT EXISTS idx_transactions_fitid_unique
  ON transactions (bank_account_id, fitid)
  WHERE fitid IS NOT NULL;
