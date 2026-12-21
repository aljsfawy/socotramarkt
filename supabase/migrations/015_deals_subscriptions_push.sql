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
