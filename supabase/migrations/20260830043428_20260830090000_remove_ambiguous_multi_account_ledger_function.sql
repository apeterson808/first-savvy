/*
# Remove ambiguous multi-account account-ledger function overload

1. Changes
- Removes the obsolete `get_multi_account_journal_lines_paginated` overload whose
  parameter order is `(profile_id, account_ids, limit, offset, start_date, end_date)`.
- Keeps the current function whose parameter order is
  `(profile_id, account_ids, start_date, end_date, limit, offset)`.

2. User-facing impact
- The category detail account ledger can call the multi-account journal function
  using named parameters without Supabase reporting an ambiguous function error.
- Existing journal entries, transactions, accounts, and audit records are not changed.

3. Security
- No tables, columns, permissions, or row-level security policies are changed.
- The retained function remains responsible for the existing profile-scoped ledger access.

4. Safety notes
- This removes only a duplicate function definition; it does not delete user data.
- The migration is idempotent and safe to re-run.
*/

DROP FUNCTION IF EXISTS public.get_multi_account_journal_lines_paginated(
  uuid,
  uuid[],
  integer,
  integer,
  date,
  date
);