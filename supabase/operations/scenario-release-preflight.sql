-- Run in the intended project's SQL Editor. Reads catalog metadata only.
-- Every check must be true before the Edge Function or frontend is deployed.
begin read only;

with objects as (
  select to_regclass('public.kv_store_e4d9f7d7') as store,
         to_regprocedure('public.dpe_booking_lease(text,uuid,boolean)') as lease,
         to_regprocedure('public.dpe_move_booking(text,boolean,jsonb)') as mover
), checks as (
select
  coalesce((select relrowsecurity from pg_class where oid = store), false) as private_store_rls,
  coalesce(not has_table_privilege('anon', store, 'SELECT,INSERT,UPDATE,DELETE')
    and not has_table_privilege('authenticated', store, 'SELECT,INSERT,UPDATE,DELETE'), false) as no_client_booking_access,
  coalesce(has_table_privilege('service_role', store, 'SELECT')
    and has_table_privilege('service_role', store, 'INSERT')
    and has_table_privilege('service_role', store, 'UPDATE')
    and has_table_privilege('service_role', store, 'DELETE'), false) as server_booking_access,
  exists (select from pg_trigger where tgrelid = store
    and tgname = 'dpe_prevent_confirmed_overlap' and tgenabled in ('O', 'A')) as overlap_trigger_enabled,
  coalesce(has_function_privilege('service_role', lease, 'EXECUTE')
    and not has_function_privilege('anon', lease, 'EXECUTE')
    and not has_function_privilege('authenticated', lease, 'EXECUTE')
    and exists (select from pg_proc where oid = lease and not prosecdef
      and prorettype = 'boolean'::regtype and not proretset
      and proargnames = array['p_booking', 'p_owner', 'p_release']), false) as server_only_booking_lease,
  coalesce(has_function_privilege('service_role', mover, 'EXECUTE')
    and not has_function_privilege('anon', mover, 'EXECUTE')
    and not has_function_privilege('authenticated', mover, 'EXECUTE')
    and exists (select from pg_proc where oid = mover and not prosecdef
      and prorettype = 'void'::regtype and not proretset
      and proargnames = array['p_booking', 'p_to_trash', 'p_value']), false) as server_only_booking_movement
from objects
)
select check_name as prerequisite, passed,
       case when passed then 'OK' else 'BLOCK RELEASE — verify migration ' || migration end as action
from checks cross join lateral (values
  ('Private booking table with RLS', private_store_rls, '20261223000000'),
  ('No client access to booking table', no_client_booking_access, '20261223000000'),
  ('Service role booking table CRUD', server_booking_access, '20261223000000'),
  ('Enabled confirmed-overlap trigger', overlap_trigger_enabled, '20261223000000'),
  ('Service-only booking lease RPC with exact signature', server_only_booking_lease, '20261226000000'),
  ('Service-only booking movement RPC with exact signature', server_only_booking_movement, '20261227000000')
) as result(check_name, passed, migration);

commit;
