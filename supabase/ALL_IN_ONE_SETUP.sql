-- =============================================================================
-- SOCOTRA MARKET - ALL-IN-ONE IDEMPOTENT DATABASE SETUP
-- Generated automatically from migrations 001..014 + seed.sql
-- =============================================================================

-- >>> FILE: 001_socotra_market_schema.sql
-- =============================================================================
-- Socotra Market (سوق سقطرى) - Core PostgreSQL Schema Migration
-- Safe, idempotent migration (uses IF NOT EXISTS to preserve existing data)
-- =============================================================================

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- -----------------------------------------------------------------------------
-- 1. Regions (مناطق جزيرة سقطرى)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.regions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name_ar TEXT NOT NULL,
  name_en TEXT NOT NULL,
  slug TEXT NOT NULL UNIQUE,
  latitude DOUBLE PRECISION,
  longitude DOUBLE PRECISION,
  sort_order INTEGER NOT NULL DEFAULT 0,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- -----------------------------------------------------------------------------
-- 2. Profiles (ملفات المستخدمين)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  full_name TEXT NOT NULL DEFAULT '',
  email TEXT,
  phone TEXT,
  whatsapp TEXT,
  avatar_url TEXT,
  bio TEXT,
  region_id UUID REFERENCES public.regions(id) ON DELETE SET NULL,
  role TEXT NOT NULL DEFAULT 'user' CHECK (role IN ('user', 'admin')),
  is_verified BOOLEAN NOT NULL DEFAULT FALSE,
  is_banned BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- -----------------------------------------------------------------------------
-- 3. Categories (الأقسام الرئيسية والتصنيفات الفرعية)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.categories (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  parent_id UUID REFERENCES public.categories(id) ON DELETE CASCADE,
  section_type TEXT NOT NULL CHECK (section_type IN ('used', 'lands', 'real_estate_sale', 'real_estate_rent')),
  name_ar TEXT NOT NULL,
  name_en TEXT NOT NULL,
  slug TEXT NOT NULL UNIQUE,
  icon TEXT NOT NULL DEFAULT 'Tag',
  description TEXT,
  sort_order INTEGER NOT NULL DEFAULT 0,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- -----------------------------------------------------------------------------
-- 4. Listings (الإعلانات)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.listings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  category_id UUID NOT NULL REFERENCES public.categories(id) ON DELETE RESTRICT,
  subcategory_id UUID REFERENCES public.categories(id) ON DELETE SET NULL,
  region_id UUID NOT NULL REFERENCES public.regions(id) ON DELETE RESTRICT,
  section_type TEXT NOT NULL CHECK (section_type IN ('used', 'lands', 'real_estate_sale', 'real_estate_rent')),
  listing_type TEXT NOT NULL DEFAULT 'sale' CHECK (listing_type IN ('sale', 'rent')),
  title TEXT NOT NULL CHECK (char_length(trim(title)) >= 3 AND char_length(title) <= 160),
  description TEXT NOT NULL CHECK (char_length(trim(description)) >= 10),
  price NUMERIC(14, 2) NOT NULL CHECK (price >= 0),
  currency TEXT NOT NULL DEFAULT 'YER' CHECK (currency IN ('YER', 'USD')),
  is_negotiable BOOLEAN NOT NULL DEFAULT FALSE,
  condition TEXT CHECK (condition IS NULL OR condition IN ('new', 'like_new', 'good', 'fair')),
  contact_phone TEXT NOT NULL,
  contact_whatsapp TEXT,
  address_text TEXT,
  latitude DOUBLE PRECISION,
  longitude DOUBLE PRECISION,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected', 'sold', 'archived')),
  rejection_reason TEXT,
  is_featured BOOLEAN NOT NULL DEFAULT FALSE,
  featured_until TIMESTAMPTZ,
  views_count INTEGER NOT NULL DEFAULT 0 CHECK (views_count >= 0),
  approved_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  approved_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- -----------------------------------------------------------------------------
-- 5. Listing Images (صور الإعلانات)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.listing_images (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  listing_id UUID NOT NULL REFERENCES public.listings(id) ON DELETE CASCADE,
  image_url TEXT NOT NULL,
  storage_path TEXT,
  is_primary BOOLEAN NOT NULL DEFAULT FALSE,
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- -----------------------------------------------------------------------------
-- 6. Property Details (تفاصيل العقارات والأراضي)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.property_details (
  listing_id UUID PRIMARY KEY REFERENCES public.listings(id) ON DELETE CASCADE,
  property_type TEXT NOT NULL CHECK (
    property_type IN (
      'residential_land',
      'commercial_land',
      'agricultural_land',
      'house',
      'villa',
      'apartment',
      'shop',
      'commercial_building',
      'office',
      'warehouse'
    )
  ),
  area_sqm NUMERIC(12, 2) CHECK (area_sqm IS NULL OR area_sqm > 0),
  rooms SMALLINT CHECK (rooms IS NULL OR rooms >= 0),
  bathrooms SMALLINT CHECK (bathrooms IS NULL OR bathrooms >= 0),
  furnishing_status TEXT CHECK (furnishing_status IS NULL OR furnishing_status IN ('furnished', 'semi_furnished', 'unfurnished')),
  usage_type TEXT CHECK (usage_type IS NULL OR usage_type IN ('residential', 'commercial', 'agricultural', 'mixed')),
  rent_period TEXT CHECK (rent_period IS NULL OR rent_period IN ('daily', 'monthly', 'yearly')),
  ownership_doc_status TEXT CHECK (
    ownership_doc_status IS NULL OR ownership_doc_status IN (
      'official_deed',
      'customary_deed',
      'court_document',
      'in_progress',
      'other'
    )
  ),
  floor_number SMALLINT,
  street_width_m NUMERIC(6, 2) CHECK (street_width_m IS NULL OR street_width_m > 0),
  facade TEXT,
  has_water BOOLEAN NOT NULL DEFAULT FALSE,
  has_electricity BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- -----------------------------------------------------------------------------
-- 7. Favorites (المفضلة)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.favorites (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  listing_id UUID NOT NULL REFERENCES public.listings(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (user_id, listing_id)
);

-- -----------------------------------------------------------------------------
-- 8. Reports (البلاغات عن الإعلانات المشبوهة)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.reports (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  listing_id UUID NOT NULL REFERENCES public.listings(id) ON DELETE CASCADE,
  reporter_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  reason TEXT NOT NULL CHECK (reason IN ('spam', 'fraud', 'inappropriate', 'wrong_category', 'duplicate', 'sold', 'other')),
  details TEXT,
  status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'reviewing', 'resolved', 'dismissed')),
  admin_notes TEXT,
  resolved_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  resolved_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- -----------------------------------------------------------------------------
-- 9. Listing Views (إحصائيات المشاهدات)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.listing_views (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  listing_id UUID NOT NULL REFERENCES public.listings(id) ON DELETE CASCADE,
  viewer_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  session_hash TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- -----------------------------------------------------------------------------
-- 10. Inquiries (الاستفسارات داخل المنصة)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.inquiries (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  listing_id UUID NOT NULL REFERENCES public.listings(id) ON DELETE CASCADE,
  sender_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  receiver_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  sender_name TEXT NOT NULL,
  sender_phone TEXT,
  message TEXT NOT NULL CHECK (char_length(trim(message)) >= 2),
  is_read BOOLEAN NOT NULL DEFAULT FALSE,
  reply_text TEXT,
  replied_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- -----------------------------------------------------------------------------
-- 11. Featured Requests (طلبات تمييز الإعلانات)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.featured_requests (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  listing_id UUID NOT NULL REFERENCES public.listings(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  duration_days INTEGER NOT NULL DEFAULT 7 CHECK (duration_days > 0 AND duration_days <= 90),
  notes TEXT,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected')),
  admin_notes TEXT,
  reviewed_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  reviewed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- -----------------------------------------------------------------------------
-- 12. Admin Logs (سجل عمليات الإدارة)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.admin_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  admin_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  action TEXT NOT NULL,
  target_type TEXT NOT NULL,
  target_id UUID,
  details JSONB NOT NULL DEFAULT '{}'::JSONB,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- -----------------------------------------------------------------------------
-- 13. Platform Settings (إعدادات المنصة)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.platform_settings (
  key TEXT PRIMARY KEY,
  value JSONB NOT NULL DEFAULT '{}'::JSONB,
  description TEXT,
  updated_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- =============================================================================
-- Performance Indexes
-- =============================================================================
CREATE INDEX IF NOT EXISTS idx_categories_parent ON public.categories(parent_id);
CREATE INDEX IF NOT EXISTS idx_categories_section ON public.categories(section_type, is_active);
CREATE INDEX IF NOT EXISTS idx_regions_active ON public.regions(is_active, sort_order);

CREATE INDEX IF NOT EXISTS idx_listings_status_created ON public.listings(status, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_listings_section_status ON public.listings(section_type, status, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_listings_category ON public.listings(category_id, subcategory_id);
CREATE INDEX IF NOT EXISTS idx_listings_region ON public.listings(region_id);
CREATE INDEX IF NOT EXISTS idx_listings_user ON public.listings(user_id, status);
CREATE INDEX IF NOT EXISTS idx_listings_featured ON public.listings(is_featured, status, created_at DESC) WHERE is_featured = TRUE;
CREATE INDEX IF NOT EXISTS idx_listings_price ON public.listings(currency, price);
CREATE INDEX IF NOT EXISTS idx_listings_title_search ON public.listings USING GIN (to_tsvector('simple', coalesce(title, '') || ' ' || coalesce(description, '')));

CREATE INDEX IF NOT EXISTS idx_listing_images_listing ON public.listing_images(listing_id, is_primary DESC, sort_order ASC);
CREATE INDEX IF NOT EXISTS idx_property_details_type ON public.property_details(property_type, usage_type, rent_period);
CREATE INDEX IF NOT EXISTS idx_favorites_user ON public.favorites(user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_reports_status ON public.reports(status, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_listing_views_listing ON public.listing_views(listing_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_inquiries_receiver ON public.inquiries(receiver_id, is_read, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_inquiries_sender ON public.inquiries(sender_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_featured_requests_status ON public.featured_requests(status, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_admin_logs_created ON public.admin_logs(created_at DESC);

-- =============================================================================
-- Triggers & Helper Functions
-- =============================================================================

-- Auto-update updated_at column
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_profiles_updated_at ON public.profiles;
CREATE TRIGGER trg_profiles_updated_at
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_listings_updated_at ON public.listings;
CREATE TRIGGER trg_listings_updated_at
  BEFORE UPDATE ON public.listings
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_property_details_updated_at ON public.property_details;
CREATE TRIGGER trg_property_details_updated_at
  BEFORE UPDATE ON public.property_details
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- Auto-create profile when a new Supabase Auth user signs up
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO public.profiles (id, full_name, email, phone, whatsapp)
  VALUES (
    NEW.id,
    COALESCE(NEW.raw_user_meta_data->>'full_name', split_part(NEW.email, '@', 1)),
    NEW.email,
    NEW.raw_user_meta_data->>'phone',
    COALESCE(NEW.raw_user_meta_data->>'whatsapp', NEW.raw_user_meta_data->>'phone')
  )
  ON CONFLICT (id) DO NOTHING;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();


-- >>> FILE: 002_rls_and_storage.sql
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


-- >>> FILE: 003_multi_vendor_stores_roles.sql
-- =============================================================================
-- Socotra Market (سوق سقطرى) - Multi-Vendor Stores, Real Estate Offices & RBAC
-- Safe, additive migration preserving all existing tables and data.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- 1. Extend Profiles for Multi-Account Types & Granular Roles
-- -----------------------------------------------------------------------------
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'profiles_role_check'
      AND conrelid = 'public.profiles'::regclass
  ) THEN
    ALTER TABLE public.profiles DROP CONSTRAINT profiles_role_check;
  END IF;
END $$;

ALTER TABLE public.profiles
  ADD CONSTRAINT profiles_role_check
  CHECK (role IN ('user', 'moderator', 'admin', 'super_admin'));

ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS account_type TEXT NOT NULL DEFAULT 'personal'
  CHECK (account_type IN ('personal', 'business_store', 'real_estate_office', 'professional_seller'));

-- -----------------------------------------------------------------------------
-- 2. RBAC Helper Functions (Database-enforced permissions)
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.is_super_admin()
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
      AND role IN ('super_admin', 'admin')
      AND is_banned = FALSE
  );
$$;

CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT public.is_super_admin();
$$;

CREATE OR REPLACE FUNCTION public.is_moderator_or_admin()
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
      AND role IN ('moderator', 'admin', 'super_admin')
      AND is_banned = FALSE
  );
$$;

-- Update profile security trigger so non-super-admins cannot escalate role/ban/verify
-- (Allows postgres/service_role in Supabase SQL Editor to promote the initial super_admin)
CREATE OR REPLACE FUNCTION public.enforce_profile_security()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  -- Allow Supabase SQL Editor / service_role (where auth.uid() IS NULL) and active super_admins
  -- Note: anon requests are already blocked by RLS on public.profiles
  IF auth.uid() IS NULL OR public.is_super_admin() THEN
    RETURN NEW;
  END IF;
  NEW.role := OLD.role;
  NEW.is_banned := OLD.is_banned;
  NEW.is_verified := OLD.is_verified;
  RETURN NEW;
END;
$$;

-- Update listing security trigger so Moderators can also approve/reject listings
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
      NEW.views_count := 0;
    ELSIF TG_OP = 'UPDATE' THEN
      NEW.user_id := OLD.user_id;
      NEW.is_featured := OLD.is_featured;
      NEW.featured_until := OLD.featured_until;
      NEW.approved_by := OLD.approved_by;
      NEW.approved_at := OLD.approved_at;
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

-- -----------------------------------------------------------------------------
-- 3. Stores & Real Estate Offices Table (stores)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.stores (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  name TEXT NOT NULL CHECK (char_length(trim(name)) >= 2 AND char_length(name) <= 120),
  slug TEXT NOT NULL UNIQUE CHECK (slug ~ '^[a-z0-9][a-z0-9-]{1,78}[a-z0-9]$'),
  description TEXT,
  logo_url TEXT,
  cover_url TEXT,
  store_kind TEXT NOT NULL DEFAULT 'business_store' CHECK (
    store_kind IN ('business_store', 'real_estate_office', 'professional_seller')
  ),
  business_type TEXT NOT NULL DEFAULT 'other' CHECK (
    business_type IN (
      'electronics',
      'clothing',
      'furniture',
      'groceries',
      'building_materials',
      'home_appliances',
      'spare_parts',
      'cars',
      'equipment',
      'real_estate',
      'other'
    )
  ),
  phone TEXT NOT NULL,
  whatsapp TEXT,
  region_id UUID REFERENCES public.regions(id) ON DELETE SET NULL,
  address TEXT,
  latitude DOUBLE PRECISION,
  longitude DOUBLE PRECISION,
  opening_hours TEXT,
  shop_photos TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
  extra_info JSONB NOT NULL DEFAULT '{}'::JSONB,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (
    status IN ('pending', 'approved', 'rejected', 'suspended')
  ),
  rejection_reason TEXT,
  is_verified BOOLEAN NOT NULL DEFAULT FALSE,
  views_count INTEGER NOT NULL DEFAULT 0 CHECK (views_count >= 0),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Link existing listings optionally to a Store / Real Estate Office
ALTER TABLE public.listings
  ADD COLUMN IF NOT EXISTS store_id UUID REFERENCES public.stores(id) ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS idx_listings_store ON public.listings(store_id) WHERE store_id IS NOT NULL;

-- -----------------------------------------------------------------------------
-- 4. Store Members / Staff (store_members)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.store_members (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  store_id UUID NOT NULL REFERENCES public.stores(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  member_role TEXT NOT NULL DEFAULT 'staff' CHECK (
    member_role IN ('owner', 'manager', 'editor', 'staff')
  ),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (store_id, user_id)
);

-- -----------------------------------------------------------------------------
-- 5. Store Internal Categories (store_categories)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.store_categories (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  store_id UUID NOT NULL REFERENCES public.stores(id) ON DELETE CASCADE,
  name TEXT NOT NULL CHECK (char_length(trim(name)) >= 2 AND char_length(name) <= 80),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (store_id, name)
);

-- -----------------------------------------------------------------------------
-- 6. Store Products (store_products)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.store_products (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  store_id UUID NOT NULL REFERENCES public.stores(id) ON DELETE CASCADE,
  category_id UUID REFERENCES public.store_categories(id) ON DELETE SET NULL,
  title TEXT NOT NULL CHECK (char_length(trim(title)) >= 2 AND char_length(title) <= 160),
  description TEXT NOT NULL DEFAULT '',
  price NUMERIC(14, 2) NOT NULL CHECK (price >= 0),
  currency TEXT NOT NULL DEFAULT 'YER' CHECK (currency IN ('YER', 'USD')),
  quantity INTEGER NOT NULL DEFAULT 1 CHECK (quantity >= 0),
  availability_status TEXT NOT NULL DEFAULT 'in_stock' CHECK (
    availability_status IN ('in_stock', 'low_stock', 'out_of_stock', 'preorder')
  ),
  status TEXT NOT NULL DEFAULT 'pending' CHECK (
    status IN ('pending', 'approved', 'rejected', 'archived')
  ),
  rejection_reason TEXT,
  is_featured BOOLEAN NOT NULL DEFAULT FALSE,
  views_count INTEGER NOT NULL DEFAULT 0 CHECK (views_count >= 0),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- -----------------------------------------------------------------------------
-- 7. Store Product Images (store_images)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.store_images (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  product_id UUID NOT NULL REFERENCES public.store_products(id) ON DELETE CASCADE,
  image_url TEXT NOT NULL,
  storage_path TEXT,
  sort_order INTEGER NOT NULL DEFAULT 0,
  is_cover BOOLEAN NOT NULL DEFAULT FALSE
);

-- -----------------------------------------------------------------------------
-- 8. Store Reviews (store_reviews) - Strictly 1 review per user per store
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.store_reviews (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  store_id UUID NOT NULL REFERENCES public.stores(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  rating SMALLINT NOT NULL CHECK (rating >= 1 AND rating <= 5),
  comment TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (store_id, user_id)
);

-- -----------------------------------------------------------------------------
-- 9. Store Followers (store_followers)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.store_followers (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  store_id UUID NOT NULL REFERENCES public.stores(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (store_id, user_id)
);

-- -----------------------------------------------------------------------------
-- 10. Store Customer Inquiries (store_inquiries)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.store_inquiries (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  store_id UUID NOT NULL REFERENCES public.stores(id) ON DELETE CASCADE,
  product_id UUID REFERENCES public.store_products(id) ON DELETE SET NULL,
  sender_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  sender_name TEXT NOT NULL,
  sender_phone TEXT,
  message TEXT NOT NULL CHECK (char_length(trim(message)) >= 2),
  is_read BOOLEAN NOT NULL DEFAULT FALSE,
  reply_text TEXT,
  replied_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- =============================================================================
-- Performance Indexes
-- =============================================================================
CREATE INDEX IF NOT EXISTS idx_stores_owner ON public.stores(owner_id);
CREATE INDEX IF NOT EXISTS idx_stores_status_kind ON public.stores(status, store_kind, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_stores_region ON public.stores(region_id);
CREATE INDEX IF NOT EXISTS idx_stores_business_type ON public.stores(business_type);
CREATE INDEX IF NOT EXISTS idx_store_members_user ON public.store_members(user_id);
CREATE INDEX IF NOT EXISTS idx_store_members_store ON public.store_members(store_id);
CREATE INDEX IF NOT EXISTS idx_store_categories_store ON public.store_categories(store_id);
CREATE INDEX IF NOT EXISTS idx_store_products_store_status ON public.store_products(store_id, status, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_store_products_category ON public.store_products(category_id);
CREATE INDEX IF NOT EXISTS idx_store_images_product ON public.store_images(product_id, is_cover DESC, sort_order ASC);
CREATE INDEX IF NOT EXISTS idx_store_reviews_store ON public.store_reviews(store_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_store_followers_store ON public.store_followers(store_id);
CREATE INDEX IF NOT EXISTS idx_store_followers_user ON public.store_followers(user_id);
CREATE INDEX IF NOT EXISTS idx_store_inquiries_store ON public.store_inquiries(store_id, is_read, created_at DESC);

-- =============================================================================
-- Store Access Helpers & Security Triggers
-- =============================================================================
CREATE OR REPLACE FUNCTION public.can_manage_store(p_store_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.stores s
    WHERE s.id = p_store_id AND s.owner_id = auth.uid()
  )
  OR EXISTS (
    SELECT 1 FROM public.store_members sm
    WHERE sm.store_id = p_store_id
      AND sm.user_id = auth.uid()
      AND sm.member_role IN ('owner', 'manager', 'editor')
  );
$$;

CREATE OR REPLACE FUNCTION public.can_manage_store_members(p_store_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.stores s
    WHERE s.id = p_store_id AND s.owner_id = auth.uid()
  )
  OR EXISTS (
    SELECT 1 FROM public.store_members sm
    WHERE sm.store_id = p_store_id
      AND sm.user_id = auth.uid()
      AND sm.member_role IN ('owner', 'manager')
  );
$$;

CREATE OR REPLACE FUNCTION public.enforce_store_security()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NOT public.is_moderator_or_admin() THEN
    IF TG_OP = 'INSERT' THEN
      NEW.status := 'pending';
      NEW.is_verified := FALSE;
      NEW.rejection_reason := NULL;
      NEW.views_count := 0;
    ELSIF TG_OP = 'UPDATE' THEN
      NEW.owner_id := OLD.owner_id;
      NEW.is_verified := OLD.is_verified;
      NEW.views_count := OLD.views_count;
      -- Owner cannot self-approve or unsuspend a suspended store
      IF OLD.status = 'suspended' THEN
        NEW.status := 'suspended';
        NEW.rejection_reason := OLD.rejection_reason;
      ELSIF OLD.status = 'rejected' THEN
        -- Resubmitting after edits puts back into pending review
        NEW.status := 'pending';
        NEW.rejection_reason := NULL;
      ELSE
        NEW.status := OLD.status;
        NEW.rejection_reason := OLD.rejection_reason;
      END IF;
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_stores_updated_at ON public.stores;
CREATE TRIGGER trg_stores_updated_at
  BEFORE UPDATE ON public.stores
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_enforce_store_security ON public.stores;
CREATE TRIGGER trg_enforce_store_security
  BEFORE INSERT OR UPDATE ON public.stores
  FOR EACH ROW EXECUTE FUNCTION public.enforce_store_security();

-- Auto-insert owner into store_members & sync account_type on store creation
CREATE OR REPLACE FUNCTION public.handle_store_created()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO public.store_members (store_id, user_id, member_role)
  VALUES (NEW.id, NEW.owner_id, 'owner')
  ON CONFLICT (store_id, user_id) DO NOTHING;

  UPDATE public.profiles
  SET account_type = NEW.store_kind
  WHERE id = NEW.owner_id AND account_type = 'personal';

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_handle_store_created ON public.stores;
CREATE TRIGGER trg_handle_store_created
  AFTER INSERT ON public.stores
  FOR EACH ROW EXECUTE FUNCTION public.handle_store_created();

-- Enforce product moderation security (non-moderators cannot self-approve or self-feature)
CREATE OR REPLACE FUNCTION public.enforce_store_product_security()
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
      NEW.rejection_reason := NULL;
      NEW.views_count := 0;
    ELSIF TG_OP = 'UPDATE' THEN
      NEW.store_id := OLD.store_id;
      NEW.is_featured := OLD.is_featured;
      NEW.views_count := OLD.views_count;
      IF NEW.status = 'archived' THEN
        NEW.rejection_reason := OLD.rejection_reason;
      ELSIF OLD.status = 'approved'
        AND NEW.title = OLD.title
        AND NEW.description = OLD.description THEN
        -- Allow stock/quantity/price tweaks on approved products without losing approval
        NEW.status := 'approved';
      ELSE
        NEW.status := 'pending';
        NEW.rejection_reason := NULL;
      END IF;
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_store_products_updated_at ON public.store_products;
CREATE TRIGGER trg_store_products_updated_at
  BEFORE UPDATE ON public.store_products
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_enforce_store_product_security ON public.store_products;
CREATE TRIGGER trg_enforce_store_product_security
  BEFORE INSERT OR UPDATE ON public.store_products
  FOR EACH ROW EXECUTE FUNCTION public.enforce_store_product_security();

-- Safe RPC: Increment store visits
CREATE OR REPLACE FUNCTION public.record_store_view(p_store_id UUID)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  UPDATE public.stores
  SET views_count = views_count + 1
  WHERE id = p_store_id AND status = 'approved';
END;
$$;

GRANT EXECUTE ON FUNCTION public.record_store_view(UUID) TO anon, authenticated;

-- Safe RPC: Lookup user by email for adding store team members
CREATE OR REPLACE FUNCTION public.lookup_user_for_store_member(p_email TEXT)
RETURNS TABLE(id UUID, full_name TEXT, email TEXT)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT p.id, p.full_name, p.email
  FROM public.profiles p
  WHERE lower(p.email) = lower(trim(p_email))
    AND p.is_banned = FALSE
    AND auth.uid() IS NOT NULL
  LIMIT 1;
$$;

GRANT EXECUTE ON FUNCTION public.lookup_user_for_store_member(TEXT) TO authenticated;

-- =============================================================================
-- Update Existing Listings & Reports RLS so Moderators can moderate too
-- =============================================================================
DROP POLICY IF EXISTS "Guests see approved listings; owners & admins see own/all" ON public.listings;
DROP POLICY IF EXISTS "Guests see approved listings; owners & mods see own/all" ON public.listings;
CREATE POLICY "Guests see approved listings; owners & mods see own/all"
  ON public.listings FOR SELECT
  USING (
    status = 'approved'
    OR auth.uid() = user_id
    OR public.is_moderator_or_admin()
    OR (store_id IS NOT NULL AND public.can_manage_store(store_id))
  );

DROP POLICY IF EXISTS "Owners and admins can update listings" ON public.listings;
DROP POLICY IF EXISTS "Owners, store managers, and mods can update listings" ON public.listings;
CREATE POLICY "Owners, store managers, and mods can update listings"
  ON public.listings FOR UPDATE
  USING (
    auth.uid() = user_id
    OR public.is_moderator_or_admin()
    OR (store_id IS NOT NULL AND public.can_manage_store(store_id))
  )
  WITH CHECK (
    auth.uid() = user_id
    OR public.is_moderator_or_admin()
    OR (store_id IS NOT NULL AND public.can_manage_store(store_id))
  );

DROP POLICY IF EXISTS "Users see own reports; admins see all" ON public.reports;
DROP POLICY IF EXISTS "Users see own reports; mods & admins see all" ON public.reports;
CREATE POLICY "Users see own reports; mods & admins see all"
  ON public.reports FOR SELECT
  USING (reporter_id = auth.uid() OR public.is_moderator_or_admin());

DROP POLICY IF EXISTS "Admins manage reports" ON public.reports;
DROP POLICY IF EXISTS "Mods and admins manage reports" ON public.reports;
CREATE POLICY "Mods and admins manage reports"
  ON public.reports FOR UPDATE
  USING (public.is_moderator_or_admin())
  WITH CHECK (public.is_moderator_or_admin());

DROP POLICY IF EXISTS "Only admins insert admin logs" ON public.admin_logs;
DROP POLICY IF EXISTS "Moderators and admins insert admin logs" ON public.admin_logs;
CREATE POLICY "Moderators and admins insert admin logs"
  ON public.admin_logs FOR INSERT
  WITH CHECK (public.is_moderator_or_admin());

DROP POLICY IF EXISTS "Only admins read admin logs" ON public.admin_logs;
DROP POLICY IF EXISTS "Moderators and admins read admin logs" ON public.admin_logs;
CREATE POLICY "Moderators and admins read admin logs"
  ON public.admin_logs FOR SELECT
  USING (public.is_moderator_or_admin());

-- =============================================================================
-- Enable & Configure RLS on All New Multi-Vendor Tables
-- =============================================================================
ALTER TABLE public.stores ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.store_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.store_categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.store_products ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.store_images ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.store_reviews ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.store_followers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.store_inquiries ENABLE ROW LEVEL SECURITY;

-- 1. Stores Policies
DROP POLICY IF EXISTS "Public views approved stores; members & mods view own/all" ON public.stores;
CREATE POLICY "Public views approved stores; members & mods view own/all"
  ON public.stores FOR SELECT
  USING (
    status = 'approved'
    OR owner_id = auth.uid()
    OR public.can_manage_store(id)
    OR public.is_moderator_or_admin()
  );

DROP POLICY IF EXISTS "Authenticated users can create a store" ON public.stores;
CREATE POLICY "Authenticated users can create a store"
  ON public.stores FOR INSERT
  WITH CHECK (
    auth.uid() = owner_id
    AND EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid() AND is_banned = FALSE)
  );

DROP POLICY IF EXISTS "Store managers and moderators can update store" ON public.stores;
CREATE POLICY "Store managers and moderators can update store"
  ON public.stores FOR UPDATE
  USING (
    owner_id = auth.uid()
    OR public.can_manage_store(id)
    OR public.is_moderator_or_admin()
  )
  WITH CHECK (
    owner_id = auth.uid()
    OR public.can_manage_store(id)
    OR public.is_moderator_or_admin()
  );

DROP POLICY IF EXISTS "Owners and super admins can delete store" ON public.stores;
CREATE POLICY "Owners and super admins can delete store"
  ON public.stores FOR DELETE
  USING (owner_id = auth.uid() OR public.is_super_admin());

-- 2. Store Members Policies (Strictly isolated per store)
DROP POLICY IF EXISTS "Store members and admins view store team" ON public.store_members;
CREATE POLICY "Store members and admins view store team"
  ON public.store_members FOR SELECT
  USING (
    user_id = auth.uid()
    OR public.can_manage_store(store_id)
    OR public.is_super_admin()
  );

DROP POLICY IF EXISTS "Store owners/managers manage team members" ON public.store_members;
CREATE POLICY "Store owners/managers manage team members"
  ON public.store_members FOR ALL
  USING (public.can_manage_store_members(store_id) OR public.is_super_admin())
  WITH CHECK (public.can_manage_store_members(store_id) OR public.is_super_admin());

-- 3. Store Categories Policies
DROP POLICY IF EXISTS "Public views categories of visible stores" ON public.store_categories;
CREATE POLICY "Public views categories of visible stores"
  ON public.store_categories FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM public.stores s
      WHERE s.id = store_id
        AND (s.status = 'approved' OR public.can_manage_store(s.id) OR public.is_moderator_or_admin())
    )
  );

DROP POLICY IF EXISTS "Store managers manage own store categories" ON public.store_categories;
CREATE POLICY "Store managers manage own store categories"
  ON public.store_categories FOR ALL
  USING (public.can_manage_store(store_id) OR public.is_super_admin())
  WITH CHECK (public.can_manage_store(store_id) OR public.is_super_admin());

-- 4. Store Products Policies
DROP POLICY IF EXISTS "Public sees only approved products of approved stores" ON public.store_products;
CREATE POLICY "Public sees only approved products of approved stores"
  ON public.store_products FOR SELECT
  USING (
    (
      status = 'approved'
      AND EXISTS (SELECT 1 FROM public.stores s WHERE s.id = store_id AND s.status = 'approved')
    )
    OR public.can_manage_store(store_id)
    OR public.is_moderator_or_admin()
  );

DROP POLICY IF EXISTS "Store managers insert own store products" ON public.store_products;
CREATE POLICY "Store managers insert own store products"
  ON public.store_products FOR INSERT
  WITH CHECK (public.can_manage_store(store_id) OR public.is_super_admin());

DROP POLICY IF EXISTS "Store managers and moderators update products" ON public.store_products;
CREATE POLICY "Store managers and moderators update products"
  ON public.store_products FOR UPDATE
  USING (public.can_manage_store(store_id) OR public.is_moderator_or_admin())
  WITH CHECK (public.can_manage_store(store_id) OR public.is_moderator_or_admin());

DROP POLICY IF EXISTS "Store managers and super admins delete products" ON public.store_products;
CREATE POLICY "Store managers and super admins delete products"
  ON public.store_products FOR DELETE
  USING (public.can_manage_store(store_id) OR public.is_super_admin());

-- 5. Store Product Images Policies
DROP POLICY IF EXISTS "View images of visible store products" ON public.store_images;
CREATE POLICY "View images of visible store products"
  ON public.store_images FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM public.store_products p
      JOIN public.stores s ON s.id = p.store_id
      WHERE p.id = product_id
        AND (
          (p.status = 'approved' AND s.status = 'approved')
          OR public.can_manage_store(p.store_id)
          OR public.is_moderator_or_admin()
        )
    )
  );

DROP POLICY IF EXISTS "Store managers manage product images" ON public.store_images;
CREATE POLICY "Store managers manage product images"
  ON public.store_images FOR ALL
  USING (
    EXISTS (
      SELECT 1 FROM public.store_products p
      WHERE p.id = product_id
        AND (public.can_manage_store(p.store_id) OR public.is_super_admin())
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.store_products p
      WHERE p.id = product_id
        AND (public.can_manage_store(p.store_id) OR public.is_super_admin())
    )
  );

-- 6. Store Reviews Policies (1 per user per store, cannot review own store)
DROP POLICY IF EXISTS "Public reads reviews of approved stores" ON public.store_reviews;
CREATE POLICY "Public reads reviews of approved stores"
  ON public.store_reviews FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM public.stores s
      WHERE s.id = store_id
        AND (s.status = 'approved' OR public.can_manage_store(s.id) OR public.is_moderator_or_admin())
    )
  );

DROP POLICY IF EXISTS "Authenticated users can submit one review per store" ON public.store_reviews;
CREATE POLICY "Authenticated users can submit one review per store"
  ON public.store_reviews FOR INSERT
  WITH CHECK (
    auth.uid() = user_id
    AND EXISTS (
      SELECT 1 FROM public.stores s
      WHERE s.id = store_id AND s.status = 'approved' AND s.owner_id <> auth.uid()
    )
  );

DROP POLICY IF EXISTS "Users update or delete own review" ON public.store_reviews;
CREATE POLICY "Users update or delete own review"
  ON public.store_reviews FOR UPDATE
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users or moderators delete review" ON public.store_reviews;
CREATE POLICY "Users or moderators delete review"
  ON public.store_reviews FOR DELETE
  USING (auth.uid() = user_id OR public.is_moderator_or_admin());

-- 7. Store Followers Policies
DROP POLICY IF EXISTS "Public reads store followers" ON public.store_followers;
CREATE POLICY "Public reads store followers"
  ON public.store_followers FOR SELECT
  USING (TRUE);

DROP POLICY IF EXISTS "Users manage own store follows" ON public.store_followers;
CREATE POLICY "Users manage own store follows"
  ON public.store_followers FOR ALL
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

-- 8. Store Inquiries Policies
DROP POLICY IF EXISTS "Authenticated users send store inquiries" ON public.store_inquiries;
CREATE POLICY "Authenticated users send store inquiries"
  ON public.store_inquiries FOR INSERT
  WITH CHECK (auth.uid() IS NOT NULL AND (sender_id IS NULL OR sender_id = auth.uid()));

DROP POLICY IF EXISTS "Senders and store managers view store inquiries" ON public.store_inquiries;
CREATE POLICY "Senders and store managers view store inquiries"
  ON public.store_inquiries FOR SELECT
  USING (
    sender_id = auth.uid()
    OR public.can_manage_store(store_id)
    OR public.is_moderator_or_admin()
  );

DROP POLICY IF EXISTS "Store managers reply to store inquiries" ON public.store_inquiries;
CREATE POLICY "Store managers reply to store inquiries"
  ON public.store_inquiries FOR UPDATE
  USING (public.can_manage_store(store_id) OR public.is_moderator_or_admin())
  WITH CHECK (public.can_manage_store(store_id) OR public.is_moderator_or_admin());

-- =============================================================================
-- Storage Bucket for Stores, Products & Avatars (store-media)
-- =============================================================================
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'store-media',
  'store-media',
  TRUE,
  5242880,
  ARRAY['image/jpeg', 'image/png', 'image/webp', 'image/avif']
)
ON CONFLICT (id) DO NOTHING;

DROP POLICY IF EXISTS "Public read store media" ON storage.objects;
CREATE POLICY "Public read store media"
  ON storage.objects FOR SELECT
  USING (bucket_id = 'store-media');

DROP POLICY IF EXISTS "Authenticated users upload store media to own folder" ON storage.objects;
CREATE POLICY "Authenticated users upload store media to own folder"
  ON storage.objects FOR INSERT
  WITH CHECK (
    bucket_id = 'store-media'
    AND auth.role() = 'authenticated'
    AND (storage.foldername(name))[1] = auth.uid()::text
  );

DROP POLICY IF EXISTS "Users delete own store media or super admins delete any" ON storage.objects;
CREATE POLICY "Users delete own store media or super admins delete any"
  ON storage.objects FOR DELETE
  USING (
    bucket_id = 'store-media'
    AND (
      (storage.foldername(name))[1] = auth.uid()::text
      OR public.is_super_admin()
    )
  );


-- >>> FILE: 004_analytics_and_ad_duration.sql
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


-- >>> FILE: 005_admin_create_user.sql
-- =============================================================================
-- Socotra Market (سوق سقطرى) - Super Admin Direct User Creation RPC
-- Allows Super Admins to create confirmed users directly from /admin dashboard
-- without hitting email rate limits or exposing service_role keys.
-- =============================================================================

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

CREATE OR REPLACE FUNCTION public.admin_create_user(
  p_email TEXT,
  p_password TEXT,
  p_full_name TEXT,
  p_phone TEXT DEFAULT NULL,
  p_whatsapp TEXT DEFAULT NULL,
  p_role TEXT DEFAULT 'user',
  p_account_type TEXT DEFAULT 'personal',
  p_is_verified BOOLEAN DEFAULT FALSE
)
RETURNS UUID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth, extensions
AS $$
DECLARE
  v_user_id UUID := gen_random_uuid();
  v_email TEXT := lower(trim(coalesce(p_email, '')));
  v_full_name TEXT := trim(coalesce(p_full_name, ''));
  v_phone TEXT := NULLIF(trim(coalesce(p_phone, '')), '');
  v_whatsapp TEXT := NULLIF(trim(coalesce(p_whatsapp, p_phone, '')), '');
  v_role TEXT := coalesce(p_role, 'user');
  v_account_type TEXT := coalesce(p_account_type, 'personal');
BEGIN
  -- 1. Strictly enforce Super Admin permission in database
  IF NOT public.is_super_admin() THEN
    RAISE EXCEPTION 'غير مصرح لك: إضافة المستخدمين متاحة لمدير النظام فقط'
      USING ERRCODE = '42501';
  END IF;

  -- 2. Validate inputs
  IF v_email = '' OR position('@' IN v_email) < 2 THEN
    RAISE EXCEPTION 'يرجى إدخال بريد إلكتروني صحيح';
  END IF;

  IF p_password IS NULL OR char_length(p_password) < 6 THEN
    RAISE EXCEPTION 'كلمة المرور يجب أن تكون 6 أحرف على الأقل';
  END IF;

  IF char_length(v_full_name) < 2 THEN
    RAISE EXCEPTION 'يرجى إدخال الاسم الكامل للمستخدم';
  END IF;

  IF v_role NOT IN ('user', 'moderator', 'admin', 'super_admin') THEN
    RAISE EXCEPTION 'دور المستخدم غير صالح';
  END IF;

  IF v_account_type NOT IN ('personal', 'business_store', 'real_estate_office', 'professional_seller') THEN
    RAISE EXCEPTION 'نوع الحساب غير صالح';
  END IF;

  IF EXISTS (SELECT 1 FROM auth.users WHERE lower(email) = v_email) THEN
    RAISE EXCEPTION 'هذا البريد الإلكتروني مسجّل مسبقاً في المنصة';
  END IF;

  -- 3. Insert auto-confirmed user into auth.users (GoTrue compatible)
  INSERT INTO auth.users (
    instance_id,
    id,
    aud,
    role,
    email,
    encrypted_password,
    email_confirmed_at,
    raw_app_meta_data,
    raw_user_meta_data,
    created_at,
    updated_at,
    confirmation_token,
    email_change,
    email_change_token_new,
    recovery_token
  )
  VALUES (
    '00000000-0000-0000-0000-000000000000',
    v_user_id,
    'authenticated',
    'authenticated',
    v_email,
    crypt(p_password, gen_salt('bf')),
    NOW(),
    '{"provider":"email","providers":["email"]}'::jsonb,
    jsonb_build_object(
      'full_name', v_full_name,
      'phone', v_phone,
      'whatsapp', v_whatsapp
    ),
    NOW(),
    NOW(),
    '',
    '',
    '',
    ''
  );

  -- 4. Create email identity row so email+password login works seamlessly
  INSERT INTO auth.identities (
    id,
    user_id,
    identity_data,
    provider,
    provider_id,
    last_sign_in_at,
    created_at,
    updated_at
  )
  VALUES (
    gen_random_uuid(),
    v_user_id,
    jsonb_build_object(
      'sub', v_user_id::text,
      'email', v_email,
      'email_verified', TRUE,
      'phone_verified', FALSE
    ),
    'email',
    v_user_id::text,
    NOW(),
    NOW(),
    NOW()
  );

  -- 5. Upsert profile with selected role, account_type, and verification
  INSERT INTO public.profiles (
    id,
    full_name,
    email,
    phone,
    whatsapp,
    role,
    account_type,
    is_verified
  )
  VALUES (
    v_user_id,
    v_full_name,
    v_email,
    v_phone,
    v_whatsapp,
    v_role,
    v_account_type,
    coalesce(p_is_verified, FALSE)
  )
  ON CONFLICT (id) DO UPDATE
  SET full_name = EXCLUDED.full_name,
      email = EXCLUDED.email,
      phone = EXCLUDED.phone,
      whatsapp = EXCLUDED.whatsapp,
      role = EXCLUDED.role,
      account_type = EXCLUDED.account_type,
      is_verified = EXCLUDED.is_verified;

  -- 6. Audit log
  INSERT INTO public.admin_logs (admin_id, action, target_type, target_id, details)
  VALUES (
    auth.uid(),
    'create_user',
    'profile',
    v_user_id,
    jsonb_build_object(
      'email', v_email,
      'role', v_role,
      'account_type', v_account_type
    )
  );

  RETURN v_user_id;
END;
$$;

GRANT EXECUTE ON FUNCTION public.admin_create_user(TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, BOOLEAN) TO authenticated;


-- >>> FILE: 006_realtime_chat.sql
-- =============================================================================
-- Socotra Market (سوق سقطرى) - Real-time In-Platform Chat Module
-- Supports:
--   1) Customer <-> Platform Manager / Support ('support')
--   2) Customer <-> Store Owner / Real Estate Office ('store')
-- =============================================================================

-- -----------------------------------------------------------------------------
-- 1. Chat Conversations Table
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.chat_conversations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  conversation_type TEXT NOT NULL CHECK (conversation_type IN ('support', 'store')),
  customer_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  store_id UUID REFERENCES public.stores(id) ON DELETE CASCADE,
  subject TEXT,
  last_message_preview TEXT,
  last_message_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  customer_unread_count INTEGER NOT NULL DEFAULT 0 CHECK (customer_unread_count >= 0),
  staff_unread_count INTEGER NOT NULL DEFAULT 0 CHECK (staff_unread_count >= 0),
  status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'closed')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT chat_conv_store_required CHECK (
    (conversation_type = 'support' AND store_id IS NULL)
    OR (conversation_type = 'store' AND store_id IS NOT NULL)
  )
);

-- One continuous support chat per customer
CREATE UNIQUE INDEX IF NOT EXISTS idx_chat_unique_support_per_customer
  ON public.chat_conversations(customer_id)
  WHERE conversation_type = 'support';

-- One continuous chat per (customer, store)
CREATE UNIQUE INDEX IF NOT EXISTS idx_chat_unique_store_per_customer
  ON public.chat_conversations(customer_id, store_id)
  WHERE conversation_type = 'store' AND store_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_chat_conv_customer ON public.chat_conversations(customer_id, last_message_at DESC);
CREATE INDEX IF NOT EXISTS idx_chat_conv_store ON public.chat_conversations(store_id, last_message_at DESC) WHERE store_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_chat_conv_type ON public.chat_conversations(conversation_type, last_message_at DESC);

-- -----------------------------------------------------------------------------
-- 2. Chat Messages Table
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.chat_messages (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  conversation_id UUID NOT NULL REFERENCES public.chat_conversations(id) ON DELETE CASCADE,
  sender_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  sender_role TEXT NOT NULL CHECK (sender_role IN ('customer', 'store', 'admin')),
  body TEXT NOT NULL CHECK (char_length(trim(body)) >= 1 AND char_length(body) <= 2000),
  is_read BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_chat_messages_conv ON public.chat_messages(conversation_id, created_at ASC);

-- -----------------------------------------------------------------------------
-- 3. Access Control Helper & Auto-Update Trigger
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.can_access_chat_conversation(p_conv_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
VOLATILE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.chat_conversations c
    WHERE c.id = p_conv_id
      AND (
        c.customer_id = auth.uid()
        OR (c.conversation_type = 'support' AND public.is_moderator_or_admin())
        OR (
          c.conversation_type = 'store'
          AND c.store_id IS NOT NULL
          AND (public.can_manage_store(c.store_id) OR public.is_super_admin())
        )
      )
  );
$$;

CREATE OR REPLACE FUNCTION public.handle_new_chat_message()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  UPDATE public.chat_conversations
  SET
    last_message_preview = left(trim(NEW.body), 120),
    last_message_at = NEW.created_at,
    staff_unread_count = CASE
      WHEN NEW.sender_role = 'customer' THEN staff_unread_count + 1
      ELSE staff_unread_count
    END,
    customer_unread_count = CASE
      WHEN NEW.sender_role IN ('store', 'admin') THEN customer_unread_count + 1
      ELSE customer_unread_count
    END
  WHERE id = NEW.conversation_id;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_handle_new_chat_message ON public.chat_messages;
CREATE TRIGGER trg_handle_new_chat_message
  AFTER INSERT ON public.chat_messages
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_chat_message();

-- Safe RPC to reset unread count for current reader
CREATE OR REPLACE FUNCTION public.mark_chat_conversation_read(
  p_conversation_id UUID,
  p_reader_side TEXT
)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NOT public.can_access_chat_conversation(p_conversation_id) THEN
    RETURN;
  END IF;

  IF p_reader_side = 'customer' THEN
    UPDATE public.chat_conversations
    SET customer_unread_count = 0
    WHERE id = p_conversation_id AND customer_id = auth.uid();

    UPDATE public.chat_messages
    SET is_read = TRUE
    WHERE conversation_id = p_conversation_id
      AND sender_role IN ('store', 'admin')
      AND is_read = FALSE;
  ELSIF p_reader_side = 'staff' THEN
    UPDATE public.chat_conversations
    SET staff_unread_count = 0
    WHERE id = p_conversation_id;

    UPDATE public.chat_messages
    SET is_read = TRUE
    WHERE conversation_id = p_conversation_id
      AND sender_role = 'customer'
      AND is_read = FALSE;
  END IF;
END;
$$;

GRANT EXECUTE ON FUNCTION public.mark_chat_conversation_read(UUID, TEXT) TO authenticated;

-- -----------------------------------------------------------------------------
-- 4. Row Level Security Policies
-- -----------------------------------------------------------------------------
ALTER TABLE public.chat_conversations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.chat_messages ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Participants view own chat conversations" ON public.chat_conversations;
CREATE POLICY "Participants view own chat conversations"
  ON public.chat_conversations FOR SELECT
  USING (
    customer_id = auth.uid()
    OR (conversation_type = 'support' AND public.is_moderator_or_admin())
    OR (
      conversation_type = 'store'
      AND store_id IS NOT NULL
      AND (public.can_manage_store(store_id) OR public.is_super_admin())
    )
  );

DROP POLICY IF EXISTS "Authenticated users start chat conversations" ON public.chat_conversations;
CREATE POLICY "Authenticated users start chat conversations"
  ON public.chat_conversations FOR INSERT
  WITH CHECK (
    auth.uid() = customer_id
    AND EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid() AND is_banned = FALSE)
  );

DROP POLICY IF EXISTS "Participants update chat conversation status" ON public.chat_conversations;
CREATE POLICY "Participants update chat conversation status"
  ON public.chat_conversations FOR UPDATE
  USING (
    customer_id = auth.uid()
    OR (conversation_type = 'support' AND public.is_moderator_or_admin())
    OR (
      conversation_type = 'store'
      AND store_id IS NOT NULL
      AND (public.can_manage_store(store_id) OR public.is_super_admin())
    )
  )
  WITH CHECK (
    customer_id = auth.uid()
    OR (conversation_type = 'support' AND public.is_moderator_or_admin())
    OR (
      conversation_type = 'store'
      AND store_id IS NOT NULL
      AND (public.can_manage_store(store_id) OR public.is_super_admin())
    )
  );

DROP POLICY IF EXISTS "Participants view chat messages" ON public.chat_messages;
CREATE POLICY "Participants view chat messages"
  ON public.chat_messages FOR SELECT
  USING (public.can_access_chat_conversation(conversation_id));

DROP POLICY IF EXISTS "Participants send chat messages" ON public.chat_messages;
CREATE POLICY "Participants send chat messages"
  ON public.chat_messages FOR INSERT
  WITH CHECK (
    auth.uid() = sender_id
    AND public.can_access_chat_conversation(conversation_id)
  );

-- -----------------------------------------------------------------------------
-- 5. Enable Supabase Realtime for Live Messaging
-- -----------------------------------------------------------------------------
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_publication WHERE pubname = 'supabase_realtime') THEN
    IF NOT EXISTS (
      SELECT 1 FROM pg_publication_tables
      WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = 'chat_messages'
    ) THEN
      ALTER PUBLICATION supabase_realtime ADD TABLE public.chat_messages;
    END IF;
    IF NOT EXISTS (
      SELECT 1 FROM pg_publication_tables
      WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = 'chat_conversations'
    ) THEN
      ALTER PUBLICATION supabase_realtime ADD TABLE public.chat_conversations;
    END IF;
  END IF;
END $$;


-- >>> FILE: 007_cybersecurity_defense.sql
-- =============================================================================
-- Socotra Market (سوق سقطرى) - Cybersecurity Defense & Intrusion Reporting Module
-- Tables: security_events, blocked_actors
-- RPCs: log_security_event, check_actor_blocked, check_login_rate_limit
-- =============================================================================

-- -----------------------------------------------------------------------------
-- 1. Security & Intrusion Events Table (تقارير محاولات الاختراق والهجمات)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.security_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  event_type TEXT NOT NULL CHECK (
    event_type IN (
      'brute_force_login',
      'failed_login',
      'xss_attempt',
      'sqli_probe',
      'path_traversal',
      'unauthorized_admin_access',
      'honeypot_triggered',
      'rate_limit_exceeded',
      'blocked_actor_attempt',
      'suspicious_activity'
    )
  ),
  severity TEXT NOT NULL DEFAULT 'medium' CHECK (
    severity IN ('low', 'medium', 'high', 'critical')
  ),
  actor_fingerprint TEXT,
  user_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  attempted_email TEXT,
  ip_address TEXT,
  country TEXT,
  country_code TEXT,
  city TEXT,
  isp TEXT,
  device_type TEXT,
  os_name TEXT,
  browser_name TEXT,
  user_agent TEXT,
  screen_resolution TEXT,
  timezone TEXT,
  language TEXT,
  target_path TEXT,
  payload_sample TEXT,
  action_taken TEXT NOT NULL DEFAULT 'logged' CHECK (
    action_taken IN ('logged', 'blocked', 'rate_limited', 'auto_banned')
  ),
  is_reviewed BOOLEAN NOT NULL DEFAULT FALSE,
  reviewed_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  reviewed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_security_events_created ON public.security_events(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_security_events_type ON public.security_events(event_type, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_security_events_severity ON public.security_events(severity, is_reviewed, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_security_events_ip ON public.security_events(ip_address, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_security_events_fp ON public.security_events(actor_fingerprint, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_security_events_country ON public.security_events(country);

-- -----------------------------------------------------------------------------
-- 2. Blocked Actors / IPs / Fingerprints Table (قائمة الحظر السيبراني)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.blocked_actors (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  ip_address TEXT,
  actor_fingerprint TEXT,
  country TEXT,
  device_info TEXT,
  reason TEXT NOT NULL,
  blocked_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  expires_at TIMESTAMPTZ,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT blocked_actor_identifier_required CHECK (
    ip_address IS NOT NULL OR actor_fingerprint IS NOT NULL
  )
);

CREATE INDEX IF NOT EXISTS idx_blocked_actors_active_ip
  ON public.blocked_actors(ip_address)
  WHERE is_active = TRUE AND ip_address IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_blocked_actors_active_fp
  ON public.blocked_actors(actor_fingerprint)
  WHERE is_active = TRUE AND actor_fingerprint IS NOT NULL;

-- -----------------------------------------------------------------------------
-- 3. Row Level Security (Strictly Super Admin visibility)
-- -----------------------------------------------------------------------------
ALTER TABLE public.security_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.blocked_actors ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Only super admins read security events" ON public.security_events;
CREATE POLICY "Only super admins read security events"
  ON public.security_events FOR SELECT
  USING (public.is_super_admin());

DROP POLICY IF EXISTS "Only super admins update security events" ON public.security_events;
CREATE POLICY "Only super admins update security events"
  ON public.security_events FOR UPDATE
  USING (public.is_super_admin())
  WITH CHECK (public.is_super_admin());

DROP POLICY IF EXISTS "Only super admins delete security events" ON public.security_events;
CREATE POLICY "Only super admins delete security events"
  ON public.security_events FOR DELETE
  USING (public.is_super_admin());

DROP POLICY IF EXISTS "Only super admins manage blocked actors" ON public.blocked_actors;
CREATE POLICY "Only super admins manage blocked actors"
  ON public.blocked_actors FOR ALL
  USING (public.is_super_admin())
  WITH CHECK (public.is_super_admin());

-- -----------------------------------------------------------------------------
-- 4. Safe Security RPCs (Log Intrusion + Auto-Defense + Blocklist Check)
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.log_security_event(
  p_event_type TEXT,
  p_severity TEXT DEFAULT 'medium',
  p_actor_fingerprint TEXT DEFAULT NULL,
  p_attempted_email TEXT DEFAULT NULL,
  p_ip_address TEXT DEFAULT NULL,
  p_country TEXT DEFAULT NULL,
  p_country_code TEXT DEFAULT NULL,
  p_city TEXT DEFAULT NULL,
  p_isp TEXT DEFAULT NULL,
  p_device_type TEXT DEFAULT NULL,
  p_os_name TEXT DEFAULT NULL,
  p_browser_name TEXT DEFAULT NULL,
  p_user_agent TEXT DEFAULT NULL,
  p_screen_resolution TEXT DEFAULT NULL,
  p_timezone TEXT DEFAULT NULL,
  p_language TEXT DEFAULT NULL,
  p_target_path TEXT DEFAULT NULL,
  p_payload_sample TEXT DEFAULT NULL,
  p_action_taken TEXT DEFAULT 'logged'
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_event_id UUID;
  v_recent_critical INTEGER := 0;
  v_auto_blocked BOOLEAN := FALSE;
  v_clean_type TEXT;
  v_clean_severity TEXT;
  v_clean_action TEXT;
BEGIN
  v_clean_type := CASE
    WHEN p_event_type IN (
      'brute_force_login', 'failed_login', 'xss_attempt', 'sqli_probe',
      'path_traversal', 'unauthorized_admin_access', 'honeypot_triggered',
      'rate_limit_exceeded', 'blocked_actor_attempt', 'suspicious_activity'
    ) THEN p_event_type
    ELSE 'suspicious_activity'
  END;

  v_clean_severity := CASE
    WHEN p_severity IN ('low', 'medium', 'high', 'critical') THEN p_severity
    ELSE 'medium'
  END;

  v_clean_action := CASE
    WHEN p_action_taken IN ('logged', 'blocked', 'rate_limited', 'auto_banned') THEN p_action_taken
    ELSE 'logged'
  END;

  INSERT INTO public.security_events (
    event_type, severity, actor_fingerprint, user_id, attempted_email,
    ip_address, country, country_code, city, isp,
    device_type, os_name, browser_name, user_agent,
    screen_resolution, timezone, language,
    target_path, payload_sample, action_taken
  )
  VALUES (
    v_clean_type,
    v_clean_severity,
    left(p_actor_fingerprint, 120),
    auth.uid(),
    left(p_attempted_email, 160),
    left(p_ip_address, 64),
    left(p_country, 80),
    left(p_country_code, 8),
    left(p_city, 80),
    left(p_isp, 120),
    left(p_device_type, 40),
    left(p_os_name, 60),
    left(p_browser_name, 60),
    left(p_user_agent, 300),
    left(p_screen_resolution, 40),
    left(p_timezone, 80),
    left(p_language, 40),
    left(p_target_path, 220),
    left(p_payload_sample, 240),
    v_clean_action
  )
  RETURNING id INTO v_event_id;

  -- Active Cyber Defense: Auto-block attacker after 5+ high/critical attacks within 15 minutes
  IF v_clean_severity IN ('high', 'critical')
     AND (p_actor_fingerprint IS NOT NULL OR p_ip_address IS NOT NULL)
     AND NOT public.is_super_admin() THEN

    SELECT COUNT(*) INTO v_recent_critical
    FROM public.security_events
    WHERE severity IN ('high', 'critical')
      AND created_at > NOW() - INTERVAL '15 minutes'
      AND (
        (p_actor_fingerprint IS NOT NULL AND actor_fingerprint = p_actor_fingerprint)
        OR (p_ip_address IS NOT NULL AND ip_address = p_ip_address)
      );

    IF v_recent_critical >= 5 THEN
      IF NOT EXISTS (
        SELECT 1 FROM public.blocked_actors
        WHERE is_active = TRUE
          AND (expires_at IS NULL OR expires_at > NOW())
          AND (
            (p_actor_fingerprint IS NOT NULL AND actor_fingerprint = p_actor_fingerprint)
            OR (p_ip_address IS NOT NULL AND ip_address = p_ip_address)
          )
      ) THEN
        INSERT INTO public.blocked_actors (
          ip_address, actor_fingerprint, country, device_info, reason, expires_at
        )
        VALUES (
          left(p_ip_address, 64),
          left(p_actor_fingerprint, 120),
          left(p_country, 80),
          left(coalesce(p_device_type, '') || ' • ' || coalesce(p_os_name, '') || ' • ' || coalesce(p_browser_name, ''), 160),
          'حظر تلقائي من نظام الدفاع السيبراني بسبب تكرار محاولات الاختراق (' || v_clean_type || ')',
          NOW() + INTERVAL '24 hours'
        );
        v_auto_blocked := TRUE;
      END IF;
    END IF;
  END IF;

  RETURN jsonb_build_object(
    'event_id', v_event_id,
    'auto_blocked', v_auto_blocked
  );
END;
$$;

GRANT EXECUTE ON FUNCTION public.log_security_event(
  TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT,
  TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT
) TO anon, authenticated;

-- RPC: Check if current IP or device fingerprint is blocked by Cyber Defense
CREATE OR REPLACE FUNCTION public.check_actor_blocked(
  p_actor_fingerprint TEXT DEFAULT NULL,
  p_ip_address TEXT DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_block RECORD;
BEGIN
  -- Never lock out an authenticated Super Admin
  IF public.is_super_admin() THEN
    RETURN jsonb_build_object('blocked', FALSE);
  END IF;

  SELECT reason, expires_at INTO v_block
  FROM public.blocked_actors
  WHERE is_active = TRUE
    AND (expires_at IS NULL OR expires_at > NOW())
    AND (
      (p_actor_fingerprint IS NOT NULL AND actor_fingerprint = p_actor_fingerprint)
      OR (p_ip_address IS NOT NULL AND ip_address = p_ip_address)
    )
  ORDER BY created_at DESC
  LIMIT 1;

  IF FOUND THEN
    RETURN jsonb_build_object(
      'blocked', TRUE,
      'reason', v_block.reason,
      'expires_at', v_block.expires_at
    );
  END IF;

  RETURN jsonb_build_object('blocked', FALSE);
END;
$$;

GRANT EXECUTE ON FUNCTION public.check_actor_blocked(TEXT, TEXT) TO anon, authenticated;

-- RPC: Check login brute-force rate limit (max 5 failed attempts per 15 min)
CREATE OR REPLACE FUNCTION public.check_login_rate_limit(
  p_actor_fingerprint TEXT,
  p_email TEXT DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_attempts INTEGER := 0;
BEGIN
  SELECT COUNT(*) INTO v_attempts
  FROM public.security_events
  WHERE event_type IN ('failed_login', 'brute_force_login')
    AND created_at > NOW() - INTERVAL '15 minutes'
    AND (
      actor_fingerprint = p_actor_fingerprint
      OR (p_email IS NOT NULL AND lower(attempted_email) = lower(trim(p_email)))
    );

  RETURN jsonb_build_object(
    'attempts', v_attempts,
    'locked', v_attempts >= 5,
    'remaining', GREATEST(0, 5 - v_attempts)
  );
END;
$$;

GRANT EXECUTE ON FUNCTION public.check_login_rate_limit(TEXT, TEXT) TO anon, authenticated;


-- >>> FILE: 008_harden_profiles_privacy.sql
-- =============================================================================
-- Socotra Market (سوق سقطرى) - Profiles Column Privacy Hardening
-- Prevents anonymous attackers from scraping emails, phones, or admin roles
-- while keeping public seller display info (name, avatar, verified badge) working.
-- =============================================================================

-- Explicit least-privilege for anonymous role on profiles
REVOKE ALL ON public.profiles FROM anon;
GRANT SELECT (id, full_name, avatar_url, is_verified, account_type, region_id, created_at)
  ON public.profiles TO anon;

-- Ensure anon cannot write directly to any sensitive tables
REVOKE INSERT, UPDATE, DELETE ON public.listings FROM anon;
REVOKE INSERT, UPDATE, DELETE ON public.stores FROM anon;
REVOKE INSERT, UPDATE, DELETE ON public.store_products FROM anon;
REVOKE INSERT, UPDATE, DELETE ON public.admin_logs FROM anon;
REVOKE INSERT, UPDATE, DELETE ON public.security_events FROM anon;
REVOKE INSERT, UPDATE, DELETE ON public.blocked_actors FROM anon;
REVOKE INSERT, UPDATE, DELETE ON public.platform_settings FROM anon;
REVOKE INSERT, UPDATE, DELETE ON public.chat_conversations FROM anon;
REVOKE INSERT, UPDATE, DELETE ON public.chat_messages FROM anon;


-- >>> FILE: 009_currencies_and_cms.sql
-- =============================================================================
-- Socotra Market (سوق سقطرى) - Multi-Currency (YER, SAR, AED, USD) & Page CMS
-- =============================================================================

-- 1. Expand currency check constraint on listings
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'listings_currency_check'
      AND conrelid = 'public.listings'::regclass
  ) THEN
    ALTER TABLE public.listings DROP CONSTRAINT listings_currency_check;
  END IF;
END $$;

ALTER TABLE public.listings
  ADD CONSTRAINT listings_currency_check
  CHECK (currency IN ('YER', 'SAR', 'AED', 'USD'));

-- 2. Expand currency check constraint on store_products
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'store_products_currency_check'
      AND conrelid = 'public.store_products'::regclass
  ) THEN
    ALTER TABLE public.store_products DROP CONSTRAINT store_products_currency_check;
  END IF;
END $$;

ALTER TABLE public.store_products
  ADD CONSTRAINT store_products_currency_check
  CHECK (currency IN ('YER', 'SAR', 'AED', 'USD'));

-- 3. Update supported currencies & seed full editable page CMS in platform_settings
INSERT INTO public.platform_settings (key, value, description)
VALUES
  (
    'currency_rates',
    '{"default_currency": "YER", "supported": ["YER", "SAR", "AED", "USD"]}'::jsonb,
    'العملات المعتمدة في المنصة (ريال يمني، ريال سعودي، درهم إماراتي، دولار أمريكي)'
  ),
  (
    'home_content',
    '{
      "announcement_banner": "",
      "hero_badge": "المنصة المحلية الموثوقة في جزيرة سقطرى – اليمن",
      "hero_title_main": "سوق سقطرى الإلكتروني",
      "hero_title_accent": "للمستعمل والأراضي والعقارات",
      "hero_subtitle": "بيع واشترِ بسهولة وأمان في حديبو وقلنسية وجميع مناطق سقطرى. تصفّح أحدث الإعلانات المعتمدة مع تفاصيل المساحة، الموقع على الخريطة، والتواصل المباشر.",
      "hero_search_placeholder": "عمّ تبحث؟ (مثال: أرض في حديبو، آيفون، شقة للإيجار...)",
      "hero_cta_add": "أضف إعلانك الآن",
      "hero_cta_browse": "تصفح جميع الإعلانات",
      "cta_title": "ابدأ البيع أو افتح متجرك ومكتبك العقاري في سقطرى",
      "cta_subtitle": "انشر إعلاناتك الفردية، أو افتح متجراً تجارياً أو مكتباً عقارياً متكاملاً مع صفحة عامة مستقلة وإدارة منتجات وعقارات وتقييمات العملاء.",
      "about_title": "عن جزيرة سقطرى اليمنية وسوق سقطرى الإلكتروني (Socotra Market)",
      "about_body": "تجمع منصة سوق سقطرى كل ما يهم سكان وزوار جزيرة سقطرى في اليمن من بيع وشراء في سوق المستعمل، أراضي وعقارات سقطرى في حديبو وقلنسية ودكسم ونوجد وعرعر، والمتاجر والمكاتب العقارية الموثقة، إلى جانب دليل تعريفي حول معالم وصور سقطرى وشجرة دم الأخوين الفريدة."
    }'::jsonb,
    'محتوى ونصوص الصفحة الرئيسية القابلة للتعديل من مدير المنصة'
  )
ON CONFLICT (key) DO UPDATE
SET value = EXCLUDED.value,
    description = EXCLUDED.description
WHERE public.platform_settings.key = 'currency_rates';


-- >>> FILE: 010_orders_cart_and_notifications.sql
-- =============================================================================
-- Socotra Market (سوق سقطرى) - Shopping Cart Orders, Atomic Sale Stock Deduction
-- & Real-time Mobile/In-App/Email Notification System
-- =============================================================================

-- -----------------------------------------------------------------------------
-- 1. Orders & Order Items Tables (طلبات السلة والمبيعات)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.orders (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_number TEXT NOT NULL UNIQUE,
  customer_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  store_id UUID REFERENCES public.stores(id) ON DELETE SET NULL,
  seller_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  customer_name TEXT NOT NULL,
  customer_phone TEXT NOT NULL,
  delivery_address TEXT,
  notes TEXT,
  total_amount NUMERIC(14, 2) NOT NULL CHECK (total_amount >= 0),
  currency TEXT NOT NULL DEFAULT 'YER' CHECK (currency IN ('YER', 'SAR', 'AED', 'USD')),
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'confirmed_sold', 'cancelled')),
  confirmed_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  confirmed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.order_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id UUID NOT NULL REFERENCES public.orders(id) ON DELETE CASCADE,
  item_type TEXT NOT NULL CHECK (item_type IN ('store_product', 'listing')),
  product_id UUID REFERENCES public.store_products(id) ON DELETE SET NULL,
  listing_id UUID REFERENCES public.listings(id) ON DELETE SET NULL,
  title TEXT NOT NULL,
  unit_price NUMERIC(14, 2) NOT NULL CHECK (unit_price >= 0),
  currency TEXT NOT NULL DEFAULT 'YER' CHECK (currency IN ('YER', 'SAR', 'AED', 'USD')),
  quantity INTEGER NOT NULL DEFAULT 1 CHECK (quantity >= 1),
  image_url TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_orders_customer ON public.orders(customer_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_orders_store ON public.orders(store_id, created_at DESC) WHERE store_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_orders_seller ON public.orders(seller_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_order_items_order ON public.order_items(order_id);

DROP TRIGGER IF EXISTS trg_orders_updated_at ON public.orders;
CREATE TRIGGER trg_orders_updated_at
  BEFORE UPDATE ON public.orders
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- -----------------------------------------------------------------------------
-- 2. In-App / Mobile Push Notifications & Email Outbox Tables
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.notifications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  type TEXT NOT NULL CHECK (
    type IN (
      'platform_update',
      'new_order',
      'order_confirmed',
      'order_cancelled',
      'store_approved',
      'store_rejected',
      'listing_approved',
      'chat_message'
    )
  ),
  title TEXT NOT NULL,
  body TEXT NOT NULL,
  link_url TEXT,
  is_read BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.notification_outbox (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  recipient_email TEXT NOT NULL,
  subject TEXT NOT NULL,
  body TEXT NOT NULL,
  event_type TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'queued' CHECK (status IN ('queued', 'sent', 'failed')),
  error_message TEXT,
  sent_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_notifications_user ON public.notifications(user_id, is_read, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_notification_outbox_status ON public.notification_outbox(status, created_at DESC);

-- -----------------------------------------------------------------------------
-- 3. Helper: Create In-App + Email Outbox Notification Atomically
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.dispatch_user_notification(
  p_user_id UUID,
  p_type TEXT,
  p_title TEXT,
  p_body TEXT,
  p_link_url TEXT DEFAULT NULL
)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_email TEXT;
BEGIN
  IF p_user_id IS NULL THEN
    RETURN;
  END IF;

  INSERT INTO public.notifications (user_id, type, title, body, link_url)
  VALUES (p_user_id, p_type, left(p_title, 180), left(p_body, 800), p_link_url);

  SELECT email INTO v_email FROM public.profiles WHERE id = p_user_id;
  IF v_email IS NOT NULL AND trim(v_email) <> '' THEN
    INSERT INTO public.notification_outbox (user_id, recipient_email, subject, body, event_type)
    VALUES (p_user_id, v_email, left(p_title, 180), left(p_body, 1500), p_type);
  END IF;
END;
$$;

-- -----------------------------------------------------------------------------
-- 4. Automatic Notification Triggers
-- -----------------------------------------------------------------------------

-- Trigger A: Notify Store Owner / Seller on New Order
CREATE OR REPLACE FUNCTION public.notify_on_new_order()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_store_name TEXT;
  v_member RECORD;
BEGIN
  IF NEW.store_id IS NOT NULL THEN
    SELECT name INTO v_store_name FROM public.stores WHERE id = NEW.store_id;

    -- Notify store owner & managers
    FOR v_member IN
      SELECT DISTINCT uid FROM (
        SELECT owner_id AS uid FROM public.stores WHERE id = NEW.store_id
        UNION
        SELECT user_id AS uid FROM public.store_members
        WHERE store_id = NEW.store_id AND member_role IN ('owner', 'manager')
      ) t
    LOOP
      PERFORM public.dispatch_user_notification(
        v_member.uid,
        'new_order',
        'طلب شراء جديد في ' || coalesce(v_store_name, 'متجرك') || ' #' || NEW.order_number,
        'قام العميل ' || NEW.customer_name || ' (' || NEW.customer_phone || ') بإرسال طلب جديد بقيمة ' || NEW.total_amount || ' ' || NEW.currency || '. ادخل للوحة المتجر لتأكيد البيع.',
        '/store-dashboard'
      );
    END LOOP;
  ELSE
    PERFORM public.dispatch_user_notification(
      NEW.seller_id,
      'new_order',
      'طلب شراء جديد على إعلانك #' || NEW.order_number,
      'قام العميل ' || NEW.customer_name || ' (' || NEW.customer_phone || ') بطلب الشراء بقيمة ' || NEW.total_amount || ' ' || NEW.currency || '. ادخل للوحة المستخدم لتأكيد البيع.',
      '/dashboard?tab=orders'
    );
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_notify_on_new_order ON public.orders;
CREATE TRIGGER trg_notify_on_new_order
  AFTER INSERT ON public.orders
  FOR EACH ROW EXECUTE FUNCTION public.notify_on_new_order();

-- Trigger B: Notify Store Owner when Store is Approved (تأكيد فتح متجر جديد)
CREATE OR REPLACE FUNCTION public.notify_on_store_status_change()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF OLD.status IS DISTINCT FROM NEW.status THEN
    IF NEW.status = 'approved' THEN
      PERFORM public.dispatch_user_notification(
        NEW.owner_id,
        'store_approved',
        'مبارك! تم اعتماد وفتح متجرك: ' || NEW.name,
        'تمت الموافقة على متجرك «' || NEW.name || '» في سوق سقطرى وأصبح متاحاً للزوار الآن. يمكنك إدارة منتجاتك واستقبال الطلبات من لوحة المتجر.',
        '/store/' || NEW.slug
      );
    ELSIF NEW.status = 'rejected' THEN
      PERFORM public.dispatch_user_notification(
        NEW.owner_id,
        'store_rejected',
        'تحديث حول طلب فتح المتجر: ' || NEW.name,
        'تم رفض طلب المتجر مؤقتاً. السبب: ' || coalesce(NEW.rejection_reason, 'يرجى مراجعة بيانات المتجر وإعادة الإرسال.'),
        '/store-dashboard'
      );
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_notify_on_store_status_change ON public.stores;
CREATE TRIGGER trg_notify_on_store_status_change
  AFTER UPDATE ON public.stores
  FOR EACH ROW EXECUTE FUNCTION public.notify_on_store_status_change();

-- -----------------------------------------------------------------------------
-- 5. Atomic RPC: Confirm Sale & Deduct Stock from Store & Platform!
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.confirm_order_sale(p_order_id UUID)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_order RECORD;
  v_item RECORD;
  v_new_qty INTEGER;
BEGIN
  SELECT * INTO v_order
  FROM public.orders
  WHERE id = p_order_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'الطلب غير موجود';
  END IF;

  -- Permission check: only store owner/manager, individual seller, or super admin
  IF NOT (
    v_order.seller_id = auth.uid()
    OR (v_order.store_id IS NOT NULL AND public.can_manage_store(v_order.store_id))
    OR public.is_super_admin()
  ) THEN
    RAISE EXCEPTION 'غير مصرح لك بتأكيد البيع لهذا الطلب' USING ERRCODE = '42501';
  END IF;

  IF v_order.status = 'confirmed_sold' THEN
    RETURN jsonb_build_object('ok', TRUE, 'already_confirmed', TRUE);
  END IF;

  IF v_order.status = 'cancelled' THEN
    RAISE EXCEPTION 'لا يمكن تأكيد بيع طلب ملغي';
  END IF;

  -- Deduct stock for every item atomically
  FOR v_item IN
    SELECT * FROM public.order_items WHERE order_id = p_order_id
  LOOP
    IF v_item.item_type = 'store_product' AND v_item.product_id IS NOT NULL THEN
      UPDATE public.store_products
      SET
        quantity = GREATEST(0, quantity - v_item.quantity),
        availability_status = CASE
          WHEN GREATEST(0, quantity - v_item.quantity) = 0 THEN 'out_of_stock'
          WHEN GREATEST(0, quantity - v_item.quantity) <= 2 THEN 'low_stock'
          ELSE availability_status
        END
      WHERE id = v_item.product_id
      RETURNING quantity INTO v_new_qty;

    ELSIF v_item.item_type = 'listing' AND v_item.listing_id IS NOT NULL THEN
      -- Mark individual listing as sold so it leaves active marketplace feed
      UPDATE public.listings
      SET status = 'sold'
      WHERE id = v_item.listing_id;
    END IF;
  END LOOP;

  -- Mark order as confirmed_sold
  UPDATE public.orders
  SET
    status = 'confirmed_sold',
    confirmed_by = auth.uid(),
    confirmed_at = NOW()
  WHERE id = p_order_id;

  -- Notify customer
  PERFORM public.dispatch_user_notification(
    v_order.customer_id,
    'order_confirmed',
    'تم البيع وتأكيد طلبك #' || v_order.order_number,
    'تم تأكيد البيع لطلبك رقم #' || v_order.order_number || ' بقيمة ' || v_order.total_amount || ' ' || v_order.currency || '. شكراً لتسوقك عبر سوق سقطرى!',
    '/dashboard?tab=orders'
  );

  RETURN jsonb_build_object('ok', TRUE, 'status', 'confirmed_sold');
END;
$$;

GRANT EXECUTE ON FUNCTION public.confirm_order_sale(UUID) TO authenticated;

-- -----------------------------------------------------------------------------
-- 6. Super Admin RPC: Broadcast Platform Update to Users (In-App + Email Queue)
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.admin_broadcast_notification(
  p_title TEXT,
  p_body TEXT,
  p_audience TEXT DEFAULT 'all',
  p_link_url TEXT DEFAULT '/'
)
RETURNS INTEGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_rec RECORD;
  v_count INTEGER := 0;
BEGIN
  IF NOT public.is_super_admin() THEN
    RAISE EXCEPTION 'غير مصرح لك بإرسال إشعارات جماعية' USING ERRCODE = '42501';
  END IF;

  FOR v_rec IN
    SELECT p.id
    FROM public.profiles p
    WHERE p.is_banned = FALSE
      AND (
        p_audience = 'all'
        OR (p_audience = 'stores' AND EXISTS (SELECT 1 FROM public.stores s WHERE s.owner_id = p.id))
      )
  LOOP
    PERFORM public.dispatch_user_notification(
      v_rec.id,
      'platform_update',
      trim(p_title),
      trim(p_body),
      p_link_url
    );
    v_count := v_count + 1;
  END LOOP;

  INSERT INTO public.admin_logs (admin_id, action, target_type, details)
  VALUES (
    auth.uid(),
    'broadcast_notification',
    'notifications',
    jsonb_build_object('title', p_title, 'audience', p_audience, 'recipients', v_count)
  );

  RETURN v_count;
END;
$$;

GRANT EXECUTE ON FUNCTION public.admin_broadcast_notification(TEXT, TEXT, TEXT, TEXT) TO authenticated;

-- -----------------------------------------------------------------------------
-- 7. Row Level Security Policies
-- -----------------------------------------------------------------------------
ALTER TABLE public.orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.order_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notification_outbox ENABLE ROW LEVEL SECURITY;

-- Orders
DROP POLICY IF EXISTS "Order participants and store managers view orders" ON public.orders;
CREATE POLICY "Order participants and store managers view orders"
  ON public.orders FOR SELECT
  USING (
    customer_id = auth.uid()
    OR seller_id = auth.uid()
    OR (store_id IS NOT NULL AND public.can_manage_store(store_id))
    OR public.is_super_admin()
  );

DROP POLICY IF EXISTS "Authenticated users create own orders" ON public.orders;
CREATE POLICY "Authenticated users create own orders"
  ON public.orders FOR INSERT
  WITH CHECK (
    auth.uid() = customer_id
    AND EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid() AND is_banned = FALSE)
  );

DROP POLICY IF EXISTS "Participants cancel pending orders" ON public.orders;
CREATE POLICY "Participants cancel pending orders"
  ON public.orders FOR UPDATE
  USING (
    customer_id = auth.uid()
    OR seller_id = auth.uid()
    OR (store_id IS NOT NULL AND public.can_manage_store(store_id))
    OR public.is_super_admin()
  )
  WITH CHECK (
    customer_id = auth.uid()
    OR seller_id = auth.uid()
    OR (store_id IS NOT NULL AND public.can_manage_store(store_id))
    OR public.is_super_admin()
  );

-- Order Items
DROP POLICY IF EXISTS "Order participants view order items" ON public.order_items;
CREATE POLICY "Order participants view order items"
  ON public.order_items FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM public.orders o
      WHERE o.id = order_id
        AND (
          o.customer_id = auth.uid()
          OR o.seller_id = auth.uid()
          OR (o.store_id IS NOT NULL AND public.can_manage_store(o.store_id))
          OR public.is_super_admin()
        )
    )
  );

DROP POLICY IF EXISTS "Customers insert items for own orders" ON public.order_items;
CREATE POLICY "Customers insert items for own orders"
  ON public.order_items FOR INSERT
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.orders o
      WHERE o.id = order_id AND o.customer_id = auth.uid()
    )
  );

-- Notifications
DROP POLICY IF EXISTS "Users read own notifications" ON public.notifications;
CREATE POLICY "Users read own notifications"
  ON public.notifications FOR SELECT
  USING (user_id = auth.uid() OR public.is_super_admin());

DROP POLICY IF EXISTS "Users mark own notifications read" ON public.notifications;
CREATE POLICY "Users mark own notifications read"
  ON public.notifications FOR UPDATE
  USING (user_id = auth.uid())
  WITH CHECK (user_id = auth.uid());

-- Email Outbox (Super Admin only)
DROP POLICY IF EXISTS "Only super admins view email outbox" ON public.notification_outbox;
CREATE POLICY "Only super admins view email outbox"
  ON public.notification_outbox FOR SELECT
  USING (public.is_super_admin());

-- Enable Realtime on notifications & orders
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_publication WHERE pubname = 'supabase_realtime') THEN
    IF NOT EXISTS (
      SELECT 1 FROM pg_publication_tables
      WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = 'notifications'
    ) THEN
      ALTER PUBLICATION supabase_realtime ADD TABLE public.notifications;
    END IF;
    IF NOT EXISTS (
      SELECT 1 FROM pg_publication_tables
      WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = 'orders'
    ) THEN
      ALTER PUBLICATION supabase_realtime ADD TABLE public.orders;
    END IF;
  END IF;
END $$;


-- >>> FILE: 011_official_invoices.sql
-- =============================================================================
-- Socotra Market (سوق سقطرى) - Official Sales Invoices, Admin Approval & Template
-- =============================================================================

-- 1. Extend orders table with official invoice fields
ALTER TABLE public.orders
  ADD COLUMN IF NOT EXISTS invoice_number TEXT UNIQUE,
  ADD COLUMN IF NOT EXISTS invoice_status TEXT NOT NULL DEFAULT 'none'
    CHECK (invoice_status IN ('none', 'pending_admin_approval', 'approved', 'rejected')),
  ADD COLUMN IF NOT EXISTS invoice_approved_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS invoice_approved_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS invoice_admin_notes TEXT;

CREATE INDEX IF NOT EXISTS idx_orders_invoice_status
  ON public.orders(invoice_status, created_at DESC);

-- 2. Extend notification types to include invoice_approved & invoice_pending_admin
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'notifications_type_check'
      AND conrelid = 'public.notifications'::regclass
  ) THEN
    ALTER TABLE public.notifications DROP CONSTRAINT notifications_type_check;
  END IF;
END $$;

ALTER TABLE public.notifications
  ADD CONSTRAINT notifications_type_check
  CHECK (
    type IN (
      'platform_update',
      'new_order',
      'order_confirmed',
      'order_cancelled',
      'store_approved',
      'store_rejected',
      'listing_approved',
      'chat_message',
      'invoice_pending_admin',
      'invoice_approved'
    )
  );

-- 3. Upgrade confirm_order_sale() to generate invoice_number & queue for Admin approval
CREATE OR REPLACE FUNCTION public.confirm_order_sale(p_order_id UUID)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_order RECORD;
  v_item RECORD;
  v_new_qty INTEGER;
  v_inv_number TEXT;
  v_admin RECORD;
BEGIN
  SELECT * INTO v_order
  FROM public.orders
  WHERE id = p_order_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'الطلب غير موجود';
  END IF;

  IF NOT (
    v_order.seller_id = auth.uid()
    OR (v_order.store_id IS NOT NULL AND public.can_manage_store(v_order.store_id))
    OR public.is_super_admin()
  ) THEN
    RAISE EXCEPTION 'غير مصرح لك بتأكيد البيع لهذا الطلب' USING ERRCODE = '42501';
  END IF;

  IF v_order.status = 'confirmed_sold' THEN
    RETURN jsonb_build_object(
      'ok', TRUE,
      'already_confirmed', TRUE,
      'invoice_number', v_order.invoice_number
    );
  END IF;

  IF v_order.status = 'cancelled' THEN
    RAISE EXCEPTION 'لا يمكن تأكيد بيع طلب ملغي';
  END IF;

  -- Deduct stock atomically
  FOR v_item IN
    SELECT * FROM public.order_items WHERE order_id = p_order_id
  LOOP
    IF v_item.item_type = 'store_product' AND v_item.product_id IS NOT NULL THEN
      UPDATE public.store_products
      SET
        quantity = GREATEST(0, quantity - v_item.quantity),
        availability_status = CASE
          WHEN GREATEST(0, quantity - v_item.quantity) = 0 THEN 'out_of_stock'
          WHEN GREATEST(0, quantity - v_item.quantity) <= 2 THEN 'low_stock'
          ELSE availability_status
        END
      WHERE id = v_item.product_id
      RETURNING quantity INTO v_new_qty;
    ELSIF v_item.item_type = 'listing' AND v_item.listing_id IS NOT NULL THEN
      UPDATE public.listings
      SET status = 'sold'
      WHERE id = v_item.listing_id;
    END IF;
  END LOOP;

  -- Generate official invoice number
  v_inv_number := 'INV-' || to_char(NOW(), 'YYYYMMDD') || '-' || upper(substring(replace(p_order_id::text, '-', ''), 1, 5));

  -- Mark order sold & queue invoice for Platform Manager approval
  UPDATE public.orders
  SET
    status = 'confirmed_sold',
    confirmed_by = auth.uid(),
    confirmed_at = NOW(),
    invoice_number = coalesce(invoice_number, v_inv_number),
    invoice_status = CASE
      WHEN public.is_super_admin() THEN 'approved'
      ELSE 'pending_admin_approval'
    END,
    invoice_approved_by = CASE WHEN public.is_super_admin() THEN auth.uid() ELSE NULL END,
    invoice_approved_at = CASE WHEN public.is_super_admin() THEN NOW() ELSE NULL END
  WHERE id = p_order_id;

  -- Notify customer
  PERFORM public.dispatch_user_notification(
    v_order.customer_id,
    'order_confirmed',
    'تم البيع وتأكيد طلبك #' || v_order.order_number,
    'تم تأكيد البيع وإصدار الفاتورة رقم ' || v_inv_number || ' وهي بانتظار اعتماد الصرف الرسمي من مدير المنصة لتحميلها بصيغة PDF.',
    '/dashboard?tab=orders'
  );

  -- Notify Super Admins to approve/release the official invoice
  FOR v_admin IN
    SELECT id FROM public.profiles
    WHERE role IN ('super_admin', 'admin') AND is_banned = FALSE
  LOOP
    PERFORM public.dispatch_user_notification(
      v_admin.id,
      'invoice_pending_admin',
      'فاتورة بيع جديدة بانتظار اعتماد الصرف: ' || v_inv_number,
      'تم تأكيد بيع للطلب #' || v_order.order_number || ' بقيمة ' || v_order.total_amount || ' ' || v_order.currency || '. ادخل للوحة الإدارة لتأكيد صرف الفاتورة الرسمية.',
      '/admin'
    );
  END LOOP;

  RETURN jsonb_build_object(
    'ok', TRUE,
    'status', 'confirmed_sold',
    'invoice_number', v_inv_number
  );
END;
$$;

-- 4. Super Admin RPC: Approve or Reject Official Invoice Release (تأكيد صرف الفاتورة)
CREATE OR REPLACE FUNCTION public.admin_review_invoice(
  p_order_id UUID,
  p_approved BOOLEAN,
  p_notes TEXT DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_order RECORD;
  v_inv_number TEXT;
BEGIN
  IF NOT public.is_super_admin() THEN
    RAISE EXCEPTION 'غير مصرح لك: اعتماد صرف الفواتير متاح لمدير المنصة فقط' USING ERRCODE = '42501';
  END IF;

  SELECT * INTO v_order FROM public.orders WHERE id = p_order_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'الطلب غير موجود';
  END IF;

  v_inv_number := coalesce(
    v_order.invoice_number,
    'INV-' || to_char(NOW(), 'YYYYMMDD') || '-' || upper(substring(replace(p_order_id::text, '-', ''), 1, 5))
  );

  UPDATE public.orders
  SET
    invoice_number = v_inv_number,
    invoice_status = CASE WHEN p_approved THEN 'approved' ELSE 'rejected' END,
    invoice_approved_by = auth.uid(),
    invoice_approved_at = NOW(),
    invoice_admin_notes = NULLIF(trim(coalesce(p_notes, '')), '')
  WHERE id = p_order_id;

  IF p_approved THEN
    -- Notify Customer that PDF invoice is approved & ready to download
    PERFORM public.dispatch_user_notification(
      v_order.customer_id,
      'invoice_approved',
      'تم اعتماد وصرف فاتورتك الرسمية #' || v_inv_number,
      'اعتمد مدير منصة سوق سقطرى صرف فاتورة الشراء رقم ' || v_inv_number || '. يمكنك الآن عرضها وتحميلها بصيغة PDF من لوحة المستخدم.',
      '/dashboard?tab=orders'
    );

    -- Also notify Seller / Store Owner
    IF v_order.seller_id IS DISTINCT FROM v_order.customer_id THEN
      PERFORM public.dispatch_user_notification(
        v_order.seller_id,
        'invoice_approved',
        'تم اعتماد صرف الفاتورة الرسمية #' || v_inv_number,
        'تم اعتماد الفاتورة الرسمية للطلب #' || v_order.order_number || ' من إدارة المنصة وهي متاحة الآن للطباعة والتحميل PDF.',
        CASE WHEN v_order.store_id IS NOT NULL THEN '/store-dashboard' ELSE '/dashboard?tab=orders' END
      );
    END IF;
  END IF;

  INSERT INTO public.admin_logs (admin_id, action, target_type, target_id, details)
  VALUES (
    auth.uid(),
    CASE WHEN p_approved THEN 'approve_invoice' ELSE 'reject_invoice' END,
    'order',
    p_order_id,
    jsonb_build_object('invoice_number', v_inv_number, 'notes', p_notes)
  );

  RETURN jsonb_build_object('ok', TRUE, 'invoice_number', v_inv_number);
END;
$$;

GRANT EXECUTE ON FUNCTION public.admin_review_invoice(UUID, BOOLEAN, TEXT) TO authenticated;

-- 5. Default Official Invoice Template in platform_settings
INSERT INTO public.platform_settings (key, value, description)
VALUES (
  'invoice_template',
  '{
    "header_title": "فاتورة بيع رسمية معتمدة",
    "subtitle": "منصة سوق سقطرى الإلكتروني – أرخبيل سقطرى، الجمهورية اليمنية",
    "logo_url": "",
    "stamp_text": "معتمدة ومصروفة رسمياً من إدارة سوق سقطرى",
    "company_address": "حديبو – محافظة أرخبيل سقطرى – الجمهورية اليمنية",
    "company_phone": "+967 770 000 000",
    "company_email": "support@socotramarket.ye",
    "registration_no": "SOCOTRA-MKT-2026",
    "agreement_title": "اتفاقية البيع والشروط الرسمية",
    "agreement_terms": "1. تُعد هذه الفاتورة وثيقة رسمية معتمدة تثبت إتمام عملية البيع عبر منصة سوق سقطرى (Socotra Market) وتأكيد البائع والمشتري للبيانات والأسعار الموضحة أعلاه.\n2. يتحمل البائع/المتجر كامل المسؤولية عن مطابقة المنتج أو العقار للمواصفات المتفق عليها وتسليمه للمشتري بحالة سليمة.\n3. يلتزم المشتري بمعاينة السلعة عند الاستلام، وتكون المنصة جهة وسيطة وموثِّقة للعملية وفق سياسات سوق سقطرى.\n4. أي نزاع يُحل ودياً عبر إدارة سوق سقطرى أو وفق الأنظمة المعمول بها في الجمهورية اليمنية.",
    "footer_note": "تم إصدار هذه الفاتورة إلكترونياً عبر منصة سوق سقطرى وهي صالحة ومعتمدة بعد توثيق الصرف من مدير المنصة.",
    "show_stamp": true,
    "show_signatures": true
  }'::jsonb,
  'قالب الفاتورة الرسمية القابل للتعديل من مدير المنصة (الشعار، البيانات، الختم، والاتفاقية)'
)
ON CONFLICT (key) DO NOTHING;


-- >>> FILE: 012_payment_transfers.sql
-- =============================================================================
-- SOCOTRA MARKET - Migration 012
-- Local Yemen / Socotra Payment Methods & Transfer Receipt Proof
-- Supports: Cash on Delivery, Al-Kuraimi, Al-Omqi, Al-Najm, Bank Transfer
-- Idempotent & safe to re-run
-- =============================================================================

ALTER TABLE public.orders
  ADD COLUMN IF NOT EXISTS payment_method TEXT NOT NULL DEFAULT 'cash_on_delivery',
  ADD COLUMN IF NOT EXISTS payment_reference TEXT,
  ADD COLUMN IF NOT EXISTS payment_receipt_url TEXT;

DO $$
BEGIN
  IF EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conname = 'orders_payment_method_check'
      AND conrelid = 'public.orders'::regclass
  ) THEN
    ALTER TABLE public.orders DROP CONSTRAINT orders_payment_method_check;
  END IF;

  ALTER TABLE public.orders
    ADD CONSTRAINT orders_payment_method_check
    CHECK (payment_method IN ('cash_on_delivery', 'kuraimi', 'omqi', 'najm', 'bank_transfer'));
END $$;

CREATE INDEX IF NOT EXISTS idx_orders_payment_method
  ON public.orders (payment_method, created_at DESC);


-- >>> FILE: 013_google_oauth_and_email_confirm.sql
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


-- >>> FILE: 014_additional_commercial_sections.sql
-- =============================================================================
-- SOCOTRA MARKET - Migration 014
-- 16 Additional Commercial & Service Sections (Sections 5..20) + 87 Subcategories
-- Preserves all 4 original sections, tables, listings, and data intact.
-- Idempotent & safe to re-run without duplicating rows.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- 1. Expand section_type & listing_type CHECK constraints dynamically
-- -----------------------------------------------------------------------------
DO $$
DECLARE
  v_con RECORD;
BEGIN
  -- Drop existing section_type CHECK constraints on public.categories
  FOR v_con IN
    SELECT conname
    FROM pg_constraint
    WHERE conrelid = 'public.categories'::regclass
      AND contype = 'c'
      AND pg_get_constraintdef(oid) ILIKE '%section_type%'
  LOOP
    EXECUTE format('ALTER TABLE public.categories DROP CONSTRAINT IF EXISTS %I', v_con.conname);
  END LOOP;

  ALTER TABLE public.categories
    ADD CONSTRAINT categories_section_type_check
    CHECK (section_type IN (
      'used', 'lands', 'real_estate_sale', 'real_estate_rent',
      'fashion', 'electronics', 'groceries', 'spare_parts',
      'services', 'jobs', 'tourism', 'fishing',
      'agriculture', 'restaurants', 'home_decor', 'health_beauty',
      'education', 'events', 'transport', 'community'
    ));

  -- Drop existing section_type CHECK constraints on public.listings
  FOR v_con IN
    SELECT conname
    FROM pg_constraint
    WHERE conrelid = 'public.listings'::regclass
      AND contype = 'c'
      AND pg_get_constraintdef(oid) ILIKE '%section_type%'
  LOOP
    EXECUTE format('ALTER TABLE public.listings DROP CONSTRAINT IF EXISTS %I', v_con.conname);
  END LOOP;

  ALTER TABLE public.listings
    ADD CONSTRAINT listings_section_type_check
    CHECK (section_type IN (
      'used', 'lands', 'real_estate_sale', 'real_estate_rent',
      'fashion', 'electronics', 'groceries', 'spare_parts',
      'services', 'jobs', 'tourism', 'fishing',
      'agriculture', 'restaurants', 'home_decor', 'health_beauty',
      'education', 'events', 'transport', 'community'
    ));

  -- Expand listing_type CHECK constraint on public.listings to include service/job/announcement
  FOR v_con IN
    SELECT conname
    FROM pg_constraint
    WHERE conrelid = 'public.listings'::regclass
      AND contype = 'c'
      AND pg_get_constraintdef(oid) ILIKE '%listing_type%'
  LOOP
    EXECUTE format('ALTER TABLE public.listings DROP CONSTRAINT IF EXISTS %I', v_con.conname);
  END LOOP;

  ALTER TABLE public.listings
    ADD CONSTRAINT listings_listing_type_check
    CHECK (listing_type IN ('sale', 'rent', 'service', 'job', 'announcement'));
END $$;

-- -----------------------------------------------------------------------------
-- 2. Seed 16 New Main Sections (parent_id IS NULL, sort_order 5..20)
--    Admin can toggle is_active on any root section to enable/disable it live!
-- -----------------------------------------------------------------------------
INSERT INTO public.categories (parent_id, section_type, name_ar, name_en, slug, icon, description, sort_order, is_active)
VALUES
  (NULL, 'fashion', 'الملابس والأزياء', 'Fashion & Apparel', 'fashion-main', 'Shirt', 'ملابس رجالية ونسائية وأطفال وأحذية وحقائب وعطور وإكسسوارات', 5, TRUE),
  (NULL, 'electronics', 'الإلكترونيات والأجهزة الجديدة', 'New Electronics & Appliances', 'electronics-main', 'Smartphone', 'هواتف ذكية، حواسيب ولابتوبات، تلفزيونات، أجهزة منزلية وإكسسوارات', 6, TRUE),
  (NULL, 'groceries', 'المواد الغذائية والتموينات', 'Groceries & Food Supplies', 'groceries-main', 'ShoppingBasket', 'بقالات وسوبر ماركت، مواد غذائية، خضروات وفواكه، لحوم وأسماك ومخبوزات', 7, TRUE),
  (NULL, 'spare_parts', 'قطع الغيار والمعدات', 'Spare Parts & Equipment', 'spare-parts-main', 'Wrench', 'قطع غيار السيارات، إطارات وبطاريات، زيوت ومحركات، ومعدات بناء وأدوات', 8, TRUE),
  (NULL, 'services', 'الخدمات المهنية والصيانة', 'Professional Services & Maintenance', 'services-main', 'Hammer', 'صيانة هواتف وحواسيب، كهرباء وسباكة، تكييف، بناء ودهان، تصميم وبرمجة وتصوير', 9, TRUE),
  (NULL, 'jobs', 'الوظائف وفرص العمل', 'Jobs & Careers', 'jobs-main', 'Briefcase', 'وظائف شاغرة، طلب موظفين، فرص تدريب، أعمال حرة ونشر السير الذاتية', 10, TRUE),
  (NULL, 'tourism', 'السياحة والسفر', 'Tourism & Travel', 'tourism-main', 'Compass', 'رحلات سقطرى السياحية، مرشدون، فنادق وإقامة، تأجير سيارات ومعدات تخييم', 11, TRUE),
  (NULL, 'fishing', 'الصيد والمنتجات البحرية', 'Fishing & Marine Products', 'fishing-main', 'Anchor', 'أسماك ومنتجات بحرية طازجة، معدات وشباك صيد، قوارب ومحركات بحرية', 12, TRUE),
  (NULL, 'agriculture', 'الزراعة والثروة الحيوانية', 'Agriculture & Livestock', 'agriculture-main', 'Sprout', 'منتجات زراعية، مواشي وأغنام وماعز، أعلاف وبذور، معدات زراعية وعسل سقطرى', 13, TRUE),
  (NULL, 'restaurants', 'المطاعم والمأكولات', 'Restaurants & Food', 'restaurants-main', 'Utensils', 'مطاعم، مقاهي، وجبات منزلية، حلويات ومخبوزات وطلبات الطعام', 14, TRUE),
  (NULL, 'home_decor', 'المنزل والأثاث والديكور', 'Home, Furniture & Decor', 'home-decor-main', 'Sofa', 'أثاث جديد، مطابخ، ستائر وسجاد، إنارة، ديكورات وأدوات منزلية', 15, TRUE),
  (NULL, 'health_beauty', 'الصحة والجمال والعناية الشخصية', 'Health, Beauty & Personal Care', 'health-beauty-main', 'Sparkles', 'مستحضرات تجميل، عناية بالبشرة والشعر، صالونات حلاقة وتجميل ومستلزمات شخصية', 16, TRUE),
  (NULL, 'education', 'التعليم والطلاب', 'Education & Students', 'education-main', 'GraduationCap', 'كتب ومراجع، أدوات مدرسية، دروس خصوصية، دورات تدريبية ومنح تعليمية', 17, TRUE),
  (NULL, 'events', 'المناسبات والفعاليات', 'Events & Celebrations', 'events-main', 'PartyPopper', 'قاعات مناسبات، تنظيم حفلات، تصوير، تأجير مستلزمات حفلات وخدمات ضيافة', 18, TRUE),
  (NULL, 'transport', 'النقل والتوصيل', 'Transport & Delivery', 'transport-main', 'Truck', 'نقل أفراد، توصيل طلبات، نقل بضائع، تأجير وسائل نقل وخدمات السائقين', 19, TRUE),
  (NULL, 'community', 'الإعلانات العامة والمجتمعية', 'General & Community', 'community-main', 'Megaphone', 'مفقودات وموجودات، إعلانات محلية، مبادرات تطوعية وفعاليات مجتمعية', 20, TRUE)
ON CONFLICT (slug) DO UPDATE SET
  name_ar = EXCLUDED.name_ar,
  name_en = EXCLUDED.name_en,
  icon = EXCLUDED.icon,
  description = EXCLUDED.description,
  sort_order = EXCLUDED.sort_order;

-- -----------------------------------------------------------------------------
-- 3. Seed All 87 Subcategories linked to their parent main section
-- -----------------------------------------------------------------------------
DO $$
DECLARE
  v_parent_id UUID;
BEGIN
  -- 5. الملابس والأزياء (fashion)
  SELECT id INTO v_parent_id FROM public.categories WHERE slug = 'fashion-main';
  INSERT INTO public.categories (parent_id, section_type, name_ar, name_en, slug, icon, sort_order) VALUES
    (v_parent_id, 'fashion', 'ملابس رجالية', 'Men Clothing', 'fashion-men', 'Shirt', 1),
    (v_parent_id, 'fashion', 'ملابس نسائية', 'Women Clothing', 'fashion-women', 'Shirt', 2),
    (v_parent_id, 'fashion', 'ملابس أطفال', 'Kids Clothing', 'fashion-kids', 'Shirt', 3),
    (v_parent_id, 'fashion', 'أحذية وحقائب', 'Shoes & Bags', 'fashion-shoes-bags', 'ShoppingBag', 4),
    (v_parent_id, 'fashion', 'عطور وإكسسوارات', 'Perfumes & Accessories', 'fashion-perfumes-accessories', 'Sparkles', 5)
  ON CONFLICT (slug) DO UPDATE SET parent_id = EXCLUDED.parent_id, name_ar = EXCLUDED.name_ar, name_en = EXCLUDED.name_en, sort_order = EXCLUDED.sort_order;

  -- 6. الإلكترونيات والأجهزة الجديدة (electronics)
  SELECT id INTO v_parent_id FROM public.categories WHERE slug = 'electronics-main';
  INSERT INTO public.categories (parent_id, section_type, name_ar, name_en, slug, icon, sort_order) VALUES
    (v_parent_id, 'electronics', 'الهواتف الذكية', 'Smartphones', 'electronics-smartphones', 'Smartphone', 1),
    (v_parent_id, 'electronics', 'الحواسيب واللابتوبات', 'Computers & Laptops', 'electronics-computers', 'Laptop', 2),
    (v_parent_id, 'electronics', 'التلفزيونات', 'TVs & Screens', 'electronics-tvs', 'Tv', 3),
    (v_parent_id, 'electronics', 'الأجهزة المنزلية', 'Home Appliances', 'electronics-home-appliances', 'Refrigerator', 4),
    (v_parent_id, 'electronics', 'إكسسوارات الهواتف والحواسيب', 'Phone & PC Accessories', 'electronics-accessories', 'Headphones', 5)
  ON CONFLICT (slug) DO UPDATE SET parent_id = EXCLUDED.parent_id, name_ar = EXCLUDED.name_ar, name_en = EXCLUDED.name_en, sort_order = EXCLUDED.sort_order;

  -- 7. المواد الغذائية والتموينات (groceries)
  SELECT id INTO v_parent_id FROM public.categories WHERE slug = 'groceries-main';
  INSERT INTO public.categories (parent_id, section_type, name_ar, name_en, slug, icon, sort_order) VALUES
    (v_parent_id, 'groceries', 'البقالات والسوبر ماركت', 'Grocery Stores & Supermarkets', 'groceries-supermarkets', 'Store', 1),
    (v_parent_id, 'groceries', 'المواد الغذائية', 'Foodstuff & Staples', 'groceries-foodstuff', 'ShoppingBasket', 2),
    (v_parent_id, 'groceries', 'الخضروات والفواكه', 'Vegetables & Fruits', 'groceries-produce', 'Apple', 3),
    (v_parent_id, 'groceries', 'اللحوم والأسماك', 'Meat & Fish', 'groceries-meat-fish', 'Fish', 4),
    (v_parent_id, 'groceries', 'المشروبات والمخبوزات', 'Drinks & Bakery', 'groceries-drinks-bakery', 'Coffee', 5)
  ON CONFLICT (slug) DO UPDATE SET parent_id = EXCLUDED.parent_id, name_ar = EXCLUDED.name_ar, name_en = EXCLUDED.name_en, sort_order = EXCLUDED.sort_order;

  -- 8. قطع الغيار والمعدات (spare_parts)
  SELECT id INTO v_parent_id FROM public.categories WHERE slug = 'spare-parts-main';
  INSERT INTO public.categories (parent_id, section_type, name_ar, name_en, slug, icon, sort_order) VALUES
    (v_parent_id, 'spare_parts', 'قطع غيار السيارات', 'Car Spare Parts', 'spare-car-parts', 'Car', 1),
    (v_parent_id, 'spare_parts', 'إطارات وبطاريات', 'Tires & Batteries', 'spare-tires-batteries', 'BatteryCharging', 2),
    (v_parent_id, 'spare_parts', 'زيوت ومحركات', 'Oils & Engines', 'spare-oils-engines', 'Cog', 3),
    (v_parent_id, 'spare_parts', 'معدات البناء', 'Construction Equipment', 'spare-construction', 'HardHat', 4),
    (v_parent_id, 'spare_parts', 'الأدوات الكهربائية واليدوية', 'Power & Hand Tools', 'spare-power-hand-tools', 'Wrench', 5)
  ON CONFLICT (slug) DO UPDATE SET parent_id = EXCLUDED.parent_id, name_ar = EXCLUDED.name_ar, name_en = EXCLUDED.name_en, sort_order = EXCLUDED.sort_order;

  -- 9. الخدمات المهنية والصيانة (services)
  SELECT id INTO v_parent_id FROM public.categories WHERE slug = 'services-main';
  INSERT INTO public.categories (parent_id, section_type, name_ar, name_en, slug, icon, sort_order) VALUES
    (v_parent_id, 'services', 'صيانة الهواتف والحواسيب', 'Phone & PC Repair', 'services-tech-repair', 'Laptop', 1),
    (v_parent_id, 'services', 'الكهرباء والسباكة', 'Electrical & Plumbing', 'services-electric-plumbing', 'Zap', 2),
    (v_parent_id, 'services', 'صيانة المكيفات', 'AC Maintenance', 'services-ac-repair', 'Wind', 3),
    (v_parent_id, 'services', 'خدمات البناء والدهان', 'Building & Painting', 'services-building-painting', 'Hammer', 4),
    (v_parent_id, 'services', 'التصميم والبرمجة والمونتاج', 'Design, Coding & Editing', 'services-design-dev-video', 'Code', 5),
    (v_parent_id, 'services', 'التصوير والخدمات المنزلية', 'Photography & Home Services', 'services-photo-home', 'Camera', 6)
  ON CONFLICT (slug) DO UPDATE SET parent_id = EXCLUDED.parent_id, name_ar = EXCLUDED.name_ar, name_en = EXCLUDED.name_en, sort_order = EXCLUDED.sort_order;

  -- 10. الوظائف وفرص العمل (jobs)
  SELECT id INTO v_parent_id FROM public.categories WHERE slug = 'jobs-main';
  INSERT INTO public.categories (parent_id, section_type, name_ar, name_en, slug, icon, sort_order) VALUES
    (v_parent_id, 'jobs', 'وظائف شاغرة', 'Job Vacancies', 'jobs-vacancies', 'Briefcase', 1),
    (v_parent_id, 'jobs', 'طلب موظفين', 'Hiring Staff', 'jobs-hiring', 'Users', 2),
    (v_parent_id, 'jobs', 'فرص تدريب', 'Internships & Training', 'jobs-internships', 'GraduationCap', 3),
    (v_parent_id, 'jobs', 'أعمال حرة', 'Freelance Work', 'jobs-freelance', 'Laptop', 4),
    (v_parent_id, 'jobs', 'فرص عمل مؤقتة', 'Part-Time & Temporary Jobs', 'jobs-part-time', 'Clock', 5),
    (v_parent_id, 'jobs', 'نشر السير الذاتية', 'CVs & Job Seekers', 'jobs-resumes', 'FileText', 6)
  ON CONFLICT (slug) DO UPDATE SET parent_id = EXCLUDED.parent_id, name_ar = EXCLUDED.name_ar, name_en = EXCLUDED.name_en, sort_order = EXCLUDED.sort_order;

  -- 11. السياحة والسفر (tourism)
  SELECT id INTO v_parent_id FROM public.categories WHERE slug = 'tourism-main';
  INSERT INTO public.categories (parent_id, section_type, name_ar, name_en, slug, icon, sort_order) VALUES
    (v_parent_id, 'tourism', 'الرحلات السياحية', 'Guided Tours', 'tourism-tours', 'Compass', 1),
    (v_parent_id, 'tourism', 'المرشدون السياحيون', 'Tour Guides', 'tourism-guides', 'UserCheck', 2),
    (v_parent_id, 'tourism', 'الفنادق وأماكن الإقامة', 'Hotels & Eco-Lodges', 'tourism-hotels', 'Building2', 3),
    (v_parent_id, 'tourism', 'تأجير السيارات', 'Car Rentals', 'tourism-car-rental', 'Car', 4),
    (v_parent_id, 'tourism', 'خدمات النقل السياحي', 'Tourist Transfers', 'tourism-transfers', 'Navigation', 5),
    (v_parent_id, 'tourism', 'معدات التخييم والرحلات', 'Camping & Safari Gear', 'tourism-camping', 'Tent', 6)
  ON CONFLICT (slug) DO UPDATE SET parent_id = EXCLUDED.parent_id, name_ar = EXCLUDED.name_ar, name_en = EXCLUDED.name_en, sort_order = EXCLUDED.sort_order;

  -- 12. الصيد والمنتجات البحرية (fishing)
  SELECT id INTO v_parent_id FROM public.categories WHERE slug = 'fishing-main';
  INSERT INTO public.categories (parent_id, section_type, name_ar, name_en, slug, icon, sort_order) VALUES
    (v_parent_id, 'fishing', 'الأسماك والمنتجات البحرية', 'Fresh Fish & Seafood', 'fishing-seafood', 'Fish', 1),
    (v_parent_id, 'fishing', 'معدات الصيد', 'Fishing Gear', 'fishing-gear', 'Anchor', 2),
    (v_parent_id, 'fishing', 'شباك الصيد', 'Fishing Nets', 'fishing-nets', 'Grid', 3),
    (v_parent_id, 'fishing', 'القوارب والمحركات البحرية', 'Boats & Marine Engines', 'fishing-boats-engines', 'Ship', 4),
    (v_parent_id, 'fishing', 'خدمات الصيادين', 'Fishermen Services', 'fishing-services', 'Waves', 5)
  ON CONFLICT (slug) DO UPDATE SET parent_id = EXCLUDED.parent_id, name_ar = EXCLUDED.name_ar, name_en = EXCLUDED.name_en, sort_order = EXCLUDED.sort_order;

  -- 13. الزراعة والثروة الحيوانية (agriculture)
  SELECT id INTO v_parent_id FROM public.categories WHERE slug = 'agriculture-main';
  INSERT INTO public.categories (parent_id, section_type, name_ar, name_en, slug, icon, sort_order) VALUES
    (v_parent_id, 'agriculture', 'المنتجات الزراعية', 'Agricultural Produce', 'agriculture-crops', 'Sprout', 1),
    (v_parent_id, 'agriculture', 'المواشي والأغنام والماعز', 'Livestock, Sheep & Goats', 'agriculture-livestock', 'Heart', 2),
    (v_parent_id, 'agriculture', 'الأعلاف', 'Animal Feed', 'agriculture-feed', 'Package', 3),
    (v_parent_id, 'agriculture', 'البذور والشتلات', 'Seeds & Seedlings', 'agriculture-seeds', 'Trees', 4),
    (v_parent_id, 'agriculture', 'المعدات الزراعية', 'Farming Equipment', 'agriculture-equipment', 'Wrench', 5),
    (v_parent_id, 'agriculture', 'العسل والمنتجات المحلية', 'Socotra Honey & Local Goods', 'agriculture-honey-local', 'Sparkles', 6)
  ON CONFLICT (slug) DO UPDATE SET parent_id = EXCLUDED.parent_id, name_ar = EXCLUDED.name_ar, name_en = EXCLUDED.name_en, sort_order = EXCLUDED.sort_order;

  -- 14. المطاعم والمأكولات (restaurants)
  SELECT id INTO v_parent_id FROM public.categories WHERE slug = 'restaurants-main';
  INSERT INTO public.categories (parent_id, section_type, name_ar, name_en, slug, icon, sort_order) VALUES
    (v_parent_id, 'restaurants', 'المطاعم', 'Restaurants', 'restaurants-dining', 'Utensils', 1),
    (v_parent_id, 'restaurants', 'المقاهي', 'Cafes & Coffee Shops', 'restaurants-cafes', 'Coffee', 2),
    (v_parent_id, 'restaurants', 'الوجبات المنزلية', 'Home-Cooked Meals', 'restaurants-home-meals', 'ChefHat', 3),
    (v_parent_id, 'restaurants', 'الحلويات والمخبوزات', 'Sweets & Pastries', 'restaurants-sweets-bakery', 'Cake', 4),
    (v_parent_id, 'restaurants', 'طلبات الطعام', 'Food Orders & Catering', 'restaurants-food-orders', 'ShoppingBag', 5)
  ON CONFLICT (slug) DO UPDATE SET parent_id = EXCLUDED.parent_id, name_ar = EXCLUDED.name_ar, name_en = EXCLUDED.name_en, sort_order = EXCLUDED.sort_order;

  -- 15. المنزل والأثاث والديكور (home_decor)
  SELECT id INTO v_parent_id FROM public.categories WHERE slug = 'home-decor-main';
  INSERT INTO public.categories (parent_id, section_type, name_ar, name_en, slug, icon, sort_order) VALUES
    (v_parent_id, 'home_decor', 'الأثاث الجديد', 'New Furniture', 'home-new-furniture', 'Sofa', 1),
    (v_parent_id, 'home_decor', 'المطابخ', 'Kitchens', 'home-kitchens', 'Utensils', 2),
    (v_parent_id, 'home_decor', 'الستائر والسجاد', 'Curtains & Carpets', 'home-curtains-carpets', 'Layers', 3),
    (v_parent_id, 'home_decor', 'الإنارة', 'Lighting', 'home-lighting', 'Lamp', 4),
    (v_parent_id, 'home_decor', 'الديكورات', 'Decor & Interior', 'home-decor-items', 'Sparkles', 5),
    (v_parent_id, 'home_decor', 'الأدوات المنزلية', 'Household Tools', 'home-utensils', 'Home', 6)
  ON CONFLICT (slug) DO UPDATE SET parent_id = EXCLUDED.parent_id, name_ar = EXCLUDED.name_ar, name_en = EXCLUDED.name_en, sort_order = EXCLUDED.sort_order;

  -- 16. الصحة والجمال والعناية الشخصية (health_beauty)
  SELECT id INTO v_parent_id FROM public.categories WHERE slug = 'health-beauty-main';
  INSERT INTO public.categories (parent_id, section_type, name_ar, name_en, slug, icon, sort_order) VALUES
    (v_parent_id, 'health_beauty', 'مستحضرات التجميل', 'Cosmetics', 'beauty-cosmetics', 'Sparkles', 1),
    (v_parent_id, 'health_beauty', 'العناية بالبشرة والشعر', 'Skin & Hair Care', 'beauty-skin-hair', 'Heart', 2),
    (v_parent_id, 'health_beauty', 'صالونات الحلاقة', 'Barbershops', 'beauty-barbershops', 'Scissors', 3),
    (v_parent_id, 'health_beauty', 'صالونات التجميل', 'Beauty Salons', 'beauty-salons', 'Star', 4),
    (v_parent_id, 'health_beauty', 'المستلزمات الشخصية', 'Personal Essentials', 'beauty-personal-care', 'ShoppingBag', 5)
  ON CONFLICT (slug) DO UPDATE SET parent_id = EXCLUDED.parent_id, name_ar = EXCLUDED.name_ar, name_en = EXCLUDED.name_en, sort_order = EXCLUDED.sort_order;

  -- 17. التعليم والطلاب (education)
  SELECT id INTO v_parent_id FROM public.categories WHERE slug = 'education-main';
  INSERT INTO public.categories (parent_id, section_type, name_ar, name_en, slug, icon, sort_order) VALUES
    (v_parent_id, 'education', 'الكتب والمراجع', 'Books & References', 'edu-books', 'BookOpen', 1),
    (v_parent_id, 'education', 'الأدوات المدرسية', 'School Supplies', 'edu-stationery', 'Pencil', 2),
    (v_parent_id, 'education', 'الدروس الخصوصية', 'Private Tutoring', 'edu-tutoring', 'UserCheck', 3),
    (v_parent_id, 'education', 'الدورات التدريبية', 'Training Courses', 'edu-courses', 'GraduationCap', 4),
    (v_parent_id, 'education', 'المنح والفرص التعليمية', 'Scholarships & Opportunities', 'edu-scholarships', 'Award', 5)
  ON CONFLICT (slug) DO UPDATE SET parent_id = EXCLUDED.parent_id, name_ar = EXCLUDED.name_ar, name_en = EXCLUDED.name_en, sort_order = EXCLUDED.sort_order;

  -- 18. المناسبات والفعاليات (events)
  SELECT id INTO v_parent_id FROM public.categories WHERE slug = 'events-main';
  INSERT INTO public.categories (parent_id, section_type, name_ar, name_en, slug, icon, sort_order) VALUES
    (v_parent_id, 'events', 'قاعات المناسبات', 'Event Halls', 'events-halls', 'Building2', 1),
    (v_parent_id, 'events', 'تنظيم الحفلات', 'Event Planning', 'events-planning', 'PartyPopper', 2),
    (v_parent_id, 'events', 'التصوير والمناسبات', 'Event Photography', 'events-photography', 'Camera', 3),
    (v_parent_id, 'events', 'تأجير مستلزمات الحفلات', 'Party Equipment Rentals', 'events-rentals', 'Sparkles', 4),
    (v_parent_id, 'events', 'خدمات الضيافة', 'Hospitality & Catering', 'events-hospitality', 'Coffee', 5)
  ON CONFLICT (slug) DO UPDATE SET parent_id = EXCLUDED.parent_id, name_ar = EXCLUDED.name_ar, name_en = EXCLUDED.name_en, sort_order = EXCLUDED.sort_order;

  -- 19. النقل والتوصيل (transport)
  SELECT id INTO v_parent_id FROM public.categories WHERE slug = 'transport-main';
  INSERT INTO public.categories (parent_id, section_type, name_ar, name_en, slug, icon, sort_order) VALUES
    (v_parent_id, 'transport', 'نقل الأفراد', 'Passenger Transport', 'transport-passengers', 'Car', 1),
    (v_parent_id, 'transport', 'توصيل الطلبات', 'Order Delivery', 'transport-delivery', 'Bike', 2),
    (v_parent_id, 'transport', 'نقل البضائع', 'Cargo & Freight', 'transport-cargo', 'Truck', 3),
    (v_parent_id, 'transport', 'تأجير وسائل النقل', 'Vehicle Rentals', 'transport-rentals', 'KeyRound', 4),
    (v_parent_id, 'transport', 'خدمات السائقين', 'Driver Services', 'transport-drivers', 'UserCheck', 5)
  ON CONFLICT (slug) DO UPDATE SET parent_id = EXCLUDED.parent_id, name_ar = EXCLUDED.name_ar, name_en = EXCLUDED.name_en, sort_order = EXCLUDED.sort_order;

  -- 20. الإعلانات العامة والمجتمعية (community)
  SELECT id INTO v_parent_id FROM public.categories WHERE slug = 'community-main';
  INSERT INTO public.categories (parent_id, section_type, name_ar, name_en, slug, icon, sort_order) VALUES
    (v_parent_id, 'community', 'المفقودات والموجودات', 'Lost & Found', 'community-lost-found', 'Search', 1),
    (v_parent_id, 'community', 'الإعلانات المحلية', 'Local Notices', 'community-local-notices', 'Megaphone', 2),
    (v_parent_id, 'community', 'المبادرات التطوعية', 'Volunteering Initiatives', 'community-volunteering', 'Heart', 3),
    (v_parent_id, 'community', 'الفعاليات المجتمعية', 'Community Events', 'community-events', 'Users', 4),
    (v_parent_id, 'community', 'الإعلانات العامة', 'General Announcements', 'community-general', 'Bell', 5)
  ON CONFLICT (slug) DO UPDATE SET parent_id = EXCLUDED.parent_id, name_ar = EXCLUDED.name_ar, name_en = EXCLUDED.name_en, sort_order = EXCLUDED.sort_order;
END $$;


-- >>> FILE: seed.sql
-- =============================================================================
-- Socotra Market (سوق سقطرى) - Reference Seed Data
-- Regions of Socotra Island, 4 Main Sections + Subcategories, Platform Settings
-- =============================================================================

-- 1. Socotra Island Regions (مناطق سقطرى)
INSERT INTO public.regions (name_ar, name_en, slug, latitude, longitude, sort_order)
VALUES
  ('حديبو', 'Hadibo', 'hadibo', 12.6488, 54.0189, 1),
  ('قلنسية', 'Qalansiyah', 'qalansiyah', 12.6894, 53.4871, 2),
  ('قاضب', 'Qadub', 'qadub', 12.6336, 53.9495, 3),
  ('موري', 'Mori', 'mori', 12.6305, 53.9056, 4),
  ('حولاف', 'Hawlef', 'hawlef', 12.6710, 54.0750, 5),
  ('دكسم', 'Diksam', 'diksam', 12.5175, 53.9522, 6),
  ('نوجد', 'Noged', 'noged', 12.3333, 53.9167, 7),
  ('عرعر', 'Arher', 'arher', 12.5517, 54.4550, 8),
  ('ديحمري', 'Dihamri', 'dihamri', 12.6728, 54.1983, 9),
  ('شوعب', 'Shoab', 'shoab', 12.5960, 53.4000, 10),
  ('حجهر', 'Haghir', 'haghir', 12.5764, 54.0355, 11),
  ('ستيروه', 'Steroh', 'steroh', 12.3450, 53.9600, 12)
ON CONFLICT (slug) DO NOTHING;

-- 2. Main Sections (الأقسام الرئيسية الأربعة)
INSERT INTO public.categories (parent_id, section_type, name_ar, name_en, slug, icon, description, sort_order)
VALUES
  (NULL, 'used', 'سوق المستعمل', 'Used Market', 'used-market', 'ShoppingBag', 'أثاث، إلكترونيات، سيارات، معدات، وملابس في سقطرى', 1),
  (NULL, 'lands', 'الأراضي', 'Lands', 'lands', 'Map', 'أراضٍ سكنية وتجارية وزراعية بوثائق واضحة في جميع مناطق سقطرى', 2),
  (NULL, 'real_estate_sale', 'العقارات للبيع', 'Real Estate for Sale', 'real-estate-sale', 'Building2', 'منازل، فلل، شقق، ومحلات ومبانٍ تجارية للبيع', 3),
  (NULL, 'real_estate_rent', 'العقارات للإيجار', 'Real Estate for Rent', 'real-estate-rent', 'KeyRound', 'منازل، شقق، محلات، مكاتب ومخازن بإيجار يومي وشهري وسنوي', 4)
ON CONFLICT (slug) DO NOTHING;

-- 3. Subcategories (التصنيفات الفرعية لكل قسم)
-- Used Market subcategories
INSERT INTO public.categories (parent_id, section_type, name_ar, name_en, slug, icon, sort_order)
SELECT id, 'used', sub.name_ar, sub.name_en, sub.slug, sub.icon, sub.sort_order
FROM public.categories parent,
(VALUES
  ('أثاث وأجهزة منزلية', 'Furniture & Home Appliances', 'used-furniture', 'Sofa', 1),
  ('هواتف وحواسيب', 'Phones & Computers', 'used-electronics', 'Smartphone', 2),
  ('سيارات ودراجات نارية', 'Cars & Motorcycles', 'used-vehicles', 'Car', 3),
  ('أدوات ومعدات', 'Tools & Equipment', 'used-tools', 'Wrench', 4),
  ('ملابس وأغراض شخصية', 'Clothing & Personal Items', 'used-fashion', 'Shirt', 5)
) AS sub(name_ar, name_en, slug, icon, sort_order)
WHERE parent.slug = 'used-market'
ON CONFLICT (slug) DO NOTHING;

-- Lands subcategories
INSERT INTO public.categories (parent_id, section_type, name_ar, name_en, slug, icon, sort_order)
SELECT id, 'lands', sub.name_ar, sub.name_en, sub.slug, sub.icon, sub.sort_order
FROM public.categories parent,
(VALUES
  ('أراضٍ سكنية', 'Residential Lands', 'lands-residential', 'Home', 1),
  ('أراضٍ تجارية', 'Commercial Lands', 'lands-commercial', 'Store', 2),
  ('أراضٍ زراعية', 'Agricultural Lands', 'lands-agricultural', 'Trees', 3)
) AS sub(name_ar, name_en, slug, icon, sort_order)
WHERE parent.slug = 'lands'
ON CONFLICT (slug) DO NOTHING;

-- Real Estate for Sale subcategories
INSERT INTO public.categories (parent_id, section_type, name_ar, name_en, slug, icon, sort_order)
SELECT id, 'real_estate_sale', sub.name_ar, sub.name_en, sub.slug, sub.icon, sub.sort_order
FROM public.categories parent,
(VALUES
  ('منازل وفلل', 'Houses & Villas', 'sale-houses-villas', 'Home', 1),
  ('شقق', 'Apartments', 'sale-apartments', 'Building', 2),
  ('محلات ومبانٍ تجارية', 'Shops & Commercial Buildings', 'sale-commercial', 'Store', 3)
) AS sub(name_ar, name_en, slug, icon, sort_order)
WHERE parent.slug = 'real-estate-sale'
ON CONFLICT (slug) DO NOTHING;

-- Real Estate for Rent subcategories
INSERT INTO public.categories (parent_id, section_type, name_ar, name_en, slug, icon, sort_order)
SELECT id, 'real_estate_rent', sub.name_ar, sub.name_en, sub.slug, sub.icon, sub.sort_order
FROM public.categories parent,
(VALUES
  ('منازل وشقق للإيجار', 'Houses & Apartments for Rent', 'rent-houses-apartments', 'Home', 1),
  ('محلات ومكاتب للإيجار', 'Shops & Offices for Rent', 'rent-shops-offices', 'Briefcase', 2),
  ('مخازن ومستودعات', 'Warehouses & Storage', 'rent-warehouses', 'Warehouse', 3)
) AS sub(name_ar, name_en, slug, icon, sort_order)
WHERE parent.slug = 'real-estate-rent'
ON CONFLICT (slug) DO NOTHING;

-- 4. Default Platform Settings (إعدادات المنصة)
INSERT INTO public.platform_settings (key, value, description)
VALUES
  ('site_identity', '{"name_ar": "سوق سقطرى", "name_en": "Socotra Market", "tagline": "منصة السوق الإلكتروني الأولى في جزيرة سقطرى – اليمن", "support_phone": "+967770000000", "support_whatsapp": "+967770000000", "support_email": "support@socotramarket.ye"}'::jsonb, 'الهوية ومعلومات التواصل الرسمية للمنصة'),
  ('moderation_policy', '{"require_approval": true, "max_images_per_listing": 8, "featured_default_days": 7, "allow_guest_inquiries": false}'::jsonb, 'سياسات المراجعة والنشر والصور'),
  ('currency_rates', '{"default_currency": "YER", "supported": ["YER", "USD"]}'::jsonb, 'إعدادات العملات المعتمدة في المنصة')
ON CONFLICT (key) DO NOTHING;
-- ============================================================================
-- SOCOTRA MARKET – MIGRATION 015
-- 1. Daily Deals & Coupons (store_deals)
-- 2. Store Subscription Plans & Tier Requests (subscription_plans, store_subscriptions)
-- 3. Push Notification Device Tokens (push_subscriptions)
-- Idempotent & safe to run repeatedly on existing Supabase database
-- ============================================================================

-- 1) STORE DEALS & COUPONS
CREATE TABLE IF NOT EXISTS public.store_deals (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  store_id UUID NOT NULL REFERENCES public.stores(id) ON DELETE CASCADE,
  product_id UUID REFERENCES public.store_products(id) ON DELETE SET NULL,
  title TEXT NOT NULL,
  description TEXT,
  original_price NUMERIC(14, 2) NOT NULL CHECK (original_price >= 0),
  deal_price NUMERIC(14, 2) NOT NULL CHECK (deal_price >= 0),
  currency TEXT NOT NULL DEFAULT 'YER' CHECK (currency IN ('YER', 'SAR', 'AED', 'USD')),
  discount_percent INTEGER GENERATED ALWAYS AS (
    CASE
      WHEN original_price > 0 AND deal_price < original_price
      THEN LEAST(99, GREATEST(1, ROUND(((original_price - deal_price) / original_price) * 100)::INTEGER))
      ELSE 0
    END
  ) STORED,
  coupon_code TEXT,
  image_url TEXT,
  starts_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  ends_at TIMESTAMPTZ NOT NULL DEFAULT (now() + interval '7 days'),
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_store_deals_active_ends
  ON public.store_deals(is_active, ends_at DESC);
CREATE INDEX IF NOT EXISTS idx_store_deals_store_id
  ON public.store_deals(store_id);
CREATE INDEX IF NOT EXISTS idx_store_deals_coupon
  ON public.store_deals(UPPER(coupon_code))
  WHERE coupon_code IS NOT NULL;

ALTER TABLE public.store_deals ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Public sees active deals of approved stores" ON public.store_deals;
CREATE POLICY "Public sees active deals of approved stores"
  ON public.store_deals FOR SELECT
  USING (
    (
      is_active = true
      AND ends_at > now()
      AND EXISTS (
        SELECT 1 FROM public.stores s
        WHERE s.id = store_deals.store_id AND s.status = 'approved'
      )
    )
    OR public.can_manage_store(store_id)
    OR public.is_moderator_or_admin()
  );

DROP POLICY IF EXISTS "Store managers manage own deals" ON public.store_deals;
CREATE POLICY "Store managers manage own deals"
  ON public.store_deals FOR ALL
  USING (public.can_manage_store(store_id) OR public.is_moderator_or_admin())
  WITH CHECK (public.can_manage_store(store_id) OR public.is_moderator_or_admin());


-- 2) STORE SUBSCRIPTION PLANS (MONETIZATION TIERS)
CREATE TABLE IF NOT EXISTS public.subscription_plans (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  slug TEXT NOT NULL UNIQUE,
  name_ar TEXT NOT NULL,
  badge_label TEXT NOT NULL DEFAULT 'أساسي',
  price_monthly NUMERIC(14, 2) NOT NULL DEFAULT 0 CHECK (price_monthly >= 0),
  currency TEXT NOT NULL DEFAULT 'YER' CHECK (currency IN ('YER', 'SAR', 'AED', 'USD')),
  duration_days INTEGER NOT NULL DEFAULT 30 CHECK (duration_days > 0),
  max_products INTEGER NOT NULL DEFAULT 15,
  featured_slots INTEGER NOT NULL DEFAULT 0,
  grants_verified_badge BOOLEAN NOT NULL DEFAULT false,
  features JSONB NOT NULL DEFAULT '[]'::jsonb,
  sort_order INTEGER NOT NULL DEFAULT 0,
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.subscription_plans ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Anyone can view active subscription plans" ON public.subscription_plans;
CREATE POLICY "Anyone can view active subscription plans"
  ON public.subscription_plans FOR SELECT
  USING (is_active = true OR public.is_moderator_or_admin());

DROP POLICY IF EXISTS "Super admin manages subscription plans" ON public.subscription_plans;
CREATE POLICY "Super admin manages subscription plans"
  ON public.subscription_plans FOR ALL
  USING (public.is_super_admin())
  WITH CHECK (public.is_super_admin());

INSERT INTO public.subscription_plans (
  slug, name_ar, badge_label, price_monthly, currency, duration_days,
  max_products, featured_slots, grants_verified_badge, features, sort_order
)
VALUES
  (
    'free',
    'الباقة المجانية',
    'مجاني',
    0,
    'YER',
    30,
    15,
    0,
    false,
    '["صفحة متجر أو مكتب عقاري مستقلة","حتى 15 منتجاً أو عقاراً نشطاً","مشاركة رابط المتجر والتواصل عبر واتساب","تحديد موقع المتجر على خريطة سقطرى"]'::jsonb,
    1
  ),
  (
    'bronze',
    'الباقة البرونزية',
    'برونزي',
    15000,
    'YER',
    30,
    80,
    3,
    false,
    '["حتى 80 منتجاً أو عقاراً نشطاً","3 إعلانات مميزة شهرياً في الصدارة","إنشاء عروض يومية وكوبونات خصم","تقارير زيارات وطلبات وفواتير رسمية PDF"]'::jsonb,
    2
  ),
  (
    'gold',
    'الباقة الذهبية الموثقة',
    'ذهبي موثق',
    35000,
    'YER',
    30,
    500,
    10,
    true,
    '["منتجات وعقارات غير محدودة (حتى 500)","شارة التوثيق الرسمية لمتجرك أو مكتبك","10 إعلانات مميزة شهرياً + أولوية في البحث","عروض اليوم وكوبونات خصم + دعم فني مباشر"]'::jsonb,
    3
  )
ON CONFLICT (slug) DO NOTHING;


-- 3) STORE SUBSCRIPTION REQUESTS & ACTIVE TIERS
CREATE TABLE IF NOT EXISTS public.store_subscriptions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  store_id UUID NOT NULL REFERENCES public.stores(id) ON DELETE CASCADE,
  plan_id UUID NOT NULL REFERENCES public.subscription_plans(id) ON DELETE RESTRICT,
  requested_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'active', 'rejected', 'expired')),
  payment_method TEXT NOT NULL DEFAULT 'kuraimi' CHECK (payment_method IN ('cash_on_delivery', 'kuraimi', 'omqi', 'najm', 'bank_transfer')),
  payment_reference TEXT,
  amount_paid NUMERIC(14, 2) NOT NULL DEFAULT 0,
  currency TEXT NOT NULL DEFAULT 'YER' CHECK (currency IN ('YER', 'SAR', 'AED', 'USD')),
  starts_at TIMESTAMPTZ,
  ends_at TIMESTAMPTZ,
  admin_note TEXT,
  reviewed_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  reviewed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_store_subscriptions_store_id
  ON public.store_subscriptions(store_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_store_subscriptions_status
  ON public.store_subscriptions(status);

ALTER TABLE public.store_subscriptions ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Store managers and admins view subscriptions" ON public.store_subscriptions;
CREATE POLICY "Store managers and admins view subscriptions"
  ON public.store_subscriptions FOR SELECT
  USING (public.can_manage_store(store_id) OR public.is_moderator_or_admin());

DROP POLICY IF EXISTS "Store managers request subscriptions" ON public.store_subscriptions;
CREATE POLICY "Store managers request subscriptions"
  ON public.store_subscriptions FOR INSERT
  WITH CHECK (
    public.can_manage_store(store_id)
    AND status = 'pending'
  );

DROP POLICY IF EXISTS "Admins manage store subscriptions" ON public.store_subscriptions;
CREATE POLICY "Admins manage store subscriptions"
  ON public.store_subscriptions FOR UPDATE
  USING (public.is_moderator_or_admin())
  WITH CHECK (public.is_moderator_or_admin());

-- RPC for Super Admin / Moderator to approve or reject a store subscription cleanly
CREATE OR REPLACE FUNCTION public.review_store_subscription(
  p_subscription_id UUID,
  p_action TEXT,
  p_admin_note TEXT DEFAULT NULL
)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_sub RECORD;
  v_plan RECORD;
  v_store RECORD;
BEGIN
  IF NOT public.is_moderator_or_admin() THEN
    RAISE EXCEPTION 'Unauthorized';
  END IF;

  SELECT * INTO v_sub FROM public.store_subscriptions WHERE id = p_subscription_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Subscription not found';
  END IF;

  SELECT * INTO v_plan FROM public.subscription_plans WHERE id = v_sub.plan_id;
  SELECT * INTO v_store FROM public.stores WHERE id = v_sub.store_id;

  IF p_action = 'approve' THEN
    -- Expire previous active subscriptions for the same store
    UPDATE public.store_subscriptions
    SET status = 'expired'
    WHERE store_id = v_sub.store_id
      AND status = 'active'
      AND id <> v_sub.id;

    UPDATE public.store_subscriptions
    SET
      status = 'active',
      starts_at = now(),
      ends_at = now() + make_interval(days => COALESCE(v_plan.duration_days, 30)),
      admin_note = COALESCE(p_admin_note, admin_note),
      reviewed_by = auth.uid(),
      reviewed_at = now()
    WHERE id = v_sub.id;

    -- Auto-grant verified badge if plan includes it
    IF COALESCE(v_plan.grants_verified_badge, false) THEN
      UPDATE public.stores
      SET is_verified = true
      WHERE id = v_sub.store_id;
    END IF;

    -- Notify store owner
    IF v_store.owner_id IS NOT NULL THEN
      INSERT INTO public.notifications (user_id, title, body, notification_type, link_url)
      VALUES (
        v_store.owner_id,
        'تم تفعيل باقة ' || COALESCE(v_plan.name_ar, 'الاشتراك') || ' لمتجرك!',
        'مبارك! تم اعتماد ترقية متجرك (' || v_store.name || ') لمدة ' || COALESCE(v_plan.duration_days, 30) || ' يوماً.',
        'store_approved',
        '/store-dashboard'
      );
    END IF;

  ELSIF p_action = 'reject' THEN
    UPDATE public.store_subscriptions
    SET
      status = 'rejected',
      admin_note = COALESCE(p_admin_note, 'لم يتم تأكيد الحوالة أو البيانات'),
      reviewed_by = auth.uid(),
      reviewed_at = now()
    WHERE id = v_sub.id;

    IF v_store.owner_id IS NOT NULL THEN
      INSERT INTO public.notifications (user_id, title, body, notification_type, link_url)
      VALUES (
        v_store.owner_id,
        'تحديث حول طلب ترقية باقة المتجر',
        COALESCE(p_admin_note, 'تعذر اعتماد طلب الباقة حالياً، يرجى مراجعة بيانات الحوالة.'),
        'system',
        '/store-dashboard'
      );
    END IF;
  END IF;
END;
$$;


-- 4) PUSH NOTIFICATIONS DEVICE SUBSCRIPTIONS (Web Push / Android FCM / iOS APNs)
CREATE TABLE IF NOT EXISTS public.push_subscriptions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  platform TEXT NOT NULL DEFAULT 'web' CHECK (platform IN ('web', 'android', 'ios')),
  endpoint_or_token TEXT NOT NULL,
  p256dh TEXT,
  auth_key TEXT,
  device_label TEXT,
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (user_id, endpoint_or_token)
);

CREATE INDEX IF NOT EXISTS idx_push_subscriptions_user
  ON public.push_subscriptions(user_id, is_active);

ALTER TABLE public.push_subscriptions ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users manage own push subscriptions" ON public.push_subscriptions;
CREATE POLICY "Users manage own push subscriptions"
  ON public.push_subscriptions FOR ALL
  USING (auth.uid() = user_id OR public.is_super_admin())
  WITH CHECK (auth.uid() = user_id);

-- ============================================================================
-- SOCOTRA MARKET – MIGRATION 016
-- 1. Featured Stores (`is_featured`, `featured_until`) on `stores`
-- 2. Listing Promotion Plans + Full Plan Customization (`plan_scope`, `grants_featured_store`)
-- 3. Transfer Receipt / Deposit Slip Upload + Bank Account Selection
-- 4. Automatic Instant Official Monthly Subscription Invoices (`SUB-YYYY-XXXX`)
-- 5. Admin-Configurable Bank & Exchange Accounts (`platform_settings.subscription_banks`)
-- Idempotent & safe to run repeatedly
-- ============================================================================

-- 1) FEATURED STORE COLUMNS ON STORES
ALTER TABLE public.stores
  ADD COLUMN IF NOT EXISTS is_featured BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS featured_until TIMESTAMPTZ;

CREATE INDEX IF NOT EXISTS idx_stores_featured_approved
  ON public.stores(is_featured DESC, is_verified DESC, created_at DESC)
  WHERE status = 'approved';

-- 2) ENHANCE SUBSCRIPTION PLANS FOR STORES & LISTINGS
ALTER TABLE public.subscription_plans
  ADD COLUMN IF NOT EXISTS plan_scope TEXT NOT NULL DEFAULT 'store',
  ADD COLUMN IF NOT EXISTS grants_featured_store BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS description_ar TEXT;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'subscription_plans_plan_scope_check'
  ) THEN
    ALTER TABLE public.subscription_plans
      ADD CONSTRAINT subscription_plans_plan_scope_check
      CHECK (plan_scope IN ('store', 'listing', 'both'));
  END IF;
END $$;

-- Bronze & Gold plans automatically feature the store!
UPDATE public.subscription_plans
SET grants_featured_store = true,
    description_ar = COALESCE(description_ar, 'يظهر متجرك في مقدمة دليل المتاجر بشارة «متجر مميز» مع عروض وكوبونات.')
WHERE slug IN ('bronze', 'gold');

-- Seed dedicated Listing Boost plans (Advertisers can subscribe to feature any ad!)
INSERT INTO public.subscription_plans (
  slug, name_ar, badge_label, plan_scope, price_monthly, currency, duration_days,
  max_products, featured_slots, grants_featured_store, grants_verified_badge,
  description_ar, features, sort_order
)
VALUES
  (
    'listing_weekly',
    'باقة تمييز الإعلان الأسبوعية',
    'إعلان مميز (أسبوع)',
    'listing',
    5000,
    'YER',
    7,
    1,
    1,
    false,
    false,
    'يثبّت إعلانك في قسم الإعلانات المميزة بالصفحة الرئيسية لمدة 7 أيام كاملة.',
    '["ظهور في مقدمة الإعلانات المميزة بالصفحة الرئيسية","شارة «إعلان مميز» الذهبية لزيادة المشاهدات","أولوية في نتائج البحث ونتائج القسم","فاتورة اشتراك رسمية فورية PDF"]'::jsonb,
    10
  ),
  (
    'listing_monthly',
    'باقة تمييز الإعلان الشهرية',
    'إعلان مميز (شهر)',
    'listing',
    15000,
    'YER',
    30,
    1,
    1,
    false,
    false,
    'تثبيت كامل لإعلانك في الصدارة لمدة 30 يوماً مع أولوية قصوى للزوار.',
    '["ظهور مميز لمدة 30 يوماً في الصفحة الرئيسية","شارة «إعلان مميز» الذهبية وأولوية قصوى في البحث","مضاعفة المشاهدات والاستفسارات المباشرة","فاتورة اشتراك شهري رسمية PDF"]'::jsonb,
    11
  )
ON CONFLICT (slug) DO NOTHING;

-- 3) ENHANCE STORE_SUBSCRIPTIONS FOR LISTINGS + RECEIPT + BANK + AUTO INVOICE
ALTER TABLE public.store_subscriptions
  ALTER COLUMN store_id DROP NOT NULL;

ALTER TABLE public.store_subscriptions
  ADD COLUMN IF NOT EXISTS target_type TEXT NOT NULL DEFAULT 'store',
  ADD COLUMN IF NOT EXISTS listing_id UUID REFERENCES public.listings(id) ON DELETE CASCADE,
  ADD COLUMN IF NOT EXISTS bank_account_label TEXT,
  ADD COLUMN IF NOT EXISTS payment_receipt_url TEXT,
  ADD COLUMN IF NOT EXISTS invoice_number TEXT,
  ADD COLUMN IF NOT EXISTS invoice_issued_at TIMESTAMPTZ;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'store_subscriptions_target_type_check'
  ) THEN
    ALTER TABLE public.store_subscriptions
      ADD CONSTRAINT store_subscriptions_target_type_check
      CHECK (target_type IN ('store', 'listing'));
  END IF;
END $$;

CREATE UNIQUE INDEX IF NOT EXISTS idx_store_subscriptions_invoice_number
  ON public.store_subscriptions(invoice_number)
  WHERE invoice_number IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_store_subscriptions_requested_by
  ON public.store_subscriptions(requested_by, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_store_subscriptions_listing_id
  ON public.store_subscriptions(listing_id)
  WHERE listing_id IS NOT NULL;

-- Sequence & Trigger for Automatic Official Subscription Invoice Number (SUB-YYYY-XXXX)
CREATE SEQUENCE IF NOT EXISTS public.subscription_invoice_seq START 1001;

CREATE OR REPLACE FUNCTION public.assign_subscription_invoice_number()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  IF NEW.invoice_number IS NULL OR btrim(NEW.invoice_number) = '' THEN
    NEW.invoice_number :=
      'SUB-' || to_char(now(), 'YYYY') || '-' ||
      lpad(nextval('public.subscription_invoice_seq')::TEXT, 4, '0');
  END IF;
  IF NEW.invoice_issued_at IS NULL THEN
    NEW.invoice_issued_at := now();
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_assign_subscription_invoice_number ON public.store_subscriptions;
CREATE TRIGGER trg_assign_subscription_invoice_number
  BEFORE INSERT ON public.store_subscriptions
  FOR EACH ROW
  EXECUTE FUNCTION public.assign_subscription_invoice_number();

-- Instant Notification + Email Queue on Subscription Creation (Sends Invoice Immediately!)
CREATE OR REPLACE FUNCTION public.notify_subscription_invoice_created()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_plan_name TEXT;
  v_plan_days INTEGER;
  v_user_email TEXT;
  v_target_label TEXT;
BEGIN
  SELECT name_ar, duration_days INTO v_plan_name, v_plan_days
  FROM public.subscription_plans WHERE id = NEW.plan_id;

  IF NEW.target_type = 'listing' AND NEW.listing_id IS NOT NULL THEN
    SELECT title INTO v_target_label FROM public.listings WHERE id = NEW.listing_id;
  ELSIF NEW.store_id IS NOT NULL THEN
    SELECT name INTO v_target_label FROM public.stores WHERE id = NEW.store_id;
  END IF;

  IF NEW.requested_by IS NOT NULL THEN
    INSERT INTO public.notifications (user_id, title, body, notification_type, link_url)
    VALUES (
      NEW.requested_by,
      'تم إصدار فاتورة اشتراكك رقم ' || COALESCE(NEW.invoice_number, ''),
      'باقة: ' || COALESCE(v_plan_name, 'اشتراك') ||
      ' (' || COALESCE(v_plan_days, 30) || ' يوماً) لـ ' || COALESCE(v_target_label, 'حسابك') ||
      ' — المبلغ: ' || NEW.amount_paid || ' ' || NEW.currency ||
      '. يمكنك تحميل فاتورة الاشتراك الرسمية PDF الآن، وجاري مراجعة السند للتفعيل الفوري.',
      'system',
      CASE WHEN NEW.target_type = 'listing' THEN '/dashboard?tab=listings' ELSE '/store-dashboard' END
    );

    SELECT email INTO v_user_email FROM public.profiles WHERE id = NEW.requested_by;
    IF v_user_email IS NOT NULL AND btrim(v_user_email) <> '' THEN
      INSERT INTO public.notification_outbox (recipient_email, subject, body_text, status)
      VALUES (
        v_user_email,
        'فاتورة اشتراك رسمية #' || COALESCE(NEW.invoice_number, '') || ' – سوق سقطرى',
        'مرحباً، تم استلام طلب اشتراكك في ' || COALESCE(v_plan_name, 'الباقة') ||
        ' لمدة ' || COALESCE(v_plan_days, 30) || ' يوماً.' || E'\n' ||
        'رقم الفاتورة: ' || COALESCE(NEW.invoice_number, '') || E'\n' ||
        'المبلغ: ' || NEW.amount_paid || ' ' || NEW.currency || E'\n' ||
        'رقم الحوالة/السند: ' || COALESCE(NEW.payment_reference, 'غير محدد') || E'\n' ||
        'الحالة: قيد مراجعة السند من قبل إدارة سوق سقطرى.',
        'pending'
      );
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_notify_subscription_invoice_created ON public.store_subscriptions;
CREATE TRIGGER trg_notify_subscription_invoice_created
  AFTER INSERT ON public.store_subscriptions
  FOR EACH ROW
  EXECUTE FUNCTION public.notify_subscription_invoice_created();

-- Update RLS policies so BOTH store owners AND listing owners can subscribe cleanly
DROP POLICY IF EXISTS "Store managers and admins view subscriptions" ON public.store_subscriptions;
CREATE POLICY "Store managers and admins view subscriptions"
  ON public.store_subscriptions FOR SELECT
  USING (
    auth.uid() = requested_by
    OR (store_id IS NOT NULL AND public.can_manage_store(store_id))
    OR (
      listing_id IS NOT NULL AND EXISTS (
        SELECT 1 FROM public.listings l
        WHERE l.id = store_subscriptions.listing_id AND l.user_id = auth.uid()
      )
    )
    OR public.is_moderator_or_admin()
  );

DROP POLICY IF EXISTS "Store managers request subscriptions" ON public.store_subscriptions;
CREATE POLICY "Store managers request subscriptions"
  ON public.store_subscriptions FOR INSERT
  WITH CHECK (
    status = 'pending'
    AND requested_by = auth.uid()
    AND (
      (target_type = 'store' AND store_id IS NOT NULL AND public.can_manage_store(store_id))
      OR (
        target_type = 'listing' AND listing_id IS NOT NULL AND EXISTS (
          SELECT 1 FROM public.listings l
          WHERE l.id = store_subscriptions.listing_id AND l.user_id = auth.uid()
        )
      )
    )
  );

-- Update Review RPC to Feature Store OR Feature Listing + Send Approved Invoice Notification!
CREATE OR REPLACE FUNCTION public.review_store_subscription(
  p_subscription_id UUID,
  p_action TEXT,
  p_admin_note TEXT DEFAULT NULL
)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_sub RECORD;
  v_plan RECORD;
  v_store RECORD;
  v_listing RECORD;
  v_ends TIMESTAMPTZ;
  v_target_user UUID;
  v_target_label TEXT;
  v_user_email TEXT;
BEGIN
  IF NOT public.is_moderator_or_admin() THEN
    RAISE EXCEPTION 'Unauthorized';
  END IF;

  SELECT * INTO v_sub FROM public.store_subscriptions WHERE id = p_subscription_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Subscription not found';
  END IF;

  SELECT * INTO v_plan FROM public.subscription_plans WHERE id = v_sub.plan_id;
  IF v_sub.store_id IS NOT NULL THEN
    SELECT * INTO v_store FROM public.stores WHERE id = v_sub.store_id;
  END IF;
  IF v_sub.listing_id IS NOT NULL THEN
    SELECT * INTO v_listing FROM public.listings WHERE id = v_sub.listing_id;
  END IF;

  v_target_user := COALESCE(v_sub.requested_by, v_store.owner_id, v_listing.user_id);
  v_target_label := COALESCE(v_store.name, v_listing.title, 'الاشتراك');

  IF p_action = 'approve' THEN
    v_ends := now() + make_interval(days => COALESCE(v_plan.duration_days, 30));

    IF v_sub.target_type = 'store' AND v_sub.store_id IS NOT NULL THEN
      UPDATE public.store_subscriptions
      SET status = 'expired'
      WHERE store_id = v_sub.store_id
        AND target_type = 'store'
        AND status = 'active'
        AND id <> v_sub.id;

      UPDATE public.stores
      SET
        is_featured = CASE WHEN COALESCE(v_plan.grants_featured_store, true) THEN true ELSE is_featured END,
        featured_until = CASE WHEN COALESCE(v_plan.grants_featured_store, true) THEN v_ends ELSE featured_until END,
        is_verified = CASE WHEN COALESCE(v_plan.grants_verified_badge, false) THEN true ELSE is_verified END
      WHERE id = v_sub.store_id;

    ELSIF v_sub.target_type = 'listing' AND v_sub.listing_id IS NOT NULL THEN
      UPDATE public.listings
      SET
        is_featured = true,
        featured_until = v_ends
      WHERE id = v_sub.listing_id;
    END IF;

    UPDATE public.store_subscriptions
    SET
      status = 'active',
      starts_at = now(),
      ends_at = v_ends,
      admin_note = COALESCE(p_admin_note, admin_note),
      reviewed_by = auth.uid(),
      reviewed_at = now()
    WHERE id = v_sub.id;

    IF v_target_user IS NOT NULL THEN
      INSERT INTO public.notifications (user_id, title, body, notification_type, link_url)
      VALUES (
        v_target_user,
        'تم اعتماد اشتراكك وفاتورة #' || COALESCE(v_sub.invoice_number, '') || '!',
        'مبارك! تم تفعيل ' || COALESCE(v_plan.name_ar, 'الباقة') || ' لـ (' || v_target_label || ') وتمييزه رسمياً لمدة ' || COALESCE(v_plan.duration_days, 30) || ' يوماً.',
        'store_approved',
        CASE WHEN v_sub.target_type = 'listing' THEN '/dashboard?tab=listings' ELSE '/store-dashboard' END
      );

      SELECT email INTO v_user_email FROM public.profiles WHERE id = v_target_user;
      IF v_user_email IS NOT NULL AND btrim(v_user_email) <> '' THEN
        INSERT INTO public.notification_outbox (recipient_email, subject, body_text, status)
        VALUES (
          v_user_email,
          'تأكيد تفعيل الاشتراك والفاتورة المعتمدة #' || COALESCE(v_sub.invoice_number, '') || ' – سوق سقطرى',
          'مبارك! تم تأكيد سند التحويل وتفعيل اشتراكك في ' || COALESCE(v_plan.name_ar, 'الباقة') ||
          ' لـ (' || v_target_label || ') حتى تاريخ ' || to_char(v_ends, 'YYYY-MM-DD') || '.' || E'\n' ||
          'رقم الفاتورة المعتمدة: ' || COALESCE(v_sub.invoice_number, ''),
          'pending'
        );
      END IF;
    END IF;

  ELSIF p_action = 'reject' THEN
    UPDATE public.store_subscriptions
    SET
      status = 'rejected',
      admin_note = COALESCE(p_admin_note, 'لم يتم تأكيد سند الحوالة، يرجى مراجعة البيانات'),
      reviewed_by = auth.uid(),
      reviewed_at = now()
    WHERE id = v_sub.id;

    IF v_target_user IS NOT NULL THEN
      INSERT INTO public.notifications (user_id, title, body, notification_type, link_url)
      VALUES (
        v_target_user,
        'تحديث حول فاتورة الاشتراك #' || COALESCE(v_sub.invoice_number, ''),
        COALESCE(p_admin_note, 'تعذر اعتماد سند التحويل حالياً، يرجى مراجعة رقم الحوالة والسند وإعادة المحاولة.'),
        'system',
        CASE WHEN v_sub.target_type = 'listing' THEN '/dashboard?tab=listings' ELSE '/store-dashboard' END
      );
    END IF;
  END IF;
END;
$$;

-- 4) SEED ADMIN-CONFIGURABLE PLATFORM BANK / EXCHANGE ACCOUNTS FOR SUBSCRIPTIONS
INSERT INTO public.platform_settings (key, value, description)
VALUES (
  'subscription_banks',
  '{
    "accounts": [
      {
        "id": "kuraimi-yer",
        "bank_name": "بنك الكريمي الإسلامي",
        "account_name": "إدارة منصة سوق سقطرى",
        "account_number": "يرجى تحديث رقم الحساب من لوحة الإدارة",
        "currency": "YER",
        "payment_method": "kuraimi",
        "notes": "تحويل مباشر أو إيداع بحساب الكريمي (ريال يمني)",
        "is_active": true
      },
      {
        "id": "omqi-sar",
        "bank_name": "شركة العمقي وإخوانه للصرافة",
        "account_name": "إدارة منصة سوق سقطرى",
        "account_number": "يرجى تحديث رقم الحساب من لوحة الإدارة",
        "currency": "SAR",
        "payment_method": "omqi",
        "notes": "حوالة عبر العمقي للصرافة (سعودي / يمني)",
        "is_active": true
      },
      {
        "id": "najm-transfer",
        "bank_name": "النجم للتحويلات المالية",
        "account_name": "إدارة منصة سوق سقطرى",
        "account_number": "يرجى تحديث رقم الحساب أو اسم المستلم من لوحة الإدارة",
        "currency": "YER",
        "payment_method": "najm",
        "notes": "أرفق رقم الحوالة وصورة السند",
        "is_active": true
      },
      {
        "id": "cash-office",
        "bank_name": "الدفع النقدي المباشر (مكتب سقطرى)",
        "account_name": "إدارة سوق سقطرى – حديبو",
        "account_number": "تسليم يدوي بسند قبض رسمي",
        "currency": "YER",
        "payment_method": "cash_on_delivery",
        "notes": "ارفع صورة سند القبض بعد التسليم",
        "is_active": true
      }
    ]
  }'::jsonb,
  'حسابات البنوك والصرافات المعتمدة لتحويل اشتراكات الباقات والتمييز (قابلة للتعديل الكامل من لوحة الإدارة)'
)
ON CONFLICT (key) DO NOTHING;

-- ============================================================================
-- SOCOTRA MARKET – MIGRATION 017
-- Store Stories System (Create by Store Owner -> Review/Approve by Admin -> Live on Home Stories Bar)
-- Idempotent & safe to run repeatedly
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.store_stories (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  store_id UUID NOT NULL REFERENCES public.stores(id) ON DELETE CASCADE,
  created_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  title TEXT NOT NULL,
  caption TEXT,
  media_url TEXT NOT NULL,
  price NUMERIC(14, 2) CHECK (price IS NULL OR price >= 0),
  currency TEXT NOT NULL DEFAULT 'YER' CHECK (currency IN ('YER', 'SAR', 'AED', 'USD')),
  cta_label TEXT NOT NULL DEFAULT 'زيارة المتجر',
  link_url TEXT,
  duration_hours INTEGER NOT NULL DEFAULT 24 CHECK (duration_hours BETWEEN 6 AND 168),
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected')),
  rejection_reason TEXT,
  reviewed_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  reviewed_at TIMESTAMPTZ,
  expires_at TIMESTAMPTZ,
  views_count INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_store_stories_status_expires
  ON public.store_stories(status, expires_at DESC, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_store_stories_store_id
  ON public.store_stories(store_id, created_at DESC);

ALTER TABLE public.store_stories ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Public views active approved store stories" ON public.store_stories;
CREATE POLICY "Public views active approved store stories"
  ON public.store_stories FOR SELECT
  USING (
    (
      status = 'approved'
      AND (expires_at IS NULL OR expires_at > now())
      AND EXISTS (
        SELECT 1 FROM public.stores s
        WHERE s.id = store_stories.store_id AND s.status = 'approved'
      )
    )
    OR public.can_manage_store(store_id)
    OR public.is_moderator_or_admin()
  );

DROP POLICY IF EXISTS "Store managers create pending stories" ON public.store_stories;
CREATE POLICY "Store managers create pending stories"
  ON public.store_stories FOR INSERT
  WITH CHECK (
    public.can_manage_store(store_id)
    AND status = 'pending'
    AND created_by = auth.uid()
  );

DROP POLICY IF EXISTS "Store managers delete own stories" ON public.store_stories;
CREATE POLICY "Store managers delete own stories"
  ON public.store_stories FOR DELETE
  USING (public.can_manage_store(store_id) OR public.is_moderator_or_admin());

DROP POLICY IF EXISTS "Admins moderate store stories" ON public.store_stories;
CREATE POLICY "Admins moderate store stories"
  ON public.store_stories FOR UPDATE
  USING (public.is_moderator_or_admin())
  WITH CHECK (public.is_moderator_or_admin());

-- Notify Platform Admins immediately when a Store Owner posts a new Story
CREATE OR REPLACE FUNCTION public.notify_admins_new_store_story()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_store_name TEXT;
  v_admin RECORD;
BEGIN
  SELECT name INTO v_store_name FROM public.stores WHERE id = NEW.store_id;

  FOR v_admin IN
    SELECT id FROM public.profiles WHERE role IN ('super_admin', 'admin', 'moderator')
  LOOP
    INSERT INTO public.notifications (user_id, title, body, notification_type, link_url)
    VALUES (
      v_admin.id,
      'ستوري جديد بانتظار المراجعة من متجر: ' || COALESCE(v_store_name, 'متجر'),
      'العنوان: ' || NEW.title || ' • المدة المطلوبة: ' || NEW.duration_hours || ' ساعة.',
      'system',
      '/admin?tab=stories'
    );
  END LOOP;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_notify_admins_new_store_story ON public.store_stories;
CREATE TRIGGER trg_notify_admins_new_store_story
  AFTER INSERT ON public.store_stories
  FOR EACH ROW
  EXECUTE FUNCTION public.notify_admins_new_store_story();

-- Admin Review RPC (Approve / Reject Store Story)
CREATE OR REPLACE FUNCTION public.review_store_story(
  p_story_id UUID,
  p_action TEXT,
  p_reason TEXT DEFAULT NULL
)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_story RECORD;
  v_store RECORD;
BEGIN
  IF NOT public.is_moderator_or_admin() THEN
    RAISE EXCEPTION 'Unauthorized';
  END IF;

  SELECT * INTO v_story FROM public.store_stories WHERE id = p_story_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Story not found';
  END IF;

  SELECT * INTO v_store FROM public.stores WHERE id = v_story.store_id;

  IF p_action = 'approve' THEN
    UPDATE public.store_stories
    SET
      status = 'approved',
      rejection_reason = NULL,
      reviewed_by = auth.uid(),
      reviewed_at = now(),
      expires_at = now() + make_interval(hours => COALESCE(v_story.duration_hours, 24))
    WHERE id = p_story_id;

    IF v_store.owner_id IS NOT NULL THEN
      INSERT INTO public.notifications (user_id, title, body, notification_type, link_url)
      VALUES (
        v_store.owner_id,
        'تم اعتماد ونشر ستوري متجرك!',
        'أصبح ستوري «' || v_story.title || '» ظاهراً الآن لجميع زوار الصفحة الرئيسية لمدة ' || COALESCE(v_story.duration_hours, 24) || ' ساعة.',
        'store_approved',
        '/store-dashboard'
      );
    END IF;
  ELSIF p_action = 'reject' THEN
    UPDATE public.store_stories
    SET
      status = 'rejected',
      rejection_reason = COALESCE(NULLIF(btrim(p_reason), ''), 'مخالف لسياسات النشر أو جودة الصورة'),
      reviewed_by = auth.uid(),
      reviewed_at = now()
    WHERE id = p_story_id;

    IF v_store.owner_id IS NOT NULL THEN
      INSERT INTO public.notifications (user_id, title, body, notification_type, link_url)
      VALUES (
        v_store.owner_id,
        'لم يتم قبول ستوري متجرك',
        'السبب: ' || COALESCE(NULLIF(btrim(p_reason), ''), 'يرجى مراجعة محتوى وصورة الستوري وإعادة الإرسال.'),
        'system',
        '/store-dashboard'
      );
    END IF;
  END IF;
END;
$$;

-- Safe public view counter RPC
CREATE OR REPLACE FUNCTION public.increment_store_story_view(p_story_id UUID)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  UPDATE public.store_stories
  SET views_count = views_count + 1
  WHERE id = p_story_id AND status = 'approved';
END;
$$;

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
    "apk_size_mb": "9.2",
    "android_apk_url": "",
    "android_play_url": "",
    "ios_appstore_url": "",
    "release_notes": "الإصدار الرسمي الأول من تطبيق سوق سقطرى للأندرويد والآيفون – تصفح سريع، خريطة سقطرى المباشرة، ستوريات المتاجر، وأسعار الصرف والذهب لحظياً.",
    "hosting_plan": "free"
  }'::jsonb,
  'روابط تحميل تطبيق سوق سقطرى الرسمي (Android APK / Google Play / iOS App Store) وإعداد خطة الاستضافة'
)
ON CONFLICT (key) DO NOTHING;

-- ============================================================================
-- SOCOTRA MARKET – MIGRATION 019 (HOTFIX)
-- Fixes notification column mismatch (`type` vs `notification_type` & `body` vs `body_text`)
-- in subscription & store story triggers/RPCs by using `public.dispatch_user_notification`
-- Idempotent & safe to run repeatedly
-- ============================================================================

-- 1) Fix Subscription Invoice Creation Trigger
CREATE OR REPLACE FUNCTION public.notify_subscription_invoice_created()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_plan_name TEXT;
  v_plan_days INTEGER;
  v_target_label TEXT;
BEGIN
  SELECT name_ar, duration_days INTO v_plan_name, v_plan_days
  FROM public.subscription_plans WHERE id = NEW.plan_id;

  IF NEW.target_type = 'listing' AND NEW.listing_id IS NOT NULL THEN
    SELECT title INTO v_target_label FROM public.listings WHERE id = NEW.listing_id;
  ELSIF NEW.store_id IS NOT NULL THEN
    SELECT name INTO v_target_label FROM public.stores WHERE id = NEW.store_id;
  END IF;

  IF NEW.requested_by IS NOT NULL THEN
    BEGIN
      PERFORM public.dispatch_user_notification(
        NEW.requested_by,
        'platform_update',
        'تم إصدار فاتورة اشتراكك رقم ' || COALESCE(NEW.invoice_number, ''),
        'باقة: ' || COALESCE(v_plan_name, 'اشتراك') ||
        ' (' || COALESCE(v_plan_days, 30) || ' يوماً) لـ ' || COALESCE(v_target_label, 'حسابك') ||
        ' — المبلغ: ' || NEW.amount_paid || ' ' || NEW.currency ||
        '. يمكنك تحميل فاتورة الاشتراك الرسمية PDF الآن، وجاري مراجعة السند للتفعيل الفوري.',
        CASE WHEN NEW.target_type = 'listing' THEN '/dashboard?tab=listings' ELSE '/store-dashboard' END
      );
    EXCEPTION WHEN OTHERS THEN
      -- Never block subscription insert if notification delivery has any issue
      NULL;
    END;
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_notify_subscription_invoice_created ON public.store_subscriptions;
CREATE TRIGGER trg_notify_subscription_invoice_created
  AFTER INSERT ON public.store_subscriptions
  FOR EACH ROW
  EXECUTE FUNCTION public.notify_subscription_invoice_created();

-- 2) Fix Admin Subscription Review RPC
CREATE OR REPLACE FUNCTION public.review_store_subscription(
  p_subscription_id UUID,
  p_action TEXT,
  p_admin_note TEXT DEFAULT NULL
)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_sub RECORD;
  v_plan RECORD;
  v_store RECORD;
  v_listing RECORD;
  v_ends TIMESTAMPTZ;
  v_target_user UUID;
  v_target_label TEXT;
BEGIN
  IF NOT public.is_moderator_or_admin() THEN
    RAISE EXCEPTION 'Unauthorized';
  END IF;

  SELECT * INTO v_sub FROM public.store_subscriptions WHERE id = p_subscription_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Subscription not found';
  END IF;

  SELECT * INTO v_plan FROM public.subscription_plans WHERE id = v_sub.plan_id;
  IF v_sub.store_id IS NOT NULL THEN
    SELECT * INTO v_store FROM public.stores WHERE id = v_sub.store_id;
  END IF;
  IF v_sub.listing_id IS NOT NULL THEN
    SELECT * INTO v_listing FROM public.listings WHERE id = v_sub.listing_id;
  END IF;

  v_target_user := COALESCE(v_sub.requested_by, v_store.owner_id, v_listing.user_id);
  v_target_label := COALESCE(v_store.name, v_listing.title, 'الاشتراك');

  IF p_action = 'approve' THEN
    v_ends := now() + make_interval(days => COALESCE(v_plan.duration_days, 30));

    IF v_sub.target_type = 'store' AND v_sub.store_id IS NOT NULL THEN
      UPDATE public.store_subscriptions
      SET status = 'expired'
      WHERE store_id = v_sub.store_id
        AND target_type = 'store'
        AND status = 'active'
        AND id <> v_sub.id;

      UPDATE public.stores
      SET
        is_featured = CASE WHEN COALESCE(v_plan.grants_featured_store, true) THEN true ELSE is_featured END,
        featured_until = CASE WHEN COALESCE(v_plan.grants_featured_store, true) THEN v_ends ELSE featured_until END,
        is_verified = CASE WHEN COALESCE(v_plan.grants_verified_badge, false) THEN true ELSE is_verified END
      WHERE id = v_sub.store_id;

    ELSIF v_sub.target_type = 'listing' AND v_sub.listing_id IS NOT NULL THEN
      UPDATE public.listings
      SET
        is_featured = true,
        featured_until = v_ends
      WHERE id = v_sub.listing_id;
    END IF;

    UPDATE public.store_subscriptions
    SET
      status = 'active',
      starts_at = now(),
      ends_at = v_ends,
      admin_note = COALESCE(p_admin_note, admin_note),
      reviewed_by = auth.uid(),
      reviewed_at = now()
    WHERE id = v_sub.id;

    IF v_target_user IS NOT NULL THEN
      BEGIN
        PERFORM public.dispatch_user_notification(
          v_target_user,
          'store_approved',
          'تم اعتماد اشتراكك وفاتورة #' || COALESCE(v_sub.invoice_number, '') || '!',
          'مبارك! تم تفعيل ' || COALESCE(v_plan.name_ar, 'الباقة') || ' لـ (' || v_target_label || ') وتمييزه رسمياً لمدة ' || COALESCE(v_plan.duration_days, 30) || ' يوماً.',
          CASE WHEN v_sub.target_type = 'listing' THEN '/dashboard?tab=listings' ELSE '/store-dashboard' END
        );
      EXCEPTION WHEN OTHERS THEN NULL;
      END;
    END IF;

  ELSIF p_action = 'reject' THEN
    UPDATE public.store_subscriptions
    SET
      status = 'rejected',
      admin_note = COALESCE(p_admin_note, 'لم يتم تأكيد سند الحوالة، يرجى مراجعة البيانات'),
      reviewed_by = auth.uid(),
      reviewed_at = now()
    WHERE id = v_sub.id;

    IF v_target_user IS NOT NULL THEN
      BEGIN
        PERFORM public.dispatch_user_notification(
          v_target_user,
          'store_rejected',
          'تحديث حول فاتورة الاشتراك #' || COALESCE(v_sub.invoice_number, ''),
          COALESCE(p_admin_note, 'تعذر اعتماد سند التحويل حالياً، يرجى مراجعة رقم الحوالة والسند وإعادة المحاولة.'),
          CASE WHEN v_sub.target_type = 'listing' THEN '/dashboard?tab=listings' ELSE '/store-dashboard' END
        );
      EXCEPTION WHEN OTHERS THEN NULL;
      END;
    END IF;
  END IF;
END;
$$;

-- 3) Fix Store Story Admin Notification Trigger
CREATE OR REPLACE FUNCTION public.notify_admins_new_store_story()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_store_name TEXT;
  v_admin RECORD;
BEGIN
  SELECT name INTO v_store_name FROM public.stores WHERE id = NEW.store_id;

  FOR v_admin IN
    SELECT id FROM public.profiles WHERE role IN ('super_admin', 'admin', 'moderator')
  LOOP
    BEGIN
      PERFORM public.dispatch_user_notification(
        v_admin.id,
        'platform_update',
        'ستوري جديد بانتظار المراجعة من متجر: ' || COALESCE(v_store_name, 'متجر'),
        'العنوان: ' || NEW.title || ' • المدة المطلوبة: ' || NEW.duration_hours || ' ساعة.',
        '/admin?tab=stories'
      );
    EXCEPTION WHEN OTHERS THEN NULL;
    END;
  END LOOP;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_notify_admins_new_store_story ON public.store_stories;
CREATE TRIGGER trg_notify_admins_new_store_story
  AFTER INSERT ON public.store_stories
  FOR EACH ROW
  EXECUTE FUNCTION public.notify_admins_new_store_story();

-- 4) Fix Store Story Review RPC
CREATE OR REPLACE FUNCTION public.review_store_story(
  p_story_id UUID,
  p_action TEXT,
  p_reason TEXT DEFAULT NULL
)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_story RECORD;
  v_store RECORD;
BEGIN
  IF NOT public.is_moderator_or_admin() THEN
    RAISE EXCEPTION 'Unauthorized';
  END IF;

  SELECT * INTO v_story FROM public.store_stories WHERE id = p_story_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Story not found';
  END IF;

  SELECT * INTO v_store FROM public.stores WHERE id = v_story.store_id;

  IF p_action = 'approve' THEN
    UPDATE public.store_stories
    SET
      status = 'approved',
      rejection_reason = NULL,
      reviewed_by = auth.uid(),
      reviewed_at = now(),
      expires_at = now() + make_interval(hours => COALESCE(v_story.duration_hours, 24))
    WHERE id = p_story_id;

    IF v_store.owner_id IS NOT NULL THEN
      BEGIN
        PERFORM public.dispatch_user_notification(
          v_store.owner_id,
          'store_approved',
          'تم اعتماد ونشر ستوري متجرك!',
          'أصبح ستوري «' || v_story.title || '» ظاهراً الآن لجميع زوار الصفحة الرئيسية لمدة ' || COALESCE(v_story.duration_hours, 24) || ' ساعة.',
          '/store-dashboard'
        );
      EXCEPTION WHEN OTHERS THEN NULL;
      END;
    END IF;
  ELSIF p_action = 'reject' THEN
    UPDATE public.store_stories
    SET
      status = 'rejected',
      rejection_reason = COALESCE(NULLIF(btrim(p_reason), ''), 'مخالف لسياسات النشر أو جودة الصورة'),
      reviewed_by = auth.uid(),
      reviewed_at = now()
    WHERE id = p_story_id;

    IF v_store.owner_id IS NOT NULL THEN
      BEGIN
        PERFORM public.dispatch_user_notification(
          v_store.owner_id,
          'store_rejected',
          'لم يتم قبول ستوري متجرك',
          'السبب: ' || COALESCE(NULLIF(btrim(p_reason), ''), 'يرجى مراجعة محتوى وصورة الستوري وإعادة الإرسال.'),
          '/store-dashboard'
        );
      EXCEPTION WHEN OTHERS THEN NULL;
      END;
    END IF;
  END IF;
END;
$$;

-- ============================================================================
-- SOCOTRA MARKET – MIGRATION 019 (HOTFIX)
-- Fixes notification column mismatch (`type` vs `notification_type` & `body` vs `body_text`)
-- in subscription & store story triggers/RPCs by using `public.dispatch_user_notification`
-- Idempotent & safe to run repeatedly
-- ============================================================================

-- 1) Fix Subscription Invoice Creation Trigger
CREATE OR REPLACE FUNCTION public.notify_subscription_invoice_created()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_plan_name TEXT;
  v_plan_days INTEGER;
  v_target_label TEXT;
BEGIN
  SELECT name_ar, duration_days INTO v_plan_name, v_plan_days
  FROM public.subscription_plans WHERE id = NEW.plan_id;

  IF NEW.target_type = 'listing' AND NEW.listing_id IS NOT NULL THEN
    SELECT title INTO v_target_label FROM public.listings WHERE id = NEW.listing_id;
  ELSIF NEW.store_id IS NOT NULL THEN
    SELECT name INTO v_target_label FROM public.stores WHERE id = NEW.store_id;
  END IF;

  IF NEW.requested_by IS NOT NULL THEN
    BEGIN
      PERFORM public.dispatch_user_notification(
        NEW.requested_by,
        'platform_update',
        'تم إصدار فاتورة اشتراكك رقم ' || COALESCE(NEW.invoice_number, ''),
        'باقة: ' || COALESCE(v_plan_name, 'اشتراك') ||
        ' (' || COALESCE(v_plan_days, 30) || ' يوماً) لـ ' || COALESCE(v_target_label, 'حسابك') ||
        ' — المبلغ: ' || NEW.amount_paid || ' ' || NEW.currency ||
        '. يمكنك تحميل فاتورة الاشتراك الرسمية PDF الآن، وجاري مراجعة السند للتفعيل الفوري.',
        CASE WHEN NEW.target_type = 'listing' THEN '/dashboard?tab=listings' ELSE '/store-dashboard' END
      );
    EXCEPTION WHEN OTHERS THEN
      -- Never block subscription insert if notification delivery has any issue
      NULL;
    END;
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_notify_subscription_invoice_created ON public.store_subscriptions;
CREATE TRIGGER trg_notify_subscription_invoice_created
  AFTER INSERT ON public.store_subscriptions
  FOR EACH ROW
  EXECUTE FUNCTION public.notify_subscription_invoice_created();

-- 2) Fix Admin Subscription Review RPC (Uses scalar variables — never unassigned RECORD!)
CREATE OR REPLACE FUNCTION public.review_store_subscription(
  p_subscription_id UUID,
  p_action TEXT,
  p_admin_note TEXT DEFAULT NULL
)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_sub public.store_subscriptions%ROWTYPE;
  v_plan_name TEXT;
  v_plan_days INTEGER := 30;
  v_plan_featured_store BOOLEAN := true;
  v_plan_verified_badge BOOLEAN := false;
  v_store_owner UUID;
  v_store_name TEXT;
  v_listing_owner UUID;
  v_listing_title TEXT;
  v_ends TIMESTAMPTZ;
  v_target_user UUID;
  v_target_label TEXT;
BEGIN
  IF NOT public.is_moderator_or_admin() THEN
    RAISE EXCEPTION 'Unauthorized';
  END IF;

  SELECT * INTO v_sub FROM public.store_subscriptions WHERE id = p_subscription_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Subscription not found';
  END IF;

  SELECT
    name_ar,
    COALESCE(duration_days, 30),
    COALESCE(grants_featured_store, true),
    COALESCE(grants_verified_badge, false)
  INTO v_plan_name, v_plan_days, v_plan_featured_store, v_plan_verified_badge
  FROM public.subscription_plans
  WHERE id = v_sub.plan_id;

  IF v_sub.store_id IS NOT NULL THEN
    SELECT owner_id, name INTO v_store_owner, v_store_name
    FROM public.stores WHERE id = v_sub.store_id;
  END IF;

  IF v_sub.listing_id IS NOT NULL THEN
    SELECT user_id, title INTO v_listing_owner, v_listing_title
    FROM public.listings WHERE id = v_sub.listing_id;
  END IF;

  v_target_user := COALESCE(v_sub.requested_by, v_store_owner, v_listing_owner);
  v_target_label := COALESCE(v_store_name, v_listing_title, 'الاشتراك');

  IF p_action = 'approve' THEN
    v_ends := now() + make_interval(days => COALESCE(v_plan_days, 30));

    IF COALESCE(v_sub.target_type, 'store') = 'store' AND v_sub.store_id IS NOT NULL THEN
      UPDATE public.store_subscriptions
      SET status = 'expired'
      WHERE store_id = v_sub.store_id
        AND COALESCE(target_type, 'store') = 'store'
        AND status = 'active'
        AND id <> v_sub.id;

      UPDATE public.stores
      SET
        is_featured = CASE WHEN v_plan_featured_store THEN true ELSE is_featured END,
        featured_until = CASE WHEN v_plan_featured_store THEN v_ends ELSE featured_until END,
        is_verified = CASE WHEN v_plan_verified_badge THEN true ELSE is_verified END
      WHERE id = v_sub.store_id;

    ELSIF v_sub.target_type = 'listing' AND v_sub.listing_id IS NOT NULL THEN
      UPDATE public.listings
      SET
        is_featured = true,
        featured_until = v_ends
      WHERE id = v_sub.listing_id;
    END IF;

    UPDATE public.store_subscriptions
    SET
      status = 'active',
      starts_at = now(),
      ends_at = v_ends,
      admin_note = COALESCE(p_admin_note, admin_note),
      reviewed_by = auth.uid(),
      reviewed_at = now()
    WHERE id = v_sub.id;

    IF v_target_user IS NOT NULL THEN
      BEGIN
        PERFORM public.dispatch_user_notification(
          v_target_user,
          'store_approved',
          'تم اعتماد اشتراكك وفاتورة #' || COALESCE(v_sub.invoice_number, '') || '!',
          'مبارك! تم تفعيل ' || COALESCE(v_plan_name, 'الباقة') || ' لـ (' || v_target_label || ') وتمييزه رسمياً لمدة ' || COALESCE(v_plan_days, 30) || ' يوماً.',
          CASE WHEN v_sub.target_type = 'listing' THEN '/dashboard?tab=listings' ELSE '/store-dashboard' END
        );
      EXCEPTION WHEN OTHERS THEN NULL;
      END;
    END IF;

  ELSIF p_action = 'reject' THEN
    UPDATE public.store_subscriptions
    SET
      status = 'rejected',
      admin_note = COALESCE(p_admin_note, 'لم يتم تأكيد سند الحوالة، يرجى مراجعة البيانات'),
      reviewed_by = auth.uid(),
      reviewed_at = now()
    WHERE id = v_sub.id;

    IF v_target_user IS NOT NULL THEN
      BEGIN
        PERFORM public.dispatch_user_notification(
          v_target_user,
          'store_rejected',
          'تحديث حول فاتورة الاشتراك #' || COALESCE(v_sub.invoice_number, ''),
          COALESCE(p_admin_note, 'تعذر اعتماد سند التحويل حالياً، يرجى مراجعة رقم الحوالة والسند وإعادة المحاولة.'),
          CASE WHEN v_sub.target_type = 'listing' THEN '/dashboard?tab=listings' ELSE '/store-dashboard' END
        );
      EXCEPTION WHEN OTHERS THEN NULL;
      END;
    END IF;
  END IF;
END;
$$;

-- 3) Fix Store Story Admin Notification Trigger
CREATE OR REPLACE FUNCTION public.notify_admins_new_store_story()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_store_name TEXT;
  v_admin RECORD;
BEGIN
  SELECT name INTO v_store_name FROM public.stores WHERE id = NEW.store_id;

  FOR v_admin IN
    SELECT id FROM public.profiles WHERE role IN ('super_admin', 'admin', 'moderator')
  LOOP
    BEGIN
      PERFORM public.dispatch_user_notification(
        v_admin.id,
        'platform_update',
        'ستوري جديد بانتظار المراجعة من متجر: ' || COALESCE(v_store_name, 'متجر'),
        'العنوان: ' || NEW.title || ' • المدة المطلوبة: ' || NEW.duration_hours || ' ساعة.',
        '/admin?tab=stories'
      );
    EXCEPTION WHEN OTHERS THEN NULL;
    END;
  END LOOP;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_notify_admins_new_store_story ON public.store_stories;
CREATE TRIGGER trg_notify_admins_new_store_story
  AFTER INSERT ON public.store_stories
  FOR EACH ROW
  EXECUTE FUNCTION public.notify_admins_new_store_story();

-- 4) Fix Store Story Review RPC
CREATE OR REPLACE FUNCTION public.review_store_story(
  p_story_id UUID,
  p_action TEXT,
  p_reason TEXT DEFAULT NULL
)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_story RECORD;
  v_store RECORD;
BEGIN
  IF NOT public.is_moderator_or_admin() THEN
    RAISE EXCEPTION 'Unauthorized';
  END IF;

  SELECT * INTO v_story FROM public.store_stories WHERE id = p_story_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Story not found';
  END IF;

  SELECT * INTO v_store FROM public.stores WHERE id = v_story.store_id;

  IF p_action = 'approve' THEN
    UPDATE public.store_stories
    SET
      status = 'approved',
      rejection_reason = NULL,
      reviewed_by = auth.uid(),
      reviewed_at = now(),
      expires_at = now() + make_interval(hours => COALESCE(v_story.duration_hours, 24))
    WHERE id = p_story_id;

    IF v_store.owner_id IS NOT NULL THEN
      BEGIN
        PERFORM public.dispatch_user_notification(
          v_store.owner_id,
          'store_approved',
          'تم اعتماد ونشر ستوري متجرك!',
          'أصبح ستوري «' || v_story.title || '» ظاهراً الآن لجميع زوار الصفحة الرئيسية لمدة ' || COALESCE(v_story.duration_hours, 24) || ' ساعة.',
          '/store-dashboard'
        );
      EXCEPTION WHEN OTHERS THEN NULL;
      END;
    END IF;
  ELSIF p_action = 'reject' THEN
    UPDATE public.store_stories
    SET
      status = 'rejected',
      rejection_reason = COALESCE(NULLIF(btrim(p_reason), ''), 'مخالف لسياسات النشر أو جودة الصورة'),
      reviewed_by = auth.uid(),
      reviewed_at = now()
    WHERE id = p_story_id;

    IF v_store.owner_id IS NOT NULL THEN
      BEGIN
        PERFORM public.dispatch_user_notification(
          v_store.owner_id,
          'store_rejected',
          'لم يتم قبول ستوري متجرك',
          'السبب: ' || COALESCE(NULLIF(btrim(p_reason), ''), 'يرجى مراجعة محتوى وصورة الستوري وإعادة الإرسال.'),
          '/store-dashboard'
        );
      EXCEPTION WHEN OTHERS THEN NULL;
      END;
    END IF;
  END IF;
END;
$$;

