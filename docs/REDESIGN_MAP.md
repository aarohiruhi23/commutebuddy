# CommuteBuddy Frontend Redesign Map (Step 0)

> Generated before modifying any UI or styling code. This document inventories the current architecture, routing, shared components, Supabase/environment boundaries, and critical test selectors preserved during the purple-on-black redesign.

---

## 1. Stack Actually in Use

- **Framework**: React `19.0.1` + React DOM `19.0.1` (JavaScript `.js` / `.jsx`, no TypeScript in `src/`)
- **Build Tool**: Vite `8.3.0` (`@vitejs/plugin-react` `6.1.1`)
- **Styling**: Tailwind CSS `4.3.3` via `@tailwindcss/vite` (`@import 'tailwindcss';` in `src/index.css`)
- **Routing**: React Router `7.18.7` (`BrowserRouter`, `Routes`, `Route`)
- **Icons**: `lucide-react` `0.546.0`
- **Maps**: Leaflet `1.9.4` with OpenStreetMap tiles (no API key)
- **Backend / Realtime / Auth**: `@supabase/supabase-js` `2.120.0`
- **Testing & Quality**: Vitest `5.1.2`, Testing Library (`@testing-library/react` `16.3.3`, `@testing-library/jest-dom` `8.0.0`), Playwright `1.65.2`, ESLint `10.16.0`, Prettier `3.10.2`, TypeScript `7.0.2` (`tsc --noEmit`)
- **Typography**: `Plus Jakarta Sans` (display), `DM Sans` (body), `JetBrains Mono` (tabular telemetry/numbers) loaded via Google Fonts in `index.html`.
- **State Persistence**: React Context (`src/context/AppContext.jsx`) + Supabase backend only. **No `localStorage` is used anywhere in `src/`.**

---

## 2. Routes & Screens

| Route Path | Component File | Access Level | Layout Shell |
| --- | --- | --- | --- |
| `/` | `src/pages/LandingPage.jsx` | Public | Standalone (`PublicNavbar` + Footer) |
| `/login` | `src/pages/LoginPage.jsx` | Public | Standalone auth card |
| `/register` | `src/pages/RegisterPage.jsx` | Public | Standalone auth card |
| `/check-email` | `src/pages/CheckEmailPage.jsx` | Public | Standalone auth card |
| `/forgot-password` | `src/pages/ForgotPasswordPage.jsx` | Public | Standalone auth card |
| `/reset-password` | `src/pages/ResetPasswordPage.jsx` | Public | Standalone auth card |
| `/driver` | `src/pages/DriverPage.jsx` | Public (Driver/Tester GPS Broadcast) | Standalone mobile-first GPS cockpit |
| `/dev` | `src/pages/DevDiagnosticsPage.jsx` | Public (Dev Diagnostics) | Standalone diagnostic console |
| `/privacy` | `src/pages/PrivacyPolicyPage.jsx` | Public | Standalone legal page (`PublicNavbar` + Footer) |
| `/terms` | `src/pages/TermsPage.jsx` | Public | Standalone legal page (`PublicNavbar` + Footer) |
| `/contact` | `src/pages/ContactPage.jsx` | Public | Standalone contact page (`PublicNavbar` + Footer) |
| `/dashboard` | `src/pages/DashboardPage.jsx` | Protected (`ProtectedRoute`) | `AppLayout` (`Navbar`, `Sidebar`, `BottomNav`) |
| `/plan` | `src/pages/JourneyInputPage.jsx` | Protected (`ProtectedRoute`) | `AppLayout` |
| `/routes` | `src/pages/RouteResultsPage.jsx` | Protected (`ProtectedRoute`) | `AppLayout` |
| `/route-details` | `src/pages/RouteDetailsPage.jsx` | Protected (`ProtectedRoute`) | `AppLayout` |
| `/track` | `src/pages/BusTrackingPage.jsx` | Protected (`ProtectedRoute`) | `AppLayout` |
| `/notifications` | `src/pages/NotificationsPage.jsx` | Protected (`ProtectedRoute`) | `AppLayout` |
| `/saved` | `src/pages/SavedRoutesPage.jsx` | Protected (`ProtectedRoute`) | `AppLayout` |
| `/profile` | `src/pages/ProfilePage.jsx` | Protected (`ProtectedRoute`) | `AppLayout` |
| `/admin/health` | `src/pages/AdminHealthPage.jsx` | Protected (`allowedRoles={['admin']}`) | `AppLayout` |
| `/admin/*` | `src/pages/AdminPage.jsx` | Protected (`allowedRoles={['admin']}`) | `AppLayout` |
| `*` | `src/pages/NotFoundPage.jsx` | Public | Standalone 404 screen |

---

## 3. Shared Components & Where Used

- **`src/components/AppLayout.jsx`**: Main authenticated shell wrapping `Navbar`, `Sidebar`, `<main>`, and `BottomNav`. Used on all protected and admin routes.
- **`src/components/Navbar.jsx`**: Exports named `PublicNavbar` (used on `/`, `/privacy`, `/terms`, `/contact`) and default `Navbar` (used inside `AppLayout`).
- **`src/components/Sidebar.jsx`**: Desktop navigation rail (`lg:flex`) used inside `AppLayout`.
- **`src/components/BottomNav.jsx`**: Mobile fixed bottom bar (`lg:hidden`) used inside `AppLayout`.
- **`src/components/ProtectedRoute.jsx`**: Auth & RBAC guard used around user and admin routes in `App.jsx`.
- **`src/components/ErrorBoundary.jsx`**: Global crash fallback wrapping `<AppProvider>` in `App.jsx`.
- **`src/components/SkeletonCard.jsx`**: Loading shimmer placeholder used in `App.jsx` (`PageFallback`) and page loading states.
- **`src/components/BusStatusBadge.jsx`**: Live/Delayed/Unavailable/No GPS signal status indicator (`BusTrackingPage`, `DashboardPage`, `AdminPage`).
- **`src/components/RouteCard.jsx`**: Exports `formatTimeWindow` + memoized default card (`RouteResultsPage`).
- **`src/components/CompareRoutesModal.jsx`**: Side-by-side route comparison modal (`RouteResultsPage`).
- **`src/components/RouteDetailModal.jsx`**: Quick route summary modal (`RouteResultsPage`).
- **`src/components/LocationAutocomplete.jsx`**: Nominatim + local transit stop autocomplete (`JourneyInputPage`).
- **`src/components/MapLocationPicker.jsx`**: Interactive Leaflet pin picker modal (`JourneyInputPage`).
- **`src/components/RouteLegMap.jsx`**: Multi-leg route map (`RouteDetailsPage`).
- **`src/components/MapView.jsx`**: Live bus GPS & route stop map (`BusTrackingPage`, `DriverPage`).
- **`src/components/BackupJourneysCard.jsx`**: Alternative route recommendations when delayed/disrupted (`BusTrackingPage`, `RouteDetailsPage`).
- **`src/components/CommunityReportsPanel.jsx`**: Crowd-sourced transit reports & confirm/dispute voting (`BusTrackingPage`, `DashboardPage`).
- **`src/components/ReportModalSheet.jsx`**: Modal/bottom sheet for submitting commuter reports (`BusTrackingPage`, `CommunityReportsPanel`).
- **`src/components/FeedbackModal.jsx`**: User feedback submission modal (`ProfilePage`, `LandingPage`).
- **`src/components/NotificationItem.jsx`**: Notification row card (`NotificationsPage`).
- **`src/components/PWAInstallButton.jsx`**: Installable PWA trigger (`NotificationsPage`, `ProfilePage`, `Navbar`).

---

## 4. Backend, Supabase & Logic Boundaries (DO NOT MODIFY)

The following files, schemas, and service modules contain working Supabase integration, auth logic, routing/ETA engines, and strict no-fake-GPS telemetry rules and **must remain functionally unchanged**:

- `supabase/**` (all SQL schemas, seeds, RLS policies, Edge Functions)
- `src/lib/supabaseClient.js`, `src/lib/monitoring.js`
- `src/hooks/useLiveBusTracking.js`
- `src/services/accountService.js`
- `src/services/alternativeRoutesService.js`
- `src/services/communityService.js`
- `src/services/etaEngine.js`
- `src/services/geocodingService.js`
- `src/services/localTransitProvider.js`
- `src/services/notificationService.js`
- `src/services/pushService.js`
- `src/services/routingEngine.js`
- `src/services/supabaseTransitProvider.js`
- `src/services/transitProvider.js`
- `src/utils/**`, `src/data/**`
- `src/context/AppContext.jsx` (keep all auth, Supabase realtime subscriptions, CRUD operations, and state management untouched; only dark-mode presentation in CSS/UI updates)

### Environment Variables in Use (`import.meta.env`)
- `VITE_SUPABASE_URL`
- `VITE_SUPABASE_ANON_KEY`
- `VITE_VAPID_PUBLIC_KEY`
- `VITE_SENTRY_DSN`
- `VITE_GOOGLE_AUTH_ENABLED` / `VITE_GOOGLE_AUTH_ENABLE`

---

## 5. Critical Selectors, IDs, Roles & Test Dependencies

Preserving these semantic selectors keeps existing Vitest unit/component tests and Playwright E2E journeys passing cleanly:

- **Form Labels & IDs**:
  - Auth: `'Full Name'`, `'Email Address'`, `'Password'` (`exact: true`), `'Confirm Password'`, buttons `/log in/i`, `/create account/i`, `/continue in demo mode/i`, `/log out/i`
  - Journey Planner: `#from-location`, `#to-location`, buttons `/use my current location/i`, `/allow & detect location/i`, `/find routes/i`, label `/save this journey/i`, button `/save this route/i`
  - Route Results: buttons `/cheapest/i` (active sort preserves visual distinction / `shadow-sm`), `Bus`, `Train`, `Metro`, `/select/i`, `/enable all transport modes/i`, empty state `/no route found for this selection/i`
  - Live Tracking: `role="region"` with `aria-label="Interactive live map"`, `#boarding-stop-select`, `#tracked-bus-select`, `/howrah station complex/i`, `/simulate: delayed signal/i`, `'Delayed signal'`, button `^report$/i`, placeholder `/traffic jam near bridge entrance/i`, `/submit community report/i`
  - Notifications: `/2 unread bus alerts/i`, `/your bus 56 is approaching!/i`, `/add bus alert/i`, `/save bus alert/i`, `/scheduled bus alerts/i`, `role="switch"` with name `/delay alerts/i`, buttons `/mark all read/i`, `/clear all/i`
  - Community Report Sheet: `/bus is overcrowded/i`, `/very crowded/i`, label `/short note/i`, `/submit community report/i`, `/links and website urls are not allowed/i`
  - Driver: heading `/driver gps sharing/i`, `/browsers cannot reliably track location when the screen is off/i`, `/demo mode/i`
  - Navigation links visible in layout (desktop & mobile): `a[href="/plan"]`, `a[href="/saved"]`, `a[href="/track"]`, `a[href="/notifications"]`, `a[href="/profile"]`, `a[href="/dashboard"]`
  - Legal/404/Contact: heading level 1 matching `/simplified/i` on `/`, `/draft/i`, `/legal professional/i`, heading `/contact/i`, `'404'`

---

## 6. Redesign Palette & Brand Rules

- **Central Brand Config**: `src/config/brand.js` (`CommuteBuddy`, `"Your Journey, Simplified."`, metadata, support copy).
- **Strict Color Palette**:
  - Background base: `#0B0912`
  - Elevated surfaces: `#120F1C`, `#1A1527`, `#231C33`
  - Borders: `rgba(168, 85, 247, 0.18)`
  - Accents: `#A855F7` (neon purple), `#C084FC` (soft neon purple), `linear-gradient(135deg, #A855F7, #C084FC)` (signature light-trail)
  - Text: `#F5F0FF` (primary), `#C8BBE4` / `#A794CE` (WCAG AA compliant lavender-grey secondary)
  - Zero blue, green, red, orange, yellow, or pink hues anywhere in CSS, JSX, SVG, or Leaflet maps.
