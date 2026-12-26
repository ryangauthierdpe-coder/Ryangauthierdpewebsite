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
lock_preflight="$root/supabase/operations/booking-lock-preflight.sql"
[ "$(pg -qAt -f - < "$lock_preflight" | cut -d '|' -f 4-7)" = 'f|f|f|f' ]
release_preflight="$root/supabase/operations/scenario-release-preflight.sql"
[ "$(pg -qAt -f - < "$release_preflight" | grep -c 'BLOCK RELEASE')" = 2 ]
pg -q --single-transaction -f - < "$lease_migration"
pg -q --single-transaction -f - < "$lease_migration"
[ "$(pg -qAt -f - < "$lock_preflight" | sed -n '1p' | cut -d '|' -f 4-12)" = 't|t|t|t|kv_store_e4d9f7d7|t|t|t|t' ]
move_migration="$root/supabase/migrations/20261227000000_admin_booking_movement.sql"
pg -q --single-transaction -f - < "$move_migration"
pg -q --single-transaction -f - < "$move_migration"
[ "$(pg -qAt -f - < "$release_preflight" | grep -c '|t|OK$')" = 6 ]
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
  IF NOT public.dpe_booking_lease('booking_scenario_digest_2027-01-10', owner_one, false)
    OR public.dpe_booking_lease('booking_scenario_digest_2027-01-10', owner_two, false) THEN
    RAISE EXCEPTION 'Digest lease could not serialize parallel invocations';
  END IF;
  INSERT INTO public.kv_store_e4d9f7d7 VALUES ('scenario_digest_2027-01-10', '{"status":"unverified"}');
  PERFORM public.dpe_booking_lease('booking_scenario_digest_2027-01-10', owner_one, true);
  IF NOT public.dpe_booking_lease('booking_scenario_presets', owner_one, false) THEN
    RAISE EXCEPTION 'Preset lease could not be acquired';
  END IF;
  PERFORM public.dpe_booking_lease('booking_scenario_presets', owner_one, true);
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

# Run the exact operator SQL against local doubles for Cron, Vault, and pg_net.
# No network effects; the job body records a marker instead of making a request.
digest_install="$root/supabase/operations/install-scenario-digest.sql"
digest_verify="$root/supabase/operations/verify-scenario-digest.sql"
if pg -q -f - < "$digest_install" > "$tmp/missing-cron.log" 2>&1; then
  echo 'Digest setup did not reject missing Cron' >&2; exit 1
fi
grep -q 'prerequisite missing: enable Supabase Cron' "$tmp/missing-cron.log"
pg -q <<'SQL'
create schema cron;
create schema vault;
create schema net;
create schema graphql_public;
create table net.http_request_queue (id bigint primary key, headers jsonb);
grant usage on schema net to anon, authenticated;
grant select on net.http_request_queue to public, anon;
grant select (headers) on net.http_request_queue to authenticated;
grant select, insert on net.http_request_queue to service_role;
create table cron.job (jobid bigint generated always as identity primary key, jobname text unique, schedule text, command text, active boolean, username text default current_user);
create table cron.job_run_details (jobid bigint);
create table vault.secrets (name text primary key, fixture text, id uuid default gen_random_uuid());
create view vault.decrypted_secrets as select name, fixture as decrypted_secret from vault.secrets;
insert into vault.secrets(name, fixture) values
  ('dpe_scenario_project_url', 'https://abcdefghijklmnopqrst.supabase.co'),
  ('dpe_scenario_gateway_anon', 'fixture.eyJyb2xlIjoiYW5vbiIsInJlZiI6ImFiY2RlZmdoaWprbG1ub3BxcnN0In0.fixture'),
  ('dpe_scenario_digest_token', repeat('a', 64)),
  ('dpe_scenario_service_role', 'obsolete-fixture');
insert into cron.job(jobname, schedule, command, active) values
  ('dpe-practical-test-scenario-digest', '0 12,13 * * *', 'old job using dpe_scenario_service_role', false);
create table digest_fixture_original_job as select jobid from cron.job;
create function cron.schedule(text,text,text) returns bigint language sql as $$
  insert into cron.job(jobname,schedule,command,active) values ($1,$2,$3,true)
    on conflict (jobname) do update set schedule=excluded.schedule,command=excluded.command
    returning jobid;
$$;
create function cron.alter_job(bigint, schedule text, command text, active boolean) returns void language sql as $$
  update cron.job set schedule=$2, command=$3, active=$4 where jobid=$1;
$$;
create table net.captures (id bigint generated always as identity);
create function net.http_post(url text, headers jsonb, body jsonb, timeout_milliseconds integer) returns bigint language plpgsql as $$
declare captured bigint;
begin
  if url <> 'https://abcdefghijklmnopqrst.supabase.co/functions/v1/make-server-e4d9f7d7/internal/scenario-digest'
    or headers->>'Authorization' is distinct from 'Bearer fixture.eyJyb2xlIjoiYW5vbiIsInJlZiI6ImFiY2RlZmdoaWprbG1ub3BxcnN0In0.fixture'
    or headers->>'X-DPE-Scenario-Digest-Token' is distinct from repeat('a', 64) or body <> '{}'::jsonb then
    raise exception 'Unexpected scenario digest destination or authentication';
  end if;
  insert into net.captures default values returning id into captured;
  return captured;
end $$;
SQL
pg -qAt -f - < "$digest_verify" > "$tmp/digest-before.log"
grep -qx 'cron_job|1' "$tmp/digest-before.log"
pg -q -c "alter role authenticated login"
if pg -q -f - < "$digest_install" > "$tmp/direct-login.log" 2>&1; then
  echo 'Digest setup accepted a direct API-role login' >&2; exit 1
fi
grep -q 'API roles must not be direct database logins' "$tmp/direct-login.log"
pg -q -c "alter role authenticated nologin"
pg -q -c "update vault.secrets set fixture = 'fixture.eyJyb2xlIjoic2VydmljZV9yb2xlIiwicmVmIjoiYWJjZGVmZ2hpamtsbW5vcHFyc3QifQ.fixture' where name = 'dpe_scenario_gateway_anon'"
if pg -q -f - < "$digest_install" > "$tmp/privileged-gateway.log" 2>&1; then
  echo 'Digest setup accepted a privileged gateway credential' >&2; exit 1
fi
grep -q 'legacy anon JWT, not a privileged key' "$tmp/privileged-gateway.log"
pg -q -c "update vault.secrets set fixture = 'fixture.eyJyb2xlIjoiYW5vbiIsInJlZiI6ImFiY2RlZmdoaWprbG1ub3BxcnN0In0.fixture' where name = 'dpe_scenario_gateway_anon'"
pg -q -f - < "$digest_install"
pg -q -f - < "$digest_install"
pg -qAt -f - < "$digest_verify" > "$tmp/digest-after.log"
grep -qx 'cron_job|0' "$tmp/digest-after.log"
grep -q '0 12,13 \* \* \*|f|t|0' "$tmp/digest-after.log"
! grep -Eq 'obsolete-fixture|aaaaaaaaaaaaaaaa|Bearer ' "$tmp/digest-after.log"
pg -q <<'SQL'
DO $$
declare
  job cron.job;
  fixture record;
  n bigint;
begin
  select * into strict job from cron.job;
  if job.jobname <> 'dpe-practical-test-scenario-digest' or job.schedule <> '0 12,13 * * *' or job.active
    or job.jobid <> (select jobid from digest_fixture_original_job) then
    raise exception 'Install must leave one disabled schedule';
  end if;
  if not has_any_column_privilege('anon', 'net.http_request_queue', 'SELECT')
    or not has_any_column_privilege('authenticated', 'net.http_request_queue', 'SELECT') then
    raise exception 'Install must preserve provider-managed permissions';
  end if;
  for fixture in select * from (values
    ('2027-01-10 12:00+00',0), ('2027-01-10 13:00+00',1),
    ('2027-07-10 12:00+00',1), ('2027-07-10 13:00+00',0),
    ('2027-03-14 12:00+00',1), ('2027-03-14 13:00+00',0),
    ('2027-11-07 12:00+00',0), ('2027-11-07 13:00+00',1)
  ) as fixtures(tick, expected)
  loop
    truncate net.captures;
    execute replace(job.command, 'statement_timestamp()', quote_literal(fixture.tick) || '::timestamptz');
    select count(*) into n from net.captures;
    if n <> fixture.expected then raise exception 'DST gate failed on %', fixture.tick; end if;
  end loop;
  truncate net.captures;
  -- Changing Vault after installation must not enqueue a privileged key.
  update vault.secrets set fixture = 'fixture.eyJyb2xlIjoic2VydmljZV9yb2xlIiwicmVmIjoiYWJjZGVmZ2hpamtsbW5vcHFyc3QifQ.fixture' where name = 'dpe_scenario_gateway_anon';
  begin
    execute replace(job.command, 'statement_timestamp()', '''2027-07-10 12:00+00''::timestamptz');
    raise exception 'Expected a redacted scheduler failure';
  exception when others then
    if sqlerrm <> 'Scenario digest request was not queued. Check scheduler configuration.' then raise; end if;
  end;
  if exists (select from net.captures) then raise exception 'A privileged credential was queued'; end if;
end $$;
SQL
echo 'PostgreSQL migrations and digest setup passed: legacy records, RLS/grants, leases, overlap and Trash/restore, repeatable disabled job, and both Eastern DST transitions.'
