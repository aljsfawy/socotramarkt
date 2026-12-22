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
