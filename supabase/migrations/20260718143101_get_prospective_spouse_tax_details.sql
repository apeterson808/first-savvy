/*
  Returns marriage_date, filing_status, and state_of_residence for a given user_id.
  Used when the inviter is about to link someone as a spouse so we can pre-fill the
  Marriage & Tax form with the prospective spouse's existing data.

  SECURITY DEFINER is intentional: the caller is in the process of explicitly linking
  as spouses, so reading these minimal tax fields is appropriate.
*/
CREATE OR REPLACE FUNCTION public.get_prospective_spouse_tax_details(p_user_id uuid)
RETURNS TABLE (
  marriage_date date,
  filing_status text,
  state_of_residence text
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
BEGIN
  RETURN QUERY
  SELECT
    us.marriage_date,
    us.filing_status,
    us.state_of_residence
  FROM user_settings us
  WHERE us.id = p_user_id;
END;
$$;

GRANT EXECUTE ON FUNCTION public.get_prospective_spouse_tax_details(uuid) TO authenticated;
