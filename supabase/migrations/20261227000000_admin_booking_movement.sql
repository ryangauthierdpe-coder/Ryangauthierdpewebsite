-- Atomically move the existing private record; no backfill or record rewrite.
create or replace function public.dpe_move_booking(p_booking text, p_to_trash boolean, p_value jsonb)
returns void language plpgsql security invoker set search_path = ''
as $$
declare
  source_key text := case when p_to_trash then p_booking else 'deleted_' || p_booking end;
  destination_key text := case when p_to_trash then 'deleted_' || p_booking else p_booking end;
begin
  if p_booking !~ '^booking_[a-zA-Z0-9_-]{4,100}$' or p_value->>'bookingId' is distinct from p_booking then
    raise exception 'Invalid booking move';
  end if;
  delete from public.kv_store_e4d9f7d7 where key = source_key;
  if not found then raise exception 'Booking source missing'; end if;
  insert into public.kv_store_e4d9f7d7(key, value) values(destination_key, p_value);
end;
$$;
revoke all on function public.dpe_move_booking(text, boolean, jsonb) from public, anon, authenticated;
grant execute on function public.dpe_move_booking(text, boolean, jsonb) to service_role;
