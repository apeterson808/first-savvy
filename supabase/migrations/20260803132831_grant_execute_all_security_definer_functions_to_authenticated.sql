DO $$
DECLARE
  func_record record;
BEGIN
  FOR func_record IN
    SELECT p.oid
    FROM pg_proc p
    JOIN pg_namespace n ON p.pronamespace = n.oid
    WHERE n.nspname = 'public'
    AND p.prokind = 'f'
    AND p.prosecdef = true
    AND NOT has_function_privilege('authenticated', p.oid, 'execute')
  LOOP
    EXECUTE format('GRANT EXECUTE ON FUNCTION %s TO authenticated', func_record.oid::regprocedure);
  END LOOP;
END $$;