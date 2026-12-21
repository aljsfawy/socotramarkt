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
