-- =============================================================================
-- Migration 004: Phase 6 Profiles, Saved Routes, Transit Reconciliation,
-- Role-Based Access Control, GPS Validation, and Storage Hardening
-- =============================================================================

-- 1. PROFILES & PUBLIC PROFILES VIEW -----------------------------------------

CREATE TABLE IF NOT EXISTS public.profiles (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  full_name text NOT NULL DEFAULT 'Commuter' CHECK (char_length(full_name) <= 100),
  avatar_url text CHECK (avatar_url IS NULL OR char_length(avatar_url) <= 500),
  home_area text NOT NULL DEFAULT 'Kolkata' CHECK (char_length(home_area) <= 100),
  preferred_language text NOT NULL DEFAULT 'English' CHECK (
    preferred_language IN ('English', 'Bengali', 'Hindi')
  ),
  preferred_modes text[] NOT NULL DEFAULT '{Bus,Metro}',
  dark_mode boolean NOT NULL DEFAULT false,
  role text NOT NULL DEFAULT 'commuter' CHECK (role IN ('commuter', 'driver', 'admin')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;

-- Generic updated_at trigger function
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
  NEW.updated_at := now();
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_profiles_updated_at ON public.profiles;
CREATE TRIGGER trg_profiles_updated_at
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_notification_prefs_updated_at ON public.notification_preferences;
CREATE TRIGGER trg_notification_prefs_updated_at
  BEFORE UPDATE ON public.notification_preferences
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

-- Helper RBAC functions (SECURITY DEFINER with locked search_path)
CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.profiles
    WHERE id = (SELECT auth.uid())
      AND role = 'admin'
  );
$$;

REVOKE ALL ON FUNCTION public.is_admin() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.is_admin() TO anon, authenticated;

-- Prevent clients from escalating their own role on profiles
CREATE OR REPLACE FUNCTION public.prevent_profile_role_escalation()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  jwt_role text;
BEGIN
  IF NEW.role IS DISTINCT FROM OLD.role THEN
    jwt_role := COALESCE(current_setting('request.jwt.claim.role', true), '');
    IF jwt_role <> 'service_role' AND NOT public.is_admin() THEN
      RAISE EXCEPTION 'Privilege escalation blocked: only administrators can change user roles.';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_prevent_profile_role_escalation ON public.profiles;
CREATE TRIGGER trg_prevent_profile_role_escalation
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW
  EXECUTE FUNCTION public.prevent_profile_role_escalation();

-- Automatically create profile, notification preferences, and trust row on signup
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  resolved_name text;
BEGIN
  resolved_name := COALESCE(
    NULLIF(trim(NEW.raw_user_meta_data ->> 'full_name'), ''),
    NULLIF(split_part(COALESCE(NEW.email, ''), '@', 1), ''),
    'Commuter'
  );

  INSERT INTO public.profiles (id, full_name, role)
  VALUES (NEW.id, left(resolved_name, 100), 'commuter')
  ON CONFLICT (id) DO NOTHING;

  INSERT INTO public.notification_preferences (user_id)
  VALUES (NEW.id)
  ON CONFLICT (user_id) DO NOTHING;

  INSERT INTO public.user_trust (user_id)
  VALUES (NEW.id)
  ON CONFLICT (user_id) DO NOTHING;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_new_user();

-- Profiles RLS Policies
DROP POLICY IF EXISTS "Users read own profile or admin" ON public.profiles;
CREATE POLICY "Users read own profile or admin"
  ON public.profiles FOR SELECT
  TO authenticated
  USING ((SELECT auth.uid()) = id OR public.is_admin());

DROP POLICY IF EXISTS "Users insert own profile as commuter" ON public.profiles;
CREATE POLICY "Users insert own profile as commuter"
  ON public.profiles FOR INSERT
  TO authenticated
  WITH CHECK ((SELECT auth.uid()) = id AND role = 'commuter');

DROP POLICY IF EXISTS "Users update own profile or admin" ON public.profiles;
CREATE POLICY "Users update own profile or admin"
  ON public.profiles FOR UPDATE
  TO authenticated
  USING ((SELECT auth.uid()) = id OR public.is_admin())
  WITH CHECK (
    ((SELECT auth.uid()) = id AND role = (SELECT p.role FROM public.profiles p WHERE p.id = (SELECT auth.uid())))
    OR public.is_admin()
  );

-- Public-safe view exposing only display name, avatar, and trust level
CREATE OR REPLACE VIEW public.public_profiles AS
SELECT
  p.id,
  p.full_name,
  p.avatar_url,
  COALESCE(ut.score, 0) AS trust_score,
  CASE
    WHEN COALESCE(ut.score, 0) >= 10 THEN 'Trusted'
    WHEN COALESCE(ut.score, 0) >= 3 THEN 'Regular'
    ELSE 'New'
  END AS trust_level
FROM public.profiles p
LEFT JOIN public.user_trust ut ON ut.user_id = p.id;

GRANT SELECT ON public.public_profiles TO anon, authenticated;

-- 2. SAVED ROUTES (With Single-Default Partial Unique Index) ----------------

CREATE TABLE IF NOT EXISTS public.saved_routes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  name text NOT NULL CHECK (char_length(name) BETWEEN 1 AND 80),
  from_name text NOT NULL CHECK (char_length(from_name) BETWEEN 1 AND 160),
  from_lat double precision CHECK (from_lat IS NULL OR (from_lat >= -90 AND from_lat <= 90)),
  from_lng double precision CHECK (from_lng IS NULL OR (from_lng >= -180 AND from_lng <= 180)),
  to_name text NOT NULL CHECK (char_length(to_name) BETWEEN 1 AND 160),
  to_lat double precision CHECK (to_lat IS NULL OR (to_lat >= -90 AND to_lat <= 90)),
  to_lng double precision CHECK (to_lng IS NULL OR (to_lng >= -180 AND to_lng <= 180)),
  bus_number text CHECK (bus_number IS NULL OR char_length(bus_number) <= 80),
  boarding_stop text CHECK (boarding_stop IS NULL OR char_length(boarding_stop) <= 160),
  summary text CHECK (summary IS NULL OR char_length(summary) <= 240),
  journey_data jsonb,
  is_default boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_saved_routes_user
  ON public.saved_routes (user_id, created_at DESC);

CREATE UNIQUE INDEX IF NOT EXISTS idx_saved_routes_single_default
  ON public.saved_routes (user_id)
  WHERE is_default = true;

DROP TRIGGER IF EXISTS trg_saved_routes_updated_at ON public.saved_routes;
CREATE TRIGGER trg_saved_routes_updated_at
  BEFORE UPDATE ON public.saved_routes
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

ALTER TABLE public.saved_routes ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users select own saved_routes" ON public.saved_routes;
CREATE POLICY "Users select own saved_routes"
  ON public.saved_routes FOR SELECT
  TO authenticated
  USING ((SELECT auth.uid()) = user_id);

DROP POLICY IF EXISTS "Users insert own saved_routes" ON public.saved_routes;
CREATE POLICY "Users insert own saved_routes"
  ON public.saved_routes FOR INSERT
  TO authenticated
  WITH CHECK ((SELECT auth.uid()) = user_id);

DROP POLICY IF EXISTS "Users update own saved_routes" ON public.saved_routes;
CREATE POLICY "Users update own saved_routes"
  ON public.saved_routes FOR UPDATE
  TO authenticated
  USING ((SELECT auth.uid()) = user_id)
  WITH CHECK ((SELECT auth.uid()) = user_id);

DROP POLICY IF EXISTS "Users delete own saved_routes" ON public.saved_routes;
CREATE POLICY "Users delete own saved_routes"
  ON public.saved_routes FOR DELETE
  TO authenticated
  USING ((SELECT auth.uid()) = user_id);

CREATE OR REPLACE FUNCTION public.set_default_saved_route(p_route_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  uid uuid := (SELECT auth.uid());
BEGIN
  IF uid IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM public.saved_routes WHERE id = p_route_id AND user_id = uid
  ) THEN
    RAISE EXCEPTION 'Saved route not found or not owned by user';
  END IF;

  UPDATE public.saved_routes
  SET is_default = false
  WHERE user_id = uid AND is_default = true;

  UPDATE public.saved_routes
  SET is_default = true
  WHERE id = p_route_id AND user_id = uid;
END;
$$;

REVOKE ALL ON FUNCTION public.set_default_saved_route(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.set_default_saved_route(uuid) TO authenticated;

-- 3. NON-BREAKING RECONCILIATION OF TRANSIT TABLES ----------------------------
-- Keeps existing `bus_routes` and `bus_stops` table names intact while adding
-- multi-modal attributes (bus/train/metro, fares, speeds, frequencies, slugs).

ALTER TABLE public.bus_routes
  ALTER COLUMN bus_id DROP NOT NULL;

ALTER TABLE public.bus_routes
  ADD COLUMN IF NOT EXISTS slug text,
  ADD COLUMN IF NOT EXISTS transport_type text NOT NULL DEFAULT 'bus',
  ADD COLUMN IF NOT EXISTS fare int NOT NULL DEFAULT 15,
  ADD COLUMN IF NOT EXISTS avg_speed_kmh double precision NOT NULL DEFAULT 20,
  ADD COLUMN IF NOT EXISTS frequency_min int NOT NULL DEFAULT 10,
  ADD COLUMN IF NOT EXISTS description text;

ALTER TABLE public.bus_stops
  ADD COLUMN IF NOT EXISTS slug text,
  ADD COLUMN IF NOT EXISTS transport_type text NOT NULL DEFAULT 'bus';

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'bus_routes_slug_key'
  ) THEN
    ALTER TABLE public.bus_routes ADD CONSTRAINT bus_routes_slug_key UNIQUE (slug);
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'bus_routes_transport_type_check'
  ) THEN
    ALTER TABLE public.bus_routes ADD CONSTRAINT bus_routes_transport_type_check
      CHECK (transport_type IN ('bus', 'train', 'metro'));
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'bus_routes_fare_check'
  ) THEN
    ALTER TABLE public.bus_routes ADD CONSTRAINT bus_routes_fare_check
      CHECK (fare >= 0 AND fare <= 5000);
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'bus_routes_speed_check'
  ) THEN
    ALTER TABLE public.bus_routes ADD CONSTRAINT bus_routes_speed_check
      CHECK (avg_speed_kmh > 0 AND avg_speed_kmh <= 200);
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'bus_routes_frequency_check'
  ) THEN
    ALTER TABLE public.bus_routes ADD CONSTRAINT bus_routes_frequency_check
      CHECK (frequency_min > 0 AND frequency_min <= 240);
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'bus_stops_slug_key'
  ) THEN
    ALTER TABLE public.bus_stops ADD CONSTRAINT bus_stops_slug_key UNIQUE (slug);
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'bus_stops_transport_type_check'
  ) THEN
    ALTER TABLE public.bus_stops ADD CONSTRAINT bus_stops_transport_type_check
      CHECK (transport_type IN ('bus', 'train', 'metro'));
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'bus_stops_lat_check'
  ) THEN
    ALTER TABLE public.bus_stops ADD CONSTRAINT bus_stops_lat_check
      CHECK (latitude >= -90 AND latitude <= 90);
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'bus_stops_lng_check'
  ) THEN
    ALTER TABLE public.bus_stops ADD CONSTRAINT bus_stops_lng_check
      CHECK (longitude >= -180 AND longitude <= 180);
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS idx_bus_routes_bus_id ON public.bus_routes (bus_id);
CREATE INDEX IF NOT EXISTS idx_route_stops_route_order ON public.route_stops (route_id, stop_order);
CREATE INDEX IF NOT EXISTS idx_route_stops_stop_id ON public.route_stops (stop_id);

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'route_stops_route_order_unique'
  ) THEN
    ALTER TABLE public.route_stops
      ADD CONSTRAINT route_stops_route_order_unique UNIQUE (route_id, stop_order);
  END IF;
END $$;

-- Backfill slugs on Phase 3 Bus 56 rows if present so seed.sql stays idempotent
UPDATE public.bus_routes
SET slug = 'bus_56'
WHERE id = '56000000-0000-4000-8000-000000000156' AND slug IS NULL;

UPDATE public.bus_stops
SET slug = CASE name
  WHEN 'Salkia School Road' THEN 'salkia_school'
  WHEN 'Golabari Crossing' THEN 'golabari'
  WHEN 'Howrah Maidan Bus Stand' THEN 'howrah_maidan_bus'
  WHEN 'Howrah Station Bus Terminus' THEN 'howrah_station_bus'
  WHEN 'Howrah Bridge (Rabindra Setu)' THEN 'howrah_bridge'
  WHEN 'Burrabazar / Brabourne Rd' THEN 'burrabazar'
  WHEN 'BBD Bag (Dalhousie Sq.)' THEN 'bbd_bag'
  WHEN 'Esplanade Bus Terminus' THEN 'esplanade_bus'
  ELSE slug
END
WHERE slug IS NULL
  AND name IN (
    'Salkia School Road',
    'Golabari Crossing',
    'Howrah Maidan Bus Stand',
    'Howrah Station Bus Terminus',
    'Howrah Bridge (Rabindra Setu)',
    'Burrabazar / Brabourne Rd',
    'BBD Bag (Dalhousie Sq.)',
    'Esplanade Bus Terminus'
  );

-- 4. GPS VALIDATION & 2-SECOND RATE LIMIT TRIGGER ------------------------------

CREATE OR REPLACE FUNCTION public.validate_bus_gps_update()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  last_recorded timestamptz;
BEGIN
  IF NEW.latitude IS NULL OR NEW.longitude IS NULL
     OR NEW.latitude < -90 OR NEW.latitude > 90
     OR NEW.longitude < -180 OR NEW.longitude > 180 THEN
    RAISE EXCEPTION 'Invalid GPS coordinates.';
  END IF;

  IF NEW.recorded_at IS NULL THEN
    NEW.recorded_at := now();
  END IF;

  IF NEW.recorded_at > now() + interval '2 minutes' THEN
    RAISE EXCEPTION 'GPS timestamp cannot be in the future.';
  END IF;

  IF NEW.speed IS NOT NULL AND (NEW.speed < 0 OR NEW.speed > 140) THEN
    RAISE EXCEPTION 'GPS speed out of plausible range (0–140 km/h).';
  END IF;

  IF TG_TABLE_NAME = 'bus_locations' THEN
    SELECT MAX(recorded_at) INTO last_recorded
    FROM public.bus_locations
    WHERE bus_id = NEW.bus_id;

    IF last_recorded IS NOT NULL AND last_recorded > now() - interval '2 seconds' THEN
      RAISE EXCEPTION 'GPS rate limit: wait at least 2 seconds between updates.';
    END IF;
  ELSIF TG_TABLE_NAME = 'latest_bus_locations' AND TG_OP = 'UPDATE' THEN
    IF OLD.recorded_at > now() - interval '2 seconds'
       AND NOT EXISTS (
         SELECT 1 FROM public.bus_locations bl
         WHERE bl.bus_id = NEW.bus_id
           AND bl.recorded_at = NEW.recorded_at
       ) THEN
      RAISE EXCEPTION 'GPS rate limit: wait at least 2 seconds between updates.';
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_validate_bus_locations_gps ON public.bus_locations;
CREATE TRIGGER trg_validate_bus_locations_gps
  BEFORE INSERT ON public.bus_locations
  FOR EACH ROW
  EXECUTE FUNCTION public.validate_bus_gps_update();

DROP TRIGGER IF EXISTS trg_validate_latest_bus_locations_gps ON public.latest_bus_locations;
CREATE TRIGGER trg_validate_latest_bus_locations_gps
  BEFORE INSERT OR UPDATE ON public.latest_bus_locations
  FOR EACH ROW
  EXECUTE FUNCTION public.validate_bus_gps_update();

-- 5. ADMIN & MODERATION RLS HARDENING ----------------------------------------

-- Allow admins to manage buses, routes, stops, official disruptions, and flagged reports
DROP POLICY IF EXISTS "Admins manage buses" ON public.buses;
CREATE POLICY "Admins manage buses"
  ON public.buses FOR ALL
  TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "Admins manage bus_routes" ON public.bus_routes;
CREATE POLICY "Admins manage bus_routes"
  ON public.bus_routes FOR ALL
  TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "Admins manage bus_stops" ON public.bus_stops;
CREATE POLICY "Admins manage bus_stops"
  ON public.bus_stops FOR ALL
  TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "Admins manage route_stops" ON public.route_stops;
CREATE POLICY "Admins manage route_stops"
  ON public.route_stops FOR ALL
  TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "Admins read all community_reports" ON public.community_reports;
CREATE POLICY "Admins read all community_reports"
  ON public.community_reports FOR SELECT
  TO authenticated
  USING (public.is_admin());

DROP POLICY IF EXISTS "Admins update community_reports" ON public.community_reports;
CREATE POLICY "Admins update community_reports"
  ON public.community_reports FOR UPDATE
  TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "Admins read all report_flags" ON public.report_flags;
CREATE POLICY "Admins read all report_flags"
  ON public.report_flags FOR SELECT
  TO authenticated
  USING (public.is_admin());

DROP POLICY IF EXISTS "Admins manage all disruptions" ON public.disruptions;
CREATE POLICY "Admins manage all disruptions"
  ON public.disruptions FOR ALL
  TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

-- Enforce created_by = auth.uid() on community disruption inserts
DROP POLICY IF EXISTS "Authenticated users insert community disruptions only" ON public.disruptions;
CREATE POLICY "Authenticated users insert community disruptions only"
  ON public.disruptions FOR INSERT
  TO authenticated
  WITH CHECK (
    source = 'community'
    AND (created_by IS NULL OR created_by = (SELECT auth.uid()))
  );

-- 6. STORAGE BUCKETS & POLICIES (Avatars + Report Photos) --------------------

INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES
  ('avatars', 'avatars', true, 2097152, ARRAY['image/jpeg', 'image/png', 'image/webp']),
  ('report-photos', 'report-photos', false, 2097152, ARRAY['image/jpeg', 'image/png', 'image/webp'])
ON CONFLICT (id) DO UPDATE
SET public = EXCLUDED.public,
    file_size_limit = EXCLUDED.file_size_limit,
    allowed_mime_types = EXCLUDED.allowed_mime_types;

DROP POLICY IF EXISTS "Public read avatars" ON storage.objects;
CREATE POLICY "Public read avatars"
  ON storage.objects FOR SELECT
  TO anon, authenticated
  USING (bucket_id = 'avatars');

DROP POLICY IF EXISTS "Users upload own avatars" ON storage.objects;
CREATE POLICY "Users upload own avatars"
  ON storage.objects FOR INSERT
  TO authenticated
  WITH CHECK (
    bucket_id = 'avatars'
    AND (storage.foldername(name))[1] = (SELECT auth.uid())::text
  );

DROP POLICY IF EXISTS "Users update own avatars" ON storage.objects;
CREATE POLICY "Users update own avatars"
  ON storage.objects FOR UPDATE
  TO authenticated
  USING (
    bucket_id = 'avatars'
    AND (storage.foldername(name))[1] = (SELECT auth.uid())::text
  );

DROP POLICY IF EXISTS "Users delete own avatars" ON storage.objects;
CREATE POLICY "Users delete own avatars"
  ON storage.objects FOR DELETE
  TO authenticated
  USING (
    bucket_id = 'avatars'
    AND (storage.foldername(name))[1] = (SELECT auth.uid())::text
  );

DROP POLICY IF EXISTS "Users read own report-photos or admin" ON storage.objects;
CREATE POLICY "Users read own report-photos or admin"
  ON storage.objects FOR SELECT
  TO authenticated
  USING (
    bucket_id = 'report-photos'
    AND (
      (storage.foldername(name))[1] = (SELECT auth.uid())::text
      OR public.is_admin()
    )
  );

DROP POLICY IF EXISTS "Users upload own report-photos" ON storage.objects;
CREATE POLICY "Users upload own report-photos"
  ON storage.objects FOR INSERT
  TO authenticated
  WITH CHECK (
    bucket_id = 'report-photos'
    AND (storage.foldername(name))[1] = (SELECT auth.uid())::text
  );

DROP POLICY IF EXISTS "Users delete own report-photos" ON storage.objects;
CREATE POLICY "Users delete own report-photos"
  ON storage.objects FOR DELETE
  TO authenticated
  USING (
    bucket_id = 'report-photos'
    AND (storage.foldername(name))[1] = (SELECT auth.uid())::text
  );
