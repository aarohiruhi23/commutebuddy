# CommuteBuddy Deployment Guide (Supabase + Vercel)

## 1. Supabase Project Setup
1. Open the Supabase SQL Editor and run **`supabase/schema.sql`** (creates tables, RLS policies, views, triggers, RPC functions, and Realtime publications).
2. Run **`supabase/seed.sql`** (seeds 7 buses, 49 multi-modal stops, 10 routes, ordered `route_stops`, and initial official disruption notice).
3. Configure **Authentication**:
   - Enable Email + Password (with email verification enabled).
   - Set **Site URL** and **Redirect URLs** to your production domain (e.g. `https://your-app.vercel.app/dashboard` and `https://your-app.vercel.app/reset-password`).
   - Optionally enable Google OAuth and set `VITE_GOOGLE_AUTH_ENABLED="true"`.
4. Deploy **Edge Functions** (`supabase/functions/`):
   - `check-bus-alerts`
   - `send-test-notification`
   - `delete-account`
5. Configure **Edge Function Secrets** (`supabase secrets set`):
   - `VAPID_PUBLIC_KEY`
   - `VAPID_PRIVATE_KEY`
   - `VAPID_SUBJECT` (e.g. `mailto:alerts@commutebuddy.app`)
   - `ALLOWED_ORIGIN` (your Vercel URL)
   - `CRON_SECRET`
6. Schedule `check-bus-alerts` on a 1-minute cron job with `x-cron-secret: <CRON_SECRET>` header.

## 2. Vercel Frontend Deployment
1. Import the repository into Vercel (Vite preset; `vercel.json` handles SPA rewrites, immutable `/assets/*` caching, `no-cache` on `/sw.js`, and strict security headers / CSP).
2. Set public frontend environment variables in Vercel Project Settings:
   - `VITE_SUPABASE_URL`
   - `VITE_SUPABASE_ANON_KEY`
   - `VITE_VAPID_PUBLIC_KEY`
   - `VITE_GOOGLE_AUTH_ENABLED` (`"false"` or `"true"`)
   - Optional: `VITE_SENTRY_DSN`, `VITE_ANALYTICS_ID`
3. Deploy and verify `/`, `/plan`, `/routes`, `/track`, `/notifications`, `/driver`, and `/admin/health`.
