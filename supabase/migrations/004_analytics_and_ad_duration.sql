-- =============================================================================
-- Socotra Market (سوق سقطرى) - Visitor Analytics, Engagement & Ad Display Duration
-- Safe, additive migration preserving all existing tables and data.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- 1. Listing Display Duration & Expiration (مدة ظهور الإعلان)
-- -----------------------------------------------------------------------------
ALTER TABLE public.listings
  ADD COLUMN IF NOT EXISTS display_duration_days INTEGER
    CHECK (display_duration_days IS NULL OR (display_duration_days >= 1 AND display_duration_days <= 3650));

ALTER TABLE public.listings
  ADD COLUMN IF NOT EXISTS expires_at TIMESTAMPTZ;

CREATE INDEX IF NOT EXISTS idx_listings_status_expires
  ON public.listings(status, expires_at);

-- Protect expires_at & display_duration_days so only Platform Manager/Moderator can set them
CREATE OR REPLACE FUNCTION public.enforce_listing_security()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NOT public.is_moderator_or_admin() THEN
    IF TG_OP = 'INSERT' THEN
      NEW.status := 'pending';
      NEW.is_featured := FALSE;
      NEW.featured_until := NULL;
      NEW.rejection_reason := NULL;
      NEW.approved_by := NULL;
      NEW.approved_at := NULL;
      NEW.display_duration_days := NULL;
      NEW.expires_at := NULL;
      NEW.views_count := 0;
    ELSIF TG_OP = 'UPDATE' THEN
      NEW.user_id := OLD.user_id;
      NEW.is_featured := OLD.is_featured;
      NEW.featured_until := OLD.featured_until;
      NEW.approved_by := OLD.approved_by;
      NEW.approved_at := OLD.approved_at;
      NEW.display_duration_days := OLD.display_duration_days;
      NEW.expires_at := OLD.expires_at;
      NEW.views_count := OLD.views_count;

      IF NEW.status IN ('sold', 'archived') AND OLD.status = 'approved' THEN
        NEW.rejection_reason := OLD.rejection_reason;
      ELSE
        NEW.status := 'pending';
        NEW.rejection_reason := NULL;
      END IF;
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

-- Update public SELECT policy so expired ads automatically hide from visitors
DROP POLICY IF EXISTS "Guests see approved listings; owners & admins see own/all" ON public.listings;
DROP POLICY IF EXISTS "Guests see approved listings; owners & mods see own/all" ON public.listings;
DROP POLICY IF EXISTS "Guests see active approved listings; owners & mods see own/all" ON public.listings;
CREATE POLICY "Guests see active approved listings; owners & mods see own/all"
  ON public.listings FOR SELECT
  USING (
    (status = 'approved' AND (expires_at IS NULL OR expires_at > NOW()))
    OR auth.uid() = user_id
    OR public.is_moderator_or_admin()
    OR (store_id IS NOT NULL AND public.can_manage_store(store_id))
  );

-- Update record_listing_view to only count active approved listings
CREATE OR REPLACE FUNCTION public.record_listing_view(
  p_listing_id UUID,
  p_session_hash TEXT DEFAULT NULL
)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_recent_exists BOOLEAN;
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM public.listings
    WHERE id = p_listing_id
      AND status = 'approved'
      AND (expires_at IS NULL OR expires_at > NOW())
  ) THEN
    RETURN;
  END IF;

  IF p_session_hash IS NOT NULL THEN
    SELECT EXISTS (
      SELECT 1
      FROM public.listing_views
      WHERE listing_id = p_listing_id
        AND session_hash = p_session_hash
        AND created_at > NOW() - INTERVAL '30 minutes'
    ) INTO v_recent_exists;

    IF v_recent_exists THEN
      RETURN;
    END IF;
  END IF;

  INSERT INTO public.listing_views (listing_id, viewer_id, session_hash)
  VALUES (p_listing_id, auth.uid(), p_session_hash);

  UPDATE public.listings
  SET views_count = views_count + 1
  WHERE id = p_listing_id;
END;
$$;

-- -----------------------------------------------------------------------------
-- 2. Platform Site Visits (حساب عدد الزوار والزيارات للمنصة)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.site_visits (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  visitor_hash TEXT NOT NULL,
  user_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  page_path TEXT NOT NULL,
  section_type TEXT,
  device_type TEXT NOT NULL DEFAULT 'desktop' CHECK (device_type IN ('mobile', 'tablet', 'desktop')),
  referrer TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_site_visits_created ON public.site_visits(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_site_visits_visitor ON public.site_visits(visitor_hash, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_site_visits_section ON public.site_visits(section_type, created_at DESC);

-- -----------------------------------------------------------------------------
-- 3. Visitor Engagement Events (الأشياء التي تجذب الزوار في المنصة)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.visitor_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  visitor_hash TEXT NOT NULL,
  user_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  event_type TEXT NOT NULL CHECK (
    event_type IN (
      'section_visit',
      'search',
      'listing_view',
      'store_view',
      'whatsapp_click',
      'phone_click',
      'favorite_add'
    )
  ),
  section_type TEXT,
  target_id UUID,
  target_label TEXT,
  search_query TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_visitor_events_type_created ON public.visitor_events(event_type, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_visitor_events_section ON public.visitor_events(section_type, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_visitor_events_search ON public.visitor_events(search_query) WHERE search_query IS NOT NULL;

-- -----------------------------------------------------------------------------
-- 4. RLS & Safe Tracking RPCs
-- -----------------------------------------------------------------------------
ALTER TABLE public.site_visits ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.visitor_events ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Only moderators and admins read site visits" ON public.site_visits;
CREATE POLICY "Only moderators and admins read site visits"
  ON public.site_visits FOR SELECT
  USING (public.is_moderator_or_admin());

DROP POLICY IF EXISTS "Only moderators and admins read visitor events" ON public.visitor_events;
CREATE POLICY "Only moderators and admins read visitor events"
  ON public.visitor_events FOR SELECT
  USING (public.is_moderator_or_admin());

-- RPC: Record a site visit (deduplicates same visitor + page within 15 minutes)
CREATE OR REPLACE FUNCTION public.record_site_visit(
  p_visitor_hash TEXT,
  p_page_path TEXT,
  p_section_type TEXT DEFAULT NULL,
  p_device_type TEXT DEFAULT 'desktop',
  p_referrer TEXT DEFAULT NULL
)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_recent BOOLEAN;
  v_clean_device TEXT;
BEGIN
  IF p_visitor_hash IS NULL OR char_length(trim(p_visitor_hash)) < 4 THEN
    RETURN;
  END IF;

  v_clean_device := CASE
    WHEN p_device_type IN ('mobile', 'tablet', 'desktop') THEN p_device_type
    ELSE 'desktop'
  END;

  SELECT EXISTS (
    SELECT 1
    FROM public.site_visits
    WHERE visitor_hash = p_visitor_hash
      AND page_path = left(coalesce(p_page_path, '/'), 200)
      AND created_at > NOW() - INTERVAL '15 minutes'
  ) INTO v_recent;

  IF v_recent THEN
    RETURN;
  END IF;

  INSERT INTO public.site_visits (visitor_hash, user_id, page_path, section_type, device_type, referrer)
  VALUES (
    left(p_visitor_hash, 80),
    auth.uid(),
    left(coalesce(p_page_path, '/'), 200),
    p_section_type,
    v_clean_device,
    left(p_referrer, 200)
  );
END;
$$;

GRANT EXECUTE ON FUNCTION public.record_site_visit(TEXT, TEXT, TEXT, TEXT, TEXT) TO anon, authenticated;

-- RPC: Record a visitor engagement / attraction event
CREATE OR REPLACE FUNCTION public.record_visitor_event(
  p_visitor_hash TEXT,
  p_event_type TEXT,
  p_section_type TEXT DEFAULT NULL,
  p_target_id UUID DEFAULT NULL,
  p_target_label TEXT DEFAULT NULL,
  p_search_query TEXT DEFAULT NULL
)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF p_visitor_hash IS NULL OR char_length(trim(p_visitor_hash)) < 4 THEN
    RETURN;
  END IF;

  IF p_event_type NOT IN (
    'section_visit',
    'search',
    'listing_view',
    'store_view',
    'whatsapp_click',
    'phone_click',
    'favorite_add'
  ) THEN
    RETURN;
  END IF;

  INSERT INTO public.visitor_events (
    visitor_hash,
    user_id,
    event_type,
    section_type,
    target_id,
    target_label,
    search_query
  )
  VALUES (
    left(p_visitor_hash, 80),
    auth.uid(),
    p_event_type,
    p_section_type,
    p_target_id,
    left(p_target_label, 160),
    NULLIF(left(trim(coalesce(p_search_query, '')), 120), '')
  );
END;
$$;

GRANT EXECUTE ON FUNCTION public.record_visitor_event(TEXT, TEXT, TEXT, UUID, TEXT, TEXT) TO anon, authenticated;

-- Add default listing display duration into platform_settings
INSERT INTO public.platform_settings (key, value, description)
VALUES (
  'listing_duration_policy',
  '{"default_days": 30, "presets": [7, 15, 30, 60, 90]}'::jsonb,
  'المدة الافتراضية لظهور الإعلانات المعتمدة على المنصة'
)
ON CONFLICT (key) DO NOTHING;
