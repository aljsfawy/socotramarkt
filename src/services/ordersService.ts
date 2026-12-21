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
    const totalAmount = groupItems.reduce(
      (sum, it) => sum + it.unitPrice * it.quantity,
      0
    );

    const basePayload = {
      order_number: generateOrderNumber(),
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
