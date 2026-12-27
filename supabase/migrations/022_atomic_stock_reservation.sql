-- =============================================================================
-- Socotra Market (سوق سقطرى) - Migration 022
-- Atomic Stock Reservation on Order Placement + Auto Stock Release on Cancel
-- Prevents two customers from simultaneously ordering the same last units!
-- =============================================================================

-- 1. Track whether an order already reserved its stock at checkout time
ALTER TABLE public.orders
  ADD COLUMN IF NOT EXISTS stock_reserved BOOLEAN NOT NULL DEFAULT FALSE;

-- 2. Atomic RPC: Place order & reserve stock immediately with row-level locks (FOR UPDATE)
CREATE OR REPLACE FUNCTION public.place_order_with_stock_reservation(
  p_order_number TEXT,
  p_store_id UUID,
  p_seller_id UUID,
  p_customer_name TEXT,
  p_customer_phone TEXT,
  p_delivery_address TEXT,
  p_notes TEXT,
  p_currency TEXT,
  p_payment_method TEXT,
  p_payment_reference TEXT,
  p_payment_receipt_url TEXT,
  p_items JSONB
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_customer_id UUID := auth.uid();
  v_item JSONB;
  v_item_type TEXT;
  v_product_id UUID;
  v_listing_id UUID;
  v_qty INTEGER;
  v_unit_price NUMERIC(14, 2);
  v_title TEXT;
  v_image_url TEXT;
  v_total_amount NUMERIC(14, 2) := 0;
  v_prod RECORD;
  v_listing RECORD;
  v_new_qty INTEGER;
  v_order_row public.orders%ROWTYPE;
  v_has_pending_listing BOOLEAN;
BEGIN
  IF v_customer_id IS NULL THEN
    RAISE EXCEPTION 'يجب تسجيل الدخول أولاً لإتمام الطلب' USING ERRCODE = '42501';
  END IF;

  IF p_items IS NULL OR jsonb_typeof(p_items) <> 'array' OR jsonb_array_length(p_items) = 0 THEN
    RAISE EXCEPTION 'السلة فارغة — لا توجد منتجات في الطلب';
  END IF;

  -- Step A: Lock & reserve EVERY item atomically BEFORE creating the order
  -- Using FOR UPDATE guarantees two concurrent buyers at the exact same millisecond
  -- are serialized by PostgreSQL and CANNOT oversell!
  FOR v_item IN SELECT * FROM jsonb_array_elements(p_items)
  LOOP
    v_item_type := COALESCE(v_item->>'item_type', 'store_product');
    v_qty := GREATEST(1, COALESCE((v_item->>'quantity')::INTEGER, 1));
    v_unit_price := GREATEST(0, COALESCE((v_item->>'unit_price')::NUMERIC(14, 2), 0));
    v_title := COALESCE(NULLIF(TRIM(v_item->>'title'), ''), 'منتج');
    v_total_amount := v_total_amount + (v_unit_price * v_qty);

    IF v_item_type = 'store_product' THEN
      v_product_id := NULLIF(v_item->>'product_id', '')::UUID;
      IF v_product_id IS NULL THEN
        RAISE EXCEPTION 'معرّف المنتج غير صالح';
      END IF;

      -- Lock the exact product row so no other transaction can read stale quantity
      SELECT id, title, quantity, availability_status
      INTO v_prod
      FROM public.store_products
      WHERE id = v_product_id
      FOR UPDATE;

      IF NOT FOUND THEN
        RAISE EXCEPTION 'المنتج "%" لم يعد موجوداً في المتجر', v_title;
      END IF;

      IF v_prod.availability_status = 'out_of_stock' OR v_prod.quantity <= 0 THEN
        RAISE EXCEPTION 'عذراً! نفدت كمية "%" حالياً (تم حجزها أو بيعها لعميل آخر).', v_prod.title;
      END IF;

      IF v_prod.quantity < v_qty THEN
        RAISE EXCEPTION 'عذراً! الكمية المطلوبة من "%" (%) أكبر من المتوفر حالياً (% فقط — ربما تم حجز الباقي لطلب آخر).',
          v_prod.title, v_qty, v_prod.quantity;
      END IF;

      v_new_qty := v_prod.quantity - v_qty;

      UPDATE public.store_products
      SET
        quantity = v_new_qty,
        availability_status = CASE
          WHEN v_new_qty <= 0 THEN 'out_of_stock'
          WHEN v_new_qty <= 2 THEN 'low_stock'
          ELSE 'in_stock'
        END
      WHERE id = v_product_id;

    ELSIF v_item_type = 'listing' THEN
      v_listing_id := NULLIF(v_item->>'listing_id', '')::UUID;
      IF v_listing_id IS NULL THEN
        RAISE EXCEPTION 'معرّف الإعلان غير صالح';
      END IF;

      SELECT id, title, status
      INTO v_listing
      FROM public.listings
      WHERE id = v_listing_id
      FOR UPDATE;

      IF NOT FOUND THEN
        RAISE EXCEPTION 'الإعلان "%" غير موجود', v_title;
      END IF;

      IF v_listing.status = 'sold' THEN
        RAISE EXCEPTION 'عذراً! تم بيع "%" بالفعل.', v_listing.title;
      END IF;

      SELECT EXISTS (
        SELECT 1
        FROM public.order_items oi
        JOIN public.orders o ON o.id = oi.order_id
        WHERE oi.listing_id = v_listing_id
          AND o.status IN ('pending', 'confirmed_sold')
      ) INTO v_has_pending_listing;

      IF v_has_pending_listing THEN
        RAISE EXCEPTION 'عذراً! "%" محجوز حالياً لطلب عميل آخر بانتظار التأكيد.', v_listing.title;
      END IF;
    END IF;
  END LOOP;

  -- Step B: Insert the order row marked stock_reserved = TRUE
  INSERT INTO public.orders (
    order_number,
    customer_id,
    store_id,
    seller_id,
    customer_name,
    customer_phone,
    delivery_address,
    notes,
    total_amount,
    currency,
    status,
    stock_reserved,
    payment_method,
    payment_reference,
    payment_receipt_url
  )
  VALUES (
    p_order_number,
    v_customer_id,
    p_store_id,
    p_seller_id,
    TRIM(p_customer_name),
    TRIM(p_customer_phone),
    NULLIF(TRIM(COALESCE(p_delivery_address, '')), ''),
    NULLIF(TRIM(COALESCE(p_notes, '')), ''),
    v_total_amount,
    COALESCE(NULLIF(p_currency, ''), 'YER'),
    'pending',
    TRUE,
    COALESCE(NULLIF(p_payment_method, ''), 'cash_on_delivery'),
    NULLIF(TRIM(COALESCE(p_payment_reference, '')), ''),
    NULLIF(TRIM(COALESCE(p_payment_receipt_url, '')), '')
  )
  RETURNING * INTO v_order_row;

  -- Step C: Insert all order items
  FOR v_item IN SELECT * FROM jsonb_array_elements(p_items)
  LOOP
    v_item_type := COALESCE(v_item->>'item_type', 'store_product');
    v_product_id := NULLIF(v_item->>'product_id', '')::UUID;
    v_listing_id := NULLIF(v_item->>'listing_id', '')::UUID;
    v_qty := GREATEST(1, COALESCE((v_item->>'quantity')::INTEGER, 1));
    v_unit_price := GREATEST(0, COALESCE((v_item->>'unit_price')::NUMERIC(14, 2), 0));
    v_title := COALESCE(NULLIF(TRIM(v_item->>'title'), ''), 'منتج');
    v_image_url := NULLIF(v_item->>'image_url', '');

    INSERT INTO public.order_items (
      order_id,
      item_type,
      product_id,
      listing_id,
      title,
      unit_price,
      currency,
      quantity,
      image_url
    )
    VALUES (
      v_order_row.id,
      v_item_type,
      v_product_id,
      v_listing_id,
      v_title,
      v_unit_price,
      COALESCE(NULLIF(v_item->>'currency', ''), v_order_row.currency),
      v_qty,
      v_image_url
    );
  END LOOP;

  RETURN to_jsonb(v_order_row);
END;
$$;

GRANT EXECUTE ON FUNCTION public.place_order_with_stock_reservation(
  TEXT, UUID, UUID, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, JSONB
) TO authenticated;

-- 3. Atomic RPC: Cancel pending order & immediately release reserved stock back to store!
CREATE OR REPLACE FUNCTION public.cancel_order_and_release_stock(p_order_id UUID)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_order RECORD;
  v_item RECORD;
  v_restored_qty INTEGER;
BEGIN
  SELECT * INTO v_order
  FROM public.orders
  WHERE id = p_order_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'الطلب غير موجود';
  END IF;

  IF NOT (
    v_order.customer_id = auth.uid()
    OR v_order.seller_id = auth.uid()
    OR (v_order.store_id IS NOT NULL AND public.can_manage_store(v_order.store_id))
    OR public.is_super_admin()
  ) THEN
    RAISE EXCEPTION 'غير مصرح لك بإلغاء هذا الطلب' USING ERRCODE = '42501';
  END IF;

  IF v_order.status = 'cancelled' THEN
    RETURN jsonb_build_object('ok', TRUE, 'already_cancelled', TRUE);
  END IF;

  IF v_order.status <> 'pending' THEN
    RAISE EXCEPTION 'لا يمكن إلغاء طلب تم تأكيد بيعه بالفعل';
  END IF;

  -- Restore reserved stock atomically
  IF COALESCE(v_order.stock_reserved, FALSE) THEN
    FOR v_item IN
      SELECT * FROM public.order_items WHERE order_id = p_order_id
    LOOP
      IF v_item.item_type = 'store_product' AND v_item.product_id IS NOT NULL THEN
        UPDATE public.store_products
        SET
          quantity = quantity + v_item.quantity,
          availability_status = CASE
            WHEN quantity + v_item.quantity <= 0 THEN 'out_of_stock'
            WHEN quantity + v_item.quantity <= 2 THEN 'low_stock'
            ELSE 'in_stock'
          END
        WHERE id = v_item.product_id
        RETURNING quantity INTO v_restored_qty;
      END IF;
    END LOOP;
  END IF;

  UPDATE public.orders
  SET
    status = 'cancelled',
    stock_reserved = FALSE
  WHERE id = p_order_id;

  RETURN jsonb_build_object('ok', TRUE, 'status', 'cancelled', 'stock_released', TRUE);
END;
$$;

GRANT EXECUTE ON FUNCTION public.cancel_order_and_release_stock(UUID) TO authenticated;

-- 4. Safety trigger: even if an order is cancelled via direct UPDATE, auto-release reserved stock!
CREATE OR REPLACE FUNCTION public.trg_release_stock_on_order_cancel()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_item RECORD;
BEGIN
  IF OLD.status = 'pending' AND NEW.status = 'cancelled' AND COALESCE(OLD.stock_reserved, FALSE) THEN
    FOR v_item IN
      SELECT * FROM public.order_items WHERE order_id = NEW.id
    LOOP
      IF v_item.item_type = 'store_product' AND v_item.product_id IS NOT NULL THEN
        UPDATE public.store_products
        SET
          quantity = quantity + v_item.quantity,
          availability_status = CASE
            WHEN quantity + v_item.quantity <= 0 THEN 'out_of_stock'
            WHEN quantity + v_item.quantity <= 2 THEN 'low_stock'
            ELSE 'in_stock'
          END
        WHERE id = v_item.product_id;
      END IF;
    END LOOP;
    NEW.stock_reserved := FALSE;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_orders_release_stock_on_cancel ON public.orders;
CREATE TRIGGER trg_orders_release_stock_on_cancel
  BEFORE UPDATE OF status ON public.orders
  FOR EACH ROW
  EXECUTE FUNCTION public.trg_release_stock_on_order_cancel();

-- 5. Upgrade confirm_order_sale(): prevent double deduction when stock_reserved = TRUE,
--    and strictly prevent overselling on legacy orders where stock_reserved = FALSE!
CREATE OR REPLACE FUNCTION public.confirm_order_sale(p_order_id UUID)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_order RECORD;
  v_item RECORD;
  v_prod RECORD;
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

  -- Check & deduct stock ONLY if it was not already reserved at checkout time
  FOR v_item IN
    SELECT * FROM public.order_items WHERE order_id = p_order_id
  LOOP
    IF v_item.item_type = 'store_product' AND v_item.product_id IS NOT NULL THEN
      IF NOT COALESCE(v_order.stock_reserved, FALSE) THEN
        SELECT id, title, quantity INTO v_prod
        FROM public.store_products
        WHERE id = v_item.product_id
        FOR UPDATE;

        IF FOUND THEN
          IF v_prod.quantity < v_item.quantity THEN
            RAISE EXCEPTION 'لا يمكن تأكيد هذا الطلب: الكمية المتبقية من "%" هي % فقط (أقل من المطلوب %).',
              v_prod.title, v_prod.quantity, v_item.quantity;
          END IF;

          v_new_qty := v_prod.quantity - v_item.quantity;
          UPDATE public.store_products
          SET
            quantity = v_new_qty,
            availability_status = CASE
              WHEN v_new_qty <= 0 THEN 'out_of_stock'
              WHEN v_new_qty <= 2 THEN 'low_stock'
              ELSE availability_status
            END
          WHERE id = v_item.product_id;
        END IF;
      END IF;
    ELSIF v_item.item_type = 'listing' AND v_item.listing_id IS NOT NULL THEN
      UPDATE public.listings
      SET status = 'sold'
      WHERE id = v_item.listing_id;
    END IF;
  END LOOP;

  -- Generate official invoice number
  v_inv_number := 'INV-' || to_char(NOW(), 'YYYYMMDD') || '-' || upper(substring(replace(p_order_id::text, '-', ''), 1, 5));

  UPDATE public.orders
  SET
    status = 'confirmed_sold',
    stock_reserved = TRUE,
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
