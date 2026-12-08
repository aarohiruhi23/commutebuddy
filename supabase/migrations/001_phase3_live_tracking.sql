-- =============================================================================
-- Migration 001: Phase 3 Live Bus Tracking Schema
-- =============================================================================

CREATE EXTENSION IF NOT EXISTS pgcrypto;

CREATE TABLE IF NOT EXISTS public.buses (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  bus_number text NOT NULL,
  operator text,
  driver_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  is_active boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.bus_routes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  route_name text NOT NULL,
  bus_id uuid REFERENCES public.buses(id) ON DELETE CASCADE,
  direction text,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.bus_stops (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  latitude double precision NOT NULL,
  longitude double precision NOT NULL
);

CREATE TABLE IF NOT EXISTS public.route_stops (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  route_id uuid NOT NULL REFERENCES public.bus_routes(id) ON DELETE CASCADE,
  stop_id uuid NOT NULL REFERENCES public.bus_stops(id) ON DELETE CASCADE,
  stop_order int NOT NULL
);

CREATE TABLE IF NOT EXISTS public.bus_locations (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  bus_id uuid NOT NULL REFERENCES public.buses(id) ON DELETE CASCADE,
  latitude double precision NOT NULL,
  longitude double precision NOT NULL,
  speed double precision,
  heading double precision,
  accuracy double precision,
  recorded_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_bus_locations_bus_recorded
  ON public.bus_locations (bus_id, recorded_at DESC);

CREATE TABLE IF NOT EXISTS public.latest_bus_locations (
  bus_id uuid PRIMARY KEY REFERENCES public.buses(id) ON DELETE CASCADE,
  latitude double precision NOT NULL,
  longitude double precision NOT NULL,
  speed double precision,
  heading double precision,
  accuracy double precision,
  recorded_at timestamptz NOT NULL DEFAULT now()
);

DO $$
BEGIN
  ALTER PUBLICATION supabase_realtime ADD TABLE public.latest_bus_locations;
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

DO $$
BEGIN
  ALTER PUBLICATION supabase_realtime ADD TABLE public.buses;
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

CREATE OR REPLACE FUNCTION public.set_bus_active_status(p_bus_id uuid, p_is_active boolean)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  IF (SELECT auth.uid()) IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  UPDATE public.buses
  SET is_active = p_is_active
  WHERE id = p_bus_id
    AND driver_id = (SELECT auth.uid());

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Not authorized to update this bus or bus not found';
  END IF;
END;
$$;

REVOKE ALL ON FUNCTION public.set_bus_active_status(uuid, boolean) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.set_bus_active_status(uuid, boolean) TO authenticated;

ALTER TABLE public.buses ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.bus_routes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.bus_stops ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.route_stops ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.bus_locations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.latest_bus_locations ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Public read buses" ON public.buses;
CREATE POLICY "Public read buses"
  ON public.buses FOR SELECT
  TO anon, authenticated
  USING (true);

DROP POLICY IF EXISTS "Public read bus_routes" ON public.bus_routes;
CREATE POLICY "Public read bus_routes"
  ON public.bus_routes FOR SELECT
  TO anon, authenticated
  USING (true);

DROP POLICY IF EXISTS "Public read bus_stops" ON public.bus_stops;
CREATE POLICY "Public read bus_stops"
  ON public.bus_stops FOR SELECT
  TO anon, authenticated
  USING (true);

DROP POLICY IF EXISTS "Public read route_stops" ON public.route_stops;
CREATE POLICY "Public read route_stops"
  ON public.route_stops FOR SELECT
  TO anon, authenticated
  USING (true);

DROP POLICY IF EXISTS "Public read latest_bus_locations" ON public.latest_bus_locations;
CREATE POLICY "Public read latest_bus_locations"
  ON public.latest_bus_locations FOR SELECT
  TO anon, authenticated
  USING (true);

DROP POLICY IF EXISTS "Assigned driver can insert bus_locations" ON public.bus_locations;
CREATE POLICY "Assigned driver can insert bus_locations"
  ON public.bus_locations FOR INSERT
  TO authenticated
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.buses b
      WHERE b.id = bus_locations.bus_id
        AND b.driver_id = (SELECT auth.uid())
    )
  );

DROP POLICY IF EXISTS "Assigned driver can read own bus_locations" ON public.bus_locations;
CREATE POLICY "Assigned driver can read own bus_locations"
  ON public.bus_locations FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.buses b
      WHERE b.id = bus_locations.bus_id
        AND b.driver_id = (SELECT auth.uid())
    )
  );

DROP POLICY IF EXISTS "Assigned driver can insert latest_bus_locations" ON public.latest_bus_locations;
CREATE POLICY "Assigned driver can insert latest_bus_locations"
  ON public.latest_bus_locations FOR INSERT
  TO authenticated
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.buses b
      WHERE b.id = latest_bus_locations.bus_id
        AND b.driver_id = (SELECT auth.uid())
    )
  );

DROP POLICY IF EXISTS "Assigned driver can update latest_bus_locations" ON public.latest_bus_locations;
CREATE POLICY "Assigned driver can update latest_bus_locations"
  ON public.latest_bus_locations FOR UPDATE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.buses b
      WHERE b.id = latest_bus_locations.bus_id
        AND b.driver_id = (SELECT auth.uid())
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.buses b
      WHERE b.id = latest_bus_locations.bus_id
        AND b.driver_id = (SELECT auth.uid())
    )
  );
