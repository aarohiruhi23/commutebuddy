-- =============================================================================
-- CommuteBuddy Complete Database Schema (Single Source of Truth — Phases 3–6)
-- -----------------------------------------------------------------------------
-- Organized into sequential migrations under `supabase/migrations/`:
--   001_phase3_live_tracking.sql
--   002_phase4_notifications.sql
--   003_phase5_community.sql
--   004_phase6_profiles_saved_transit_hardening.sql
--   005_phase7_feedback_monitoring.sql
--   006_auth_upgrades.sql
-- Followed by `supabase/seed.sql` (all 49 stops + 10 routes + official notice).
-- Paste this complete script into the Supabase SQL Editor to set up from scratch,
-- or run the numbered migration files + seed.sql in order.
-- =============================================================================

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- -----------------------------------------------------------------------------
-- 1. PHASE 3 TABLES: LIVE BUS TRACKING & TRANSIT NETWORK
-- -----------------------------------------------------------------------------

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
  slug text UNIQUE,
  route_name text NOT NULL,
  bus_id uuid REFERENCES public.buses(id) ON DELETE CASCADE,
  direction text,
  transport_type text NOT NULL DEFAULT 'bus' CHECK (transport_type IN ('bus', 'train', 'metro')),
  fare int NOT NULL DEFAULT 15 CHECK (fare >= 0 AND fare <= 5000),
  avg_speed_kmh double precision NOT NULL DEFAULT 20 CHECK (avg_speed_kmh > 0 AND avg_speed_kmh <= 200),
  frequency_min int NOT NULL DEFAULT 10 CHECK (frequency_min > 0 AND frequency_min <= 240),
  description text CHECK (description IS NULL OR char_length(description) <= 240),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_bus_routes_bus_id ON public.bus_routes (bus_id);

CREATE TABLE IF NOT EXISTS public.bus_stops (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug text UNIQUE,
  name text NOT NULL CHECK (char_length(name) BETWEEN 1 AND 160),
  latitude double precision NOT NULL CHECK (latitude >= -90 AND latitude <= 90),
  longitude double precision NOT NULL CHECK (longitude >= -180 AND longitude <= 180),
  transport_type text NOT NULL DEFAULT 'bus' CHECK (transport_type IN ('bus', 'train', 'metro'))
);

CREATE TABLE IF NOT EXISTS public.route_stops (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  route_id uuid NOT NULL REFERENCES public.bus_routes(id) ON DELETE CASCADE,
  stop_id uuid NOT NULL REFERENCES public.bus_stops(id) ON DELETE CASCADE,
  stop_order int NOT NULL,
  UNIQUE (route_id, stop_order)
);

CREATE INDEX IF NOT EXISTS idx_route_stops_route_order ON public.route_stops (route_id, stop_order);
CREATE INDEX IF NOT EXISTS idx_route_stops_stop_id ON public.route_stops (stop_id);

CREATE TABLE IF NOT EXISTS public.bus_locations (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  bus_id uuid NOT NULL REFERENCES public.buses(id) ON DELETE CASCADE,
  latitude double precision NOT NULL CHECK (latitude >= -90 AND latitude <= 90),
  longitude double precision NOT NULL CHECK (longitude >= -180 AND longitude <= 180),
  speed double precision,
  heading double precision,
  accuracy double precision,
  recorded_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_bus_locations_bus_recorded
  ON public.bus_locations (bus_id, recorded_at DESC);

CREATE TABLE IF NOT EXISTS public.latest_bus_locations (
  bus_id uuid PRIMARY KEY REFERENCES public.buses(id) ON DELETE CASCADE,
  latitude double precision NOT NULL CHECK (latitude >= -90 AND latitude <= 90),
  longitude double precision NOT NULL CHECK (longitude >= -180 AND longitude <= 180),
  speed double precision,
  heading double precision,
  accuracy double precision,
  recorded_at timestamptz NOT NULL DEFAULT now()
);

-- -----------------------------------------------------------------------------
-- 2. PHASE 4 TABLES: NOTIFICATIONS & TRACKED TRIPS
-- -----------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.push_subscriptions (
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
  ON public.push_subscriptions (user_id);

CREATE TABLE IF NOT EXISTS public.notification_preferences (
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

CREATE TABLE IF NOT EXISTS public.tracked_trips (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  bus_id uuid NOT NULL REFERENCES public.buses(id) ON DELETE CASCADE,
  stop_id uuid NOT NULL REFERENCES public.bus_stops(id) ON DELETE CASCADE,
  active_days int[] NOT NULL DEFAULT '{1,2,3,4,5}',
  alert_window_start time NOT NULL DEFAULT '07:30',
  alert_window_end time NOT NULL DEFAULT '09:30',
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_tracked_trips_active
  ON public.tracked_trips (is_active)
  WHERE is_active = true;
CREATE INDEX IF NOT EXISTS idx_tracked_trips_user ON public.tracked_trips (user_id);
CREATE INDEX IF NOT EXISTS idx_tracked_trips_bus ON public.tracked_trips (bus_id);

CREATE TABLE IF NOT EXISTS public.notifications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  type text NOT NULL CHECK (
    type IN ('minutes_15', 'minutes_5', 'approaching', 'delay', 'tracking_unavailable')
  ),
  title text NOT NULL,
  body text NOT NULL,
  bus_id uuid REFERENCES public.buses(id) ON DELETE SET NULL,
  stop_id uuid REFERENCES public.bus_stops(id) ON DELETE SET NULL,
  is_read boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_notifications_user_created
  ON public.notifications (user_id, created_at DESC);

CREATE TABLE IF NOT EXISTS public.notification_log (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  bus_id uuid NOT NULL REFERENCES public.buses(id) ON DELETE CASCADE,
  stop_id uuid NOT NULL REFERENCES public.bus_stops(id) ON DELETE CASCADE,
  type text NOT NULL CHECK (
    type IN ('minutes_15', 'minutes_5', 'approaching', 'delay', 'tracking_unavailable')
  ),
  trip_date date NOT NULL DEFAULT CURRENT_DATE,
  sent_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, bus_id, stop_id, type, trip_date)
);

-- -----------------------------------------------------------------------------
-- 3. PHASE 5 TABLES: COMMUNITY REPORTS, VOTES, FLAGS & DISRUPTIONS
-- -----------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.community_reports (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  bus_id uuid REFERENCES public.buses(id) ON DELETE SET NULL,
  route_id uuid REFERENCES public.bus_routes(id) ON DELETE SET NULL,
  stop_id uuid REFERENCES public.bus_stops(id) ON DELETE SET NULL,
  report_type text NOT NULL CHECK (
    report_type IN (
      'bus_arrived',
      'bus_delayed',
      'overcrowded',
      'not_operating',
      'road_blocked',
      'other'
    )
  ),
  crowd_level text CHECK (
    crowd_level IS NULL
    OR crowd_level IN ('seats_available', 'standing_room', 'very_crowded')
  ),
  note text CHECK (note IS NULL OR char_length(note) <= 200),
  latitude double precision CHECK (latitude IS NULL OR (latitude >= -90 AND latitude <= 90)),
  longitude double precision CHECK (longitude IS NULL OR (longitude >= -180 AND longitude <= 180)),
  created_at timestamptz NOT NULL DEFAULT now(),
  expires_at timestamptz NOT NULL DEFAULT (now() + interval '45 minutes'),
  status text NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'expired', 'hidden'))
);

CREATE INDEX IF NOT EXISTS idx_community_reports_status_expires
  ON public.community_reports (status, expires_at DESC);
CREATE INDEX IF NOT EXISTS idx_community_reports_user_created
  ON public.community_reports (user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_community_reports_bus ON public.community_reports (bus_id);
CREATE INDEX IF NOT EXISTS idx_community_reports_stop ON public.community_reports (stop_id);

CREATE TABLE IF NOT EXISTS public.report_votes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  report_id uuid NOT NULL REFERENCES public.community_reports(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  vote text NOT NULL CHECK (vote IN ('confirm', 'dispute')),
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (report_id, user_id)
);

CREATE TABLE IF NOT EXISTS public.report_flags (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  report_id uuid NOT NULL REFERENCES public.community_reports(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  reason text NOT NULL DEFAULT 'inaccurate' CHECK (char_length(reason) <= 200),
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (report_id, user_id)
);

CREATE INDEX IF NOT EXISTS idx_report_flags_report ON public.report_flags (report_id);

CREATE TABLE IF NOT EXISTS public.disruptions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  route_id uuid REFERENCES public.bus_routes(id) ON DELETE SET NULL,
  bus_id uuid REFERENCES public.buses(id) ON DELETE SET NULL,
  created_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  title text NOT NULL CHECK (char_length(title) BETWEEN 1 AND 160),
  description text NOT NULL CHECK (char_length(description) BETWEEN 1 AND 600),
  severity text NOT NULL DEFAULT 'info' CHECK (severity IN ('info', 'warning', 'critical')),
  starts_at timestamptz NOT NULL DEFAULT now(),
  ends_at timestamptz,
  source text NOT NULL DEFAULT 'community' CHECK (source IN ('official', 'community')),
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_disruptions_active
  ON public.disruptions (is_active, starts_at DESC)
  WHERE is_active = true;

CREATE TABLE IF NOT EXISTS public.user_trust (
  user_id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  score int NOT NULL DEFAULT 0,
  reports_count int NOT NULL DEFAULT 0,
  confirmed_count int NOT NULL DEFAULT 0,
  disputed_count int NOT NULL DEFAULT 0,
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- -----------------------------------------------------------------------------
-- 4. PHASE 6 TABLES: PROFILES & SAVED ROUTES
-- -----------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.profiles (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  full_name text NOT NULL DEFAULT 'Commuter' CHECK (char_length(full_name) <= 100),
  avatar_url text CHECK (avatar_url IS NULL OR char_length(avatar_url) <= 500),
  email text CHECK (email IS NULL OR char_length(email) <= 255),
  phone text CHECK (phone IS NULL OR char_length(phone) <= 32),
  auth_provider text NOT NULL DEFAULT 'email' CHECK (char_length(auth_provider) <= 40),
  email_verified_at timestamptz,
  phone_verified_at timestamptz,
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

CREATE INDEX IF NOT EXISTS idx_profiles_email
  ON public.profiles (email)
  WHERE email IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_profiles_phone
  ON public.profiles (phone)
  WHERE phone IS NOT NULL;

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

-- -----------------------------------------------------------------------------
-- 5. FUNCTIONS, TRIGGERS & VIEWS (ALL SECURITY DEFINER WITH search_path = '')
-- -----------------------------------------------------------------------------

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

DROP TRIGGER IF EXISTS trg_saved_routes_updated_at ON public.saved_routes;
CREATE TRIGGER trg_saved_routes_updated_at
  BEFORE UPDATE ON public.saved_routes
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_notification_prefs_updated_at ON public.notification_preferences;
CREATE TRIGGER trg_notification_prefs_updated_at
  BEFORE UPDATE ON public.notification_preferences
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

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

CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  resolved_name text;
  resolved_avatar text;
  resolved_provider text;
BEGIN
  resolved_name := COALESCE(
    NULLIF(trim(NEW.raw_user_meta_data ->> 'full_name'), ''),
    NULLIF(trim(NEW.raw_user_meta_data ->> 'name'), ''),
    NULLIF(split_part(COALESCE(NEW.email, ''), '@', 1), ''),
    'Commuter'
  );

  resolved_avatar := NULLIF(
    left(
      trim(
        COALESCE(
          NEW.raw_user_meta_data ->> 'avatar_url',
          NEW.raw_user_meta_data ->> 'picture',
          ''
        )
      ),
      500
    ),
    ''
  );

  resolved_provider := COALESCE(
    NULLIF(left(trim(NEW.raw_app_meta_data ->> 'provider'), 40), ''),
    CASE
      WHEN NEW.phone IS NOT NULL AND NEW.email IS NULL THEN 'phone'
      ELSE 'email'
    END
  );

  INSERT INTO public.profiles (
    id,
    full_name,
    avatar_url,
    email,
    phone,
    auth_provider,
    email_verified_at,
    phone_verified_at,
    role
  )
  VALUES (
    NEW.id,
    left(resolved_name, 100),
    resolved_avatar,
    NULLIF(left(trim(COALESCE(NEW.email, '')), 255), ''),
    NULLIF(left(trim(COALESCE(NEW.phone, '')), 32), ''),
    resolved_provider,
    NEW.email_confirmed_at,
    NEW.phone_confirmed_at,
    'commuter'
  )
  ON CONFLICT (id) DO UPDATE
  SET
    full_name = CASE
      WHEN public.profiles.full_name IS NULL OR public.profiles.full_name IN ('', 'Commuter')
        THEN EXCLUDED.full_name
      ELSE public.profiles.full_name
    END,
    avatar_url = COALESCE(public.profiles.avatar_url, EXCLUDED.avatar_url),
    email = COALESCE(EXCLUDED.email, public.profiles.email),
    phone = COALESCE(EXCLUDED.phone, public.profiles.phone),
    auth_provider = COALESCE(EXCLUDED.auth_provider, public.profiles.auth_provider),
    email_verified_at = COALESCE(EXCLUDED.email_verified_at, public.profiles.email_verified_at),
    phone_verified_at = COALESCE(EXCLUDED.phone_verified_at, public.profiles.phone_verified_at);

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

CREATE OR REPLACE FUNCTION public.handle_auth_user_updated()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  resolved_name text;
  resolved_avatar text;
  resolved_provider text;
BEGIN
  resolved_name := COALESCE(
    NULLIF(trim(NEW.raw_user_meta_data ->> 'full_name'), ''),
    NULLIF(trim(NEW.raw_user_meta_data ->> 'name'), ''),
    NULLIF(split_part(COALESCE(NEW.email, ''), '@', 1), ''),
    'Commuter'
  );

  resolved_avatar := NULLIF(
    left(
      trim(
        COALESCE(
          NEW.raw_user_meta_data ->> 'avatar_url',
          NEW.raw_user_meta_data ->> 'picture',
          ''
        )
      ),
      500
    ),
    ''
  );

  resolved_provider := COALESCE(
    NULLIF(left(trim(NEW.raw_app_meta_data ->> 'provider'), 40), ''),
    CASE
      WHEN NEW.phone IS NOT NULL AND NEW.email IS NULL THEN 'phone'
      ELSE 'email'
    END
  );

  INSERT INTO public.profiles (
    id,
    full_name,
    avatar_url,
    email,
    phone,
    auth_provider,
    email_verified_at,
    phone_verified_at,
    role
  )
  VALUES (
    NEW.id,
    left(resolved_name, 100),
    resolved_avatar,
    NULLIF(left(trim(COALESCE(NEW.email, '')), 255), ''),
    NULLIF(left(trim(COALESCE(NEW.phone, '')), 32), ''),
    resolved_provider,
    NEW.email_confirmed_at,
    NEW.phone_confirmed_at,
    'commuter'
  )
  ON CONFLICT (id) DO UPDATE
  SET
    full_name = CASE
      WHEN public.profiles.full_name IS NULL OR public.profiles.full_name IN ('', 'Commuter')
        THEN EXCLUDED.full_name
      ELSE public.profiles.full_name
    END,
    avatar_url = COALESCE(public.profiles.avatar_url, EXCLUDED.avatar_url),
    email = NULLIF(left(trim(COALESCE(NEW.email, '')), 255), ''),
    phone = NULLIF(left(trim(COALESCE(NEW.phone, '')), 32), ''),
    auth_provider = COALESCE(EXCLUDED.auth_provider, public.profiles.auth_provider),
    email_verified_at = NEW.email_confirmed_at,
    phone_verified_at = NEW.phone_confirmed_at;

  INSERT INTO public.notification_preferences (user_id)
  VALUES (NEW.id)
  ON CONFLICT (user_id) DO NOTHING;

  INSERT INTO public.user_trust (user_id)
  VALUES (NEW.id)
  ON CONFLICT (user_id) DO NOTHING;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_updated ON auth.users;
CREATE TRIGGER on_auth_user_updated
  AFTER UPDATE OF email, phone, email_confirmed_at, phone_confirmed_at, raw_user_meta_data, raw_app_meta_data
  ON auth.users
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_auth_user_updated();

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

CREATE OR REPLACE FUNCTION public.enforce_report_rate_limit()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  recent_count int;
BEGIN
  SELECT count(*) INTO recent_count
  FROM public.community_reports
  WHERE user_id = NEW.user_id
    AND created_at > now() - interval '1 hour';

  IF recent_count >= 5 THEN
    RAISE EXCEPTION 'Rate limit exceeded: you can submit at most 5 reports per hour.';
  END IF;

  NEW.status := 'active';
  IF NEW.expires_at IS NULL THEN
    NEW.expires_at := COALESCE(NEW.created_at, now()) + interval '45 minutes';
  END IF;

  INSERT INTO public.user_trust (user_id, reports_count, updated_at)
  VALUES (NEW.user_id, 1, now())
  ON CONFLICT (user_id) DO UPDATE
  SET reports_count = public.user_trust.reports_count + 1,
      updated_at = now();

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_community_reports_rate_limit ON public.community_reports;
CREATE TRIGGER trg_community_reports_rate_limit
  BEFORE INSERT ON public.community_reports
  FOR EACH ROW
  EXECUTE FUNCTION public.enforce_report_rate_limit();

CREATE OR REPLACE FUNCTION public.guard_report_update_columns()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
  NEW.user_id := OLD.user_id;
  NEW.created_at := OLD.created_at;
  NEW.expires_at := OLD.expires_at;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_guard_report_update ON public.community_reports;
CREATE TRIGGER trg_guard_report_update
  BEFORE UPDATE ON public.community_reports
  FOR EACH ROW
  EXECUTE FUNCTION public.guard_report_update_columns();

CREATE OR REPLACE FUNCTION public.sync_user_trust_from_votes()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  target_report_id uuid;
  reporter_id uuid;
  c_count int;
  d_count int;
BEGIN
  target_report_id := COALESCE(NEW.report_id, OLD.report_id);

  SELECT user_id INTO reporter_id
  FROM public.community_reports
  WHERE id = target_report_id;

  IF reporter_id IS NULL THEN
    RETURN NULL;
  END IF;

  SELECT
    COALESCE(SUM(CASE WHEN rv.vote = 'confirm' THEN 1 ELSE 0 END), 0),
    COALESCE(SUM(CASE WHEN rv.vote = 'dispute' THEN 1 ELSE 0 END), 0)
  INTO c_count, d_count
  FROM public.report_votes rv
  JOIN public.community_reports cr ON cr.id = rv.report_id
  WHERE cr.user_id = reporter_id;

  INSERT INTO public.user_trust (user_id, confirmed_count, disputed_count, score, updated_at)
  VALUES (reporter_id, c_count, d_count, (c_count * 2) - d_count, now())
  ON CONFLICT (user_id) DO UPDATE
  SET confirmed_count = EXCLUDED.confirmed_count,
      disputed_count = EXCLUDED.disputed_count,
      score = EXCLUDED.score,
      updated_at = now();

  RETURN NULL;
END;
$$;

DROP TRIGGER IF EXISTS trg_sync_user_trust_votes ON public.report_votes;
CREATE TRIGGER trg_sync_user_trust_votes
  AFTER INSERT OR UPDATE OR DELETE ON public.report_votes
  FOR EACH ROW
  EXECUTE FUNCTION public.sync_user_trust_from_votes();

CREATE OR REPLACE FUNCTION public.auto_hide_flagged_report()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  flag_total int;
BEGIN
  SELECT count(*) INTO flag_total
  FROM public.report_flags
  WHERE report_id = NEW.report_id;

  IF flag_total >= 3 THEN
    UPDATE public.community_reports
    SET status = 'hidden'
    WHERE id = NEW.report_id;
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_auto_hide_flagged_report ON public.report_flags;
CREATE TRIGGER trg_auto_hide_flagged_report
  AFTER INSERT ON public.report_flags
  FOR EACH ROW
  EXECUTE FUNCTION public.auto_hide_flagged_report();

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

CREATE OR REPLACE VIEW public.report_summary AS
SELECT
  cr.id,
  cr.user_id,
  cr.bus_id,
  cr.route_id,
  cr.stop_id,
  b.bus_number,
  bs.name AS stop_name,
  cr.report_type,
  cr.crowd_level,
  cr.note,
  cr.latitude,
  cr.longitude,
  cr.created_at,
  cr.expires_at,
  cr.status,
  COALESCE(SUM(CASE WHEN rv.vote = 'confirm' THEN 1 ELSE 0 END), 0)::int AS confirm_count,
  COALESCE(SUM(CASE WHEN rv.vote = 'dispute' THEN 1 ELSE 0 END), 0)::int AS dispute_count,
  CASE
    WHEN COALESCE(SUM(CASE WHEN rv.vote = 'confirm' THEN 1 ELSE 0 END), 0) >= 3
     AND COALESCE(SUM(CASE WHEN rv.vote = 'confirm' THEN 1 ELSE 0 END), 0)
       > COALESCE(SUM(CASE WHEN rv.vote = 'dispute' THEN 1 ELSE 0 END), 0)
      THEN 'Community confirmed'
    WHEN COALESCE(SUM(CASE WHEN rv.vote = 'dispute' THEN 1 ELSE 0 END), 0)
       > COALESCE(SUM(CASE WHEN rv.vote = 'confirm' THEN 1 ELSE 0 END), 0)
      THEN 'Disputed'
    ELSE 'Unverified'
  END AS verification_level,
  COALESCE(ut.score, 0) AS reporter_score,
  CASE
    WHEN COALESCE(ut.score, 0) >= 10 THEN 'Trusted'
    WHEN COALESCE(ut.score, 0) >= 3 THEN 'Regular'
    ELSE 'New'
  END AS reporter_trust_level
FROM public.community_reports cr
LEFT JOIN public.buses b ON b.id = cr.bus_id
LEFT JOIN public.bus_stops bs ON bs.id = cr.stop_id
LEFT JOIN public.report_votes rv ON rv.report_id = cr.id
LEFT JOIN public.user_trust ut ON ut.user_id = cr.user_id
WHERE cr.status = 'active'
  AND cr.expires_at > now()
GROUP BY cr.id, b.bus_number, bs.name, ut.score;

GRANT SELECT ON public.report_summary TO anon, authenticated;

-- -----------------------------------------------------------------------------
-- 6. REALTIME PUBLICATION
-- -----------------------------------------------------------------------------

DO $$ BEGIN ALTER PUBLICATION supabase_realtime ADD TABLE public.latest_bus_locations; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER PUBLICATION supabase_realtime ADD TABLE public.buses; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER PUBLICATION supabase_realtime ADD TABLE public.notifications; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER PUBLICATION supabase_realtime ADD TABLE public.community_reports; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER PUBLICATION supabase_realtime ADD TABLE public.disruptions; EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- -----------------------------------------------------------------------------
-- 7. ROW LEVEL SECURITY (ENABLED ON EVERY PUBLIC TABLE)
-- -----------------------------------------------------------------------------

ALTER TABLE public.buses ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.bus_routes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.bus_stops ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.route_stops ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.bus_locations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.latest_bus_locations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.push_subscriptions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notification_preferences ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.tracked_trips ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notification_log ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.community_reports ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.report_votes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.report_flags ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.disruptions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_trust ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.saved_routes ENABLE ROW LEVEL SECURITY;

-- Transit read-only (admin write)
DROP POLICY IF EXISTS "Public read buses" ON public.buses;
CREATE POLICY "Public read buses" ON public.buses FOR SELECT TO anon, authenticated USING (true);
DROP POLICY IF EXISTS "Admins manage buses" ON public.buses;
CREATE POLICY "Admins manage buses" ON public.buses FOR ALL TO authenticated USING (public.is_admin()) WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "Public read bus_routes" ON public.bus_routes;
CREATE POLICY "Public read bus_routes" ON public.bus_routes FOR SELECT TO anon, authenticated USING (true);
DROP POLICY IF EXISTS "Admins manage bus_routes" ON public.bus_routes;
CREATE POLICY "Admins manage bus_routes" ON public.bus_routes FOR ALL TO authenticated USING (public.is_admin()) WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "Public read bus_stops" ON public.bus_stops;
CREATE POLICY "Public read bus_stops" ON public.bus_stops FOR SELECT TO anon, authenticated USING (true);
DROP POLICY IF EXISTS "Admins manage bus_stops" ON public.bus_stops;
CREATE POLICY "Admins manage bus_stops" ON public.bus_stops FOR ALL TO authenticated USING (public.is_admin()) WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "Public read route_stops" ON public.route_stops;
CREATE POLICY "Public read route_stops" ON public.route_stops FOR SELECT TO anon, authenticated USING (true);
DROP POLICY IF EXISTS "Admins manage route_stops" ON public.route_stops;
CREATE POLICY "Admins manage route_stops" ON public.route_stops FOR ALL TO authenticated USING (public.is_admin()) WITH CHECK (public.is_admin());

-- Live locations
DROP POLICY IF EXISTS "Public read latest_bus_locations" ON public.latest_bus_locations;
CREATE POLICY "Public read latest_bus_locations" ON public.latest_bus_locations FOR SELECT TO anon, authenticated USING (true);

DROP POLICY IF EXISTS "Assigned driver can insert bus_locations" ON public.bus_locations;
CREATE POLICY "Assigned driver can insert bus_locations"
  ON public.bus_locations FOR INSERT TO authenticated
  WITH CHECK (EXISTS (SELECT 1 FROM public.buses b WHERE b.id = bus_locations.bus_id AND b.driver_id = (SELECT auth.uid())));

DROP POLICY IF EXISTS "Assigned driver can read own bus_locations" ON public.bus_locations;
CREATE POLICY "Assigned driver can read own bus_locations"
  ON public.bus_locations FOR SELECT TO authenticated
  USING (EXISTS (SELECT 1 FROM public.buses b WHERE b.id = bus_locations.bus_id AND b.driver_id = (SELECT auth.uid())));

DROP POLICY IF EXISTS "Assigned driver can insert latest_bus_locations" ON public.latest_bus_locations;
CREATE POLICY "Assigned driver can insert latest_bus_locations"
  ON public.latest_bus_locations FOR INSERT TO authenticated
  WITH CHECK (EXISTS (SELECT 1 FROM public.buses b WHERE b.id = latest_bus_locations.bus_id AND b.driver_id = (SELECT auth.uid())));

DROP POLICY IF EXISTS "Assigned driver can update latest_bus_locations" ON public.latest_bus_locations;
CREATE POLICY "Assigned driver can update latest_bus_locations"
  ON public.latest_bus_locations FOR UPDATE TO authenticated
  USING (EXISTS (SELECT 1 FROM public.buses b WHERE b.id = latest_bus_locations.bus_id AND b.driver_id = (SELECT auth.uid())))
  WITH CHECK (EXISTS (SELECT 1 FROM public.buses b WHERE b.id = latest_bus_locations.bus_id AND b.driver_id = (SELECT auth.uid())));

-- Profiles & saved_routes
DROP POLICY IF EXISTS "Users read own profile or admin" ON public.profiles;
CREATE POLICY "Users read own profile or admin"
  ON public.profiles FOR SELECT TO authenticated
  USING ((SELECT auth.uid()) = id OR public.is_admin());

DROP POLICY IF EXISTS "Users insert own profile as commuter" ON public.profiles;
CREATE POLICY "Users insert own profile as commuter"
  ON public.profiles FOR INSERT TO authenticated
  WITH CHECK ((SELECT auth.uid()) = id AND role = 'commuter');

DROP POLICY IF EXISTS "Users update own profile or admin" ON public.profiles;
CREATE POLICY "Users update own profile or admin"
  ON public.profiles FOR UPDATE TO authenticated
  USING ((SELECT auth.uid()) = id OR public.is_admin())
  WITH CHECK (((SELECT auth.uid()) = id AND role = (SELECT p.role FROM public.profiles p WHERE p.id = (SELECT auth.uid()))) OR public.is_admin());

DROP POLICY IF EXISTS "Users select own saved_routes" ON public.saved_routes;
CREATE POLICY "Users select own saved_routes" ON public.saved_routes FOR SELECT TO authenticated USING ((SELECT auth.uid()) = user_id);
DROP POLICY IF EXISTS "Users insert own saved_routes" ON public.saved_routes;
CREATE POLICY "Users insert own saved_routes" ON public.saved_routes FOR INSERT TO authenticated WITH CHECK ((SELECT auth.uid()) = user_id);
DROP POLICY IF EXISTS "Users update own saved_routes" ON public.saved_routes;
CREATE POLICY "Users update own saved_routes" ON public.saved_routes FOR UPDATE TO authenticated USING ((SELECT auth.uid()) = user_id) WITH CHECK ((SELECT auth.uid()) = user_id);
DROP POLICY IF EXISTS "Users delete own saved_routes" ON public.saved_routes;
CREATE POLICY "Users delete own saved_routes" ON public.saved_routes FOR DELETE TO authenticated USING ((SELECT auth.uid()) = user_id);

-- Notifications, preferences, tracked_trips, push_subscriptions
DROP POLICY IF EXISTS "Users select own push_subscriptions" ON public.push_subscriptions;
CREATE POLICY "Users select own push_subscriptions" ON public.push_subscriptions FOR SELECT TO authenticated USING ((SELECT auth.uid()) = user_id);
DROP POLICY IF EXISTS "Users insert own push_subscriptions" ON public.push_subscriptions;
CREATE POLICY "Users insert own push_subscriptions" ON public.push_subscriptions FOR INSERT TO authenticated WITH CHECK ((SELECT auth.uid()) = user_id);
DROP POLICY IF EXISTS "Users update own push_subscriptions" ON public.push_subscriptions;
CREATE POLICY "Users update own push_subscriptions" ON public.push_subscriptions FOR UPDATE TO authenticated USING ((SELECT auth.uid()) = user_id) WITH CHECK ((SELECT auth.uid()) = user_id);
DROP POLICY IF EXISTS "Users delete own push_subscriptions" ON public.push_subscriptions;
CREATE POLICY "Users delete own push_subscriptions" ON public.push_subscriptions FOR DELETE TO authenticated USING ((SELECT auth.uid()) = user_id);

DROP POLICY IF EXISTS "Users select own notification_preferences" ON public.notification_preferences;
CREATE POLICY "Users select own notification_preferences" ON public.notification_preferences FOR SELECT TO authenticated USING ((SELECT auth.uid()) = user_id);
DROP POLICY IF EXISTS "Users insert own notification_preferences" ON public.notification_preferences;
CREATE POLICY "Users insert own notification_preferences" ON public.notification_preferences FOR INSERT TO authenticated WITH CHECK ((SELECT auth.uid()) = user_id);
DROP POLICY IF EXISTS "Users update own notification_preferences" ON public.notification_preferences;
CREATE POLICY "Users update own notification_preferences" ON public.notification_preferences FOR UPDATE TO authenticated USING ((SELECT auth.uid()) = user_id) WITH CHECK ((SELECT auth.uid()) = user_id);
DROP POLICY IF EXISTS "Users delete own notification_preferences" ON public.notification_preferences;
CREATE POLICY "Users delete own notification_preferences" ON public.notification_preferences FOR DELETE TO authenticated USING ((SELECT auth.uid()) = user_id);

DROP POLICY IF EXISTS "Users select own tracked_trips" ON public.tracked_trips;
CREATE POLICY "Users select own tracked_trips" ON public.tracked_trips FOR SELECT TO authenticated USING ((SELECT auth.uid()) = user_id);
DROP POLICY IF EXISTS "Users insert own tracked_trips" ON public.tracked_trips;
CREATE POLICY "Users insert own tracked_trips" ON public.tracked_trips FOR INSERT TO authenticated WITH CHECK ((SELECT auth.uid()) = user_id);
DROP POLICY IF EXISTS "Users update own tracked_trips" ON public.tracked_trips;
CREATE POLICY "Users update own tracked_trips" ON public.tracked_trips FOR UPDATE TO authenticated USING ((SELECT auth.uid()) = user_id) WITH CHECK ((SELECT auth.uid()) = user_id);
DROP POLICY IF EXISTS "Users delete own tracked_trips" ON public.tracked_trips;
CREATE POLICY "Users delete own tracked_trips" ON public.tracked_trips FOR DELETE TO authenticated USING ((SELECT auth.uid()) = user_id);

REVOKE ALL ON public.notifications FROM authenticated;
GRANT SELECT ON public.notifications TO authenticated;
GRANT UPDATE (is_read) ON public.notifications TO authenticated;

DROP POLICY IF EXISTS "Users select own notifications" ON public.notifications;
CREATE POLICY "Users select own notifications" ON public.notifications FOR SELECT TO authenticated USING ((SELECT auth.uid()) = user_id);
DROP POLICY IF EXISTS "Users mark own notifications read" ON public.notifications;
CREATE POLICY "Users mark own notifications read" ON public.notifications FOR UPDATE TO authenticated USING ((SELECT auth.uid()) = user_id) WITH CHECK ((SELECT auth.uid()) = user_id);

-- Community reports, votes, flags, disruptions, user_trust
DROP POLICY IF EXISTS "Everyone can read active community_reports" ON public.community_reports;
CREATE POLICY "Everyone can read active community_reports" ON public.community_reports FOR SELECT TO anon, authenticated USING (status = 'active' AND expires_at > now());
DROP POLICY IF EXISTS "Admins read all community_reports" ON public.community_reports;
CREATE POLICY "Admins read all community_reports" ON public.community_reports FOR SELECT TO authenticated USING (public.is_admin());
DROP POLICY IF EXISTS "Authenticated users insert own reports" ON public.community_reports;
CREATE POLICY "Authenticated users insert own reports" ON public.community_reports FOR INSERT TO authenticated WITH CHECK ((SELECT auth.uid()) = user_id);
DROP POLICY IF EXISTS "Authors update own report within 5 minutes" ON public.community_reports;
CREATE POLICY "Authors update own report within 5 minutes" ON public.community_reports FOR UPDATE TO authenticated USING ((SELECT auth.uid()) = user_id AND now() <= created_at + interval '5 minutes') WITH CHECK ((SELECT auth.uid()) = user_id AND now() <= created_at + interval '5 minutes');
DROP POLICY IF EXISTS "Admins update community_reports" ON public.community_reports;
CREATE POLICY "Admins update community_reports" ON public.community_reports FOR UPDATE TO authenticated USING (public.is_admin()) WITH CHECK (public.is_admin());
DROP POLICY IF EXISTS "Authors delete own report within 5 minutes" ON public.community_reports;
CREATE POLICY "Authors delete own report within 5 minutes" ON public.community_reports FOR DELETE TO authenticated USING ((SELECT auth.uid()) = user_id AND now() <= created_at + interval '5 minutes');

DROP POLICY IF EXISTS "Users select own report_votes" ON public.report_votes;
CREATE POLICY "Users select own report_votes" ON public.report_votes FOR SELECT TO authenticated USING ((SELECT auth.uid()) = user_id);
DROP POLICY IF EXISTS "Authenticated users vote on others reports" ON public.report_votes;
CREATE POLICY "Authenticated users vote on others reports" ON public.report_votes FOR INSERT TO authenticated WITH CHECK ((SELECT auth.uid()) = user_id AND NOT EXISTS (SELECT 1 FROM public.community_reports cr WHERE cr.id = report_votes.report_id AND cr.user_id = (SELECT auth.uid())));
DROP POLICY IF EXISTS "Users update own report_votes" ON public.report_votes;
CREATE POLICY "Users update own report_votes" ON public.report_votes FOR UPDATE TO authenticated USING ((SELECT auth.uid()) = user_id) WITH CHECK ((SELECT auth.uid()) = user_id AND NOT EXISTS (SELECT 1 FROM public.community_reports cr WHERE cr.id = report_votes.report_id AND cr.user_id = (SELECT auth.uid())));

DROP POLICY IF EXISTS "Users select own report_flags" ON public.report_flags;
CREATE POLICY "Users select own report_flags" ON public.report_flags FOR SELECT TO authenticated USING ((SELECT auth.uid()) = user_id);
DROP POLICY IF EXISTS "Admins read all report_flags" ON public.report_flags;
CREATE POLICY "Admins read all report_flags" ON public.report_flags FOR SELECT TO authenticated USING (public.is_admin());
DROP POLICY IF EXISTS "Authenticated users flag reports" ON public.report_flags;
CREATE POLICY "Authenticated users flag reports" ON public.report_flags FOR INSERT TO authenticated WITH CHECK ((SELECT auth.uid()) = user_id);

DROP POLICY IF EXISTS "Everyone can read active disruptions" ON public.disruptions;
CREATE POLICY "Everyone can read active disruptions" ON public.disruptions FOR SELECT TO anon, authenticated USING (is_active = true AND (ends_at IS NULL OR ends_at > now()));
DROP POLICY IF EXISTS "Authenticated users insert community disruptions only" ON public.disruptions;
CREATE POLICY "Authenticated users insert community disruptions only" ON public.disruptions FOR INSERT TO authenticated WITH CHECK (source = 'community' AND (created_by IS NULL OR created_by = (SELECT auth.uid())));
DROP POLICY IF EXISTS "Admins manage all disruptions" ON public.disruptions;
CREATE POLICY "Admins manage all disruptions" ON public.disruptions FOR ALL TO authenticated USING (public.is_admin()) WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "Everyone can read user_trust" ON public.user_trust;
CREATE POLICY "Everyone can read user_trust" ON public.user_trust FOR SELECT TO anon, authenticated USING (true);

-- -----------------------------------------------------------------------------
-- 8. STORAGE BUCKETS & POLICIES
-- -----------------------------------------------------------------------------

INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES
  ('avatars', 'avatars', true, 2097152, ARRAY['image/jpeg', 'image/png', 'image/webp']),
  ('report-photos', 'report-photos', false, 2097152, ARRAY['image/jpeg', 'image/png', 'image/webp'])
ON CONFLICT (id) DO UPDATE
SET public = EXCLUDED.public,
    file_size_limit = EXCLUDED.file_size_limit,
    allowed_mime_types = EXCLUDED.allowed_mime_types;

DROP POLICY IF EXISTS "Public read avatars" ON storage.objects;
CREATE POLICY "Public read avatars" ON storage.objects FOR SELECT TO anon, authenticated USING (bucket_id = 'avatars');
DROP POLICY IF EXISTS "Users upload own avatars" ON storage.objects;
CREATE POLICY "Users upload own avatars" ON storage.objects FOR INSERT TO authenticated WITH CHECK (bucket_id = 'avatars' AND (storage.foldername(name))[1] = (SELECT auth.uid())::text);
DROP POLICY IF EXISTS "Users update own avatars" ON storage.objects;
CREATE POLICY "Users update own avatars" ON storage.objects FOR UPDATE TO authenticated USING (bucket_id = 'avatars' AND (storage.foldername(name))[1] = (SELECT auth.uid())::text);
DROP POLICY IF EXISTS "Users delete own avatars" ON storage.objects;
CREATE POLICY "Users delete own avatars" ON storage.objects FOR DELETE TO authenticated USING (bucket_id = 'avatars' AND (storage.foldername(name))[1] = (SELECT auth.uid())::text);

DROP POLICY IF EXISTS "Users read own report-photos or admin" ON storage.objects;
CREATE POLICY "Users read own report-photos or admin" ON storage.objects FOR SELECT TO authenticated USING (bucket_id = 'report-photos' AND ((storage.foldername(name))[1] = (SELECT auth.uid())::text OR public.is_admin()));
DROP POLICY IF EXISTS "Users upload own report-photos" ON storage.objects;
CREATE POLICY "Users upload own report-photos" ON storage.objects FOR INSERT TO authenticated WITH CHECK (bucket_id = 'report-photos' AND (storage.foldername(name))[1] = (SELECT auth.uid())::text);
DROP POLICY IF EXISTS "Users delete own report-photos" ON storage.objects;
CREATE POLICY "Users delete own report-photos" ON storage.objects FOR DELETE TO authenticated USING (bucket_id = 'report-photos' AND (storage.foldername(name))[1] = (SELECT auth.uid())::text);

-- Phase 7: Pilot Feedback
CREATE TABLE IF NOT EXISTS public.feedback (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  eta_accuracy_rating integer NOT NULL CHECK (eta_accuracy_rating BETWEEN 1 AND 5),
  notification_usefulness_rating integer NOT NULL CHECK (notification_usefulness_rating BETWEEN 1 AND 5),
  bugs_found text CHECK (bugs_found IS NULL OR char_length(bugs_found) <= 1000),
  feature_ideas text CHECK (feature_ideas IS NULL OR char_length(feature_ideas) <= 1000),
  app_version text DEFAULT 'pilot-v1',
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_feedback_created_at
  ON public.feedback (created_at DESC);

ALTER TABLE public.feedback ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users and guests can submit feedback" ON public.feedback;
CREATE POLICY "Users and guests can submit feedback"
  ON public.feedback FOR INSERT TO anon, authenticated
  WITH CHECK (user_id IS NULL OR (SELECT auth.uid()) = user_id);

DROP POLICY IF EXISTS "Users read own feedback or admin" ON public.feedback;
CREATE POLICY "Users read own feedback or admin"
  ON public.feedback FOR SELECT TO authenticated
  USING ((SELECT auth.uid()) = user_id OR public.is_admin());

-- -----------------------------------------------------------------------------
-- 9. NEXT STEP: Run `supabase/seed.sql` to populate all 49 stops & 10 routes.
-- -----------------------------------------------------------------------------
