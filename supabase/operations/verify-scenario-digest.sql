-- Run in the target project's SQL Editor before and after installation.
-- Cross-check the hosted Data API schema allowlist separately in the Dashboard:
-- SQL Editor does not authoritatively report the PostgREST configuration.
-- No credentials, commands, definitions, request rows, or response bodies are returned.
begin read only;

select extname as required_extension, exists (
  select from pg_extension e where e.extname = required.extname
) as installed
from (values ('pg_cron'), ('pg_net'), ('supabase_vault')) as required(extname);

select (select count(*) from pg_roles where rolname in ('anon', 'authenticated', 'service_role')
          and not rolcanlogin) = 3 as api_roles_are_nologin;
-- Expect only Supabase-managed and trusted operator/service login roles.
-- Review each role, its credentials, and who can connect as that role.
select rolname as direct_database_login from pg_roles where rolcanlogin order by rolname;

-- Baseline for this project, whose confirmed exposed schemas are public and
-- graphql_public. A row is a blocker until independently reviewed.
with clients as (
  select oid, rolname from pg_roles where rolname in ('anon', 'authenticated', 'service_role')
)
select r.rolname, n.nspname, c.relname, c.relkind
from clients r cross join pg_class c join pg_namespace n on n.oid = c.relnamespace
where n.nspname in ('public', 'graphql_public') and c.relkind in ('r','p','v','m','f')
  and has_schema_privilege(r.oid, n.oid, 'USAGE')
  and has_any_column_privilege(r.oid, c.oid, 'SELECT')
  -- The API service role legitimately reads the private booking store.
  and not (r.rolname = 'service_role' and n.nspname = 'public' and c.relname = 'kv_store_e4d9f7d7')
order by 1, 2, 3;

-- Static hints only: review indirect calls, SECURITY DEFINER search paths,
-- dynamic SQL, and write-trigger paths too. No matching rows is not a proof.
select n.nspname, p.proname, pg_get_function_identity_arguments(p.oid) as arguments,
       p.prosecdef as security_definer,
       case when p.prokind in ('f', 'p') then
         pg_get_functiondef(p.oid) ~* '(net|vault)"?[[:space:]]*\.'
       end as direct_reference
from pg_proc p join pg_namespace n on n.oid = p.pronamespace
where n.nspname in ('public', 'graphql_public') and p.prokind in ('f', 'p')
  and exists (select from pg_roles r where r.rolname in ('anon', 'authenticated', 'service_role')
    and has_schema_privilege(r.oid, n.oid, 'USAGE') and has_function_privilege(r.oid, p.oid, 'EXECUTE'))
order by 1, 2, 3;

select required.name, count(s.name) = 1 as configured_once
from (values ('dpe_scenario_project_url'), ('dpe_scenario_gateway_anon'), ('dpe_scenario_digest_token')) as required(name)
left join vault.secrets s on s.name = required.name
group by required.name order by required.name;

select j.jobid, j.jobname, j.username, j.schedule, j.active,
       strpos(j.command, 'dpe_scenario_gateway_anon') > 0
         and strpos(j.command, 'dpe_scenario_digest_token') > 0
         and strpos(j.command, 'X-DPE-Scenario-Digest-Token') > 0
         and strpos(j.command, 'dpe_scenario_service_role') = 0 as hardened_command,
       (select count(*) from cron.job_run_details r where r.jobid = j.jobid) as recorded_runs
from cron.job j where j.jobname = 'dpe-practical-test-scenario-digest';

-- Search stored commands/code by name and Vault entry ID, not by secret value.
-- Must be zero throughout after replacement. Review dynamic and external
-- references (including functions and automation outside this database) separately.
with obsolete as (
  select id::text as secret_id from vault.secrets where name = 'dpe_scenario_service_role'
), definitions as (
  select 'cron_job' as kind, command as source from cron.job
  union all
  select 'database_routine', case when p.prokind in ('f','p') then pg_get_functiondef(p.oid) end
    from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname not in ('pg_catalog', 'information_schema')
  union all
  select 'view', pg_get_viewdef(c.oid) from pg_class c join pg_namespace n on n.oid = c.relnamespace
    where c.relkind in ('v','m') and n.nspname not in ('pg_catalog', 'information_schema')
)
select kind, count(*) filter (where strpos(source, 'dpe_scenario_service_role') > 0
  or exists (select from obsolete where strpos(source, secret_id) > 0)) as obsolete_entry_references
from definitions group by kind order by kind;

commit;
