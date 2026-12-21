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
