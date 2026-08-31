DO $$
DECLARE
  v_definition text;
BEGIN
  SELECT pg_get_functiondef(p.oid)
  INTO v_definition
  FROM pg_proc p
  JOIN pg_namespace n ON n.oid = p.pronamespace
  WHERE n.nspname = 'public'
    AND p.proname = 'rpc_post_transaction'
    AND pg_get_function_identity_arguments(p.oid) = 'p_transaction_id uuid';

  IF v_definition IS NULL THEN
    RAISE EXCEPTION 'rpc_post_transaction(uuid) was not found';
  END IF;

  v_definition := replace(v_definition, 'transactions', 'public.transactions');
  EXECUTE v_definition;
END $$;