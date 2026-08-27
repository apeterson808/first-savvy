/*
# Unify JE numbering to JE- prefix for all entry types

## Problem
Opening balance entries use "OB-0001" format while posted transactions use
"JE-0001" format. The user wants all journal entries to use the same "JE-"
prefix for consistency.

## Changes
1. Rewrite `generate_journal_entry_number()` to always return "JE-XXXX" format
   using the `journal_entry_sequences` table (same as `get_next_je_number()`),
   regardless of entry type. The old per-type prefix system and
   `journal_entry_counters` table are no longer used for new entries.
2. Renumber the 3 existing opening balance entries from "OB-XXXX" to "JE-XXXX"
   format, inserting them into the `journal_entry_sequences` counter so future
   numbers continue correctly.

## Security
- Function remains SECURITY DEFINER with search_path = public
- Execute grants maintained
*/

-- ============================================================
-- 1. Rewrite generate_journal_entry_number to use JE- prefix
-- ============================================================
CREATE OR REPLACE FUNCTION public.generate_journal_entry_number(p_profile_id uuid, p_entry_type text)
RETURNS text
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  v_next integer;
BEGIN
  INSERT INTO journal_entry_sequences (profile_id, last_number)
  VALUES (p_profile_id, 1)
  ON CONFLICT (profile_id) DO UPDATE
    SET last_number = journal_entry_sequences.last_number + 1,
        updated_at = now()
  RETURNING last_number INTO v_next;

  IF v_next < 10000 THEN
    RETURN 'JE-' || LPAD(v_next::text, 4, '0');
  ELSE
    RETURN 'JE-' || v_next::text;
  END IF;
END;
$function$;

GRANT EXECUTE ON FUNCTION generate_journal_entry_number(uuid, text) TO authenticated;

-- ============================================================
-- 2. Renumber existing OB- entries to JE- format
-- ============================================================

-- First, check current state of the sequence table
DO $$
DECLARE
  v_profile_id uuid;
  v_max_je_num integer;
  v_ob_record record;
  v_next_num integer;
BEGIN
  -- For each profile that has OB- entries, renumber them
  FOR v_ob_record IN
    SELECT id, profile_id, entry_number
    FROM journal_entries
    WHERE entry_number LIKE 'OB-%'
    ORDER BY profile_id, entry_number
  LOOP
    -- Get or create the sequence row for this profile
    INSERT INTO journal_entry_sequences (profile_id, last_number)
    VALUES (v_ob_record.profile_id, 1)
    ON CONFLICT (profile_id) DO UPDATE
      SET last_number = journal_entry_sequences.last_number + 1,
          updated_at = now()
    RETURNING last_number INTO v_next_num;

    -- Update the entry number
    UPDATE journal_entries
    SET entry_number = 'JE-' || LPAD(v_next_num::text, 4, '0')
    WHERE id = v_ob_record.id;
  END LOOP;
END $$;