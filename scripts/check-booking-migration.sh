#!/bin/sh
# Disposable PostgreSQL only. No host ports, production URLs, credentials or data.
set -eu
root=$(CDPATH= cd -- "$(dirname -- "$0")/.." && pwd)
tmp=$(mktemp -d)
container=''
cleanup() {
  if [ -n "$container" ]; then docker rm -fv "$container" >/dev/null 2>&1 || true; fi
  rm -rf "$tmp"
}
trap cleanup EXIT
trap 'exit 130' INT
trap 'exit 143' TERM
container=$(docker run -d --network none -e POSTGRES_HOST_AUTH_METHOD=trust postgres:17-alpine)
pg() { docker exec -i "$container" psql -X -v ON_ERROR_STOP=1 -U postgres "$@"; }
for attempt in $(seq 1 30); do
  # Require TCP readiness inside the container, not the temporary init socket.
  if docker exec "$container" pg_isready -h 127.0.0.1 -U postgres >/dev/null 2>&1; then break; fi
  if [ "$attempt" -eq 30 ]; then echo 'PostgreSQL did not initialize' >&2; exit 1; fi
  sleep 1
done
pg -q <<'SQL'
CREATE ROLE anon;
CREATE ROLE authenticated;
CREATE ROLE service_role BYPASSRLS;
CREATE TABLE public.kv_store_e4d9f7d7 (key text PRIMARY KEY, value jsonb NOT NULL);
GRANT ALL ON public.kv_store_e4d9f7d7 TO PUBLIC, anon, authenticated, service_role;
INSERT INTO public.kv_store_e4d9f7d7 VALUES
 ('booking_legacy', '{"status":"confirmed","selectedDate":"2027-01-12","selectedTime":"9:00 AM - 10:00 AM","email":"legacy@example.test","calendarEventId":"legacy-event"}'),
 ('booking_legacy_bad_time', '{"status":"confirmed","selectedDate":"2027-01-13","selectedTime":"9:00 AM"}'),
 ('booking_one', '{"status":"pending","selectedDate":"2027-01-14","selectedTime":"9:00 AM - 10:00 AM"}'),
 ('booking_two', '{"status":"pending","selectedDate":"2027-01-14","selectedTime":"9:30 AM - 10:30 AM"}');
CREATE TABLE initial_bookings AS TABLE public.kv_store_e4d9f7d7;
SQL
docker exec "$container" pg_dump -U postgres -Fc postgres > "$tmp/pre-migration.dump"
docker exec "$container" createdb -U postgres recovery
docker exec -i "$container" pg_restore -U postgres -d recovery --exit-on-error < "$tmp/pre-migration.dump"
[ "$(pg -d recovery -Atc 'SELECT count(*) FROM public.kv_store_e4d9f7d7')" = 4 ]

migration="$root/supabase/migrations/20261223000000_booking_access_and_overlap.sql"
pg -q --single-transaction -f - < "$migration"
pg -q --single-transaction -f - < "$migration"
lease_migration="$root/supabase/migrations/20261226000000_booking_operation_leases.sql"
pg -q --single-transaction -f - < "$lease_migration"
pg -q --single-transaction -f - < "$lease_migration"
move_migration="$root/supabase/migrations/20261227000000_admin_booking_movement.sql"
pg -q --single-transaction -f - < "$move_migration"
pg -q --single-transaction -f - < "$move_migration"
pg -q <<'SQL'
DO $$
BEGIN
  IF EXISTS (SELECT * FROM initial_bookings EXCEPT SELECT * FROM public.kv_store_e4d9f7d7) THEN
    RAISE EXCEPTION 'Migration changed historical records';
  END IF;
  IF has_table_privilege('anon','public.kv_store_e4d9f7d7','SELECT,INSERT,UPDATE,DELETE')
  OR has_table_privilege('authenticated','public.kv_store_e4d9f7d7','SELECT,INSERT,UPDATE,DELETE') THEN
    RAISE EXCEPTION 'Direct applicant data access is enabled';
  END IF;
END $$;
DO $$
BEGIN
  IF has_function_privilege('anon','public.dpe_booking_lease(text,uuid,boolean)','EXECUTE')
     OR has_function_privilege('authenticated','public.dpe_booking_lease(text,uuid,boolean)','EXECUTE') THEN
    RAISE EXCEPTION 'Booking lease RPC is publicly callable';
  END IF;
  IF has_function_privilege('anon','public.dpe_move_booking(text,boolean,jsonb)','EXECUTE')
     OR has_function_privilege('authenticated','public.dpe_move_booking(text,boolean,jsonb)','EXECUTE') THEN
    RAISE EXCEPTION 'Booking move RPC is publicly callable';
  END IF;
END $$;
SET ROLE service_role;
DO $$
DECLARE
  owner_one uuid := '00000000-0000-4000-8000-000000000001';
  owner_two uuid := '00000000-0000-4000-8000-000000000002';
BEGIN
  IF NOT public.dpe_booking_lease('booking_legacy', owner_one, false) THEN
    RAISE EXCEPTION 'Lease could not be acquired';
  END IF;
  IF public.dpe_booking_lease('booking_legacy', owner_two, false) OR
     public.dpe_booking_lease('booking_legacy', owner_two, true) THEN
    RAISE EXCEPTION 'Lease is not owner-scoped';
  END IF;
  IF NOT public.dpe_booking_lease('booking_legacy', owner_one, true) THEN
    RAISE EXCEPTION 'Lease could not be released';
  END IF;
  IF NOT public.dpe_booking_lease('booking_legacy', owner_two, false) THEN
    RAISE EXCEPTION 'Lease could not be reacquired';
  END IF;
  UPDATE public.kv_store_e4d9f7d7 SET value = jsonb_set(value,'{expires}',to_jsonb(clock_timestamp() - interval '1 second'))
    WHERE key = 'dpe-lease:booking_legacy';
  IF NOT public.dpe_booking_lease('booking_legacy', owner_one, false) THEN
    RAISE EXCEPTION 'Expired lease could not be renewed';
  END IF;
  PERFORM public.dpe_booking_lease('booking_legacy', owner_one, true);
END $$;
INSERT INTO public.kv_store_e4d9f7d7(key,value)
SELECT key, value || '{"notes":"edited without moving"}' FROM public.kv_store_e4d9f7d7 WHERE key = 'booking_legacy_bad_time'
ON CONFLICT (key) DO UPDATE SET value = excluded.value;
INSERT INTO public.kv_store_e4d9f7d7 VALUES
 ('booking_adjacent','{"status":"confirmed","selectedDate":"2027-01-12","selectedTime":"10:00 AM - 11:00 AM"}');
SQL

# Hold the first confirmation open while the second session tries to commit.
pg -q <<'SQL' > "$tmp/first.log" 2>&1 &
BEGIN;
SET ROLE service_role;
UPDATE public.kv_store_e4d9f7d7 SET value = value || '{"status":"confirmed"}' WHERE key = 'booking_one';
SELECT pg_sleep(4);
COMMIT;
SQL
first=$!
ready=0
for attempt in $(seq 1 20); do
  if [ "$(pg -Atc "SELECT count(*) FROM pg_locks WHERE locktype = 'advisory' AND objid = 814019661 AND granted")" = 1 ]; then ready=1; break; fi
  sleep 0.1
done
[ "$ready" -eq 1 ]
if pg -q <<'SQL' > "$tmp/second.log" 2>&1
SET ROLE service_role;
UPDATE public.kv_store_e4d9f7d7 SET value = value || '{"status":"confirmed"}' WHERE key = 'booking_two';
SQL
then
  echo 'Overlapping confirmation was accepted' >&2
  exit 1
fi
wait "$first"
grep -q 'DPE_BOOKING_OVERLAP' "$tmp/second.log"
[ "$(pg -Atc "SELECT value->>'status' FROM public.kv_store_e4d9f7d7 WHERE key IN ('booking_one','booking_two') ORDER BY key")" = "$(printf 'confirmed\npending')" ]

pg -q <<'SQL'
SET ROLE service_role;
DO $$
BEGIN
  BEGIN
    UPDATE public.kv_store_e4d9f7d7 SET value = value || '{"selectedDate":"2027-01-12"}' WHERE key = 'booking_one';
    RAISE EXCEPTION 'Conflicting reschedule succeeded';
  EXCEPTION WHEN raise_exception THEN
    IF SQLERRM <> 'DPE_BOOKING_OVERLAP' THEN RAISE; END IF;
  END;
  BEGIN
    INSERT INTO public.kv_store_e4d9f7d7 VALUES
      ('booking_restored','{"status":"confirmed","selectedDate":"2027-01-12","selectedTime":"9:30 AM - 10:30 AM"}');
    RAISE EXCEPTION 'Conflicting restore succeeded';
  EXCEPTION WHEN raise_exception THEN
    IF SQLERRM <> 'DPE_BOOKING_OVERLAP' THEN RAISE; END IF;
  END;
  UPDATE public.kv_store_e4d9f7d7 SET value = value || '{"status":"cancelled"}' WHERE key = 'booking_one';
  UPDATE public.kv_store_e4d9f7d7 SET value = value || '{"status":"confirmed"}' WHERE key = 'booking_two';
END $$;
DO $$
DECLARE
  payload jsonb := '{"bookingId":"booking_move_test","status":"cancelled","history":[{"action":"fictional"}]}';
BEGIN
  INSERT INTO public.kv_store_e4d9f7d7 VALUES ('booking_move_test', payload), ('deleted_booking_move_test', payload);
  BEGIN
    PERFORM public.dpe_move_booking('booking_move_test', true, payload);
    RAISE EXCEPTION 'Duplicate destination was overwritten';
  EXCEPTION WHEN unique_violation THEN NULL;
  END;
  IF NOT EXISTS (SELECT 1 FROM public.kv_store_e4d9f7d7 WHERE key='booking_move_test') THEN RAISE EXCEPTION 'Failed move lost source'; END IF;
  DELETE FROM public.kv_store_e4d9f7d7 WHERE key='deleted_booking_move_test';
  PERFORM public.dpe_move_booking('booking_move_test', true, payload);
  IF EXISTS (SELECT 1 FROM public.kv_store_e4d9f7d7 WHERE key='booking_move_test') THEN RAISE EXCEPTION 'Move left two copies'; END IF;
  PERFORM public.dpe_move_booking('booking_move_test', false, payload);
  IF NOT EXISTS (SELECT 1 FROM public.kv_store_e4d9f7d7 WHERE key='booking_move_test' AND value=payload) THEN RAISE EXCEPTION 'History not preserved'; END IF;
END $$;
SQL
echo 'PostgreSQL migrations passed: backup/restore, unchanged legacy rows, RLS/grants, leases, simultaneous confirmations, conflicting reschedules, slot release, and atomic Trash/restore.'
