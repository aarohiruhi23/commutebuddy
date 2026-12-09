-- =============================================================================
-- CommuteBuddy Phase 7 Migration: Pilot Feedback & Health Monitoring
-- =============================================================================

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
