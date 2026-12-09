# CommuteBuddy Performance Report (Phase 7)

## Bundle & Code-Splitting Metrics
Measured via `npx vite build --mode analyze`:

| Chunk | Role | Gzip Size |
|---|---|---|
| `index` | App shell, router, state context | 27.32 KB |
| `vendor-react` | `react`, `react-dom`, `react-router-dom` | 142.68 KB |
| **Initial JS Load Total** | Required at first paint | **170.00 KB** (under 200 KB budget) |
| Lazy route & vendor chunks | Leaflet, Driver, Admin, Tracking, RouteDetails, etc. | Loaded on demand via `React.lazy` |

## Runtime Optimizations Implemented
- **Route-level lazy loading (`src/App.jsx`)**: Heavy pages (`BusTrackingPage`, `DriverPage`, `AdminPage`, `AdminHealthPage`, `RouteDetailsPage`, `JourneyInputPage`) and map components (`MapView`, `RouteLegMap`, `MapLocationPicker`) are dynamically imported so first-load routes stay fast.
- **In-memory transit cache (`src/services/supabaseTransitProvider.js`)**: Caches `bus_stops`, `bus_routes`, and `route_stops` in JS memory for 5 minutes (`CACHE_TTL_MS`) with single in-flight deduplication (zero `localStorage` usage).
- **Driver GPS throttling (`src/pages/DriverPage.jsx`)**: Limits uploads to at most once every 5s (`MIN_SEND_INTERVAL_MS`), skipping stationary payloads (<15m moved) until the 15s heartbeat (`FORCE_HEARTBEAT_MS`), with offline fix queueing.
- **Map marker animation (`src/components/MapView.jsx`)**: Uses `requestAnimationFrame` cubic easing while bypassing animations when `prefers-reduced-motion` is enabled or on low-end devices (`hardwareConcurrency <= 4` or `deviceMemory <= 4`).
- **Load simulation (`scripts/loadtest.js`)**: Verified 100 concurrent simulated Realtime subscribers with 0 dropped updates and p95 latency of 100.5 ms in dry-run verification.
