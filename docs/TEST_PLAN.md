# CommuteBuddy Test Plan

## Automated Test Suites

### 1. Unit & Component Tests (`npm test` / Vitest + React Testing Library)
- **Routing Engine (`src/services/routingEngine.test.js`)**: Salkia → Esplanade multi-modal pathfinding, walking bounds, transfer penalties, sorting (`fastest`, `cheapest`, `least-walking`, `fewest-changes`), and empty/no-route handling.
- **ETA Engine (`src/services/etaEngine.test.js`)**: Before-stop, arriving, passed-stop detection, speed smoothing/fallback, stale data confidence tiers.
- **Live Bus Tracking Hook (`src/hooks/useLiveBusTracking.test.js`)**: Verifies live Supabase mode never leaks fake demo coordinates when `latest_bus_locations` has no row, hydrates ordered `route_stops`, and processes Realtime GPS `UPDATE` events.
- **Supabase Transit Provider (`src/services/supabaseTransitProvider.test.js`)**: Verifies loading `bus_stops`, `bus_routes`, and sorting `route_stops` by `stop_order`, setting status `source = 'supabase'`.
- **Community Verification (`src/services/communityService.test.js`)**: Official GPS vs community report verification, anti-contradiction checks, disruption signal detection.
- **Components & Pages**: `BusStatusBadge`, `RouteCard`, `RouteResultsPage`, `NotificationsPage`, `ReportModalSheet`, `validators`.

### 2. End-to-End Tests (`npm run test:e2e` / Playwright)
Tested across **mobile (`375x667`)**, **tablet (`768x1024`)**, and **desktop (`1280x800`)** viewports in `tests/e2e/commutebuddy.spec.js`:
1. Public landing, draft legal pages (`/privacy`, `/terms`, `/contact`), 404 fallback, registration validation, demo login & logout.
2. Journey planner geolocation prompt/mock, Nominatim search stub, route sorting, route details, saving custom route, verifying on `/saved`.
3. Live bus tracking map, keyboard corridor stop selection, delayed signal simulation.
4. Scheduled alert creation, preference switch toggles, notification inbox read actions.
5. Community report URL-blocking validation and clean submission.
6. Driver GPS page demo fallback & background tracking warning.

### 3. Static Analysis & Build (`npm run lint`, `npm run format:check`, `npm run build`)
- ESLint + TypeScript check (`tsc --noEmit && eslint .`), Prettier formatting check, and production Vite bundle build.
