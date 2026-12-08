-- =============================================================================
-- CommuteBuddy Phase 3: Live Bus Tracking Schema (Supabase / PostgreSQL)
-- Paste this entire script into the Supabase SQL Editor and run it once.
-- =============================================================================

-- Enable pgcrypto if not already enabled for gen_random_uuid()
CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- 1. TABLES -------------------------------------------------------------------

-- Buses registered in the system; driver_id links to Supabase Auth user
CREATE TABLE IF NOT EXISTS buses (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  bus_number text NOT NULL,
  operator text,
  driver_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  is_active boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- Routes operated by each bus
CREATE TABLE IF NOT EXISTS bus_routes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  route_name text NOT NULL,
  bus_id uuid NOT NULL REFERENCES buses(id) ON DELETE CASCADE,
  direction text,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- Bus stop coordinates (reused from Phase 2 dataset)
CREATE TABLE IF NOT EXISTS bus_stops (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  latitude double precision NOT NULL,
  longitude double precision NOT NULL
);

-- Ordered stops along a bus route
CREATE TABLE IF NOT EXISTS route_stops (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  route_id uuid NOT NULL REFERENCES bus_routes(id) ON DELETE CASCADE,
  stop_id uuid NOT NULL REFERENCES bus_stops(id) ON DELETE CASCADE,
  stop_order int NOT NULL
);

-- Historical GPS breadcrumb trail sent by drivers
CREATE TABLE IF NOT EXISTS bus_locations (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  bus_id uuid NOT NULL REFERENCES buses(id) ON DELETE CASCADE,
  latitude double precision NOT NULL,
  longitude double precision NOT NULL,
  speed double precision,
  heading double precision,
  accuracy double precision,
  recorded_at timestamptz NOT NULL DEFAULT now()
);

-- Index for fast historical queries per bus
CREATE INDEX IF NOT EXISTS idx_bus_locations_bus_recorded
  ON bus_locations (bus_id, recorded_at DESC);

-- Single latest position per bus (subscribed to by passengers via Realtime)
CREATE TABLE IF NOT EXISTS latest_bus_locations (
  bus_id uuid PRIMARY KEY REFERENCES buses(id) ON DELETE CASCADE,
  latitude double precision NOT NULL,
  longitude double precision NOT NULL,
  speed double precision,
  heading double precision,
  accuracy double precision,
  recorded_at timestamptz NOT NULL DEFAULT now()
);

-- 2. REALTIME PUBLICATION -----------------------------------------------------
-- Enable Supabase Realtime broadcasts for latest_bus_locations (and buses.is_active)
ALTER PUBLICATION supabase_realtime ADD TABLE latest_bus_locations;
ALTER PUBLICATION supabase_realtime ADD TABLE buses;

-- 3. SAFE RPC FOR DRIVER TO TOGGLE buses.is_active ----------------------------
-- Because clients cannot UPDATE the `buses` table directly under RLS,
-- this SECURITY DEFINER function allows ONLY the assigned driver (auth.uid() = driver_id)
-- to toggle `is_active` when starting or stopping live GPS sharing.
CREATE OR REPLACE FUNCTION set_bus_active_status(p_bus_id uuid, p_is_active boolean)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  UPDATE buses
  SET is_active = p_is_active
  WHERE id = p_bus_id
    AND driver_id = auth.uid();

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Not authorized to update this bus or bus not found';
  END IF;
END;
$$;

REVOKE ALL ON FUNCTION set_bus_active_status(uuid, boolean) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION set_bus_active_status(uuid, boolean) TO authenticated;

-- 4. ROW LEVEL SECURITY (RLS) -------------------------------------------------
-- Enable RLS on every table so no unauthenticated writes slip through
ALTER TABLE buses ENABLE ROW LEVEL SECURITY;
ALTER TABLE bus_routes ENABLE ROW LEVEL SECURITY;
ALTER TABLE bus_stops ENABLE ROW LEVEL SECURITY;
ALTER TABLE route_stops ENABLE ROW LEVEL SECURITY;
ALTER TABLE bus_locations ENABLE ROW LEVEL SECURITY;
ALTER TABLE latest_bus_locations ENABLE ROW LEVEL SECURITY;

-- Public read-only access for buses, routes, stops, route_stops, and latest_bus_locations
-- Allows anonymous commuters (and logged-in users) to browse routes and track live buses.
CREATE POLICY "Public read buses"
  ON buses FOR SELECT
  TO anon, authenticated
  USING (true);

CREATE POLICY "Public read bus_routes"
  ON bus_routes FOR SELECT
  TO anon, authenticated
  USING (true);

CREATE POLICY "Public read bus_stops"
  ON bus_stops FOR SELECT
  TO anon, authenticated
  USING (true);

CREATE POLICY "Public read route_stops"
  ON route_stops FOR SELECT
  TO anon, authenticated
  USING (true);

CREATE POLICY "Public read latest_bus_locations"
  ON latest_bus_locations FOR SELECT
  TO anon, authenticated
  USING (true);

-- Note: No INSERT/UPDATE/DELETE policies are created on buses, bus_routes,
-- bus_stops, or route_stops. Therefore, nobody can modify them from the client
-- (they are managed strictly in the Supabase dashboard).

-- Authenticated drivers may INSERT GPS history ONLY for buses assigned to them
CREATE POLICY "Assigned driver can insert bus_locations"
  ON bus_locations FOR INSERT
  TO authenticated
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM buses
      WHERE buses.id = bus_locations.bus_id
        AND buses.driver_id = auth.uid()
    )
  );

-- Authenticated drivers may view their own bus location history
CREATE POLICY "Assigned driver can read own bus_locations"
  ON bus_locations FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM buses
      WHERE buses.id = bus_locations.bus_id
        AND buses.driver_id = auth.uid()
    )
  );

-- Authenticated drivers may INSERT their bus's row into latest_bus_locations
CREATE POLICY "Assigned driver can insert latest_bus_locations"
  ON latest_bus_locations FOR INSERT
  TO authenticated
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM buses
      WHERE buses.id = latest_bus_locations.bus_id
        AND buses.driver_id = auth.uid()
    )
  );

-- Authenticated drivers may UPDATE ONLY their assigned bus's row in latest_bus_locations
CREATE POLICY "Assigned driver can update latest_bus_locations"
  ON latest_bus_locations FOR UPDATE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM buses
      WHERE buses.id = latest_bus_locations.bus_id
        AND buses.driver_id = auth.uid()
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM buses
      WHERE buses.id = latest_bus_locations.bus_id
        AND buses.driver_id = auth.uid()
    )
  );

-- 5. SEED DATA: Bus 56 (Salkia -> Esplanade, 8 stops from Phase 2 dataset) -----
DO $$
DECLARE
  v_bus_id uuid := '56000000-0000-4000-8000-000000000056';
  v_route_id uuid := '56000000-0000-4000-8000-000000000156';
  v_s1 uuid;
  v_s2 uuid;
  v_s3 uuid;
  v_s4 uuid;
  v_s5 uuid;
  v_s6 uuid;
  v_s7 uuid;
  v_s8 uuid;
BEGIN
  INSERT INTO buses (id, bus_number, operator, driver_id, is_active)
  VALUES (v_bus_id, 'Bus 56', 'WBTC / Howrah–Esplanade Line', NULL, false)
  ON CONFLICT (id) DO NOTHING;

  INSERT INTO bus_routes (id, route_name, bus_id, direction)
  VALUES (v_route_id, 'Salkia – Esplanade', v_bus_id, 'Salkia towards Esplanade')
  ON CONFLICT (id) DO NOTHING;

  INSERT INTO bus_stops (name, latitude, longitude)
  VALUES ('Salkia School Road', 22.6032, 88.3471) RETURNING id INTO v_s1;
  INSERT INTO bus_stops (name, latitude, longitude)
  VALUES ('Golabari Crossing', 22.5968, 88.3455) RETURNING id INTO v_s2;
  INSERT INTO bus_stops (name, latitude, longitude)
  VALUES ('Howrah Maidan Bus Stand', 22.5839, 88.3381) RETURNING id INTO v_s3;
  INSERT INTO bus_stops (name, latitude, longitude)
  VALUES ('Howrah Station Bus Terminus', 22.5836, 88.3426) RETURNING id INTO v_s4;
  INSERT INTO bus_stops (name, latitude, longitude)
  VALUES ('Howrah Bridge (Rabindra Setu)', 22.5851, 88.3468) RETURNING id INTO v_s5;
  INSERT INTO bus_stops (name, latitude, longitude)
  VALUES ('Burrabazar / Brabourne Rd', 22.5784, 88.3502) RETURNING id INTO v_s6;
  INSERT INTO bus_stops (name, latitude, longitude)
  VALUES ('BBD Bag (Dalhousie Sq.)', 22.5726, 88.3489) RETURNING id INTO v_s7;
  INSERT INTO bus_stops (name, latitude, longitude)
  VALUES ('Esplanade Bus Terminus', 22.5649, 88.3519) RETURNING id INTO v_s8;

  INSERT INTO route_stops (route_id, stop_id, stop_order) VALUES
    (v_route_id, v_s1, 1),
    (v_route_id, v_s2, 2),
    (v_route_id, v_s3, 3),
    (v_route_id, v_s4, 4),
    (v_route_id, v_s5, 5),
    (v_route_id, v_s6, 6),
    (v_route_id, v_s7, 7),
    (v_route_id, v_s8, 8);
END $$;

-- 6. MAINTENANCE / CLEANUP NOTE -----------------------------------------------
-- Run periodically (or schedule via Supabase pg_cron extension) to prune
-- historical GPS breadcrumbs older than 7 days and keep storage lean:
--
--   DELETE FROM bus_locations
--   WHERE recorded_at < now() - interval '7 days';
--
-- Example pg_cron schedule (daily at 03:00 UTC):
--   SELECT cron.schedule(
--     'cleanup-old-bus-locations',
--     '0 3 * * *',
--     $$DELETE FROM bus_locations WHERE recorded_at < now() - interval '7 days';$$
--   );

-- =============================================================================
-- CommuteBuddy Phase 4: Smart Notification System (Migration Section)
-- Appends push subscriptions, preferences, tracked trips, notifications,
-- deduplication log, RLS policies, and Realtime publication.
-- =============================================================================

-- 7. PHASE 4 TABLES -----------------------------------------------------------

-- Browser Web Push subscriptions registered per device/browser
CREATE TABLE IF NOT EXISTS push_subscriptions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  endpoint text NOT NULL UNIQUE,
  p256dh text NOT NULL,
  auth text NOT NULL,
  user_agent text,
  created_at timestamptz NOT NULL DEFAULT now(),
  last_used_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_push_subscriptions_user
  ON push_subscriptions (user_id);

-- Per-user notification toggles and optional quiet hours
CREATE TABLE IF NOT EXISTS notification_preferences (
  user_id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  notify_15_min boolean NOT NULL DEFAULT true,
  notify_5_min boolean NOT NULL DEFAULT true,
  notify_approaching boolean NOT NULL DEFAULT true,
  notify_delay boolean NOT NULL DEFAULT true,
  notify_tracking_unavailable boolean NOT NULL DEFAULT true,
  quiet_hours_start time,
  quiet_hours_end time,
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- Scheduled bus + stop alerts ("alert me about Bus 56 at Salkia on Mon-Fri 07:30-09:30")
-- active_days uses 0=Sun, 1=Mon, 2=Tue, 3=Wed, 4=Thu, 5=Fri, 6=Sat
CREATE TABLE IF NOT EXISTS tracked_trips (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  bus_id uuid NOT NULL REFERENCES buses(id) ON DELETE CASCADE,
  stop_id uuid NOT NULL REFERENCES bus_stops(id) ON DELETE CASCADE,
  active_days int[] NOT NULL DEFAULT '{1,2,3,4,5}',
  alert_window_start time NOT NULL DEFAULT '07:30',
  alert_window_end time NOT NULL DEFAULT '09:30',
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_tracked_trips_active
  ON tracked_trips (is_active)
  WHERE is_active = true;

-- In-app & Realtime notification inbox (written strictly by Edge Function service role)
CREATE TABLE IF NOT EXISTS notifications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  type text NOT NULL CHECK (
    type IN ('minutes_15', 'minutes_5', 'approaching', 'delay', 'tracking_unavailable')
  ),
  title text NOT NULL,
  body text NOT NULL,
  bus_id uuid REFERENCES buses(id) ON DELETE SET NULL,
  stop_id uuid REFERENCES bus_stops(id) ON DELETE SET NULL,
  is_read boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_notifications_user_created
  ON notifications (user_id, created_at DESC);

-- Deduplication log preventing repeat alerts for the same bus/stop/type/date
CREATE TABLE IF NOT EXISTS notification_log (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  bus_id uuid NOT NULL REFERENCES buses(id) ON DELETE CASCADE,
  stop_id uuid NOT NULL REFERENCES bus_stops(id) ON DELETE CASCADE,
  type text NOT NULL CHECK (
    type IN ('minutes_15', 'minutes_5', 'approaching', 'delay', 'tracking_unavailable')
  ),
  trip_date date NOT NULL DEFAULT CURRENT_DATE,
  sent_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, bus_id, stop_id, type, trip_date)
);

-- 8. REALTIME FOR NOTIFICATIONS -----------------------------------------------
ALTER PUBLICATION supabase_realtime ADD TABLE notifications;

-- 9. ROW LEVEL SECURITY FOR PHASE 4 TABLES ------------------------------------
ALTER TABLE push_subscriptions ENABLE ROW LEVEL SECURITY;
ALTER TABLE notification_preferences ENABLE ROW LEVEL SECURITY;
ALTER TABLE tracked_trips ENABLE ROW LEVEL SECURITY;
ALTER TABLE notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE notification_log ENABLE ROW LEVEL SECURITY;

-- push_subscriptions: users manage only their own rows
CREATE POLICY "Users select own push_subscriptions"
  ON push_subscriptions FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

CREATE POLICY "Users insert own push_subscriptions"
  ON push_subscriptions FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users update own push_subscriptions"
  ON push_subscriptions FOR UPDATE
  TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users delete own push_subscriptions"
  ON push_subscriptions FOR DELETE
  TO authenticated
  USING (auth.uid() = user_id);

-- notification_preferences: users manage only their own preferences
CREATE POLICY "Users select own notification_preferences"
  ON notification_preferences FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

CREATE POLICY "Users insert own notification_preferences"
  ON notification_preferences FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users update own notification_preferences"
  ON notification_preferences FOR UPDATE
  TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users delete own notification_preferences"
  ON notification_preferences FOR DELETE
  TO authenticated
  USING (auth.uid() = user_id);

-- tracked_trips: users manage only their own tracked trips
CREATE POLICY "Users select own tracked_trips"
  ON tracked_trips FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

CREATE POLICY "Users insert own tracked_trips"
  ON tracked_trips FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users update own tracked_trips"
  ON tracked_trips FOR UPDATE
  TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users delete own tracked_trips"
  ON tracked_trips FOR DELETE
  TO authenticated
  USING (auth.uid() = user_id);

-- notifications: users can only SELECT and UPDATE (is_read ONLY) their own rows.
-- Only the Edge Function (service_role) may INSERT into notifications.
REVOKE ALL ON notifications FROM authenticated;
GRANT SELECT ON notifications TO authenticated;
GRANT UPDATE (is_read) ON notifications TO authenticated;

CREATE POLICY "Users select own notifications"
  ON notifications FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

CREATE POLICY "Users mark own notifications read"
  ON notifications FOR UPDATE
  TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

-- notification_log: RLS enabled with NO client policies.
-- Users cannot read or write notification_log; only the Edge Function service_role accesses it.

-- 10. EDGE FUNCTION SCHEDULING NOTE -------------------------------------------
-- Deploy `supabase/functions/check-bus-alerts/index.ts` and invoke it every minute
-- using Supabase Cron (pg_cron + pg_net) or an external scheduler:
--
--   SELECT cron.schedule(
--     'check-bus-alerts-every-minute',
--     '* * * * *',
--     $$
--     SELECT net.http_post(
--       url := 'https://<YOUR_PROJECT_REF>.supabase.co/functions/v1/check-bus-alerts',
--       headers := jsonb_build_object(
--         'Content-Type', 'application/json',
--         'Authorization', 'Bearer <YOUR_EDGE_FUNCTION_CRON_TOKEN>'
--       ),
--       body := '{}'::jsonb
--     );
--     $$
--   );

