-- =============================================================================
-- SOCOTRA MARKET - Migration 013
-- Google OAuth Profile Sync + Real Email Updates Preference & Welcome Dispatch
-- Idempotent & safe to re-run
-- =============================================================================

ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS email_updates_enabled BOOLEAN NOT NULL DEFAULT TRUE;

-- Upgrade handle_new_user() to cleanly support Google OAuth (name, picture)
-- as well as Email registration, and dispatch welcome notification/email
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_name TEXT;
  v_avatar TEXT;
  v_email_updates BOOLEAN;
BEGIN
  v_name := COALESCE(
    NULLIF(TRIM(NEW.raw_user_meta_data->>'full_name'), ''),
    NULLIF(TRIM(NEW.raw_user_meta_data->>'name'), ''),
    split_part(COALESCE(NEW.email, 'user'), '@', 1)
  );

  v_avatar := COALESCE(
    NULLIF(TRIM(NEW.raw_user_meta_data->>'avatar_url'), ''),
    NULLIF(TRIM(NEW.raw_user_meta_data->>'picture'), '')
  );

  v_email_updates := COALESCE(
    (NEW.raw_user_meta_data->>'email_updates_enabled')::BOOLEAN,
    TRUE
  );

  INSERT INTO public.profiles (
    id,
    full_name,
    email,
    phone,
    whatsapp,
    avatar_url,
    email_updates_enabled
  )
  VALUES (
    NEW.id,
    v_name,
    NEW.email,
    NULLIF(TRIM(NEW.raw_user_meta_data->>'phone'), ''),
    COALESCE(
      NULLIF(TRIM(NEW.raw_user_meta_data->>'whatsapp'), ''),
      NULLIF(TRIM(NEW.raw_user_meta_data->>'phone'), '')
    ),
    v_avatar,
    v_email_updates
  )
  ON CONFLICT (id) DO UPDATE
  SET
    email = COALESCE(EXCLUDED.email, public.profiles.email),
    avatar_url = COALESCE(public.profiles.avatar_url, EXCLUDED.avatar_url),
    full_name = COALESCE(NULLIF(public.profiles.full_name, ''), EXCLUDED.full_name);

  -- Queue welcome confirmation notification & email if helper exists
  BEGIN
    PERFORM public.dispatch_user_notification(
      NEW.id,
      'platform_update',
      'مرحباً بك في سوق سقطرى | Socotra Market',
      'تم تفعيل حسابك بنجاح في منصة سوق سقطرى. ستصلك الآن أحدث تحديثات المنصة وإشعارات الطلبات والإعلانات مباشرة على بريدك الإلكتروني.',
      '/dashboard'
    );
  EXCEPTION WHEN OTHERS THEN
    -- Never block auth signup if notification helper is unavailable
    NULL;
  END;

  RETURN NEW;
END;
$$;
