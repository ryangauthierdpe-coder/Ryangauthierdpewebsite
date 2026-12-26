# Availability Manager

In **Admin → Appointments**, open **Day**, **Week**, or **Month** and use **Block Time**, **Adjust Date**, or **Request for This Date**. Day view accepts an optional start time for quick actions. Weekly hours, vacation ranges, saved date rules, the availability legend, and the applicant preview are in **Availability Manager**. The existing **List** view remains available.

- Unedited days preserve the original published weekday hours (9 AM–5 PM Eastern), hourly starts, service lengths, six-hour first-slot preference, five-calendar-day lead time, and the current booking window. Ryan’s existing ability to negotiate appointment timing separately is preserved on unedited days. Explicit weekly hours, date-specific hours and blocks are enforced during confirmation and rescheduling. Resetting a weekly day restores its original behavior.
- A special available date opens an otherwise closed day with 9 AM–5 PM hours. On an already open day it inherits weekly hours. Date-specific hours replace weekly hours for that date. Use only one opening rule per date. Full-day blocks, vacations, partial blocks, Google Calendar events and confirmed appointments take precedence. Overlapping blocks are cumulative.
- Full-day ranges include both dates in Eastern Time, even across a 23- or 25-hour day. Partial blocks are within a single Eastern date. The editor rejects timed boundaries that are missing or repeated during a daylight saving transition. A recurring window with an ambiguous boundary is unavailable on that transition date.
- A save that affects existing confirmed appointments or pending requests asks for review. Saving leaves both records and their communications intact. Pending requests and proposals do not reserve time; recheck before any confirmation or reschedule.
- A Calendar error is not an open schedule. The applicant preview and booking intake fail closed. Private descriptions, booking identifiers and Calendar metadata are not returned by either public availability response.

## Release Checklist — Approval Required

No new database migration or backfill is required. This feature uses the existing private `kv_store_e4d9f7d7`, `dpe_booking_lease`, and confirmed-overlap trigger. Verify those existing protections before rollout. The availability document is created only on the first successful save.

After Ryan approves, use the isolated staging process in [Booking Release](booking-release.md). Deploy the matching Edge Function before the frontend. Verify with fictional data that a weekly change, an inclusive vacation range, and a partial block appear in the calendar and preview; that pending and confirmed impact warnings do not modify appointments; and that no administrative rule creates a Calendar event. Check the service-specific public response for dates and time labels only, and confirm anonymous or ordinary accounts cannot read or edit availability settings. No production changes or mail are needed for this verification.
