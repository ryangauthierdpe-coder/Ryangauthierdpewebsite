# Production Database Release Gate

## Production Record

Ryan reports that on **December 26, 2026**, the following files were applied manually in one transaction to Supabase project **`whzlrjsrzsjqgfhnunox`**, in this order:

| Migration | Dependency |
| --- | --- |
| `20261223000000_booking_access_and_overlap.sql` | Private booking storage and confirmed-overlap prevention |
| `20261226000000_booking_operation_leases.sql` | Service-only booking serialization RPC |
| `20261227000000_admin_booking_movement.sql` | Service-only atomic Trash / restore RPC |

The operator verified permissions, locks, overlap prevention and movement functions; all **85 existing records** were preserved at cutover. Supabase has since been upgraded to Pro. These are operator-reported production results, not a new database audit. Ryan subsequently confirmed Vault, `pg_cron`, and `pg_net` are available. A plan upgrade does not reconcile migration history.

## Reconcile History Without Reapplying SQL

With Ryan's approval, use an authenticated Supabase CLI on a trusted workstation in a clean checkout with the canonical migration files. Confirm the project ref and restorable backup first. Run the read-only [release preflight](../supabase/operations/scenario-release-preflight.sql) and [lock preflight](../supabase/operations/booking-lock-preflight.sql) in the production SQL Editor. Compare the installed routine definitions and trigger with the checked-in SQL, and confirm the manual transaction record. For example, inspect the database function definitions using `pg_get_functiondef` for the public lease, mover, timeslot and overlap-trigger functions, without querying booking data. Stop if any dependency or definition is missing or has unexplained drift; recording a version is not a schema repair.

```sh
supabase link --project-ref whzlrjsrzsjqgfhnunox
supabase migration list --linked
```

For **each** verified version that appears locally but not remotely, run the corresponding line below. Skip versions already present. `migration repair --status applied` updates the CLI history; it does **not** execute the migration SQL.

```sh
supabase migration repair --linked --status applied 20261223000000
supabase migration repair --linked --status applied 20261226000000
supabase migration repair --linked --status applied 20261227000000
supabase migration list --linked
```

Confirm all three local/remote pairs match and retain the dated evidence. Do not run `db push`, `db reset`, or `--status reverted` as part of reconciliation. Stop on unexplained extra versions; never “repair” unrelated history automatically.

## Required Before Every Edge or Frontend Release

1. **Identify the release.** Record the approved revision and production project ref, the current Vercel deployment ID, the current Edge Function version and a copy of its bundle/configuration. Review the release for any new database objects. Update and test the preflight before releasing a change that introduces a dependency.
2. **Back up.** In Supabase **Database → Backups**, confirm an available recovery point and retention. Verify actual PITR availability if required; do not assume it is enabled on Pro. Before database changes, retain an encrypted, access-controlled logical backup and check that it can be restored in isolation. Include private booking data and schema, policies/grants, and a separate recovery plan for Auth, Vault/Edge configuration, Cron and third-party credentials. Record non-PII counts and how Calendar event IDs and communications will be checked.
3. **Run the production database gate.** Open the exact project’s **SQL Editor** and run [scenario-release-preflight.sql](../supabase/operations/scenario-release-preflight.sql). Every row must pass. A failure names the missing or incompatible prerequisite and its existing migration. Pause the release even if migration history says “applied.” Check the lock preflight for detailed ACL and argument data, then confirm that the live Data API can resolve the RPC using the operator-only, invalid-ID check in the [lock runbook](production-booking-lock-recovery.md#verify-production-without-editing-an-appointment). Catalog success alone does not verify PostgREST.
4. **Verify and promote in order.** Run migration, booking, TypeScript and build checks, then exercise the matching frontend and Edge bundle in isolated hosted staging using fictional bookings, mocked mail and a test Calendar, unless the [release record](scenario-manager-release.md#production-cutover--supabase-first-vercel-second) explicitly waives hosted staging for the approved revision. After approval and the production preflight, deploy the Edge Function first, then verify the live public availability read, authenticated admin list and release-specific routes. Use nonexistent-ID mutation smoke tests where appropriate; do not edit real bookings to test. Promote only the matching frontend after those checks pass. Record route results, the Edge revision and the frontend deployment, not session tokens or applicant data.
5. **Gate optional automation separately.** A healthy booking release does not require Cron. Do not enable the digest until the booking gate, matching release, [SU-615159 security verification](scenario-digest-security.md#verify-without-enqueuing-a-production-request), and [digest installation checks](scenario-manager-release.md#examiner-digest-at-8-am-eastern) are complete. Do not change Supabase-managed `pg_net` permissions.

## If Recovery Is Needed

Pause writes if integrity is at risk and disable the named digest job if it is implicated. Roll back the frontend to its last compatible production deployment; if needed, restore the last compatible **protected** Edge bundle. Keep RLS, grants, leases and overlap enforcement in place. Prefer a focused forward database fix to a database restore. If data repair is necessary, first restore the backup into an isolated environment, compare changes since the recovery point, and get approval for targeted reconciliation. Preserve intervening bookings, Auth users, communication history, digest claims, and Calendar associations; verify them before resuming writes. Do not reset the live database or blindly overwrite good data.
