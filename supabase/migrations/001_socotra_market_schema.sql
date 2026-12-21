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
