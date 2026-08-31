/*
# Step 2: Fix existing journal entries linked to imported transactions

Updates all journal entries that are linked to a transaction (via
transactions.current_journal_entry_id) where the transaction source is 'api'
(imported from Plaid/CSV/PDF/demo data). Sets their source to 'import' so they
are correctly marked as non-editable.

Also adds a guard to the update_journal_entry function that rejects edits to
journal entries with source 'import' or 'system', unless the caller is
service_role.
*/

-- Fix existing journal entries linked to imported transactions
UPDATE journal_entries je
SET source = 'import'
FROM transactions t
WHERE t.current_journal_entry_id = je.id
  AND t.source = 'api'
  AND je.source = 'manual';

-- Add source guard to update_journal_entry function
-- We need to recreate the function with the guard added at the top
-- First let's get the function signature
DO $func$
DECLARE
  v_func_src text;
  v_insert_pos int;
BEGIN
  -- Get current function source
  SELECT prosrc INTO v_func_src
  FROM pg_proc p
  JOIN pg_namespace n ON p.pronamespace = n.oid
  WHERE n.nspname = 'public' AND proname = 'update_journal_entry';

  -- Check if the guard is already present
  IF v_func_src NOT ILIKE '%source is import or system%' THEN
    -- Find the position right after "IF NOT FOUND THEN RAISE EXCEPTION 'Journal entry not found'; END IF;"
    -- We'll insert the guard after the "Journal entry not found" check
    -- Actually, let's find a better insertion point: after the access check
    v_insert_pos := position('Access denied to this journal entry' in v_func_src);
    IF v_insert_pos > 0 THEN
      -- Find the END IF after that
      v_insert_pos := v_insert_pos + position('END IF;' in substring(v_func_src from v_insert_pos)) + 6;
      
      -- Insert the source guard
      v_func_src := substring(v_func_src from 1 for v_insert_pos) ||
        E'\n\n-- Guard: prevent editing imported or system-generated journal entries\n' ||
        E'IF current_setting(''role'') <> ''service_role'' THEN\n' ||
        E'  IF EXISTS (SELECT 1 FROM journal_entries WHERE id = p_entry_id AND source IN (''import'', ''system'')) THEN\n' ||
        E'    RAISE EXCEPTION ''Cannot edit imported or system-generated journal entry'';\n' ||
        E'  END IF;\n' ||
        E'END IF;\n' ||
        substring(v_func_src from v_insert_pos + 1);
    END IF;
    
    -- Execute the updated function definition
    EXECUTE 'CREATE OR REPLACE FUNCTION update_journal_entry(p_entry_id uuid, p_description text, p_memo text, p_lines journal_line_update[]) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS ' || quote_literal(v_func_src);
  END IF;
END
$func$;