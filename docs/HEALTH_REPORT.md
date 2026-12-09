# CommuteBuddy — Phase 7 Health Report

Generated during **Phase 7, Step 0** before optimization, test suite setup, and deployment hardening.

---

## 1. Baseline Build & Lint Diagnostics

- **`npm run lint` (`tsc --noEmit`)**: Passed (0 TypeScript errors).
- **`npm run build` (`vite build`)**: Built in 1.14s with **2 build warnings**:
  1. **Vite config warning**: `__dirname` used in `vite.config.ts:22:40` triggers Vite 8 `configLoader: 'native'` warning (`Use import.meta.dirname instead`).
  2. **Large chunk warning (`> 500 kB`)**: Single monolithic client bundle `dist/assets/index-*.js` measured **1,260.97 kB raw / 329.25 kB gzipped** (exceeds `< 200 kB` gzipped target).
- **Console errors on load**: 0 unhandled runtime exceptions on initial route load; however, there is no global React `ErrorBoundary`, and `/offline.html` is absent for offline navigation fallback.

---

## 2. Large Bundle & Asset Contributors

| Contributor | Baseline Size | Root Cause | Phase 7 Fix |
| --- | --- | --- | --- |
| Eager route imports in `src/App.jsx` | ~1.26 MB raw / 329.25 kB gzip | All 17 pages + `@supabase/supabase-js` + `leaflet` bundled into a single entry chunk | Route-level `React.lazy` + `Suspense` splitting & manual vendor chunks (`vendor-react`, `vendor-supabase`, `vendor-leaflet`) |
| Eager Leaflet maps (`MapView`, `RouteLegMap`, `MapLocationPicker`) | ~148 kB raw Leaflet + components in main bundle | Imported statically even on Landing/Login/Dashboard | Lazy-load map components only when `BusTrackingPage`, `RouteDetailsPage`, or map picker opens |
| `src/assets/images/hero_public_commute_1796722922281.jpg` | 1.2 MB (1376x768) | Uncompressed 300 DPI JPEG | Resize/compress + generate `.webp` (`< 120 kB`) with `<picture>` & explicit dimensions |
| `src/assets/images/student_avatar_aarohi_1796722554046.jpg` | 683 KB (1024x1024) | Uncompressed 300 DPI JPEG | Resize to 256x256 `.webp` + compressed JPEG (`< 25 kB`) |

---

## 3. Unused Files & Unused Dependencies

### Unused Files Found
1. `src/hooks/useBusSimulation.js` — Legacy Phase 1 bus timer hook, replaced by `src/hooks/useLiveBusTracking.js`. **Action:** Safely deleted.
2. `src/components/RouteDetailModal.jsx` — Legacy Phase 1 modal, replaced by `src/pages/RouteDetailsPage.jsx`. **Action:** Safely deleted.
3. `src/assets/images/hero_college_commute_1796722552908.jpg` (990 KB) — Unused Phase 1 hero image, replaced by `hero_public_commute_1796722922281.jpg`. **Action:** Safely deleted.

### Unused Dependencies Found in `package.json`
No references in `src/`, `index.html`, or `vite.config.ts`:
- `@google/genai` (`^2.4.0`) — **Removed**
- `express` (`^4.21.2`) and `@types/express` (`^4.17.21`) — **Removed**
- `motion` (`^12.23.24`) — **Removed**
- `dotenv` (`^17.2.3`) — **Removed**

---

## 4. `TODO` / `FIXME` Comments, Demo Data & Secrets Audit

- **`TODO` / `FIXME` comments**: 0 found in `src/`.
- **Secrets scan (`service_role`, API keys, tokens)**: 0 hardcoded secrets in `src/` or `public/`. `service_role` and `VAPID_PRIVATE_KEY` appear strictly inside comments or Supabase Edge Functions (`Deno.env.get(...)`). `.env*` (except `.env.example`) is excluded by `.gitignore`.
- **Storage audit (`localStorage`)**: 0 usages of `localStorage` in `src/`. State remains strictly in React state/context + memory cache (`supabaseTransitProvider.js`).
- **Leftover Demo Data**:
  - `src/data/demoData.js` and `src/data/transitData.json` remain **intentionally** as explicit fallback datasets when `VITE_SUPABASE_URL` / `VITE_SUPABASE_ANON_KEY` are absent (`Demo mode` badge) or Supabase transit tables are unreachable (`Offline data` badge).
  - **Minor inconsistency fixed**: `src/components/LocationAutocomplete.jsx` imported `getAllLocalStops` directly from `localTransitProvider.js` instead of `getCachedStops` from `transitProvider.js` (bypassing live Supabase stops). **Action:** Switched to `getCachedStops()` via `transitProvider.js`.
  - **`localTransitProvider.js`**: Retained only as a pure legacy helper module or unit-test helper; production UI calls `transitProvider.js` -> `supabaseTransitProvider.js`.

---

## 5. Broken, Missing, or Unreachable Routes & Quality Gaps

- **404 handling (`*`)**: `src/App.jsx` silently redirected unknown URLs (`*`) to `/` instead of rendering a friendly 404 Not Found page. **Action:** Added `NotFoundPage.jsx`.
- **Legal, Trust & Support routes**: `/privacy`, `/terms`, `/contact`, and `/admin/health` were missing. **Action:** Added all four plus pre-prompt location explanation and driver safety consent gate.
- **Validation gaps**: Community report notes lacked client-side URL/link & phone-number blocking (`src/utils/validators.js`), and ESLint/Prettier + automated test suites (Vitest, RTL, Playwright) were not yet installed. **Action:** Implemented in Phase 7.
- **PWA Offline & Update Flow**: `public/sw.js` cached `/` as offline fallback without a dedicated `/offline.html` page or explicit Supabase/live-telemetry cache exclusion & user refresh banner. **Action:** Added `/offline.html`, hardened `sw.js` network-only rules for Supabase/live data, and added an in-app `"New version available, refresh"` prompt.
