-- Serializes operations on an individual booking across Edge Function instances.
-- Uses the existing private KV store; no existing booking row is rewritten.
create or replace function public.dpe_booking_lease(p_booking text, p_owner uuid, p_release boolean)
returns boolean
language plpgsql
security invoker
set search_path = ''
as $$
declare
  changed text;
  lease_key text := 'dpe-lease:' || p_booking;
begin
  if p_booking !~ '^booking_[a-zA-Z0-9_-]{4,100}$' or p_owner is null then
    return false;
  end if;
  if p_release then
    delete from public.kv_store_e4d9f7d7
    where key = lease_key and value->>'owner' = p_owner::text
    returning key into changed;
  else
    insert into public.kv_store_e4d9f7d7 as kv (key, value)
    values (lease_key, jsonb_build_object('owner', p_owner, 'expires', clock_timestamp() + interval '15 minutes'))
    on conflict (key) do update set value = excluded.value
    where (kv.value->>'expires')::timestamptz < clock_timestamp()
    returning key into changed;
  end if;
  return changed is not null;
end;
$$;
revoke all on function public.dpe_booking_lease(text, uuid, boolean) from public, anon, authenticated;
grant execute on function public.dpe_booking_lease(text, uuid, boolean) to service_role;
