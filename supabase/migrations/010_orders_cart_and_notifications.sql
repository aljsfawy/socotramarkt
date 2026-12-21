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
