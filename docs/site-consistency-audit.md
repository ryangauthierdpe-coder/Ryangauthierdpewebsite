# DPERyan.com content consistency audit

## Where to make future edits

| Topic | Source and how to use it |
| --- | --- |
| Current practical and administrative fees | Edit `SERVICE_GROUPS` in `supabase/functions/server/scheduling.ts` for practical tests and `ADMINISTRATIVE_FEES` in `supabase/functions/server/bae-services.ts` for administrative services. The browser uses the same catalog for the homepage, appointment request, and preparation guide quotes. These are current quotes, not historical charges; use the booking’s stored fee when reviewing a past appointment. The catalog is code-backed, not a dashboard price editor. |
| Retests and continuations | `src/app/retest-policy.ts` supplies the homepage, FAQ and request flow. Preserve $500 flight-only, $750 ground and flight, and the full examination fee more than 60 days after the original unsatisfactory test. Other retest circumstances and continuations are reviewed individually. Do not turn the FAA test-credit window into a standard continuation price. |
| Cancellation, weather, payment and appointment terms | `src/app/booking-copy.ts` holds public wording, including the five grounds for the $200 practical test cancellation fee and no-fee adverse-weather rescheduling. No general non-weather rescheduling schedule was established. The FAQ is the public policy destination. Use **Check Availability** to browse dates and **Request an Appointment** to submit; an **Appointment Request** is **Pending Confirmation** until Ryan sends written confirmation. |
| Examiner and locations | Edit `EXAMINER` in `src/app/site-metadata.ts`. The office is **58 Airport Road**; the WST practical test meeting point is the **main terminal, 56 Airport Road**. The individual confirmation or briefing controls the actual meeting point. Practical tests elsewhere are by arrangement. Flight planning uses 225 lb, headset only, and no anticipated additional baggage. |
| Preparation | `src/app/components/preparation-shared.ts` holds shared intake, checklist privacy, and scope guidance. Use the recommending instructor where possible. Practical test checklists are optional preparation aids, saved locally and not submitted; they do not replace the separate FAA IACRA application. Administrative checklists may describe service-specific preliminary review; this is not a new practical test intake requirement. |
| Official references | `src/app/official-references.ts` holds shared FAA/eCFR URLs used by the References page, guides, and administrative checklists. Retain the section number and task-specific interpretation in the relevant guide when editing a reference. |
| Temporary response notices | Use the existing Edge Function settings `BOOKING_RESPONSE_NOTICE` and `BOOKING_RESPONSE_NOTICE_UNTIL` (an expiry timestamp with a timezone). The schedule reads `responseNotice` from availability, and the request receipt uses the same backend source. Clear the notice when no longer needed; do not hardcode it on public pages. |

## For Ryan to review

| Finding | Treatment |
| --- | --- |
| The FAQ previously promised no additional discontinuance fee within 60 days; the shared booking policy calls for individual review. | The FAQ now directs applicants to Ryan for the specific continuation fee without promising a waiver or quoting a fee. The separate FAA credit explanation and confirmed retest policy are unchanged. Confirm whether any standing waiver should be published. |
| The project README quoted **$850** for initial Private Pilot ASEL; the current booking catalog quotes **$950**. | Replaced the README quote with the catalog link. Historical `$850` labels and stored prices were not migrated. |
| Admin labels include legacy `checkride-cpamel` rendered as “ASEL,” and `atp` carries a $150 label but is absent from the current public catalog. Some current service labels also embed dollar amounts in admin booking displays and exports. | Left administrative labels, exports and fee fields untouched. Review those mappings separately against historical records before changing them or republishing an offering. |
| The admin calendar-link helper uses the **58 Airport Road** office address; most current operational defaults and public terminal directions use **56 Airport Road**. The older `DPE-Website-Links-Reference.html` also labels 56 as the office. | Clarified the public addresses. Left calendar generation and the legacy reference file unchanged. Review calendar links against each booking’s actual assigned location before changing fallback behavior. |
| The FAQ promised a briefing about two weeks ahead; Private Pilot prep suggests checking around 10 days ahead, and the release plan describes an unapproved 10-day reminder. | FAQ now says to review the individual briefing. No new deadline, worker, or automatic reminder. Confirm the expected send window and how to handle short-notice bookings. |

## Coverage and limits

Updated Home, About, Schedule, FAQ, global navigation/footer, contact fallbacks, the Preparation Center and all three preparation guides, References, and shared administrative checklist links. Preserved public routes and anchors, ratings/pathways, saved-progress keys, checklist IDs, print/PDF mechanics, and form fields.

Direct HTTP checks returned `200` for the FAA ACS directory and the three airplane ACS PDFs, current AC 61-65 listing, eCFR Part 61, IACRA, FAA Designee Locator, FAA handbooks and AIM, and U.S. Agent for Service portal and FAQ. These checks establish reachability, not a new regulatory review or an exhaustive crawl.

Operational booking, email, calendar, authentication, database, and analytics code was not changed. The public source modules do not update deployed email templates or operational address defaults; review those copies if examiner contact or policy changes. No hosted records, credentials, submissions or production side effects are needed for this audit.
