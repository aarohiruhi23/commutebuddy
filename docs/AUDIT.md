# CommuteBuddy — Phase 6 Codebase & Schema Audit

Generated before implementing Phase 6 (Supabase Backend & Complete Integration).

---

## 1. Hard-Coded & Demo Data Inventory

| File | Symbol / Data | Current Usage | Phase 6 Plan |
| --- | --- | --- | --- |
| `src/data/demoData.js` | `demoUser`, `demoNotifications`, `demoSavedRoutes`, `recentSearches`, `bus56Stops`, `bus56PathCoords`, `demoRoutes` | `AppContext.jsx` initializes `user`, `savedRoutes`, `notifications`, `recentSearches`; `useLiveBusTracking.js` uses `bus56Stops`/`bus56PathCoords` in Demo mode; `RouteDetailsPage.jsx` references `bus56Stops` for demo stop matching; `LoginPage.jsx` uses `demoUser.email` for optional Demo fill. `demoRoutes` is unused legacy Phase 1 data. | Persist real user profile, saved routes, notifications, preferences, and tracked trips in Supabase. Retain `demoData.js` **only** when Supabase is unconfigured or user explicitly enables **Demo mode** (with visible `"Demo mode"` badge). |
| `src/data/transitData.json` | 49 stops (`bus`, `train`, `metro`) + 10 routes (7 bus, 2 train, 1 metro) | Primary dataset in `src/services/localTransitProvider.js` and `src/pages/DevDiagnosticsPage.jsx`. | Seed all 49 stops, 10 routes, and `route_stops` into Supabase (`supabase/seed.sql`). Load from Supabase via `src/services/supabaseTransitProvider.js` (in-memory cached, no `localStorage`). Fall back to `transitData.json` **only** when Supabase is unconfigured or unreachable, displaying an `"Offline data"` banner. |
| `src/services/localTransitProvider.js` | `getLocalRoutes`, `resolvePlaceToCoords`, `getAllLocalStops`, `getNearestStopInfo` | Imported directly by `transitProvider.js`, `JourneyInputPage.jsx`, and `MapLocationPicker.jsx`. | Route `transitProvider.js`, `JourneyInputPage.jsx`, and `MapLocationPicker.jsx` through `supabaseTransitProvider.js` so live Supabase transit data is always primary. |
| `src/context/AppContext.jsx` | `demoTrackedTrips`, `demoBusOptions`, `demoStopOptions`, `buildDemoCommunityReports()`, `demoDisruptions`, simulated `login`/`register`, in-memory `savedRoutes` CRUD & rate-limit simulation | Used whenever `supabaseSession` is null or Supabase env vars are missing; `login`/`register` previously bypassed Supabase Auth and always succeeded locally. | Wire `login`, `register`, `logout`, `forgotPassword`, `resetPassword`, `updateProfile`, `savedRoutes` CRUD, and preferences directly to Supabase Auth + PostgreSQL + Storage. Keep an explicit **Demo mode** fallback only when Supabase env vars are not set. |
| `src/hooks/useLiveBusTracking.js` | `isDemoMode = !isSupabaseConfigured`, simulated 2.4s Bus 56 timer | Runs live simulation when Supabase env vars are missing. | Keep Demo simulation strictly behind missing Supabase configuration (with visible `"Demo mode"` badge) and improve route-stop resolution against Supabase `bus_routes`/`route_stops`. |
| `src/pages/ProfilePage.jsx` | Simulated `handleProfileSave` & `handlePasswordSave`, static avatar path | UI-only state updates without DB/Auth persistence. | Persist name, language, preferred modes, and uploaded avatar (`avatars` bucket) to Supabase `profiles`; update password via `supabase.auth.updateUser`; add `"Export my data"` JSON download and `"Delete my account"` via Edge Function. |
| `src/pages/DashboardPage.jsx` | Hard-coded `selectedStopId: 'stop_1'` for live tracking preview | Always passes `'stop_1'` even when user's default saved route uses another boarding stop. | Pass `defaultRoute?.boardingStop || 'stop_1'` cleanly so live ETA tracks the user's real default boarding stop. |
| `src/hooks/useBusSimulation.js`, `src/components/RouteDetailModal.jsx` | Legacy Phase 1 files | Unused on disk. | Retain harmlessly or mark deprecated; zero runtime impact. |

---

## 2. Existing Supabase Tables & RLS Policies (`supabase/schema.sql`)

### Phase 3 Tables (Live Bus Tracking)
- `buses` (`id`, `bus_number`, `operator`, `driver_id`, `is_active`, `created_at`)
  - RLS enabled: `SELECT` public (`anon`, `authenticated`). No client `INSERT/UPDATE/DELETE`.
  - RPC `set_bus_active_status(p_bus_id, p_is_active)` (`SECURITY DEFINER`) allows assigned driver (`driver_id = auth.uid()`).
- `bus_routes` (`id`, `route_name`, `bus_id NOT NULL`, `direction`, `created_at`)
  - RLS enabled: `SELECT` public (`anon`, `authenticated`).
- `bus_stops` (`id`, `name`, `latitude`, `longitude`)
  - RLS enabled: `SELECT` public (`anon`, `authenticated`).
- `route_stops` (`id`, `route_id`, `stop_id`, `stop_order`)
  - RLS enabled: `SELECT` public (`anon`, `authenticated`).
- `bus_locations` (`id`, `bus_id`, `latitude`, `longitude`, `speed`, `heading`, `accuracy`, `recorded_at`)
  - RLS enabled: `SELECT` and `INSERT` for authenticated assigned driver (`buses.driver_id = auth.uid()`).
- `latest_bus_locations` (`bus_id PK`, `latitude`, `longitude`, `speed`, `heading`, `accuracy`, `recorded_at`)
  - RLS enabled: `SELECT` public; `INSERT` and `UPDATE` for assigned driver (`buses.driver_id = auth.uid()`).

### Phase 4 Tables (Smart Notifications)
- `push_subscriptions` (`id`, `user_id`, `endpoint UNIQUE`, `p256dh`, `auth`, `user_agent`, `created_at`, `last_used_at`)
  - RLS enabled: owner CRUD (`auth.uid() = user_id`).
- `notification_preferences` (`user_id PK`, `notify_15_min`, `notify_5_min`, `notify_approaching`, `notify_delay`, `notify_tracking_unavailable`, `quiet_hours_start`, `quiet_hours_end`, `updated_at`)
  - RLS enabled: owner CRUD (`auth.uid() = user_id`).
- `tracked_trips` (`id`, `user_id`, `bus_id`, `stop_id`, `active_days`, `alert_window_start`, `alert_window_end`, `is_active`, `created_at`)
  - RLS enabled: owner CRUD (`auth.uid() = user_id`).
- `notifications` (`id`, `user_id`, `type`, `title`, `body`, `bus_id`, `stop_id`, `is_read`, `created_at`)
  - RLS enabled: `SELECT` and column-restricted `UPDATE (is_read)` for owner; `INSERT` restricted to `service_role`.
- `notification_log` (`id`, `user_id`, `bus_id`, `stop_id`, `type`, `trip_date`, `sent_at`)
  - RLS enabled with **no client policies** (`service_role` only).

### Phase 5 Tables (Community & Disruptions)
- `community_reports` (`id`, `user_id`, `bus_id`, `route_id`, `stop_id`, `report_type`, `crowd_level`, `note`, `latitude`, `longitude`, `created_at`, `expires_at`, `status`)
  - RLS enabled: public `SELECT` active & unexpired; owner `INSERT` (5/hr trigger); owner `UPDATE`/`DELETE` within 5 minutes.
- `report_votes` (`id`, `report_id`, `user_id`, `vote`, `created_at`, `UNIQUE (report_id, user_id)`)
  - RLS enabled: owner `SELECT`; authenticated `INSERT`/`UPDATE` excluding own reports.
- `report_flags` (`id`, `report_id`, `user_id`, `reason`, `created_at`, `UNIQUE (report_id, user_id)`)
  - RLS enabled: owner `SELECT`/`INSERT`; trigger auto-hides report at 3+ flags.
- `disruptions` (`id`, `route_id`, `bus_id`, `title`, `description`, `severity`, `starts_at`, `ends_at`, `source`, `is_active`, `created_at`)
  - RLS enabled: public `SELECT` active; authenticated `INSERT` restricted to `source = 'community'` (`'official'` is admin/service-role only).
- `user_trust` (`user_id PK`, `score`, `reports_count`, `confirmed_count`, `disputed_count`, `updated_at`)
  - RLS enabled: public `SELECT`; maintained strictly by DB triggers.
- `report_summary` (view aggregating votes, verification level, and reporter trust).

### Security & Missing Schema Gaps Identified
1. **Missing `profiles` and `saved_routes` tables** (and signup trigger to auto-create `profiles` + `notification_preferences`, plus `updated_at` triggers).
2. **Missing `role` RBAC enforcement**: no `commuter | driver | admin` role column on `profiles`, no privilege-escalation trigger blocking client `role` updates, and no `public_profiles` view exposing safe public fields only.
3. **Missing policy optimization**: existing policies use bare `auth.uid()` instead of `(select auth.uid())`.
4. **Missing `SET search_path = ''`** on `SECURITY DEFINER` functions (currently `SET search_path = public` or unset on `guard_report_update_columns`).
5. **Missing GPS validation & rate-limit trigger** on `bus_locations` / `latest_bus_locations` (valid lat/lng bounds, non-future `recorded_at`, plausible speed `<= 140 km/h`, >= 2 second minimum interval per bus).
6. **Missing `CHECK` constraints** on coordinate bounds (`bus_stops`, `community_reports`) and text length limits (`profiles`, `saved_routes`, `disruptions`).
7. **Missing Storage bucket configuration & RLS policies** for `avatars` (public read, user-folder upload, image MIME, 2 MB max) and `report-photos` (private bucket).
8. **Missing JWT verification, restricted CORS (`ALLOWED_ORIGIN`), and rate limiting** on Edge Functions (`check-bus-alerts`, plus new `send-test-notification` and `delete-account`).
9. **XSS sanitization in Leaflet popups**: dynamic strings (`stop.name`, `busNumber`, `fromPoint.name`, `leg.routeName`) are interpolated into Leaflet popup HTML strings without escaping.

---

## 3. Table Naming Differences & Non-Breaking Reconciliation Plan

- **Discrepancy**:
  - Phase 3 introduced **`bus_routes`** (`id`, `route_name`, `bus_id NOT NULL`, `direction`) and **`bus_stops`** (`id`, `name`, `latitude`, `longitude`) referenced by `route_stops`, `tracked_trips`, `notifications`, `notification_log`, `community_reports`, `disruptions`, and `report_summary`.
  - Phase 2's JSON & Phase 6 specification refer conceptually to `routes` and `stops` (covering **bus**, **train**, and **metro** modes, plus `fare`, `avg_speed_kmh`, `frequency_min`).
- **Reconciliation Plan (Zero Breaking Changes)**:
  1. **Keep `bus_routes`, `bus_stops`, and `route_stops` as the canonical table names** so every Phase 3–5 foreign key, RLS policy, Realtime listener, Edge Function, and view continues working untouched.
  2. **Extend `bus_routes` non-destructively**:
     - `ALTER TABLE public.bus_routes ALTER COLUMN bus_id DROP NOT NULL;` (train and metro routes do not have an entry in `buses`).
     - Add `slug text UNIQUE`, `transport_type text NOT NULL DEFAULT 'bus' CHECK (transport_type IN ('bus', 'train', 'metro'))`, `fare int NOT NULL DEFAULT 15`, `avg_speed_kmh double precision NOT NULL DEFAULT 20`, `frequency_min int NOT NULL DEFAULT 10`, `description text`.
  3. **Extend `bus_stops` non-destructively**:
     - Add `slug text UNIQUE`, `transport_type text NOT NULL DEFAULT 'bus' CHECK (transport_type IN ('bus', 'train', 'metro'))`, plus coordinate `CHECK` constraints (`latitude BETWEEN -90 AND 90`, `longitude BETWEEN -180 AND 180`).
  4. **Ensure idempotent seeding**:
     - Backfill `slug` on existing Phase 3 Bus 56 rows (`bus_56` and its 8 stops) if already present in a live DB, then insert/upsert all 49 stops, 10 routes, and `route_stops` cleanly using `ON CONFLICT (slug) DO UPDATE` and `ON CONFLICT (route_id, stop_order) DO NOTHING`.
  5. **Update `admin` and `driver` roles cleanly**:
     - Allow `admin` users (via `profiles.role = 'admin'`) to manage `disruptions` (including `official` notices), review flagged `community_reports`, and inspect/assign `buses.driver_id` via hardened RLS policies and admin controls.
