# Booking release and communication plan

For the alternate-location, Zoom, and notification-reliability release, also follow the [appointment operations review and deployment guide](appointment-operations-release.md). The older Phase 3 design below remains a proposal, not a scheduler.

## Checks that do not need account access

- `pnpm exec tsc --noEmit` checks all browser application and build configuration code. The two `_redirects/main.tsx` files are raw hosting directives, not TypeScript; their contents are unchanged. The non-runtime pasted example and the Supabase Deno mirror are not browser compilation roots. The service catalog and scheduling modules imported by the browser still get checked.
- Run `pnpm build`, `pnpm exec vite build`, `node scripts/booking-regression.cjs`, and `sh scripts/check-booking-migration.sh`. The last script requires Docker; it creates a throwaway PostgreSQL 17 container with no network access or exposed ports, verifies backup/restore and applies the real migration twice. It exercises concurrent confirmations from two sessions, existing records, grants, rescheduling, restoration and cancellation. The booking API regression uses fixture Auth responses, a fake calendar and a fake mail provider.
- Check the Edge Function with its real dependency types outside the pnpm workspace so Deno uses its own dependency cache: `edge_check=$(mktemp -d); cp -R supabase/functions/server "$edge_check/server"; deno check --no-lock --node-modules-dir=none "$edge_check/server/index.tsx"`. The generated storage wrapper has a narrow configuration guard in both copies because the runtime environment can be missing; valid settings behave the same as before.
- No local test establishes that the hosted Supabase gateway accepts the project's JWTs or that the actual Google credentials and calendar ACL are correct. The deployed preview must confirm those behaviors.

## Hosted staging — owner or delegated project operator only

1. In [Supabase](https://supabase.com/dashboard/projects), choose or create a **separate staging project**. In **SQL Editor → New query**, create the empty fixture table and give the staging Edge Function's server role access:

   ```sql
   create table if not exists public.kv_store_e4d9f7d7 (
     key text primary key, value jsonb not null
   );
   grant select, insert, update, delete on public.kv_store_e4d9f7d7 to service_role;
   ```

   In that same **staging** SQL Editor, run `supabase/migrations/20261223000000_booking_access_and_overlap.sql` inside `begin;` and `commit;`. Do not copy production applicant records or credentials.
2. In **Authentication → Users → Add user**, create one test admin and one ordinary test user. In **Edge Functions → Secrets**, set `DPE_ADMIN_EMAILS` to the test admin's email only. Supply staging-only `GOOGLE_CALENDAR_ID`, `GOOGLE_SERVICE_ACCOUNT_EMAIL` and `GOOGLE_SERVICE_ACCOUNT_PRIVATE_KEY` there as well. In Google Calendar, use a dedicated test calendar with no production invites; under **Settings and sharing → Share with specific people or groups**, give the test service account permission to make changes to events. Leave `RESEND_API_KEY` unset. Never paste credentials, passwords or keys into chat.
3. Deploy the repo's `supabase/functions/server/` bundle to **staging**, with function name `make-server-e4d9f7d7`. In the Supabase CLI, sign in locally and target the staging ref explicitly. From the repository root:

   ```sh
   STAGING_REF='<staging project reference>'
   WORK="$(mktemp -d)"
   supabase --workdir "$WORK" init
   mkdir -p "$WORK/supabase/functions/make-server-e4d9f7d7"
   cp supabase/functions/server/*.ts supabase/functions/server/*.tsx \
     "$WORK/supabase/functions/make-server-e4d9f7d7/"
   supabase --workdir "$WORK" functions deploy make-server-e4d9f7d7 --project-ref "$STAGING_REF"
   ```

   Verify the function and secrets are listed under the **staging** project, not production.
4. In the [Vercel dashboard](https://vercel.com/dashboard) open the site project → **Settings → Environment Variables**. Add `VITE_STAGING_SUPABASE_PROJECT_ID` and `VITE_STAGING_SUPABASE_ANON_KEY` to **Preview only**, using the staging project ref and its **public legacy `anon` JWT** from Supabase **Project Settings → API Keys → Legacy API Keys**. Never put a secret or `service_role` key in a `VITE_` variable. Deploy the release commit from a non-production branch as a **Preview**; do not promote it. Vercel Preview builds reject missing, mixed or production backend settings.
5. Open `<preview-url>/schedule?service=soe` and refresh. Add one busy event to the test calendar, refresh availability and verify that time is blocked. Submit two synthetic requests for the same free time; neither should reserve it while pending. Open `<preview-url>/admin`, verify that an ordinary test login is denied, then sign in as the test admin. Confirm the first request with email off, verify the second cannot confirm, then move and cancel the first. Check that the same event moves and is removed from the **test** calendar and that availability updates. Also refresh `<preview-url>/debrief-digest` and open `<preview-url>/#/schedule?service=soe`. Inspect the anonymous availability response in DevTools: `busyTimes` should contain only start/end times and the generic `Busy` label; anonymous requests to the booking list and an individual booking should return `401`. Report pass/fail only, not tokens or records.

## Production rollout and rollback — plan only; approval required

1. After staged approval, preserve the current production Vercel deployment ID and a copy of the current Edge Function bundle/configuration. In Supabase **Database → Backups**, confirm a restorable backup/PITR point and note its UTC time; take a secure additional `pg_dump` of `public.kv_store_e4d9f7d7` with schema, data, grants and policies, and keep it outside the repo. If relying on a logical backup, ensure the rollback plan also covers Auth and does not reset existing users. Record booking counts by status and verify a restore in an isolated database. Do not export applicant records to a preview environment.
2. Keep the existing production Supabase Auth user and the current credentials. In production **Edge Functions → Secrets**, authorize the existing admin with `DPE_ADMIN_EMAILS` before the code cutover, or verify that server-managed `app_metadata.role` is already `admin`. Do not reset the password, create a replacement account, or rely on user-editable metadata. Leave `BOOKING_RESPONSE_NOTICE` unset unless a notice has been approved. No automation scheduler or worker is part of the release.
3. Schedule a short maintenance window for booking writes and admin changes. Apply the migration in the existing production project in a single transaction after backup; verify private table access and confirm booking counts are unchanged. Deploy the matching Edge Function, then the matching Vercel production build with **no staging variables** in Production. Review public availability, clean URLs and the authorized admin's read-only view of existing appointments before reopening booking writes. Watch for unexpected `401`, `409`, `503` responses or missing Calendar writes.
4. Roll back on lost admin access, exposed data, unavailable booking requests or calendar mismatches. Pause booking writes and admin changes first. Use Vercel **Deployments → last compatible deployment → Instant Rollback**, and keep the protected Edge Function or roll forward with a protected, previously verified bundle. **Do not redeploy the old anonymous booking API** as a rollback. Keep RLS, revoked public grants and the overlap trigger unless a specific, reviewed forward migration addresses a demonstrated database problem. Do not restore the full backup over good data; restore to an isolated database first and reconcile changes since the backup before any targeted recovery. Check linked Google Calendar events against the booking records before reopening.

## Examiner review — no policies changed

- **Confirmed retest fees:** “$500 if only the Flight Portion is required,” “$750 if both the Ground and Flight Portion are required,” and “The full exam fee applies if more than 60 days has passed since the original unsatisfactory test.” The homepage, FAQ and booking intake share the same wording. Other retest circumstances and continuations are reviewed individually; intake does not quote a continuation fee.
- **Draft privacy notice:** “Booking and contact forms collect contact information and the details you provide to respond to inquiries, review requests, and coordinate appointments. Booking records are stored in Supabase; email and calendar services are used for appointment communications and scheduling.” The booking form additionally names appointment preferences, applicable IACRA FTN, aircraft and prior-test information; the contact forms name name/email/message and phone where requested. Confirm retention, who may receive information, and where privacy requests should go. No security or retention promises were added.
- **General checklist:** Confirm the 10-day briefing and 7-day IACRA wording as site guidance, when an instructor signature applies, which identity/pilot/medical/knowledge-test/logbook/endorsement documents apply, and which aircraft documents, inspection/maintenance records, performance, weight-and-balance and planning materials to bring. For retests/continuations, confirm the appropriate notice or letter and which portions remain.
- **Private Pilot:** Confirm class-specific experience and endorsements, and what to prepare for the assigned VFR scenario: weather, airspace, fuel, performance and personal minimums.
- **Instrument Rating:** Confirm experience, training and endorsements with the applicant's CFII, and the assigned IFR scenario, alternate planning, chart/approach procedures and aircraft navigation equipment.
- **Commercial Pilot:** Confirm class-specific experience and endorsements, assigned scenario, applicable privileges and limitations, and class-specific maneuvers and systems.
- **Exceptions across the checklists:** Confirm how to handle added ratings, substitutions, prior test credit and aircraft-specific eligibility. Treat these lists as preparation aids, not new regulatory requirements.

## Phase 3 design — disabled; approval required

Do not deploy a worker, enable a cron schedule, add an automatic trigger, or send any new automated email for this phase. Existing request receipts, confirmations, and manual reminders stay in use.

| Message | Proposed timing | Eligibility and content |
| --- | --- | --- |
| Confirmation checklist addition | In the existing confirmation email, not a second email | Confirmed practical tests only. Match the certificate/rating to the corresponding preparation checklist. Respect the existing admin send-email decision. |
| Practical Test Briefing reminder | Proposed: 10 days before the appointment, Eastern Time | Upcoming, confirmed practical tests only. Prompt the applicant to check for their briefing; do not claim it was sent unless the system records that. |
| IACRA reminder | Proposed: 7 days before the appointment, Eastern Time | Upcoming, confirmed practical tests only. Use the existing preparation timeline and applicable instructor-signature guidance; do not claim to know IACRA submission status. |

Use configurable offsets, local send time, eligible service groups, template versions, and an overall switch that defaults to disabled. Get approval for the exact text, offsets, late bookings and reschedule behavior, and whether to suppress reminders when an applicant has completed a step. Until review, skip reminders whose intended send time has already passed rather than sending both at once.

After approval, use an outbox keyed by booking ID, appointment revision and message type, with a unique constraint and a matching provider idempotency key. A reschedule increments the revision and invalidates the old jobs; cancellation or deletion invalidates unsent jobs. Immediately before dispatch, re-check the current revision, status, recipient, and enabled switch. A transactional claim and persisted provider outcome allow retries without duplicate sends; reconcile ambiguous provider responses before retrying. Do not reset the idempotency key on retry. Keep the current From and Reply-To rules.

Preview should render from fixed synthetic fixtures without calling Resend or queuing jobs. If test sends are approved later, require a separate explicitly allowlisted test inbox and prohibit using the booking’s actual recipient in test mode.
