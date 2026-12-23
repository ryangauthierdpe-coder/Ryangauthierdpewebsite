# Booking release and communication plan

## Before publishing Phases 1 and 2

1. Test in a separate Supabase environment with synthetic applicants and a test calendar. Apply `supabase/migrations/20261223000000_booking_access_and_overlap.sql` in that environment first. The migration does not rewrite existing records: it revokes direct public access to the booking storage and guards new or moved confirmed slots. Check simultaneous confirmations and restores against real PostgreSQL in staging.
2. Keep the existing Supabase Auth account. Authorize it using the server-managed `app_metadata.role = "admin"` or set the Supabase Edge Function secret/config `DPE_ADMIN_EMAILS` to the existing authorized email address(es), comma-separated. Do not use user-editable metadata for roles. When bootstrapping a project, create the account in Supabase Auth, not from an anonymous website request.
3. Keep the current Google Calendar and Resend credentials. Deploy the matching Edge Function and website together after confirming that a signed-in admin can read, edit and confirm synthetic requests and that anonymous/ordinary users cannot access booking data. Check clean URLs and refreshes on the Vercel preview. Do not promote the website or Edge Function against production until those checks pass.
4. To enable the temporary response notice, set `BOOKING_RESPONSE_NOTICE` to applicant-facing text in the Supabase Edge Function configuration. Optionally set `BOOKING_RESPONSE_NOTICE_UNTIL` to an ISO timestamp with an explicit UTC offset. Unset the message to disable it. No notice is enabled by default and the current 24-hour follow-up wording remains the default.
5. Review these decisions before release:
   - The current home page and FAQ describe retest pricing differently. No policy text was changed and no fee or duration is assigned automatically to a retest or continuation. Ryan should confirm the applicable fee, duration, remaining tasks and documentation for each case.
   - Review the applicant/CFI checklists for added ratings, credit from previous testing, substitutions, aircraft-specific eligibility, and any scenario-dependent FAA requirements. The checklists deliberately defer to the CFI, the examiner, and current FAA references.
   - Finish the draft privacy notice by confirming retention, applicable sharing and service providers, and how to handle privacy requests. No retention or security promises were added.
   - The FAA NOTAM Search destination returned HTTP 403 to an automated check. Verify it in a normal browser; it is an operational tool, not a publication edition.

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
