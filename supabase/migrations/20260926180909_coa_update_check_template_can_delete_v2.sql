-- Updated check_template_can_delete: check template_id first, fall back to (account_number, sub_order)
CREATE OR REPLACE FUNCTION public.check_template_can_delete(p_template_id uuid)
RETURNS TABLE(can_delete boolean, reference_count bigint)
LANGUAGE sql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
  WITH refs AS (
    SELECT 1 AS ref
    FROM user_chart_of_accounts
    WHERE template_id = p_template_id
    UNION ALL
    SELECT 1 AS ref
    FROM user_chart_of_accounts ucoa
    JOIN account_templates at ON at.account_number = ucoa.account_number AND at.sub_order = ucoa.sub_account_order
    WHERE at.id = p_template_id
    AND ucoa.template_id IS NULL
  )
  SELECT
    CASE WHEN COUNT(*) = 0 THEN true ELSE false END AS can_delete,
    COUNT(*) AS reference_count
  FROM refs;
$$;
