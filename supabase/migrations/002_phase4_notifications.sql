-- =============================================================================
-- Migration 002: Phase 4 Smart Notification System Schema
-- =============================================================================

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

CREATE INDEX IF NOT EXISTS idx_tracked_trips_user
  ON public.tracked_trips (user_id);

CREATE INDEX IF NOT EXISTS idx_tracked_trips_bus
  ON public.tracked_trips (bus_id);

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

DO $$
BEGIN
  ALTER PUBLICATION supabase_realtime ADD TABLE public.notifications;
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

ALTER TABLE public.push_subscriptions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notification_preferences ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.tracked_trips ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notification_log ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users select own push_subscriptions" ON public.push_subscriptions;
CREATE POLICY "Users select own push_subscriptions"
  ON public.push_subscriptions FOR SELECT
  TO authenticated
  USING ((SELECT auth.uid()) = user_id);

DROP POLICY IF EXISTS "Users insert own push_subscriptions" ON public.push_subscriptions;
CREATE POLICY "Users insert own push_subscriptions"
  ON public.push_subscriptions FOR INSERT
  TO authenticated
  WITH CHECK ((SELECT auth.uid()) = user_id);

DROP POLICY IF EXISTS "Users update own push_subscriptions" ON public.push_subscriptions;
CREATE POLICY "Users update own push_subscriptions"
  ON public.push_subscriptions FOR UPDATE
  TO authenticated
  USING ((SELECT auth.uid()) = user_id)
  WITH CHECK ((SELECT auth.uid()) = user_id);

DROP POLICY IF EXISTS "Users delete own push_subscriptions" ON public.push_subscriptions;
CREATE POLICY "Users delete own push_subscriptions"
  ON public.push_subscriptions FOR DELETE
  TO authenticated
  USING ((SELECT auth.uid()) = user_id);

DROP POLICY IF EXISTS "Users select own notification_preferences" ON public.notification_preferences;
CREATE POLICY "Users select own notification_preferences"
  ON public.notification_preferences FOR SELECT
  TO authenticated
  USING ((SELECT auth.uid()) = user_id);

DROP POLICY IF EXISTS "Users insert own notification_preferences" ON public.notification_preferences;
CREATE POLICY "Users insert own notification_preferences"
  ON public.notification_preferences FOR INSERT
  TO authenticated
  WITH CHECK ((SELECT auth.uid()) = user_id);

DROP POLICY IF EXISTS "Users update own notification_preferences" ON public.notification_preferences;
CREATE POLICY "Users update own notification_preferences"
  ON public.notification_preferences FOR UPDATE
  TO authenticated
  USING ((SELECT auth.uid()) = user_id)
  WITH CHECK ((SELECT auth.uid()) = user_id);

DROP POLICY IF EXISTS "Users delete own notification_preferences" ON public.notification_preferences;
CREATE POLICY "Users delete own notification_preferences"
  ON public.notification_preferences FOR DELETE
  TO authenticated
  USING ((SELECT auth.uid()) = user_id);

DROP POLICY IF EXISTS "Users select own tracked_trips" ON public.tracked_trips;
CREATE POLICY "Users select own tracked_trips"
  ON public.tracked_trips FOR SELECT
  TO authenticated
  USING ((SELECT auth.uid()) = user_id);

DROP POLICY IF EXISTS "Users insert own tracked_trips" ON public.tracked_trips;
CREATE POLICY "Users insert own tracked_trips"
  ON public.tracked_trips FOR INSERT
  TO authenticated
  WITH CHECK ((SELECT auth.uid()) = user_id);

DROP POLICY IF EXISTS "Users update own tracked_trips" ON public.tracked_trips;
CREATE POLICY "Users update own tracked_trips"
  ON public.tracked_trips FOR UPDATE
  TO authenticated
  USING ((SELECT auth.uid()) = user_id)
  WITH CHECK ((SELECT auth.uid()) = user_id);

DROP POLICY IF EXISTS "Users delete own tracked_trips" ON public.tracked_trips;
CREATE POLICY "Users delete own tracked_trips"
  ON public.tracked_trips FOR DELETE
  TO authenticated
  USING ((SELECT auth.uid()) = user_id);

REVOKE ALL ON public.notifications FROM authenticated;
GRANT SELECT ON public.notifications TO authenticated;
GRANT UPDATE (is_read) ON public.notifications TO authenticated;

DROP POLICY IF EXISTS "Users select own notifications" ON public.notifications;
CREATE POLICY "Users select own notifications"
  ON public.notifications FOR SELECT
  TO authenticated
  USING ((SELECT auth.uid()) = user_id);

DROP POLICY IF EXISTS "Users mark own notifications read" ON public.notifications;
CREATE POLICY "Users mark own notifications read"
  ON public.notifications FOR UPDATE
  TO authenticated
  USING ((SELECT auth.uid()) = user_id)
  WITH CHECK ((SELECT auth.uid()) = user_id);
