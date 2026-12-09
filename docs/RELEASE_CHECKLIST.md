# CommuteBuddy Release Checklist

- [ ] `supabase/schema.sql` and `supabase/seed.sql` executed cleanly on production Supabase project.
- [ ] `buses` (7 rows), `bus_stops` (49 rows), `bus_routes` (10 rows), and `route_stops` verified in Supabase Table Editor.
- [ ] Pilot driver account has `profiles.role = 'driver'` and `buses.driver_id` assigned.
- [ ] `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` configured in hosting environment (no service role keys or private VAPID keys in frontend env vars).
- [ ] Edge Functions (`check-bus-alerts`, `send-test-notification`, `delete-account`) deployed with `VAPID_*`, `ALLOWED_ORIGIN`, and `CRON_SECRET`.
- [ ] `npm run lint` passes with 0 errors.
- [ ] `npm run format:check` passes cleanly.
- [ ] `npm test` (unit & component suite) passes 100%.
- [ ] `npm run build` succeeds with initial JS gzip under 200 KB.
- [ ] `npm run test:e2e` (mobile, tablet, desktop) passes 100%.
- [ ] Verified `/track` distinguishes Demo Sample mode vs Official Real-Time GPS vs `"No GPS yet"` (no fake coordinates in live mode).
- [ ] Security headers (`vercel.json`) and draft legal disclaimers (`/privacy`, `/terms`) verified.
