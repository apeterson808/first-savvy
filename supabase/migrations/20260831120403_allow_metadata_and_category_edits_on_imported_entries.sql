/*
# Allow metadata + category edits on imported journal entries

Imported journal entries (source = 'import') should have locked amounts but
still allow the user to:
  - Edit the description
  - Add/edit a memo
  - Change the category account on a line (recategorize)

This migration creates two focused RPC functions that work on ALL journal entries
regardless of source, but only touch metadata fields — never amounts.

## Security
- These functions never modify debit_amount or credit_amount.
- Access is verified via profile_memberships.
- No RLS changes, no table structure changes.
*/

-- 1) Update journal entry description and/or memo (works for all sources)
CREATE OR REPLACE FUNCTION update_journal_entry_metadata(
  p_entry_id uuid,
  p_description text DEFAULT NULL,
  p_memo text DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_profile_id uuid;
  v_user_id uuid;
BEGIN
  v_user_id := auth.uid();
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Not authenticated';
  END IF;

  SELECT je.profile_id INTO v_profile_id
  FROM journal_entries je
  WHERE je.id = p_entry_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Journal entry not found';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM profile_memberships
    WHERE profile_id = v_profile_id AND user_id = v_user_id
  ) THEN
    RAISE EXCEPTION 'Access denied to this journal entry';
  END IF;

  UPDATE journal_entries
  SET
    description = COALESCE(p_description, description),
    memo = COALESCE(p_memo, memo),
    edited_at = now(),
    edited_by = v_user_id,
    edit_count = edit_count + 1,
    updated_at = now()
  WHERE id = p_entry_id;

  RETURN jsonb_build_object('success', true, 'entry_id', p_entry_id);
END;
$$;

-- 2) Update the category account on a single journal entry line (recategorize)
--    Does NOT touch amounts. Works for all sources.
CREATE OR REPLACE FUNCTION update_journal_entry_line_category(
  p_line_id uuid,
  p_account_id uuid
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_profile_id uuid;
  v_user_id uuid;
  v_je_id uuid;
BEGIN
  v_user_id := auth.uid();
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Not authenticated';
  END IF;

  SELECT jel.profile_id, jel.journal_entry_id INTO v_profile_id, v_je_id
  FROM journal_entry_lines jel
  WHERE jel.id = p_line_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Journal entry line not found';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM profile_memberships
    WHERE profile_id = v_profile_id AND user_id = v_user_id
  ) THEN
    RAISE EXCEPTION 'Access denied';
  END IF;

  -- Verify the target account belongs to the same profile
  IF NOT EXISTS (
    SELECT 1 FROM user_chart_of_accounts
    WHERE id = p_account_id AND profile_id = v_profile_id
  ) THEN
    RAISE EXCEPTION 'Target account not found in this profile';
  END IF;

  UPDATE journal_entry_lines
  SET account_id = p_account_id
  WHERE id = p_line_id;

  -- Also update the transaction's category_account_id if this line is the category line
  UPDATE transactions
  SET category_account_id = p_account_id
  WHERE current_journal_entry_id = v_je_id
    AND category_account_id IN (
      SELECT account_id FROM journal_entry_lines
      WHERE journal_entry_id = v_je_id
        AND id = p_line_id
    );

  -- Mark the journal entry as edited
  UPDATE journal_entries
  SET edited_at = now(),
      edited_by = v_user_id,
      edit_count = edit_count + 1,
      updated_at = now()
  WHERE id = v_je_id;

  RETURN jsonb_build_object('success', true, 'line_id', p_line_id);
END;
$$;

-- Grant execute to authenticated users
GRANT EXECUTE ON FUNCTION update_journal_entry_metadata(uuid, text, text) TO authenticated;
GRANT EXECUTE ON FUNCTION update_journal_entry_line_category(uuid, uuid) TO authenticated;