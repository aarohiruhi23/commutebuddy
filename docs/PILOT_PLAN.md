# CommuteBuddy Pilot Rollout Plan (Salkia – Esplanade Corridor)

## Pilot Scope
- **Target Corridor**: Bus 56 (Salkia School Road ↔ Esplanade Bus Terminus / Park Street) plus multi-modal connections (Bus 230, 12C, 30C, 215A, S12, 47B, Howrah–Sealdah Rail, Kolkata Metro Blue Line).
- **Duration**: 2-week supervised pilot with 15–30 daily commuters and 1–3 participating bus drivers/testers.

## Pre-Pilot Steps
1. Assign test/pilot driver user UUIDs to `profiles.role = 'driver'` and link `buses.driver_id` in Supabase (via Admin Console `/admin` or SQL).
2. Verify driver device keeps `/driver` visible in foreground with Screen Wake Lock active while testing live GPS uploads into `bus_locations` and `latest_bus_locations`.
3. Verify passenger devices receive Realtime map updates on `/track` and scheduled arrival alerts via `/notifications`.

## Success & Monitoring Metrics
- Monitor active bus heartbeats, stale signals (>120s), client error logs, and pilot survey ratings (`feedback` table: ETA accuracy and notification usefulness) in `/admin/health`.
- Collect commuter reports separately from Official GPS and audit confirm/dispute accuracy and flag rates in `/admin`.

## Rollback Plan
- If live GPS telemetry experiences network/battery interruption, `BusTrackingPage` cleanly transitions to `"Tracking unavailable"` / `"No GPS yet"` while route planning and schedules continue operating uninterrupted.
