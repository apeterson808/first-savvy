/*
# Add check_number to transactions and statement dates to accounts

## Purpose
When importing OFX/QBO/QFX bank statement files, the parser captures check numbers
and statement date ranges that were previously discarded. This migration adds the
columns needed to store that data.

## Changes

### transactions table
- Add `check_number` (text, nullable) — stores the check number from the OFX
  <CHECKNUM> tag for check transactions. Null for non-check transactions.

### user_chart_of_accounts table
- Add `statement_start_date` (date, nullable) — the user-chosen "go-live" date
  representing when the account history begins in this app. Transactions before
  this date are folded into the opening balance rather than imported individually.
- Add `statement_end_date` (date, nullable) — the end date of the most recently
  imported statement (from the OFX <DTEND> tag).

## Security
No RLS or policy changes — existing policies on both tables already cover the
new columns (column-level privileges are not restricted).

## Notes
1. Both new columns are nullable so existing rows are unaffected.
2. The existing `last_statement_date` column remains and is updated alongside
   `statement_end_date` for backward compatibility.
*/

ALTER TABLE transactions
  ADD COLUMN IF NOT EXISTS check_number text;

ALTER TABLE user_chart_of_accounts
  ADD COLUMN IF NOT EXISTS statement_start_date date,
  ADD COLUMN IF NOT EXISTS statement_end_date date;
