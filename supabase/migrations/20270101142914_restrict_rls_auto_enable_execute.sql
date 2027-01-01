DO $guard$
BEGIN
 IF NOT EXISTS (SELECT 1 FROM pg_proc p JOIN pg_event_trigger e ON e.evtfoid=p.oid WHERE p.oid='public.rls_auto_enable()'::regprocedure AND p.prorettype='event_trigger'::regtype AND e.evtname='ensure_rls' AND e.evtenabled='O') THEN
   RAISE EXCEPTION 'Unexpected automatic RLS trigger; stop';
 END IF;
END $guard$;
REVOKE EXECUTE ON FUNCTION public.rls_auto_enable() FROM PUBLIC, anon, authenticated;
DO $verify$
BEGIN
 IF has_function_privilege('anon','public.rls_auto_enable()','EXECUTE') OR has_function_privilege('authenticated','public.rls_auto_enable()','EXECUTE') THEN
   RAISE EXCEPTION 'Unexpected inherited execute privilege';
 END IF;
END $verify$;
