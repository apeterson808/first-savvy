/*
# Protect every journal entry update function overload

Adds the imported/system source check to the older update_journal_entry
signature while preserving its existing optional edit-reason default.

## Security
- Imported and system-generated journal entries cannot be changed through this
  update function by a normal authenticated user.
- No tables, columns, or RLS policies are changed.
*/

DO $migration$
DECLARE
  v_source text;
  v_guard text := E'\n\n-- Prevent editing imported or system-generated journal entries\nIF current_setting(''role'') <> ''service_role'' THEN\n  IF EXISTS (SELECT 1 FROM journal_entries WHERE id = p_entry_id AND source IN (''import'', ''system'')) THEN\n    RAISE EXCEPTION ''Cannot edit imported or system-generated journal entry'';\n  END IF;\nEND IF;\n';
BEGIN
  SELECT p.prosrc INTO v_source
  FROM pg_proc p
  JOIN pg_namespace n ON p.pronamespace = n.oid
  WHERE n.nspname = 'public'
    AND p.proname = 'update_journal_entry'
    AND pg_get_function_identity_arguments(p.oid) = 'p_entry_id uuid, p_new_description text, p_lines journal_line_update[], p_edit_reason text';

  IF v_source IS NULL THEN
    RAISE EXCEPTION 'Expected update_journal_entry overload was not found';
  END IF;

  IF v_source NOT LIKE '%Cannot edit imported or system-generated journal entry%' THEN
    v_source := replace(v_source, '-- Check if entry date is in a locked period', v_guard || E'\n-- Check if entry date is in a locked period');

    EXECUTE 'CREATE OR REPLACE FUNCTION public.update_journal_entry(p_entry_id uuid, p_new_description text, p_lines public.journal_line_update[], p_edit_reason text DEFAULT NULL::text) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS ' || quote_literal(v_source);
  END IF;
END
$migration$;