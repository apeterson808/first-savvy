-- Backfill preview function: shows which user accounts would get template_id set
-- Only matches rows where is_user_created = false AND template_id IS NULL
-- Flags ambiguous (multiple template matches) and unmatched rows
CREATE OR REPLACE FUNCTION public.preview_template_backfill()
RETURNS TABLE(
  user_account_id uuid,
  profile_id uuid,
  account_number integer,
  sub_account_order smallint,
  display_name text,
  matched_template_id uuid,
  matched_template_name text,
  status text
)
LANGUAGE sql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
  SELECT
    ucoa.id AS user_account_id,
    ucoa.profile_id,
    ucoa.account_number,
    ucoa.sub_account_order,
    ucoa.display_name,
    at.id AS matched_template_id,
    at.default_display_name AS matched_template_name,
    CASE
      WHEN at.id IS NULL THEN 'unmatched'
      WHEN COUNT(at.id) OVER (PARTITION BY ucoa.account_number, ucoa.sub_account_order) > 1 THEN 'ambiguous'
      ELSE 'matched'
    END AS status
  FROM user_chart_of_accounts ucoa
  LEFT JOIN account_templates at
    ON at.account_number = ucoa.account_number
    AND at.sub_order = ucoa.sub_account_order
  WHERE ucoa.is_user_created = false
    AND ucoa.template_id IS NULL
  ORDER BY ucoa.account_number, ucoa.sub_account_order;
$$;

-- Backfill execute function: sets template_id for matched rows only
-- Skips unmatched and ambiguous rows
CREATE OR REPLACE FUNCTION public.execute_template_backfill()
RETURNS TABLE(
  updated_count bigint,
  skipped_unmatched bigint,
  skipped_ambiguous bigint
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  v_updated bigint := 0;
  v_unmatched bigint := 0;
  v_ambiguous bigint := 0;
BEGIN
  -- Count unmatched
  SELECT COUNT(*) INTO v_unmatched
  FROM user_chart_of_accounts ucoa
  LEFT JOIN account_templates at
    ON at.account_number = ucoa.account_number
    AND at.sub_order = ucoa.sub_account_order
  WHERE ucoa.is_user_created = false
    AND ucoa.template_id IS NULL
    AND at.id IS NULL;

  -- Count ambiguous (multiple template matches for same account_number + sub_order)
  SELECT COUNT(*) INTO v_ambiguous
  FROM (
    SELECT ucoa.id
    FROM user_chart_of_accounts ucoa
    JOIN account_templates at
      ON at.account_number = ucoa.account_number
      AND at.sub_order = ucoa.sub_account_order
    WHERE ucoa.is_user_created = false
      AND ucoa.template_id IS NULL
    GROUP BY ucoa.id
    HAVING COUNT(at.id) > 1
  ) subq;

  -- Execute updates for unambiguous matches only
  UPDATE user_chart_of_accounts ucoa
  SET template_id = at.id,
      updated_at = now()
  FROM account_templates at
  WHERE at.account_number = ucoa.account_number
    AND at.sub_order = ucoa.sub_account_order
    AND ucoa.is_user_created = false
    AND ucoa.template_id IS NULL
    AND ucoa.id NOT IN (
      SELECT ucoa2.id
      FROM user_chart_of_accounts ucoa2
      JOIN account_templates at2
        ON at2.account_number = ucoa2.account_number
        AND at2.sub_order = ucoa2.sub_account_order
      WHERE ucoa2.is_user_created = false
        AND ucoa2.template_id IS NULL
      GROUP BY ucoa2.id
      HAVING COUNT(at2.id) > 1
    );

  GET DIAGNOSTICS v_updated = ROW_COUNT;

  RETURN QUERY SELECT v_updated, v_unmatched, v_ambiguous;
END;
$function$;
