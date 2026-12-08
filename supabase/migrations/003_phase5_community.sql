-- =============================================================================
-- Migration 003: Phase 5 Community Reports, Votes, Flags & Disruptions
-- =============================================================================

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

CREATE INDEX IF NOT EXISTS idx_community_reports_bus
  ON public.community_reports (bus_id);

CREATE INDEX IF NOT EXISTS idx_community_reports_stop
  ON public.community_reports (stop_id);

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

CREATE INDEX IF NOT EXISTS idx_report_flags_report
  ON public.report_flags (report_id);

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

DO $$
BEGIN
  ALTER PUBLICATION supabase_realtime ADD TABLE public.community_reports;
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

DO $$
BEGIN
  ALTER PUBLICATION supabase_realtime ADD TABLE public.disruptions;
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

ALTER TABLE public.community_reports ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.report_votes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.report_flags ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.disruptions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_trust ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Everyone can read active community_reports" ON public.community_reports;
CREATE POLICY "Everyone can read active community_reports"
  ON public.community_reports FOR SELECT
  TO anon, authenticated
  USING (status = 'active' AND expires_at > now());

DROP POLICY IF EXISTS "Authenticated users insert own reports" ON public.community_reports;
CREATE POLICY "Authenticated users insert own reports"
  ON public.community_reports FOR INSERT
  TO authenticated
  WITH CHECK ((SELECT auth.uid()) = user_id);

DROP POLICY IF EXISTS "Authors update own report within 5 minutes" ON public.community_reports;
CREATE POLICY "Authors update own report within 5 minutes"
  ON public.community_reports FOR UPDATE
  TO authenticated
  USING ((SELECT auth.uid()) = user_id AND now() <= created_at + interval '5 minutes')
  WITH CHECK ((SELECT auth.uid()) = user_id AND now() <= created_at + interval '5 minutes');

DROP POLICY IF EXISTS "Authors delete own report within 5 minutes" ON public.community_reports;
CREATE POLICY "Authors delete own report within 5 minutes"
  ON public.community_reports FOR DELETE
  TO authenticated
  USING ((SELECT auth.uid()) = user_id AND now() <= created_at + interval '5 minutes');

DROP POLICY IF EXISTS "Users select own report_votes" ON public.report_votes;
CREATE POLICY "Users select own report_votes"
  ON public.report_votes FOR SELECT
  TO authenticated
  USING ((SELECT auth.uid()) = user_id);

DROP POLICY IF EXISTS "Authenticated users vote on others reports" ON public.report_votes;
CREATE POLICY "Authenticated users vote on others reports"
  ON public.report_votes FOR INSERT
  TO authenticated
  WITH CHECK (
    (SELECT auth.uid()) = user_id
    AND NOT EXISTS (
      SELECT 1 FROM public.community_reports cr
      WHERE cr.id = report_votes.report_id
        AND cr.user_id = (SELECT auth.uid())
    )
  );

DROP POLICY IF EXISTS "Users update own report_votes" ON public.report_votes;
CREATE POLICY "Users update own report_votes"
  ON public.report_votes FOR UPDATE
  TO authenticated
  USING ((SELECT auth.uid()) = user_id)
  WITH CHECK (
    (SELECT auth.uid()) = user_id
    AND NOT EXISTS (
      SELECT 1 FROM public.community_reports cr
      WHERE cr.id = report_votes.report_id
        AND cr.user_id = (SELECT auth.uid())
    )
  );

DROP POLICY IF EXISTS "Users select own report_flags" ON public.report_flags;
CREATE POLICY "Users select own report_flags"
  ON public.report_flags FOR SELECT
  TO authenticated
  USING ((SELECT auth.uid()) = user_id);

DROP POLICY IF EXISTS "Authenticated users flag reports" ON public.report_flags;
CREATE POLICY "Authenticated users flag reports"
  ON public.report_flags FOR INSERT
  TO authenticated
  WITH CHECK ((SELECT auth.uid()) = user_id);

DROP POLICY IF EXISTS "Everyone can read active disruptions" ON public.disruptions;
CREATE POLICY "Everyone can read active disruptions"
  ON public.disruptions FOR SELECT
  TO anon, authenticated
  USING (is_active = true AND (ends_at IS NULL OR ends_at > now()));

DROP POLICY IF EXISTS "Authenticated users insert community disruptions only" ON public.disruptions;
CREATE POLICY "Authenticated users insert community disruptions only"
  ON public.disruptions FOR INSERT
  TO authenticated
  WITH CHECK (source = 'community');

DROP POLICY IF EXISTS "Everyone can read user_trust" ON public.user_trust;
CREATE POLICY "Everyone can read user_trust"
  ON public.user_trust FOR SELECT
  TO anon, authenticated
  USING (true);
