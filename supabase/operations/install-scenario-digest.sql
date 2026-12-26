-- Operator-run setup, not an application migration. Creates one DISABLED job.
-- Use Vault UI to provision dpe_scenario_project_url and dpe_scenario_service_role.
-- Never paste credential values into this file or a SQL Editor query.
begin;

do $check$
begin
  if coalesce(current_setting('cron.timezone', true), 'GMT') not in ('UTC', 'GMT', 'Etc/UTC', 'Etc/GMT') then
    raise exception 'Scenario digest setup expects the hosted pg_cron UTC schedule';
  end if;
  if (select count(*) from vault.secrets where name = 'dpe_scenario_project_url') <> 1
    or (select count(*) from vault.secrets where name = 'dpe_scenario_service_role') <> 1 then
    raise exception 'Create the two named scenario digest entries in Vault first';
  end if;
end
$check$;

-- 11:00 UTC in EDT; 12:00 UTC in EST. The local-time gate lets only
-- one tick call the Edge Function, including on both DST transition days.
select cron.alter_job(
  cron.schedule('dpe-practical-test-scenario-digest', '0 11,12 * * *', $job$
    with configuration as (
      select
        (select decrypted_secret from vault.decrypted_secrets where name = 'dpe_scenario_project_url') as project_url,
        (select decrypted_secret from vault.decrypted_secrets where name = 'dpe_scenario_service_role') as credential
      where extract(hour from statement_timestamp() at time zone 'America/New_York') = 7
    )
    select net.http_post(
      url := rtrim(project_url, '/') || '/functions/v1/make-server-e4d9f7d7/internal/scenario-digest',
      headers := jsonb_build_object(
        'Content-Type', 'application/json',
        'Authorization', 'Bearer ' || credential
      ),
      body := '{}'::jsonb,
      timeout_milliseconds := 30000
    )
    from configuration
    where rtrim(project_url, '/') ~ '^https://[a-z0-9]{20}\.supabase\.co$'
      and nullif(credential, '') is not null;
  $job$),
  active := false
);

commit;
