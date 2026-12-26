# Practical Test Scenario Manager — Release Checklist

## What Changes

- The authenticated appointment record stores the editable draft, the “Not Required” decision, and the exact email snapshot for each attempted scenario send. Snapshots stay in Applicant Communications when appointments change. An external send is examiner-recorded, not a provider result; paste the original message if it is available.
- The queue uses Eastern calendar dates: normally visible starting 12 days before the test, due 10 days before, overdue starting the next day. Confirmations inside that window are actionable immediately. Material changes flag previously prepared or issued scenarios for review and recalculate the deadline. Upcoming Private, Instrument, and Commercial tests are in scope, including follow-ups with one of those original ratings recorded. An unknown original rating should be recorded in the appointment before preparing a scenario.
- Start in **Needs Attention → Practical Test Scenarios** or open **Prepare Scenario** in an appointment. Choose a template or write your own assignment. Previewing, saving, recording an external send, and updating presets do not send mail. The applicant send button is only available in the current email preview. If provider activity is unverified, check the provider and mark the attempt reviewed before resending. Acceptance is not inbox delivery.

## Examiner Workflow Refinements

- **Review Request** opens the focused record. For routine requests, confirm directly from the reviewed details (or choose **Confirm Without Email** in More Record Actions). Edits use the existing booking editor. Alternate locations and accepted proposals retain their existing review and acceptance controls.
- A new assignment starts from the built-in service template or the default Ryan saved for that service. A saved draft or earlier issued scenario is not replaced. Preview and explicit send are still required.
- **Appointments to Close Out** lists confirmed appointments that ended in the last 14 days and have a valid recorded time. Older records stay in history. **Complete Appointment** saves scheduling status and the selected verified outcome together; **Correct Outcome Only** does not change scheduling. Neither sends mail, creates a retest, or writes to Google Calendar.
- **Review Legacy Locations** only offers unverified, concluded in-person legacy records with a recorded time. Select records that share a location, enter it, and explicitly verify the selection. The dashboard saves them individually under the existing record locks and reports partial failures; it does not overwrite a concurrent change or touch email/Calendar. Remote and ambiguous-time records remain available for individual review.
- No new migration, secrets, or Cron settings are required for these refinements. Deploy the revised Edge Function before the frontend because completion and historical location verification require the updated API.

## Production Cutover — Supabase First, Vercel Second

The local `release/refinement` includes the examiner-workflow/booking compatibility work, digest hardening, and the FAQ consolidation (`c40987a`). The workspace has no configured Git remote or upstream; compare the approved commit against the revisions shown in Supabase and Vercel rather than assuming a branch is published. Use one approved revision for both bundles. The booking migrations were already applied per Ryan; the digest installer is a separate operator SQL step, not a booking migration.

**Release-specific approval:** Ryan approved direct production rollout of `release/refinement` at `d424d069f58a4c1e66b1e85f0db60e2b3815b675` and explicitly waived separate hosted staging for this revision. That waiver does not replace the authenticated production preflight or post-deploy smoke checks. It does not authorize Cron activation, reapplying migrations, manually invoking the digest, or sending test applicant emails. Keep the job disabled and stop on an access blocker or failed check.

1. **Ryan or a delegated operator:** verify the production Supabase project and Vercel project/domain in their dashboards. Record the currently deployed Edge Function bundle, Vercel deployment ID, and available backup/restore point. Choose the exact approved release revision; review any intervening changes before promotion. Do not target a Make publish or promote a staging build.
2. Follow the [required production database release gate](production-database-release.md#required-before-every-edge-or-frontend-release). All six named catalog checks must pass alongside the API lock check. The scenario feature needs no new booking migration or backfill.
3. Complete the isolated staging verification below unless Ryan explicitly waived it for the approved revision. In either case, after the production preflight passes, deploy the updated `supabase/functions/server/` bundle to the **existing production** `make-server-e4d9f7d7` function using the approved release revision. The [booking release guide](booking-release.md#hosted-staging--owner-or-delegated-project-operator-only) shows the function-name and bundle layout. Use the operator’s authenticated Supabase session and verify the production project ref explicitly. Preserve gateway settings, the booking KV table and grants, and all existing Auth, mail, and Google Calendar secrets.
4. Confirm the new function revision is active before promoting the corresponding frontend. Smoke-check a public read-only availability request, a normal authenticated booking-list read, and `GET /bookings/scenario-presets` under the function path: signed out it should refuse access, and for the existing admin it should return the preset list. Use an existing secure admin session; record outcomes or HTTP codes only, not tokens, bodies or applicant data. Do not invoke the production digest as a test.
5. Promote the matching **production** Vercel build only after the backend checks pass. Include the [FAQ refinements and review](faq-review.md); they require no Supabase changes on their own. Confirm `/faq` search and anchors, the `/preparation` scenario milestone, and the signed-in scenario queue. Read only in production during smoke testing. Verify public availability, the existing admin Calendar view, and the expected communication history. For rollback, disable Cron first and roll back the frontend; retain the protected Edge Function if compatible, or restore the last compatible protected bundle with Cron still disabled. Keep the existing database safeguards and do not delete drafts, histories, or daily claims.

## Examiner Digest at 8 a.m. Eastern

1. **Ryan or a delegated operator:** confirm the recipient is Ryan’s intended examiner mailbox (the single `RYAN` address in `appointment-mail.ts`). Reuse the current verified sender and `RESEND_API_KEY`; do not add another mail provider, applicant recipient, CC, or BCC.
2. Confirm `pg_cron`, `pg_net`, and Vault are available. Follow the [SU-615159 security procedure](scenario-digest-security.md) for Data API exposure, trusted login roles, indirect access, and the dedicated token and anon gateway JWT. Do not attempt to change managed queue permissions or configure a service-role JWT in the job.
3. After the matching Edge deploy, run the exact [installation SQL](../supabase/operations/install-scenario-digest.sql) in that project’s SQL Editor. It updates the existing job in place, creating it only if absent, and leaves it **disabled**. Cron evaluates at 12:00 and 13:00 UTC; only the tick mapping to 8 a.m. in `America/New_York` can make the request. No seasonal change is needed. Rerunning installation disables the job again for review. Repeat the [security verification](scenario-digest-security.md#verify-without-enqueuing-a-production-request), including the obsolete-reference check, before requesting separate approval to enable:

   ```sql
   select jobid, jobname, schedule, active
   from cron.job where jobname = 'dpe-practical-test-scenario-digest';
   ```

   Expect exactly one row, schedule `0 12,13 * * *`, `active = false`.
4. **Ryan:** before activating Cron, use **Needs Attention → Practical Test Scenarios → Review Upcoming Scenarios**. This includes confirmed tests outside the normal 12-day queue. Open a test, choose **Mark Sent Externally**, and record the actual send date. Paste the original message only if available and appropriate. Use **Mark Scenario Not Required** when a new assignment is unnecessary. No email is sent by either action. This is an examiner reconciliation step, not a test or a bulk booking update.
5. After reconciliation and the matching Edge/frontend rollout, Ryan or the delegated operator enables the one job in **Supabase Cron → Jobs**, or runs the following after approval:

   ```sql
   select cron.alter_job(jobid, active := true)
   from cron.job where jobname = 'dpe-practical-test-scenario-digest';
   ```

The digest follows the actionable dashboard queue: outstanding scenarios within 12 days of the test (approaching the 10-day deadline, due today, or overdue) and scenarios needing review after material changes, even outside the normal window. A booking confirmed after the deadline is marked **Short Notice — Act Now** when its confirmation history is available; other outstanding tests inside the deadline remain actionable as overdue. Each item links directly to the authenticated appointment’s scenario controls. The email omits applicant names, addresses and scenario contents. There is no email when no action is required and no automatic scenario email to applicants.

The Edge Function serializes competing executions, writes one claim per Eastern date before calling the provider, and uses that date-based idempotency key. Failed or unverified outcomes are not retried that day. Keep the claim and investigate via provider activity. On the first normal scheduled run, check Cron history and HTTP status without exporting logs, request headers, decrypted values, or response payloads. The scheduler response contains a fixed status only, not booking data, counts, or provider details. Cron success means only the job ran, not that mail was accepted. For the relevant date, inspect only the private claim status or verify Ryan's receipt:

```sql
select value->>'day' as eastern_date, value->>'status' as status
from public.kv_store_e4d9f7d7
where key = 'scenario_digest_' || ((now() at time zone 'America/New_York')::date)::text;
```

No claim is normal when the route returns `nothing-due`. The ineligible UTC tick must not enqueue a request. To pause, set `active := false` using the same enable command; Needs Attention continues working. Do not manually invoke the production endpoint to generate a test message.

## Verification

- Run `sh scripts/check-booking-migration.sh` against disposable PostgreSQL, `node scripts/booking-regression.cjs` with in-memory bookings and mocked Resend and Calendar, and the admin dashboard, TypeScript, and plain Vite web-delivery checks. These checks do not prove production migration history, JWT gateway compatibility, or Cron/Vault setup.
- In an authorized staging Supabase project and Vercel Preview, use only fictional `.test` applicants, a staging-only admin/test calendar, and no real Resend credential. Keep production secrets and records out of staging. Exercise the 12/10-day windows, short-notice confirmation, cancel/reschedule, aircraft/location changes, draft/preset reuse, external recording before the reminder window, and role denial. Exercise provider acceptance/failure/unverified outcomes and simultaneous digest requests using the repository’s fake provider. For a gateway/Cron smoke test in staging, use a day with no due work (expect `nothing-due` and zero email); keep staging Cron disabled afterward.
- Confirm existing booking and Calendar interactions in isolated staging: new pending request, deliberate confirmation, reschedule, cancellation, availability update, and administrative service handling. Do not send real applicant emails, create production fixture appointments, or write test events to the live Calendar. Production completion requires the operator’s preflight and first scheduled-run observation.
