-- =============================================================================
-- Migration 006: Auth Upgrades (Stage 1 — Profile Sync, Provider Metadata,
-- Phone/Email Verification Tracking, and Safe Existing-User Backfill)
-- =============================================================================
-- Safe & idempotent: compatible with migrations 001–005.
-- Preserves existing `profiles.role`, `trg_prevent_profile_role_escalation`,
-- and all existing RLS policies without duplicating triggers or policies.
-- =============================================================================

-- 1. ADD AUTH PROFILE COLUMNS SAFELY ------------------------------------------

ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS email text,
  ADD COLUMN IF NOT EXISTS phone text,
  ADD COLUMN IF NOT EXISTS auth_provider text NOT NULL DEFAULT 'email',
  ADD COLUMN IF NOT EXISTS email_verified_at timestamptz,
  ADD COLUMN IF NOT EXISTS phone_verified_at timestamptz;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'profiles_email_len_check'
  ) THEN
    ALTER TABLE public.profiles
      ADD CONSTRAINT profiles_email_len_check
      CHECK (email IS NULL OR char_length(email) <= 255);
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'profiles_phone_len_check'
  ) THEN
    ALTER TABLE public.profiles
      ADD CONSTRAINT profiles_phone_len_check
      CHECK (phone IS NULL OR char_length(phone) <= 32);
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'profiles_auth_provider_len_check'
  ) THEN
    ALTER TABLE public.profiles
      ADD CONSTRAINT profiles_auth_provider_len_check
      CHECK (char_length(auth_provider) <= 40);
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS idx_profiles_email
  ON public.profiles (email)
  WHERE email IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_profiles_phone
  ON public.profiles (phone)
  WHERE phone IS NOT NULL;

-- 2. UPDATE SIGNUP TRIGGER FUNCTION (HANDLE GOOGLE, EMAIL & PHONE SIGNUPS) -----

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

-- 3. SYNC AUTH.USERS UPDATES -> PROFILES (VERIFICATION, PHONE, OAUTH METADATA) -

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

-- 4. SAFE ONE-TIME BACKFILL FOR EXISTING AUTH.USERS ----------------------------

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
SELECT
  u.id,
  left(
    COALESCE(
      NULLIF(trim(u.raw_user_meta_data ->> 'full_name'), ''),
      NULLIF(trim(u.raw_user_meta_data ->> 'name'), ''),
      NULLIF(split_part(COALESCE(u.email, ''), '@', 1), ''),
      'Commuter'
    ),
    100
  ) AS full_name,
  NULLIF(
    left(
      trim(
        COALESCE(
          u.raw_user_meta_data ->> 'avatar_url',
          u.raw_user_meta_data ->> 'picture',
          ''
        )
      ),
      500
    ),
    ''
  ) AS avatar_url,
  NULLIF(left(trim(COALESCE(u.email, '')), 255), '') AS email,
  NULLIF(left(trim(COALESCE(u.phone, '')), 32), '') AS phone,
  COALESCE(
    NULLIF(left(trim(u.raw_app_meta_data ->> 'provider'), 40), ''),
    CASE WHEN u.phone IS NOT NULL AND u.email IS NULL THEN 'phone' ELSE 'email' END
  ) AS auth_provider,
  u.email_confirmed_at,
  u.phone_confirmed_at,
  'commuter'
FROM auth.users u
ON CONFLICT (id) DO UPDATE
SET
  avatar_url = COALESCE(public.profiles.avatar_url, EXCLUDED.avatar_url),
  email = COALESCE(EXCLUDED.email, public.profiles.email),
  phone = COALESCE(EXCLUDED.phone, public.profiles.phone),
  auth_provider = COALESCE(EXCLUDED.auth_provider, public.profiles.auth_provider),
  email_verified_at = COALESCE(EXCLUDED.email_verified_at, public.profiles.email_verified_at),
  phone_verified_at = COALESCE(EXCLUDED.phone_verified_at, public.profiles.phone_verified_at);

INSERT INTO public.notification_preferences (user_id)
SELECT u.id FROM auth.users u
ON CONFLICT (user_id) DO NOTHING;

INSERT INTO public.user_trust (user_id)
SELECT u.id FROM auth.users u
ON CONFLICT (user_id) DO NOTHING;

-- Verify RLS remains enabled on public.profiles (never expose private email/phone
-- through public.public_profiles, which only projects id, full_name, avatar_url, trust).
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
