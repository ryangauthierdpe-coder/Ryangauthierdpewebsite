-- Run in the intended project's SQL Editor. Reads catalog metadata only.
-- Every check must be true before the Edge Function is deployed.
begin read only;

with objects as (
  select to_regclass('public.kv_store_e4d9f7d7') as store,
         to_regprocedure('public.dpe_booking_lease(text,uuid,boolean)') as lease,
         to_regprocedure('public.dpe_move_booking(text,boolean,jsonb)') as mover
)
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
    and not has_function_privilege('authenticated', lease, 'EXECUTE'), false) as server_only_booking_lease,
  coalesce(has_function_privilege('service_role', mover, 'EXECUTE')
    and not has_function_privilege('anon', mover, 'EXECUTE')
    and not has_function_privilege('authenticated', mover, 'EXECUTE'), false) as server_only_booking_movement
from objects;

commit;
