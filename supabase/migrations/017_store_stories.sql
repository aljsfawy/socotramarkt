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
