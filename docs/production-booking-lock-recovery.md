# Production Booking Lock Recovery

## Confirm the production failure

- The live DPERyan.com bundle points to Supabase project `whzlrjsrzsjqgfhnunox`. The deployed `make-server-e4d9f7d7` booking endpoint rejected the public key with `401 Admin sign-in required`. A read-only public Data API lookup of the lock RPC with the expected named arguments returned `404 PGRST202`. This is evidence of the API lookup failure, not proof that the routine or migration is missing in PostgreSQL.
- In **Edge Functions → make-server-e4d9f7d7 → Logs**, correlate the failed admin request with its timestamp. The reported message is returned for PostgREST `PGRST202` or PostgreSQL `42883` before the booking mutation runs. Lock contention (`409`) and permission errors (`42501`) take different branches. Verify the deployed bundle uses the same project and the same contract:
  `public.dpe_booking_lease(p_booking text, p_owner uuid, p_release boolean) RETURNS boolean`.
  The Edge Function calls it with `service_role`, passes `p_release: false` before the operation, and uses the same owner with `p_release: true` on exit.
- In the matching project's **SQL Editor**, run [booking-lock-preflight.sql](../supabase/operations/booking-lock-preflight.sql). It reads catalog metadata only. Confirm the exact signature and argument names, `SECURITY INVOKER` with empty `search_path`, `service_role` execute and KV grants, no public/client execute or KV access, RLS, and the enabled overlap trigger. If `cli_migration_history_exists` is true, also check:

  ```sql
  select version from supabase_migrations.schema_migrations
  where version = '20261226000000';
  ```

  No history row by itself does not prove a missing migration: a previous operator may have run the SQL directly. Use the catalog as the source of truth for what is installed. If the expected signature is missing but an overload, alternate schema, or migration history row exists, inspect that drift before making a change.

## Apply only the necessary repair

1. **Exact function is absent and there is no conflicting routine:** Confirm a restorable backup/PITR point and that the existing KV table, private grants/RLS, and overlap trigger are healthy. In the production **SQL Editor**, run the contents of [20261226000000_booking_operation_leases.sql](../supabase/migrations/20261226000000_booking_operation_leases.sql) between `begin;` and `commit;`. This migration creates the routine and sets its grants; it does not rewrite booking data. Do not push all migrations, recreate the KV table, or change unrelated grants.
2. **Exact function and grants are correct:** Do not reapply the migration just because the API cache is stale. In the same production SQL Editor, run `NOTIFY pgrst, 'reload schema';` as a committed statement. Do this after the targeted migration as well. Re-run the catalog check. If the API still cannot resolve the RPC, check that `public` is exposed in this project's Data API and that the deployed function is calling the intended project. Do not expose new schemas or broaden access as a shortcut. If argument names, body, or grants have drifted, reconcile the specific difference with the checked-in migration; do not drop routines or alter default privileges blindly.

## Verify production without editing an appointment

- From a trusted server-side session, call production `POST /rest/v1/rpc/dpe_booking_lease` using the same server role as the Edge Function and JSON `{"p_booking":"invalid-lock-probe","p_owner":"d2c57375-9f81-4f4e-b082-12a0522eb87f","p_release":false}`. Expect `200` with JSON `false`; the invalid ID returns before any write. Never paste a service key into chat, browser code, or logs. A client-role request must not execute the routine. `PGRST202` on the service-role call means the API cannot resolve the signature; `42501` is a privilege failure.
- Through the deployed Edge Function, use an existing authorized admin session and a newly generated **nonexistent** valid ID (`booking_` followed by a random UUID). First verify admin `GET /bookings/:id` returns app-level `404 Booking not found.` With that same ID, check the routes below relative to `/functions/v1/make-server-e4d9f7d7`. Expect the same **app-level 404**, not a router-level 404 or a lock `503`. Use an ID that has never been used for an appointment. This tests the authenticated production Edge-to-Data-API path: it acquires and releases a synthetic lease, then exits without booking, mail, or Calendar changes.

  | Operation | Request | Example JSON |
  | --- | --- | --- |
  | Confirmation | `PUT /bookings/:id` | `{"status":"confirmed","sendEmail":false}` |
  | Editing | `PUT /bookings/:id/update-full` | `{"notes":"Synthetic probe","sendEmail":false}` |
  | Rescheduling | `PUT /bookings/:id/update-full` | `{"selectedTime":"9:00 AM - 3:00 PM","sendEmail":false}` |
  | Completion | `POST /bookings/:id/outcome` | `{"complete":true,"outcome":"satisfactory","expectedVersion":"synthetic"}` |
  | Outcome only | `POST /bookings/:id/outcome` | `{"outcome":"satisfactory"}` |
  | Scenario sending | `POST /bookings/:id/scenario` | `{"action":"send"}` |

- Compare the deployed revision with the intended release. These probes verify the lock and route, not completion or scenario behavior on an actual booking. Verify successful side effects and conflict handling on fictional records in hosted staging running that same revision, with a test Calendar and isolated mail provider. Do not use real bookings for incident testing.
