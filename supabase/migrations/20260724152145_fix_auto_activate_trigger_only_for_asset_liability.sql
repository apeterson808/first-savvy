-- The auto_activate_chart_account trigger should only force is_active=true
-- for asset/liability accounts (bank accounts with balances), not for
-- income/expense categories that users may want to deactivate.
CREATE OR REPLACE FUNCTION public.auto_activate_chart_account()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $function$
BEGIN
  -- Only auto-activate asset/liability accounts (bank accounts)
  -- Income/expense categories should respect the user's is_active choice
  IF NEW.class IN ('asset', 'liability') THEN
    IF (NEW.current_balance IS NOT NULL AND NEW.current_balance != 0)
    OR NEW.institution_name IS NOT NULL THEN
      NEW.is_active = true;
    END IF;
  END IF;

  RETURN NEW;
END;
$function$;
