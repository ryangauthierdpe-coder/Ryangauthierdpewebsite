# Administrative Dashboard Release

## Deployment Gate

No hosted deployment is part of this change. Follow [Appointment Operations Release](appointment-operations-release.md) for source identity, backups, staging credentials and provider verification. Use a staging project with fictional records and a dedicated calendar and email recipient.

1. Verify the existing access/overlap and lease migrations are installed. Back up the booking KV table and confirm recovery procedures.
2. Apply `supabase/migrations/20261227000000_admin_booking_movement.sql`. It adds a service-role-only transaction RPC for moving records between the active and Trash keys; it does not update or backfill any records. A destination collision intentionally aborts the move without replacing history.
3. Release the matching frontend and canonical Edge Function (`supabase/functions/server/`) together. Appointment saves now require an expected version from the dashboard; previously opened dashboard tabs must refresh. Keep the existing Supabase auth, Google Calendar and email configuration. No new credentials are required.
4. Verify authorized and denied access, paginated history and search, one manual request retried, one conflicting edit, proposal acceptance followed by examiner confirmation, failed Calendar removal and retry, outcome and follow-up recording, report/export totals, and temporary notice start/expiration. Verify the public scheduler and an applicant receipt with staging-only addresses. Changing the booking window affects new public requests and available dates only. Keep availability blocks in Google Calendar.
5. Obtain Ryan’s approval before deploying to production. Do not revert to a frontend that blindly replaces booking fields. If rollback is necessary, preserve the KV data and additive RPC.

## Operational Details

- **Needs Attention:** Open an issue to jump into the relevant booking controls. Proposals awaiting the applicant appear separately and do not hold time. Review an unverified email before deliberately resending; provider acceptance is not inbox delivery.
- **Appointments:** Search runs over authorized paginated booking records. Closed legacy records without a known close reason remain unknown. Restore keeps history without automatically restoring a confirmed slot. Resolve failed Calendar cleanup before restoring or purging a Trash record; historical duplicate active/Trash copies require manual staging review rather than a force merge.
- **Reports:** Submission and appointment dates are separate Eastern Time scopes. Scheduled totals use recorded amounts and valid time ranges only; missing fee components stay missing. Existing bookings have no inferred outcomes. CSV is filter-scoped, omits applicant identifiers and neutralizes spreadsheet formula prefixes.
- **Settings:** The single `operations_settings` KV record is written on Save. When no record exists, the existing notice environment configuration and effective 59-day booking window bootstrap it. After the first save, use the dashboard rather than maintaining a second notice in environment variables. Notice dates are Eastern Time and expired notices no longer apply. Pricing, durations, and Remote Technology eligibility remain code-managed.
- **Storage:** Individual records receive a version, optional outcome and original-test association, and additional activity/review metadata only when explicitly updated. No historical location, format, fee, or outcome is backfilled.

## Local Verification

Run `node scripts/booking-regression.cjs`, `node scripts/admin-dashboard-regression.cjs`, `sh scripts/check-booking-migration.sh` (disposable PostgreSQL), Edge Function `deno check`, `pnpm exec tsc --noEmit`, and `pnpm build`. Local checks do not establish the deployed version, hosted permissions, inbox delivery, or Calendar access.
