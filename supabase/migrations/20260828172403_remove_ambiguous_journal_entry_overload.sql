/*
# Remove ambiguous journal-entry function overload

1. Problem
- The database contained two `create_journal_entry` functions with the same
  parameter names but different positional order for `p_lines` and `p_source`.
- PostgreSQL could not resolve the opening-balance call consistently, producing
  a 404 RPC error that reported `p_source => unknown`.

2. Changes
- Remove only the obsolete overload with positional order
  `(profile_id, user_id, entry_date, description, entry_type, lines, source)`.
- Keep the canonical overload with order
  `(profile_id, user_id, entry_date, description, entry_type, source, lines)`.
- The opening-balance helper now calls the canonical function with all named
  parameters, including `p_entry_type`.

3. Data safety
- No application data, tables, columns, rows, or policies are changed.
- This changes only function resolution for future RPC calls.

4. Security
- No RLS, grants, or privilege changes.
*/

DROP FUNCTION IF EXISTS public.create_journal_entry(uuid, uuid, date, text, text, jsonb, text);
