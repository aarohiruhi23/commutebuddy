# CommuteBuddy — Supabase Backend & Production Setup Guide

CommuteBuddy runs cleanly in **Demo mode** out of the box when Supabase environment variables are absent. Follow these steps to connect a live Supabase backend with full authentication, real-time bus GPS tracking, Web Push notifications, multi-modal transit routing, and Row Level Security.

---

## 1. Create a Supabase Project & Run Migrations

Open your Supabase Dashboard → **SQL Editor** and run the numbered migrations in order (or paste `supabase/schema.sql`, which combines all four):

1. `supabase/migrations/001_phase3_live_tracking.sql` — `buses`, `bus_routes`, `bus_stops`, `route_stops`, `bus_locations`, `latest_bus_locations`, `set_bus_active_status` RPC, and Realtime publication.
2. `supabase/migrations/002_phase4_notifications.sql` — `push_subscriptions`, `notification_preferences`, `tracked_trips`, `notifications`, `notification_log`.
3. `supabase/migrations/003_phase5_community.sql` — `community_reports`, `report_votes`, `report_flags`, `disruptions`, `user_trust`, `report_summary` view, rate-limit & trust triggers.
4. `supabase/migrations/004_phase6_profiles_saved_transit_hardening.sql` — `profiles`, `public_profiles` view, `handle_new_user` signup trigger, `prevent_profile_role_escalation` trigger, `saved_routes` + `set_default_saved_route` RPC, multi-modal `bus_routes`/`bus_stops` reconciliation, GPS validation & 2-second throttle trigger, admin RLS policies, and `avatars` / `report-photos` Storage buckets.

Next, run the idempotent transit seed script:

5. `supabase/seed.sql` — populates 7 buses, all 49 Kolkata/Howrah stops (bus, train, metro), all 10 routes, ordered `route_stops`, and an official sample notice.

---

## 2. Verify Row Level Security (RLS)

Run `supabase/tests/rls_tests.sql` inside the Supabase SQL Editor. It executes inside a `BEGIN ... ROLLBACK` transaction and asserts:
- Anonymous users cannot read private `profiles`, `saved_routes`, `push_subscriptions`, or `notifications`.
- Authenticated commuters cannot read or modify another user's `saved_routes` or `notifications`.
- Users cannot escalate `profiles.role` to `admin` or `driver`.
- Non-drivers cannot insert into `bus_locations` or update unassigned `buses`.
- Non-admins cannot create `source = 'official'` notices in `disruptions`.
- Commuters cannot vote on their own `community_reports` and are capped at 5 reports/hour.
- GPS updates faster than 2 seconds are rejected.

---

## 3. Configure Frontend Environment Variables

Set these client-safe variables in `.env` (or your hosting provider):

```bash
VITE_SUPABASE_URL="https://your-project-ref.supabase.co"
VITE_SUPABASE_ANON_KEY="your-public-anon-key"
VITE_VAPID_PUBLIC_KEY="your-vapid-public-key"
VITE_GOOGLE_AUTH_ENABLED="false" # Set to "true" after enabling Google OAuth in Supabase
```

> Never put `SUPABASE_SERVICE_ROLE_KEY`, `VAPID_PRIVATE_KEY`, or `CRON_SECRET` in any `VITE_*` variable or client file.

---

## 4. Deploy Edge Functions & Configure Secrets

Generate VAPID keys for Web Push if needed:

```bash
npx web-push generate-vapid-keys
```

Set Edge Function secrets via the Supabase CLI:

```bash
supabase secrets set \
  ALLOWED_ORIGIN="https://your-production-domain.com" \
  CRON_SECRET="your-random-cron-bearer-secret" \
  VAPID_PUBLIC_KEY="your-vapid-public-key" \
  VAPID_PRIVATE_KEY="your-vapid-private-key" \
  VAPID_SUBJECT="mailto:alerts@commutebuddy.app"
```

Deploy the three Edge Functions:

```bash
supabase functions deploy check-bus-alerts --no-verify-jwt
supabase functions deploy send-test-notification
supabase functions deploy delete-account
```

---

## 5. Schedule `check-bus-alerts` & Expiry Cleanup (`pg_cron`)

In the Supabase SQL Editor (after enabling `pg_cron` and `pg_net` in **Database → Extensions**):

```sql
SELECT cron.schedule(
  'commutebuddy-check-bus-alerts',
  '* * * * *',
  $$
  SELECT net.http_post(
    url := 'https://your-project-ref.supabase.co/functions/v1/check-bus-alerts',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'Authorization', 'Bearer your-random-cron-bearer-secret'
    ),
    body := '{}'::jsonb
  );
  $$
);

SELECT cron.schedule(
  'commutebuddy-expire-reports',
  '*/10 * * * *',
  $$
  UPDATE public.community_reports
  SET status = 'expired'
  WHERE status = 'active' AND expires_at <= now();
  $$
);
```

---

## 6. Configure Authentication & Promote Driver / Admin Users

1. In **Authentication → URL Configuration**, set **Site URL** to your app URL and add redirect URLs:
   - `http://localhost:3000/dashboard`
   - `http://localhost:3000/reset-password`
   - Your production `/dashboard` and `/reset-password` URLs.
2. *(Optional)* Enable **Google** under **Authentication → Providers**, configure OAuth Client ID/Secret, and set `VITE_GOOGLE_AUTH_ENABLED="true"`.
3. Promote a user to **driver** or **admin** using the SQL Editor (`service_role` bypasses the client privilege-escalation trigger):

```sql
-- Promote a user to admin
UPDATE public.profiles
SET role = 'admin'
WHERE id = '<USER_UUID>';

-- Promote a user to driver and assign Bus 56
UPDATE public.profiles
SET role = 'driver'
WHERE id = '<DRIVER_UUID>';

UPDATE public.buses
SET driver_id = '<DRIVER_UUID>'
WHERE bus_number = 'Bus 56';
```

Once an admin account is created, admins can also assign drivers, manage official disruptions, and moderate flagged reports directly in the app at `/admin`.
