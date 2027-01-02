/*
# Allow events to be assigned to an adult household member

1. Plain-English summary
- Today, calendar events can only be assigned to a child ("For" dropdown shows
  "Whole family" + children). This change lets parents assign an event to an
  adult (e.g. "Mom - dentist at 3pm") so it shows on that adult's Command
  Center card with their color.

2. Modified tables
- `calendar_events`: add nullable column `assigned_to_user_id` (uuid). It holds
  the id of the adult user the event is for. It stays empty (null) for
  "Whole family" events and for events assigned to a child, so all existing
  events keep working exactly as before.

3. Security
- No new policies or grants needed: the table already has row level security
  and table-level privileges for `authenticated`, which automatically cover
  the new column.

4. Notes
- The column is added conditionally (idempotent) so re-running is safe.
- If the adult user is deleted, the assignment clears rather than deleting
  the event (ON DELETE SET NULL).
*/

DO $$ BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public'
      AND table_name = 'calendar_events'
      AND column_name = 'assigned_to_user_id'
  ) THEN
    ALTER TABLE public.calendar_events
      ADD COLUMN assigned_to_user_id uuid REFERENCES auth.users(id) ON DELETE SET NULL;
  END IF;
END $$;
