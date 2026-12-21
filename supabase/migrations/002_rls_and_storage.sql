-- =============================================================================
-- Socotra Market (سوق سقطرى) - Security Triggers, RPCs, RLS & Storage Policies
-- =============================================================================

-- -----------------------------------------------------------------------------
-- Helper: Check if current user is an active admin
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.profiles
    WHERE id = auth.uid()
      AND role = 'admin'
      AND is_banned = FALSE
  );
$$;

-- -----------------------------------------------------------------------------
-- Security Trigger: Prevent non-admins from self-approving or self-featuring
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.enforce_listing_security()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NOT public.is_admin() THEN
    IF TG_OP = 'INSERT' THEN
      NEW.status := 'pending';
      NEW.is_featured := FALSE;
      NEW.featured_until := NULL;
      NEW.rejection_reason := NULL;
      NEW.approved_by := NULL;
      NEW.approved_at := NULL;
      NEW.views_count := 0;
    ELSIF TG_OP = 'UPDATE' THEN
      -- Prevent tampering with immutable/admin-only fields
      NEW.user_id := OLD.user_id;
      NEW.is_featured := OLD.is_featured;
      NEW.featured_until := OLD.featured_until;
      NEW.approved_by := OLD.approved_by;
      NEW.approved_at := OLD.approved_at;
      NEW.views_count := OLD.views_count;

      -- Allow owner to mark an approved listing as sold/archived, otherwise re-queue for review
      IF NEW.status IN ('sold', 'archived') AND OLD.status = 'approved' THEN
        NEW.rejection_reason := OLD.rejection_reason;
      ELSE
        -- User can never self-approve; any content edits require re-approval
        NEW.status := 'pending';
        NEW.rejection_reason := NULL;
      END IF;
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_enforce_listing_security ON public.listings;
CREATE TRIGGER trg_enforce_listing_security
  BEFORE INSERT OR UPDATE ON public.listings
  FOR EACH ROW EXECUTE FUNCTION public.enforce_listing_security();

-- -----------------------------------------------------------------------------
-- Security Trigger: Prevent non-admins from escalating profile privileges
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.enforce_profile_security()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NOT public.is_admin() THEN
    NEW.role := OLD.role;
    NEW.is_banned := OLD.is_banned;
    NEW.is_verified := OLD.is_verified;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_enforce_profile_security ON public.profiles;
CREATE TRIGGER trg_enforce_profile_security
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.enforce_profile_security();

-- -----------------------------------------------------------------------------
-- Safe RPC: Increment Listing Views (works for guests and logged-in users)
-- -----------------------------------------------------------------------------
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
  -- Only count views for approved listings
  IF NOT EXISTS (
    SELECT 1 FROM public.listings WHERE id = p_listing_id AND status = 'approved'
  ) THEN
    RETURN;
  END IF;

  -- Deduplicate within 30 minutes per session_hash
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

GRANT EXECUTE ON FUNCTION public.record_listing_view(UUID, TEXT) TO anon, authenticated;

-- =============================================================================
-- Enable Row Level Security (RLS) on All Tables
-- =============================================================================
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.regions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.listings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.listing_images ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.property_details ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.favorites ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.reports ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.listing_views ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.inquiries ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.featured_requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.admin_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.platform_settings ENABLE ROW LEVEL SECURITY;

-- -----------------------------------------------------------------------------
-- 1. Profiles Policies
-- -----------------------------------------------------------------------------
DROP POLICY IF EXISTS "Public can view seller basic profiles" ON public.profiles;
CREATE POLICY "Public can view seller basic profiles"
  ON public.profiles FOR SELECT
  USING (TRUE);

DROP POLICY IF EXISTS "Users can insert own profile" ON public.profiles;
CREATE POLICY "Users can insert own profile"
  ON public.profiles FOR INSERT
  WITH CHECK (auth.uid() = id);

DROP POLICY IF EXISTS "Users can update own profile or admin" ON public.profiles;
CREATE POLICY "Users can update own profile or admin"
  ON public.profiles FOR UPDATE
  USING (auth.uid() = id OR public.is_admin())
  WITH CHECK (auth.uid() = id OR public.is_admin());

-- -----------------------------------------------------------------------------
-- 2. Categories & Regions Policies
-- -----------------------------------------------------------------------------
DROP POLICY IF EXISTS "Public can read active categories" ON public.categories;
CREATE POLICY "Public can read active categories"
  ON public.categories FOR SELECT
  USING (is_active = TRUE OR public.is_admin());

DROP POLICY IF EXISTS "Admins manage categories" ON public.categories;
CREATE POLICY "Admins manage categories"
  ON public.categories FOR ALL
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "Public can read active regions" ON public.regions;
CREATE POLICY "Public can read active regions"
  ON public.regions FOR SELECT
  USING (is_active = TRUE OR public.is_admin());

DROP POLICY IF EXISTS "Admins manage regions" ON public.regions;
CREATE POLICY "Admins manage regions"
  ON public.regions FOR ALL
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

-- -----------------------------------------------------------------------------
-- 3. Listings Policies
-- -----------------------------------------------------------------------------
DROP POLICY IF EXISTS "Guests see approved listings; owners & admins see own/all" ON public.listings;
CREATE POLICY "Guests see approved listings; owners & admins see own/all"
  ON public.listings FOR SELECT
  USING (
    status = 'approved'
    OR auth.uid() = user_id
    OR public.is_admin()
  );

DROP POLICY IF EXISTS "Authenticated active users can create listings" ON public.listings;
CREATE POLICY "Authenticated active users can create listings"
  ON public.listings FOR INSERT
  WITH CHECK (
    auth.uid() = user_id
    AND EXISTS (
      SELECT 1 FROM public.profiles WHERE id = auth.uid() AND is_banned = FALSE
    )
  );

DROP POLICY IF EXISTS "Owners and admins can update listings" ON public.listings;
CREATE POLICY "Owners and admins can update listings"
  ON public.listings FOR UPDATE
  USING (auth.uid() = user_id OR public.is_admin())
  WITH CHECK (auth.uid() = user_id OR public.is_admin());

DROP POLICY IF EXISTS "Owners and admins can delete listings" ON public.listings;
CREATE POLICY "Owners and admins can delete listings"
  ON public.listings FOR DELETE
  USING (auth.uid() = user_id OR public.is_admin());

-- -----------------------------------------------------------------------------
-- 4. Listing Images Policies
-- -----------------------------------------------------------------------------
DROP POLICY IF EXISTS "View images of visible listings" ON public.listing_images;
CREATE POLICY "View images of visible listings"
  ON public.listing_images FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM public.listings l
      WHERE l.id = listing_id
        AND (l.status = 'approved' OR l.user_id = auth.uid() OR public.is_admin())
    )
  );

DROP POLICY IF EXISTS "Owners and admins manage listing images" ON public.listing_images;
CREATE POLICY "Owners and admins manage listing images"
  ON public.listing_images FOR ALL
  USING (
    EXISTS (
      SELECT 1 FROM public.listings l
      WHERE l.id = listing_id
        AND (l.user_id = auth.uid() OR public.is_admin())
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.listings l
      WHERE l.id = listing_id
        AND (l.user_id = auth.uid() OR public.is_admin())
    )
  );

-- -----------------------------------------------------------------------------
-- 5. Property Details Policies
-- -----------------------------------------------------------------------------
DROP POLICY IF EXISTS "View property details of visible listings" ON public.property_details;
CREATE POLICY "View property details of visible listings"
  ON public.property_details FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM public.listings l
      WHERE l.id = listing_id
        AND (l.status = 'approved' OR l.user_id = auth.uid() OR public.is_admin())
    )
  );

DROP POLICY IF EXISTS "Owners and admins manage property details" ON public.property_details;
CREATE POLICY "Owners and admins manage property details"
  ON public.property_details FOR ALL
  USING (
    EXISTS (
      SELECT 1 FROM public.listings l
      WHERE l.id = listing_id
        AND (l.user_id = auth.uid() OR public.is_admin())
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.listings l
      WHERE l.id = listing_id
        AND (l.user_id = auth.uid() OR public.is_admin())
    )
  );

-- -----------------------------------------------------------------------------
-- 6. Favorites Policies
-- -----------------------------------------------------------------------------
DROP POLICY IF EXISTS "Users manage own favorites" ON public.favorites;
CREATE POLICY "Users manage own favorites"
  ON public.favorites FOR ALL
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

-- -----------------------------------------------------------------------------
-- 7. Reports Policies
-- -----------------------------------------------------------------------------
DROP POLICY IF EXISTS "Authenticated users can submit reports" ON public.reports;
CREATE POLICY "Authenticated users can submit reports"
  ON public.reports FOR INSERT
  WITH CHECK (auth.uid() IS NOT NULL AND (reporter_id IS NULL OR reporter_id = auth.uid()));

DROP POLICY IF EXISTS "Users see own reports; admins see all" ON public.reports;
CREATE POLICY "Users see own reports; admins see all"
  ON public.reports FOR SELECT
  USING (reporter_id = auth.uid() OR public.is_admin());

DROP POLICY IF EXISTS "Admins manage reports" ON public.reports;
CREATE POLICY "Admins manage reports"
  ON public.reports FOR UPDATE
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

-- -----------------------------------------------------------------------------
-- 8. Listing Views Policies
-- -----------------------------------------------------------------------------
DROP POLICY IF EXISTS "Owners and admins can inspect listing views" ON public.listing_views;
CREATE POLICY "Owners and admins can inspect listing views"
  ON public.listing_views FOR SELECT
  USING (
    public.is_admin()
    OR EXISTS (
      SELECT 1 FROM public.listings l WHERE l.id = listing_id AND l.user_id = auth.uid()
    )
  );

-- -----------------------------------------------------------------------------
-- 9. Inquiries Policies
-- -----------------------------------------------------------------------------
DROP POLICY IF EXISTS "Authenticated users can send inquiries" ON public.inquiries;
CREATE POLICY "Authenticated users can send inquiries"
  ON public.inquiries FOR INSERT
  WITH CHECK (auth.uid() IS NOT NULL AND (sender_id IS NULL OR sender_id = auth.uid()));

DROP POLICY IF EXISTS "Participants and admins can read inquiries" ON public.inquiries;
CREATE POLICY "Participants and admins can read inquiries"
  ON public.inquiries FOR SELECT
  USING (sender_id = auth.uid() OR receiver_id = auth.uid() OR public.is_admin());

DROP POLICY IF EXISTS "Receivers can mark read or reply" ON public.inquiries;
CREATE POLICY "Receivers can mark read or reply"
  ON public.inquiries FOR UPDATE
  USING (receiver_id = auth.uid() OR public.is_admin())
  WITH CHECK (receiver_id = auth.uid() OR public.is_admin());

-- -----------------------------------------------------------------------------
-- 10. Featured Requests Policies
-- -----------------------------------------------------------------------------
DROP POLICY IF EXISTS "Users can create featured requests for own listings" ON public.featured_requests;
CREATE POLICY "Users can create featured requests for own listings"
  ON public.featured_requests FOR INSERT
  WITH CHECK (
    auth.uid() = user_id
    AND EXISTS (
      SELECT 1 FROM public.listings l WHERE l.id = listing_id AND l.user_id = auth.uid()
    )
  );

DROP POLICY IF EXISTS "Users view own featured requests; admins view all" ON public.featured_requests;
CREATE POLICY "Users view own featured requests; admins view all"
  ON public.featured_requests FOR SELECT
  USING (user_id = auth.uid() OR public.is_admin());

DROP POLICY IF EXISTS "Admins manage featured requests" ON public.featured_requests;
CREATE POLICY "Admins manage featured requests"
  ON public.featured_requests FOR UPDATE
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

-- -----------------------------------------------------------------------------
-- 11. Admin Logs Policies
-- -----------------------------------------------------------------------------
DROP POLICY IF EXISTS "Only admins read admin logs" ON public.admin_logs;
CREATE POLICY "Only admins read admin logs"
  ON public.admin_logs FOR SELECT
  USING (public.is_admin());

DROP POLICY IF EXISTS "Only admins insert admin logs" ON public.admin_logs;
CREATE POLICY "Only admins insert admin logs"
  ON public.admin_logs FOR INSERT
  WITH CHECK (public.is_admin());

-- -----------------------------------------------------------------------------
-- 12. Platform Settings Policies
-- -----------------------------------------------------------------------------
DROP POLICY IF EXISTS "Public can read platform settings" ON public.platform_settings;
CREATE POLICY "Public can read platform settings"
  ON public.platform_settings FOR SELECT
  USING (TRUE);

DROP POLICY IF EXISTS "Only admins manage platform settings" ON public.platform_settings;
CREATE POLICY "Only admins manage platform settings"
  ON public.platform_settings FOR ALL
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

-- =============================================================================
-- Supabase Storage Bucket & Policies (listing-images)
-- =============================================================================
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'listing-images',
  'listing-images',
  TRUE,
  5242880, -- 5MB per image
  ARRAY['image/jpeg', 'image/png', 'image/webp', 'image/avif']
)
ON CONFLICT (id) DO NOTHING;

DROP POLICY IF EXISTS "Public read listing images" ON storage.objects;
CREATE POLICY "Public read listing images"
  ON storage.objects FOR SELECT
  USING (bucket_id = 'listing-images');

DROP POLICY IF EXISTS "Authenticated users upload to own folder" ON storage.objects;
CREATE POLICY "Authenticated users upload to own folder"
  ON storage.objects FOR INSERT
  WITH CHECK (
    bucket_id = 'listing-images'
    AND auth.role() = 'authenticated'
    AND (storage.foldername(name))[1] = auth.uid()::text
  );

DROP POLICY IF EXISTS "Users delete own images or admins delete any" ON storage.objects;
CREATE POLICY "Users delete own images or admins delete any"
  ON storage.objects FOR DELETE
  USING (
    bucket_id = 'listing-images'
    AND (
      (storage.foldername(name))[1] = auth.uid()::text
      OR public.is_admin()
    )
  );
