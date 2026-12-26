-- Run in the intended production project's SQL Editor. Reads no booking records.
begin read only;

with target as (
  select to_regprocedure('public.dpe_booking_lease(text,uuid,boolean)') as lease,
         to_regclass('public.kv_store_e4d9f7d7') as store
)
select lease::text as installed_signature,
       pg_get_function_arguments(lease) as rpc_arguments,
       pg_get_function_result(lease) as rpc_result,
       coalesce(p.proargnames = array['p_booking', 'p_owner', 'p_release']
         and p.prorettype = 'boolean'::regtype and not p.proretset, false) as edge_contract_matches,
       coalesce(not p.prosecdef and 'search_path=""' = any(p.proconfig), false) as expected_security_mode,
       coalesce(has_function_privilege('service_role', lease, 'EXECUTE'), false) as service_role_can_execute,
       coalesce(not has_function_privilege('anon', lease, 'EXECUTE')
         and not has_function_privilege('authenticated', lease, 'EXECUTE')
         and not exists (
           select from aclexplode(coalesce(p.proacl, acldefault('f', p.proowner))) acl
           where acl.grantee = 0 and acl.privilege_type = 'EXECUTE'
         ), false) as no_public_or_client_execute,
       store::text as installed_store,
       coalesce(c.relrowsecurity, false) as store_rls_enabled,
       coalesce(not has_table_privilege('anon', store, 'SELECT,INSERT,UPDATE,DELETE')
         and not has_table_privilege('authenticated', store, 'SELECT,INSERT,UPDATE,DELETE'), false) as no_client_store_access,
       coalesce(has_table_privilege('service_role', store, 'SELECT')
         and has_table_privilege('service_role', store, 'INSERT')
         and has_table_privilege('service_role', store, 'UPDATE')
         and has_table_privilege('service_role', store, 'DELETE'), false) as service_role_store_grants,
       exists (select from pg_trigger where tgrelid = store
         and tgname = 'dpe_prevent_confirmed_overlap' and tgenabled in ('O', 'A')) as overlap_trigger_enabled,
       to_regclass('supabase_migrations.schema_migrations') is not null as cli_migration_history_exists
from target left join pg_proc p on p.oid = lease left join pg_class c on c.oid = store;

-- Detect alternate names, argument lists, or schemas instead of assuming that
-- a similarly named routine is compatible.
select n.nspname as schema_name, pg_get_function_arguments(p.oid) as arguments,
       pg_get_function_result(p.oid) as result
from pg_proc p join pg_namespace n on n.oid = p.pronamespace
where p.proname = 'dpe_booking_lease';

commit;
