-- Operator-run setup, not an application migration. Creates one DISABLED job.
-- Use Vault UI to provision dpe_scenario_project_url, dpe_scenario_gateway_anon,
-- and dpe_scenario_digest_token. Never use a service-role key here.
-- Run verify-scenario-digest.sql and review the Dashboard Data API allowlist
-- and trusted database logins first. Supabase manages pg_net ACLs; leave them alone.
-- Never paste credential values into this file or a SQL Editor query.
begin;

do $check$
declare
  existing_job bigint;
  project_url text;
  gateway text;
  payload text;
  claims jsonb;
  job_command text;
begin
  if to_regclass('cron.job') is null or to_regprocedure('cron.schedule(text,text,text)') is null then
    raise exception 'Scenario digest prerequisite missing: enable Supabase Cron (pg_cron)';
  end if;
  if not exists (
    select from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'net' and p.proname = 'http_post'
      and p.proargnames @> array['url', 'headers', 'body', 'timeout_milliseconds']
  ) then
    raise exception 'Scenario digest prerequisite missing: enable pg_net';
  end if;
  if (select count(*) from pg_roles where rolname in ('anon', 'authenticated', 'service_role') and not rolcanlogin) <> 3 then
    raise exception 'Scenario digest prerequisite failed: API roles must not be direct database logins';
  end if;
  if to_regclass('vault.secrets') is null or to_regclass('vault.decrypted_secrets') is null then
    raise exception 'Scenario digest prerequisite missing: enable Supabase Vault';
  end if;
  if coalesce(current_setting('cron.timezone', true), 'GMT') not in ('UTC', 'GMT', 'Etc/UTC', 'Etc/GMT') then
    raise exception 'Scenario digest setup expects the hosted pg_cron UTC schedule';
  end if;
  if (select count(*) from vault.secrets where name = 'dpe_scenario_project_url') <> 1
    or (select count(*) from vault.secrets where name = 'dpe_scenario_gateway_anon') <> 1
    or (select count(*) from vault.secrets where name = 'dpe_scenario_digest_token') <> 1 then
    raise exception 'Create the three named scenario digest entries in Vault first';
  end if;
  select rtrim(decrypted_secret, '/') into project_url from vault.decrypted_secrets where name = 'dpe_scenario_project_url';
  if project_url is null or project_url !~ '^https://[a-z0-9]{20}\.supabase\.co$' then
    raise exception 'Configure the canonical Supabase project URL in dpe_scenario_project_url';
  end if;
  -- Validate the claims again at send time. The gateway verifies the signature.
  begin
    select decrypted_secret into gateway from vault.decrypted_secrets where name = 'dpe_scenario_gateway_anon';
    payload := translate(split_part(gateway, '.', 2), '-_', '+/');
    claims := convert_from(decode(rpad(payload, ((length(payload) + 3) / 4) * 4, '='), 'base64'), 'UTF8')::jsonb;
    if (claims->>'role') is distinct from 'anon'
      or (claims->>'ref') is distinct from substring(project_url from 9 for 20) then
      raise exception 'Unexpected gateway claims';
    end if;
  exception when others then
    raise exception 'dpe_scenario_gateway_anon must contain this project''s legacy anon JWT, not a privileged key';
  end;
  if not exists (select from vault.decrypted_secrets
    where name = 'dpe_scenario_digest_token' and decrypted_secret ~ '^[a-f0-9]{64}$') then
    raise exception 'Configure dpe_scenario_digest_token as 64 lowercase hexadecimal characters';
  end if;

  -- Store only the public destination and Vault entry names in the command.
  -- 12:00 UTC in EDT; 13:00 UTC in EST. No request at the other tick.
  job_command := format($job$
  do $dispatch$
  declare
    project_url constant text := %L;
    gateway text;
    token text;
    payload text;
    claims jsonb;
  begin
    if extract(hour from statement_timestamp() at time zone 'America/New_York') <> 8 then return; end if;
    if (select count(*) from pg_roles where rolname in ('anon', 'authenticated', 'service_role') and not rolcanlogin) <> 3 then
      raise exception 'Unexpected API role configuration';
    end if;
    select decrypted_secret into strict gateway from vault.decrypted_secrets where name = 'dpe_scenario_gateway_anon';
    select decrypted_secret into strict token from vault.decrypted_secrets where name = 'dpe_scenario_digest_token';
    payload := translate(split_part(gateway, '.', 2), '-_', '+/');
    claims := convert_from(decode(rpad(payload, ((length(payload) + 3) / 4) * 4, '='), 'base64'), 'UTF8')::jsonb;
    if (claims->>'role') is distinct from 'anon'
      or (claims->>'ref') is distinct from substring(project_url from 9 for 20)
      or token is null or token !~ '^[a-f0-9]{64}$' then
      raise exception 'Invalid scheduler authentication';
    end if;
    perform net.http_post(
      url := project_url || '/functions/v1/make-server-e4d9f7d7/internal/scenario-digest',
      headers := jsonb_build_object(
        'Content-Type', 'application/json',
        'Authorization', 'Bearer ' || gateway,
        'X-DPE-Scenario-Digest-Token', token
      ),
      body := '{}'::jsonb,
      timeout_milliseconds := 30000
    );
  exception when others then
    -- Never propagate extension/provider error text or request arguments.
    raise exception 'Scenario digest request was not queued. Check scheduler configuration.';
  end
  $dispatch$;
  $job$, project_url);

  if (select count(*) from cron.job where jobname = 'dpe-practical-test-scenario-digest') > 1 then
    raise exception 'Multiple digest jobs found; stop and review Cron ownership';
  end if;
  select jobid into existing_job from cron.job where jobname = 'dpe-practical-test-scenario-digest';
  if existing_job is null then
    existing_job := cron.schedule('dpe-practical-test-scenario-digest', '0 12,13 * * *', job_command);
  end if;
  perform cron.alter_job(existing_job, schedule := '0 12,13 * * *', command := job_command, active := false);
end
$check$;

commit;
