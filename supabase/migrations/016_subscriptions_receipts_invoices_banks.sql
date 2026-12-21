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
