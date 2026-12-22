-- ============================================================================
-- SOCOTRA MARKET – MIGRATION 018
-- 1. Official Mobile App Downloads Tracking (Android APK / Play / iOS / PWA)
-- 2. Real PostgreSQL Database & Supabase Storage Quota Telemetry RPC for Admin
-- 3. Admin-Configurable App Release Links (platform_settings.mobile_app_releases)
-- Idempotent & safe to run repeatedly
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.app_downloads (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  platform TEXT NOT NULL CHECK (
    platform IN ('android_apk', 'android_play', 'ios_appstore', 'ios_pwa', 'pwa_install')
  ),
  app_version TEXT NOT NULL DEFAULT '1.0.0',
  visitor_hash TEXT,
  user_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  device_os TEXT,
  user_agent TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_app_downloads_created
  ON public.app_downloads(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_app_downloads_platform
  ON public.app_downloads(platform, created_at DESC);

ALTER TABLE public.app_downloads ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Admins view app download logs" ON public.app_downloads;
CREATE POLICY "Admins view app download logs"
  ON public.app_downloads FOR SELECT
  USING (public.is_moderator_or_admin());

DROP POLICY IF EXISTS "No direct public insert on app_downloads" ON public.app_downloads;
CREATE POLICY "No direct public insert on app_downloads"
  ON public.app_downloads FOR INSERT
  WITH CHECK (public.is_moderator_or_admin());

-- Public-safe RPC to record an app download cleanly
CREATE OR REPLACE FUNCTION public.record_app_download(
  p_platform TEXT,
  p_app_version TEXT DEFAULT '1.0.0',
  p_visitor_hash TEXT DEFAULT NULL,
  p_device_os TEXT DEFAULT NULL,
  p_user_agent TEXT DEFAULT NULL
)
RETURNS BIGINT
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_total BIGINT;
BEGIN
  IF p_platform NOT IN ('android_apk', 'android_play', 'ios_appstore', 'ios_pwa', 'pwa_install') THEN
    RAISE EXCEPTION 'Invalid platform';
  END IF;

  INSERT INTO public.app_downloads (
    platform, app_version, visitor_hash, user_id, device_os, user_agent
  )
  VALUES (
    p_platform,
    COALESCE(NULLIF(btrim(p_app_version), ''), '1.0.0'),
    left(COALESCE(p_visitor_hash, ''), 80),
    auth.uid(),
    left(COALESCE(p_device_os, ''), 40),
    left(COALESCE(p_user_agent, ''), 240)
  );

  SELECT COUNT(*) INTO v_total FROM public.app_downloads;
  RETURN v_total;
END;
$$;

-- Public-safe total downloads counter (returns ONLY integer count, zero private data)
CREATE OR REPLACE FUNCTION public.get_public_app_downloads_count()
RETURNS BIGINT
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT COUNT(*) FROM public.app_downloads;
$$;

-- Admin-only REAL PostgreSQL Database & Storage Usage + App Downloads Analytics RPC
CREATE OR REPLACE FUNCTION public.admin_get_database_storage_stats()
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, storage, pg_catalog
AS $$
DECLARE
  v_db_bytes BIGINT := 0;
  v_storage_bytes BIGINT := 0;
  v_storage_files BIGINT := 0;
  v_tables JSONB := '[]'::jsonb;
  v_downloads_total BIGINT := 0;
  v_downloads_today BIGINT := 0;
  v_downloads_7d BIGINT := 0;
  v_downloads_android BIGINT := 0;
  v_downloads_ios BIGINT := 0;
  v_downloads_pwa BIGINT := 0;
  v_daily_downloads JSONB := '[]'::jsonb;
BEGIN
  IF NOT public.is_moderator_or_admin() THEN
    RAISE EXCEPTION 'Unauthorized';
  END IF;

  -- 1) Real PostgreSQL database size in bytes
  SELECT pg_database_size(current_database()) INTO v_db_bytes;

  -- 2) Top 12 largest public tables with exact size & row counts
  SELECT COALESCE(jsonb_agg(t_row), '[]'::jsonb)
  INTO v_tables
  FROM (
    SELECT jsonb_build_object(
      'table_name', relname,
      'total_bytes', pg_total_relation_size(relid),
      'row_estimate', GREATEST(0, n_live_tup)
    ) AS t_row
    FROM pg_stat_user_tables
    WHERE schemaname = 'public'
    ORDER BY pg_total_relation_size(relid) DESC
    LIMIT 12
  ) sub;

  -- 3) Real Supabase Storage bucket total size & files count
  BEGIN
    SELECT
      COALESCE(SUM(COALESCE((metadata->>'size')::BIGINT, 0)), 0),
      COUNT(*)
    INTO v_storage_bytes, v_storage_files
    FROM storage.objects;
  EXCEPTION WHEN OTHERS THEN
    v_storage_bytes := 0;
    v_storage_files := 0;
  END;

  -- 4) Real App Downloads Telemetry
  SELECT
    COUNT(*),
    COUNT(*) FILTER (WHERE created_at >= date_trunc('day', now())),
    COUNT(*) FILTER (WHERE created_at >= now() - interval '7 days'),
    COUNT(*) FILTER (WHERE platform IN ('android_apk', 'android_play')),
    COUNT(*) FILTER (WHERE platform IN ('ios_appstore', 'ios_pwa')),
    COUNT(*) FILTER (WHERE platform = 'pwa_install')
  INTO
    v_downloads_total,
    v_downloads_today,
    v_downloads_7d,
    v_downloads_android,
    v_downloads_ios,
    v_downloads_pwa
  FROM public.app_downloads;

  SELECT COALESCE(jsonb_agg(d_row ORDER BY d_date ASC), '[]'::jsonb)
  INTO v_daily_downloads
  FROM (
    SELECT
      gs::date AS d_date,
      jsonb_build_object(
        'date', to_char(gs::date, 'MM-DD'),
        'android', COUNT(ad.id) FILTER (WHERE ad.platform IN ('android_apk', 'android_play')),
        'ios', COUNT(ad.id) FILTER (WHERE ad.platform IN ('ios_appstore', 'ios_pwa')),
        'total', COUNT(ad.id)
      ) AS d_row
    FROM generate_series(current_date - interval '13 days', current_date, interval '1 day') gs
    LEFT JOIN public.app_downloads ad
      ON ad.created_at >= gs::date
      AND ad.created_at < (gs::date + interval '1 day')
    GROUP BY gs::date
  ) daily_sub;

  RETURN jsonb_build_object(
    'db_bytes', v_db_bytes,
    'storage_bytes', v_storage_bytes,
    'storage_files', v_storage_files,
    'tables', v_tables,
    'downloads', jsonb_build_object(
      'total', v_downloads_total,
      'today', v_downloads_today,
      'last_7d', v_downloads_7d,
      'android', v_downloads_android,
      'ios', v_downloads_ios,
      'pwa', v_downloads_pwa,
      'daily', v_daily_downloads
    )
  );
END;
$$;

-- Seed default mobile app releases config in platform_settings
INSERT INTO public.platform_settings (key, value, description)
VALUES (
  'mobile_app_releases',
  '{
    "app_version": "1.0.0",
    "apk_size_mb": "13.4",
    "android_apk_url": "https://github.com/aljsfawy/socotramarkt/releases/latest/download/socotra-market.apk",
    "android_play_url": "",
    "ios_appstore_url": "",
    "release_notes": "الإصدار الرسمي الأول من تطبيق سوق سقطرى للأندرويد والآيفون – تصفح سريع، خريطة سقطرى المباشرة، ستوريات المتاجر، وأسعار الصرف والذهب لحظياً.",
    "hosting_plan": "free"
  }'::jsonb,
  'روابط تحميل تطبيق سوق سقطرى الرسمي (Android APK / Google Play / iOS App Store) وإعداد خطة الاستضافة'
)
ON CONFLICT (key) DO NOTHING;
