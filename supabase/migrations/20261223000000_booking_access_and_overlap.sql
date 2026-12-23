-- No existing rows are changed. Apply before publishing the updated booking workflow.
alter table public.kv_store_e4d9f7d7 enable row level security;
revoke all on public.kv_store_e4d9f7d7 from public, anon, authenticated;

create or replace function public.dpe_booking_timeslot(data jsonb)
returns tsrange language plpgsql immutable set search_path = pg_catalog as $$
declare
  parts text[];
  day date;
  starts timestamp;
  ends timestamp;
begin
  day := (data->>'selectedDate')::date;
  if day is null then return null; end if;
  parts := regexp_match(data->>'selectedTime', '^([1-9]|1[0-2]):([0-5][0-9]) (AM|PM) - ([1-9]|1[0-2]):([0-5][0-9]) (AM|PM)$');
  if parts is null then return null; end if;
  starts := day + make_time((parts[1]::int % 12) + case when parts[3] = 'PM' then 12 else 0 end, parts[2]::int, 0);
  ends := day + make_time((parts[4]::int % 12) + case when parts[6] = 'PM' then 12 else 0 end, parts[5]::int, 0);
  if ends <= starts then return null; end if;
  return tsrange(starts, ends, '[)');
exception when invalid_datetime_format or datetime_field_overflow then return null;
end;
$$;

create or replace function public.dpe_prevent_confirmed_overlap()
returns trigger language plpgsql set search_path = pg_catalog, public as $$
declare
  proposed tsrange;
begin
  if left(new.key, 8) <> 'booking_' or new.value->>'status' is distinct from 'confirmed' then return new; end if;
  if tg_op = 'UPDATE' then
    if old.value->>'status' = 'confirmed'
       and old.value->>'selectedDate' is not distinct from new.value->>'selectedDate'
       and old.value->>'selectedTime' is not distinct from new.value->>'selectedTime' then return new; end if;
  end if;
  perform pg_advisory_xact_lock(814019661);
  proposed := public.dpe_booking_timeslot(new.value);
  if proposed is null then raise exception 'DPE_BOOKING_INVALID_TIME'; end if;
  if exists (
    select 1 from public.kv_store_e4d9f7d7 b
    where b.key <> new.key and left(b.key, 8) = 'booking_' and b.value->>'status' = 'confirmed'
      and b.value->>'selectedDate' = new.value->>'selectedDate'
      and coalesce(public.dpe_booking_timeslot(b.value) && proposed, true)
  ) then raise exception 'DPE_BOOKING_OVERLAP'; end if;
  return new;
end;
$$;

drop trigger if exists dpe_prevent_confirmed_overlap on public.kv_store_e4d9f7d7;
-- AFTER avoids running the INSERT check on unchanged confirmed records during an upsert.
create trigger dpe_prevent_confirmed_overlap after insert or update on public.kv_store_e4d9f7d7
for each row execute function public.dpe_prevent_confirmed_overlap();
