/*
# Fix import_demo_transactions access check

has_profile_access() checks auth.uid() which is NULL even for service_role.
Skip the access check when the caller is service_role (matching the pattern
used by prevent_transaction_delete and prevent_system_account_updates).
*/

CREATE OR REPLACE FUNCTION public.import_demo_transactions(
  p_profile_id uuid,
  p_bank_account_id uuid,
  p_transactions jsonb
)
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  v_inserted integer;
BEGIN
  -- Allow service_role to bypass the access check (for reset/maintenance functions)
  IF current_setting('role') <> 'service_role' THEN
    IF NOT has_profile_access(p_profile_id) THEN
      RAISE EXCEPTION 'Profile access denied';
    END IF;
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM user_chart_of_accounts
    WHERE id = p_bank_account_id
      AND profile_id = p_profile_id
      AND is_active = true
  ) THEN
    RAISE EXCEPTION 'Bank account not found';
  END IF;

  WITH inserted AS (
    INSERT INTO transactions (
      profile_id,
      user_id,
      bank_account_id,
      date,
      description,
      original_description,
      amount,
      type,
      status,
      source,
      fitid,
      include_in_reports
    )
    SELECT
      p_profile_id,
      auth.uid(),
      p_bank_account_id,
      item.txn_date,
      item.description,
      item.description,
      item.amount,
      CASE WHEN item.amount > 0 THEN 'income' ELSE 'expense' END,
      'pending',
      'api',
      item.fitid,
      true
    FROM jsonb_to_recordset(COALESCE(p_transactions, '[]'::jsonb)) AS item(
      txn_date date,
      description text,
      amount numeric,
      fitid text
    )
    WHERE item.txn_date IS NOT NULL
      AND item.description IS NOT NULL
      AND item.amount IS NOT NULL
      AND item.fitid IS NOT NULL
    ON CONFLICT (bank_account_id, fitid) WHERE fitid IS NOT NULL DO NOTHING
    RETURNING id
  )
  SELECT count(*) INTO v_inserted FROM inserted;

  RETURN v_inserted;
END;
$function$;

REVOKE ALL ON FUNCTION public.import_demo_transactions(uuid, uuid, jsonb) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.import_demo_transactions(uuid, uuid, jsonb) TO authenticated;
