/*
# Add edit tracking columns to journal_entries and fix update function

## Changes

1. New Columns on `journal_entries`
   - `edited_at` (timestamptz, nullable) — timestamp of the last edit
   - `edited_by` (uuid, nullable, references auth.users) — who made the last edit
   - `edit_count` (integer, default 0) — how many times the entry has been edited

2. Fix `update_journal_entry_with_lines`
   - Drop the old 4-arg overload (no memo, no audit logging) so only the 5-arg version remains
   - The 5-arg version already writes to audit_logs with entity_type='journal_entry'
   - The 5-arg version already sets edited_at, edited_by, edit_count — but those columns
     don't exist yet, which is why saves crash. This migration adds them.

3. Update `get_journal_entry_with_lines`
   - Return edited_at, edited_by, and edit_count in the JSON response so the frontend
     can display edit metadata

## Security
   - No RLS policy changes. Existing policies on journal_entries remain unchanged.
   - No new tables created.

## Important Notes
   - The old 4-arg overload is dropped first to avoid ambiguity when the frontend calls
     the function with 5 arguments.
   - All columns use IF NOT EXISTS guards so re-running is safe.
*/

-- Add tracking columns
ALTER TABLE journal_entries
  ADD COLUMN IF NOT EXISTS edited_at timestamptz,
  ADD COLUMN IF NOT EXISTS edited_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS edit_count integer NOT NULL DEFAULT 0;

-- Drop the old 4-arg overload (no memo parameter, no audit logging)
DROP FUNCTION IF EXISTS public.update_journal_entry_with_lines(uuid, uuid, text, jsonb);

-- Recreate the 5-arg version with proper audit logging
-- (drop + recreate to ensure the function body references the now-existing columns)
DROP FUNCTION IF EXISTS public.update_journal_entry_with_lines(uuid, uuid, text, text, jsonb);

CREATE OR REPLACE FUNCTION public.update_journal_entry_with_lines(
  p_entry_id uuid,
  p_profile_id uuid,
  p_description text,
  p_memo text,
  p_lines jsonb
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  v_user_id uuid;
  v_line jsonb;
  v_result jsonb;
  v_total_debits numeric := 0;
  v_total_credits numeric := 0;
BEGIN
  v_user_id := auth.uid();

  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Not authenticated';
  END IF;

  -- Verify user has access to this profile
  IF NOT EXISTS (
    SELECT 1 FROM profile_memberships
    WHERE profile_id = p_profile_id
    AND user_id = v_user_id
  ) THEN
    RAISE EXCEPTION 'Access denied to this profile';
  END IF;

  -- Verify entry exists and belongs to profile
  IF NOT EXISTS (
    SELECT 1 FROM journal_entries
    WHERE id = p_entry_id
    AND profile_id = p_profile_id
  ) THEN
    RAISE EXCEPTION 'Journal entry not found';
  END IF;

  -- Check if entry is locked
  IF EXISTS (
    SELECT 1 FROM journal_entries
    WHERE id = p_entry_id
    AND status = 'locked'
  ) THEN
    RAISE EXCEPTION 'Cannot edit locked journal entry';
  END IF;

  -- Only allow editing manual or opening_balance entries
  IF NOT EXISTS (
    SELECT 1 FROM journal_entries
    WHERE id = p_entry_id
    AND source IN ('manual', 'opening_balance')
  ) THEN
    RAISE EXCEPTION 'Only manual and opening balance journal entries can be edited';
  END IF;

  -- Calculate totals and validate balance
  FOR v_line IN SELECT * FROM jsonb_array_elements(p_lines)
  LOOP
    v_total_debits := v_total_debits + COALESCE((v_line->>'debit_amount')::numeric, 0);
    v_total_credits := v_total_credits + COALESCE((v_line->>'credit_amount')::numeric, 0);
  END LOOP;

  -- Validate balance
  IF ABS(v_total_debits - v_total_credits) > 0.01 THEN
    RAISE EXCEPTION 'Journal entry is not balanced. Debits: %, Credits: %', v_total_debits, v_total_credits;
  END IF;

  -- Update journal entry header
  UPDATE journal_entries
  SET
    description = p_description,
    memo = p_memo,
    updated_at = now(),
    edited_at = now(),
    edited_by = v_user_id,
    edit_count = edit_count + 1
  WHERE id = p_entry_id;

  -- Update journal entry lines
  FOR v_line IN SELECT * FROM jsonb_array_elements(p_lines)
  LOOP
    UPDATE journal_entry_lines
    SET
      debit_amount = COALESCE((v_line->>'debit_amount')::numeric, 0),
      credit_amount = COALESCE((v_line->>'credit_amount')::numeric, 0),
      description = v_line->>'description'
    WHERE id = (v_line->>'id')::uuid
    AND journal_entry_id = p_entry_id;
  END LOOP;

  -- Update account balances
  PERFORM update_account_balance_from_journal(p_entry_id);

  -- Log the edit in audit trail
  INSERT INTO audit_logs (
    profile_id,
    user_id,
    action,
    entity_type,
    entity_id,
    description,
    metadata
  ) VALUES (
    p_profile_id,
    v_user_id,
    'edit_journal_entry',
    'journal_entry',
    p_entry_id,
    'Journal entry edited',
    jsonb_build_object(
      'description', p_description,
      'memo', p_memo,
      'total_debits', v_total_debits,
      'total_credits', v_total_credits
    )
  );

  -- Return updated entry
  SELECT jsonb_build_object(
    'id', id,
    'entry_number', entry_number,
    'description', description,
    'memo', memo,
    'updated_at', updated_at,
    'edited_at', edited_at,
    'edit_count', edit_count
  ) INTO v_result
  FROM journal_entries
  WHERE id = p_entry_id;

  RETURN v_result;
END;
$function$;

-- Update get_journal_entry_with_lines to return edit tracking fields
CREATE OR REPLACE FUNCTION public.get_journal_entry_with_lines(p_entry_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
SET search_path TO 'public'
AS $function$
DECLARE
  v_result jsonb;
BEGIN
  SELECT jsonb_build_object(
    'id',                  je.id,
    'profile_id',          je.profile_id,
    'user_id',             je.user_id,
    'created_by_user_id',  je.created_by_user_id,
    'entry_date',          je.entry_date,
    'entry_number',        je.entry_number,
    'description',         je.description,
    'memo',                je.memo,
    'entry_type',          je.entry_type,
    'source',              je.source,
    'status',              je.status,
    'created_at',          je.created_at,
    'updated_at',          je.updated_at,
    'edited_at',           je.edited_at,
    'edited_by',           je.edited_by,
    'edit_count',          je.edit_count,
    'transaction_id',      t.id,
    'lines', (
      SELECT jsonb_agg(
        jsonb_build_object(
          'id',            jel.id,
          'line_number',   jel.line_number,
          'account_id',    jel.account_id,
          'account_number',ucoa.account_number,
          'account_name',  COALESCE(ucoa.display_name, tmpl.display_name),
          'account_icon',  ucoa.icon,
          'account_color', ucoa.color,
          'debit_amount',  jel.debit_amount,
          'credit_amount', jel.credit_amount,
          'description',   jel.description
        ) ORDER BY jel.line_number
      )
      FROM journal_entry_lines jel
      JOIN user_chart_of_accounts ucoa ON jel.account_id = ucoa.id
      LEFT JOIN chart_of_accounts_templates tmpl ON ucoa.template_account_number = tmpl.account_number
      WHERE jel.journal_entry_id = je.id
    ),
    'total_debits', (
      SELECT COALESCE(SUM(debit_amount), 0)
      FROM journal_entry_lines WHERE journal_entry_id = je.id
    ),
    'total_credits', (
      SELECT COALESCE(SUM(credit_amount), 0)
      FROM journal_entry_lines WHERE journal_entry_id = je.id
    )
  ) INTO v_result
  FROM journal_entries je
  LEFT JOIN transactions t ON (t.journal_entry_id = je.id OR t.current_journal_entry_id = je.id)
  WHERE je.id = p_entry_id
  LIMIT 1;

  RETURN v_result;
END;
$function$;
