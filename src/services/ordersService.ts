import { isSupabaseConfigured, supabase } from '../lib/supabase';
import type { CartItem, Order, PaymentMethod } from '../types/database';

const ORDER_SELECT = `
  *,
  items:order_items(*),
  store:stores(id, name, slug),
  seller:profiles!orders_seller_id_fkey(id, full_name)
`;

function generateOrderNumber(): string {
  const rnd = Math.floor(1000 + Math.random() * 9000);
  const stamp = Date.now().toString().slice(-4);
  return `SM-${stamp}${rnd}`;
}

export async function createOrdersFromCart(params: {
  customerId: string;
  customerName: string;
  customerPhone: string;
  deliveryAddress?: string;
  notes?: string;
  paymentMethod?: PaymentMethod;
  paymentReference?: string;
  paymentReceiptUrl?: string;
  items: CartItem[];
}): Promise<Order[]> {
  if (!isSupabaseConfigured) {
    throw new Error('قاعدة البيانات غير متصلة');
  }

  // Group cart items by (storeId or sellerId) + currency so each store/seller receives a clean order
  const groups = new Map<string, CartItem[]>();
  for (const item of params.items) {
    const groupKey = `${item.storeId || `seller-${item.sellerId}`}::${item.currency}`;
    const existing = groups.get(groupKey) ?? [];
    existing.push(item);
    groups.set(groupKey, existing);
  }

  const createdOrders: Order[] = [];

  for (const groupItems of groups.values()) {
    const first = groupItems[0];
    const orderNumber = generateOrderNumber();

    const rpcItemsPayload = groupItems.map((it) => ({
      item_type: it.itemType,
      product_id: it.productId ?? null,
      listing_id: it.listingId ?? null,
      title: it.title,
      unit_price: it.unitPrice,
      currency: it.currency,
      quantity: it.quantity,
      image_url: it.imageUrl,
    }));

    // 1. Primary path: Atomic PostgreSQL row-locked stock reservation RPC (migration 022)
    const { data: rpcOrder, error: rpcErr } = await supabase.rpc(
      'place_order_with_stock_reservation',
      {
        p_order_number: orderNumber,
        p_store_id: first.storeId ?? null,
        p_seller_id: first.sellerId,
        p_customer_name: params.customerName.trim(),
        p_customer_phone: params.customerPhone.trim(),
        p_delivery_address: params.deliveryAddress?.trim() || null,
        p_notes: params.notes?.trim() || null,
        p_currency: first.currency,
        p_payment_method: params.paymentMethod || 'cash_on_delivery',
        p_payment_reference: params.paymentReference?.trim() || null,
        p_payment_receipt_url: params.paymentReceiptUrl?.trim() || null,
        p_items: rpcItemsPayload,
      }
    );

    if (!rpcErr && rpcOrder) {
      createdOrders.push(rpcOrder as Order);
      continue;
    }

    // If the RPC exists and threw a real stock-reservation business error, surface it immediately!
    const isMissingRpc =
      rpcErr &&
      /place_order_with_stock_reservation|Could not find the function|does not exist/i.test(
        rpcErr.message || ''
      );
    if (rpcErr && !isMissingRpc) {
      throw new Error(rpcErr.message || 'تعذر حجز الكمية المطلوبة');
    }

    // 2. Fallback path (before migration 022 is executed in Supabase):
    //    Validate live store_products quantity & active pending orders before inserting!
    const productIds = groupItems
      .filter((it) => it.itemType === 'store_product' && it.productId)
      .map((it) => it.productId as string);

    if (productIds.length > 0) {
      const { data: liveProducts, error: prodCheckErr } = await supabase
        .from('store_products')
        .select('id, title, quantity, availability_status')
        .in('id', productIds);

      if (prodCheckErr) throw prodCheckErr;

      // Also check quantities already requested in pending orders
      const { data: pendingOrderItems } = await supabase
        .from('order_items')
        .select('product_id, quantity, order:orders!inner(status)')
        .in('product_id', productIds)
        .eq('order.status', 'pending');

      const pendingMap = new Map<string, number>();
      for (const row of (pendingOrderItems ?? []) as Array<{
        product_id: string | null;
        quantity: number;
      }>) {
        if (!row.product_id) continue;
        pendingMap.set(
          row.product_id,
          (pendingMap.get(row.product_id) ?? 0) + Number(row.quantity || 0)
        );
      }

      for (const it of groupItems) {
        if (it.itemType !== 'store_product' || !it.productId) continue;
        const live = (liveProducts ?? []).find((p) => p.id === it.productId);
        if (!live) {
          throw new Error(`المنتج "${it.title}" لم يعد متوفراً في المتجر`);
        }
        const alreadyPending = pendingMap.get(it.productId) ?? 0;
        const availableNow = Math.max(0, Number(live.quantity || 0) - alreadyPending);
        if (live.availability_status === 'out_of_stock' || availableNow <= 0) {
          throw new Error(
            `عذراً! نفدت كمية "${live.title}" حالياً (محجوزة لطلب عميل آخر بانتظار التأكيد).`
          );
        }
        if (it.quantity > availableNow) {
          throw new Error(
            `عذراً! الكمية المطلوبة من "${live.title}" (${it.quantity}) أكبر من المتبقي غير المحجوز (${availableNow} فقط).`
          );
        }
      }
    }

    const totalAmount = groupItems.reduce(
      (sum, it) => sum + it.unitPrice * it.quantity,
      0
    );

    const basePayload = {
      order_number: orderNumber,
      customer_id: params.customerId,
      store_id: first.storeId,
      seller_id: first.sellerId,
      customer_name: params.customerName.trim(),
      customer_phone: params.customerPhone.trim(),
      delivery_address: params.deliveryAddress?.trim() || null,
      notes: params.notes?.trim() || null,
      total_amount: totalAmount,
      currency: first.currency,
      status: 'pending' as const,
    };

    const fullPayload = {
      ...basePayload,
      payment_method: params.paymentMethod || 'cash_on_delivery',
      payment_reference: params.paymentReference?.trim() || null,
      payment_receipt_url: params.paymentReceiptUrl?.trim() || null,
    };

    let { data: orderRow, error: ordErr } = await supabase
      .from('orders')
      .insert(fullPayload)
      .select('*')
      .single();

    // Graceful fallback if migration 012 hasn't been applied yet
    if (ordErr && /payment_method|payment_reference|payment_receipt_url/i.test(ordErr.message || '')) {
      const retry = await supabase
        .from('orders')
        .insert(basePayload)
        .select('*')
        .single();
      orderRow = retry.data;
      ordErr = retry.error;
    }

    if (ordErr || !orderRow) throw ordErr ?? new Error('تعذر إنشاء الطلب');

    const orderItemsPayload = groupItems.map((it) => ({
      order_id: orderRow.id,
      item_type: it.itemType,
      product_id: it.productId ?? null,
      listing_id: it.listingId ?? null,
      title: it.title,
      unit_price: it.unitPrice,
      currency: it.currency,
      quantity: it.quantity,
      image_url: it.imageUrl,
    }));

    const { error: itemsErr } = await supabase
      .from('order_items')
      .insert(orderItemsPayload);

    if (itemsErr) throw itemsErr;
    createdOrders.push(orderRow as Order);
  }

  return createdOrders;
}

export async function fetchStoreOrders(storeId: string): Promise<Order[]> {
  if (!isSupabaseConfigured) return [];
  const { data, error } = await supabase
    .from('orders')
    .select(ORDER_SELECT)
    .eq('store_id', storeId)
    .order('created_at', { ascending: false });

  if (error) throw error;
  return (data ?? []) as Order[];
}

export async function fetchUserOrders(userId: string): Promise<{
  asCustomer: Order[];
  asSeller: Order[];
}> {
  if (!isSupabaseConfigured) return { asCustomer: [], asSeller: [] };

  const [custRes, sellRes] = await Promise.all([
    supabase
      .from('orders')
      .select(ORDER_SELECT)
      .eq('customer_id', userId)
      .order('created_at', { ascending: false }),
    supabase
      .from('orders')
      .select(ORDER_SELECT)
      .eq('seller_id', userId)
      .is('store_id', null)
      .order('created_at', { ascending: false }),
  ]);

  if (custRes.error) throw custRes.error;
  if (sellRes.error) throw sellRes.error;

  return {
    asCustomer: (custRes.data ?? []) as Order[],
    asSeller: (sellRes.data ?? []) as Order[],
  };
}

export async function confirmOrderSale(orderId: string): Promise<void> {
  const { error } = await supabase.rpc('confirm_order_sale', {
    p_order_id: orderId,
  });
  if (error) throw error;
}

export async function cancelOrder(orderId: string): Promise<void> {
  // Primary path: atomic cancel + stock release RPC (migration 022)
  const { error: rpcErr } = await supabase.rpc(
    'cancel_order_and_release_stock',
    { p_order_id: orderId }
  );
  if (!rpcErr) return;

  const isMissingRpc =
    /cancel_order_and_release_stock|Could not find the function|does not exist/i.test(
      rpcErr.message || ''
    );
  if (!isMissingRpc) throw rpcErr;

  // Fallback before migration 022 is applied
  const { error } = await supabase
    .from('orders')
    .update({ status: 'cancelled' })
    .eq('id', orderId)
    .eq('status', 'pending');
  if (error) throw error;
}

export async function fetchAllOrdersAdmin(): Promise<Order[]> {
  if (!isSupabaseConfigured) return [];
  const { data, error } = await supabase
    .from('orders')
    .select(ORDER_SELECT)
    .order('created_at', { ascending: false })
    .limit(200);
  if (error) throw error;
  return (data ?? []) as Order[];
}

export async function reviewInvoiceAdmin(params: {
  orderId: string;
  approved: boolean;
  notes?: string;
}): Promise<void> {
  const { error } = await supabase.rpc('admin_review_invoice', {
    p_order_id: params.orderId,
    p_approved: params.approved,
    p_notes: params.notes?.trim() || null,
  });
  if (error) throw error;
}
