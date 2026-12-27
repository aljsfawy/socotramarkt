import { isSupabaseConfigured, supabase } from '../lib/supabase';
import { triggerEmailOutboxDispatch } from './notificationsService';
import type {
  CurrencyType,
  PaymentMethod,
  PlanScope,
  StoreDeal,
  StoreStory,
  StoreSubscription,
  SubscriptionBankAccount,
  SubscriptionPlan,
} from '../types/database';

/* ============================================================================
 * 1. DAILY DEALS & COUPONS
 * ============================================================================ */

export async function fetchActiveDeals(limit = 12): Promise<StoreDeal[]> {
  if (!isSupabaseConfigured) return [];
  const { data, error } = await supabase
    .from('store_deals')
    .select(
      '*, store:stores(id, name, slug, logo_url, is_verified, region_id)'
    )
    .eq('is_active', true)
    .gt('ends_at', new Date().toISOString())
    .order('discount_percent', { ascending: false })
    .order('created_at', { ascending: false })
    .limit(limit);

  if (error) {
    // Table may not be migrated yet — fail gracefully without breaking HomePage
    return [];
  }
  return (data ?? []) as StoreDeal[];
}

export async function fetchStoreDeals(storeId: string): Promise<StoreDeal[]> {
  if (!isSupabaseConfigured) return [];
  const { data, error } = await supabase
    .from('store_deals')
    .select('*')
    .eq('store_id', storeId)
    .order('created_at', { ascending: false });

  if (error) return [];
  return (data ?? []) as StoreDeal[];
}

export async function fetchActiveDealsForStore(
  storeId: string
): Promise<StoreDeal[]> {
  if (!isSupabaseConfigured) return [];
  const { data, error } = await supabase
    .from('store_deals')
    .select('*')
    .eq('store_id', storeId)
    .eq('is_active', true)
    .gt('ends_at', new Date().toISOString())
    .order('discount_percent', { ascending: false })
    .order('created_at', { ascending: false })
    .limit(10);

  if (error) return [];
  return (data ?? []) as StoreDeal[];
}

export async function createStoreDeal(payload: {
  store_id: string;
  product_id?: string | null;
  title: string;
  description?: string | null;
  original_price: number;
  deal_price: number;
  currency: CurrencyType;
  coupon_code?: string | null;
  image_url?: string | null;
  duration_days: number;
}): Promise<StoreDeal> {
  const endsAt = new Date(
    Date.now() + Math.max(1, payload.duration_days) * 24 * 60 * 60 * 1000
  ).toISOString();

  const { data, error } = await supabase
    .from('store_deals')
    .insert({
      store_id: payload.store_id,
      product_id: payload.product_id || null,
      title: payload.title.trim(),
      description: payload.description?.trim() || null,
      original_price: payload.original_price,
      deal_price: payload.deal_price,
      currency: payload.currency,
      coupon_code: payload.coupon_code?.trim().toUpperCase() || null,
      image_url: payload.image_url || null,
      ends_at: endsAt,
      is_active: true,
    })
    .select('*')
    .single();

  if (error) throw error;
  return data as StoreDeal;
}

export async function toggleStoreDealActive(
  dealId: string,
  isActive: boolean
): Promise<void> {
  const { error } = await supabase
    .from('store_deals')
    .update({ is_active: isActive })
    .eq('id', dealId);
  if (error) throw error;
}

export async function deleteStoreDeal(dealId: string): Promise<void> {
  const { error } = await supabase.from('store_deals').delete().eq('id', dealId);
  if (error) throw error;
}

export async function validateCouponCode(
  code: string
): Promise<StoreDeal | null> {
  if (!isSupabaseConfigured || !code.trim()) return null;
  const cleanCode = code.trim().toUpperCase();
  const { data, error } = await supabase
    .from('store_deals')
    .select('*, store:stores(id, name, slug, is_verified)')
    .ilike('coupon_code', cleanCode)
    .eq('is_active', true)
    .gt('ends_at', new Date().toISOString())
    .limit(1)
    .maybeSingle();

  if (error || !data) return null;
  return data as StoreDeal;
}

/* ============================================================================
 * 2. STORE & LISTING SUBSCRIPTION PLANS, BANKS & INSTANT INVOICES
 * ============================================================================ */

export const DEFAULT_SUBSCRIPTION_BANKS: SubscriptionBankAccount[] = [
  {
    id: 'kuraimi-yer',
    bank_name: 'بنك الكريمي الإسلامي',
    account_name: 'إدارة منصة سوق سقطرى',
    account_number: 'يُرجى تحديث رقم الحساب من لوحة الإدارة',
    currency: 'YER',
    payment_method: 'kuraimi',
    notes: 'تحويل مباشر أو إيداع بحساب الكريمي',
    is_active: true,
  },
  {
    id: 'omqi-sar',
    bank_name: 'شركة العمقي وإخوانه للصرافة',
    account_name: 'إدارة منصة سوق سقطرى',
    account_number: 'يُرجى تحديث رقم الحساب من لوحة الإدارة',
    currency: 'SAR',
    payment_method: 'omqi',
    notes: 'حوالة عبر العمقي للصرافة',
    is_active: true,
  },
  {
    id: 'najm-transfer',
    bank_name: 'النجم للتحويلات المالية',
    account_name: 'إدارة منصة سوق سقطرى',
    account_number: 'يُرجى تحديث رقم الحساب أو اسم المستلم من لوحة الإدارة',
    currency: 'YER',
    payment_method: 'najm',
    notes: 'أرفق رقم الحوالة وصورة السند',
    is_active: true,
  },
  {
    id: 'cash-office',
    bank_name: 'الدفع النقدي المباشر (مكتب سقطرى)',
    account_name: 'إدارة سوق سقطرى – حديبو',
    account_number: 'تسليم يدوي بسند قبض رسمي',
    currency: 'YER',
    payment_method: 'cash_on_delivery',
    notes: 'ارفع صورة سند القبض بعد التسليم',
    is_active: true,
  },
];

export async function fetchSubscriptionBanks(): Promise<SubscriptionBankAccount[]> {
  if (!isSupabaseConfigured) return DEFAULT_SUBSCRIPTION_BANKS;
  const { data, error } = await supabase
    .from('platform_settings')
    .select('value')
    .eq('key', 'subscription_banks')
    .maybeSingle();

  if (error || !data?.value) return DEFAULT_SUBSCRIPTION_BANKS;
  const raw = (data.value as { accounts?: SubscriptionBankAccount[] }).accounts;
  if (!Array.isArray(raw) || raw.length === 0) return DEFAULT_SUBSCRIPTION_BANKS;
  return raw;
}

export async function saveSubscriptionBanksAdmin(
  accounts: SubscriptionBankAccount[],
  adminId: string
): Promise<void> {
  const { error } = await supabase.from('platform_settings').upsert(
    {
      key: 'subscription_banks',
      value: { accounts },
      description: 'حسابات البنوك والصرافات المعتمدة لتحويل اشتراكات الباقات والتمييز',
      updated_by: adminId,
      updated_at: new Date().toISOString(),
    },
    { onConflict: 'key' }
  );
  if (error) throw error;
}

export async function fetchSubscriptionPlans(
  scope?: PlanScope | 'all',
  includeInactive = false
): Promise<SubscriptionPlan[]> {
  if (!isSupabaseConfigured) return [];
  let q = supabase
    .from('subscription_plans')
    .select('*')
    .order('sort_order', { ascending: true });

  if (!includeInactive) {
    q = q.eq('is_active', true);
  }

  const { data, error } = await q;
  if (error) return [];
  const list = (data ?? []).map((p) => ({
    ...(p as SubscriptionPlan),
    plan_scope: ((p as SubscriptionPlan).plan_scope || 'store') as PlanScope,
    grants_featured_store: Boolean(
      (p as SubscriptionPlan).grants_featured_store ??
        ((p as SubscriptionPlan).slug === 'bronze' || (p as SubscriptionPlan).slug === 'gold')
    ),
    features: Array.isArray(p.features) ? (p.features as string[]) : [],
  }));

  if (!scope || scope === 'all') return list;
  return list.filter((p) => p.plan_scope === scope || p.plan_scope === 'both');
}

export async function fetchStoreSubscriptions(
  storeId: string
): Promise<StoreSubscription[]> {
  if (!isSupabaseConfigured) return [];
  const { data, error } = await supabase
    .from('store_subscriptions')
    .select(
      '*, plan:subscription_plans(*), store:stores(id, name, slug, store_kind, is_verified, is_featured)'
    )
    .eq('store_id', storeId)
    .order('created_at', { ascending: false });

  if (error) return [];
  return (data ?? []) as StoreSubscription[];
}

export async function fetchUserListingSubscriptions(
  userId: string
): Promise<StoreSubscription[]> {
  if (!isSupabaseConfigured) return [];
  const { data, error } = await supabase
    .from('store_subscriptions')
    .select(
      '*, plan:subscription_plans(*), listing:listings(id, title, price, currency, is_featured, section_type)'
    )
    .eq('requested_by', userId)
    .eq('target_type', 'listing')
    .order('created_at', { ascending: false });

  if (error) return [];
  return (data ?? []) as StoreSubscription[];
}

export async function requestStoreSubscription(payload: {
  target_type?: 'store' | 'listing';
  store_id?: string | null;
  listing_id?: string | null;
  plan_id: string;
  requested_by: string;
  payment_method: PaymentMethod;
  bank_account_label?: string | null;
  payment_reference?: string | null;
  payment_receipt_url?: string | null;
  amount_paid: number;
  currency: CurrencyType;
}): Promise<StoreSubscription> {
  const targetType = payload.target_type || (payload.listing_id ? 'listing' : 'store');
  const { data, error } = await supabase
    .from('store_subscriptions')
    .insert({
      target_type: targetType,
      store_id: targetType === 'store' ? payload.store_id || null : null,
      listing_id: targetType === 'listing' ? payload.listing_id || null : null,
      plan_id: payload.plan_id,
      requested_by: payload.requested_by,
      status: 'pending',
      payment_method: payload.payment_method,
      bank_account_label: payload.bank_account_label?.trim() || null,
      payment_reference: payload.payment_reference?.trim() || null,
      payment_receipt_url: payload.payment_receipt_url || null,
      amount_paid: payload.amount_paid,
      currency: payload.currency,
    })
    .select(
      '*, plan:subscription_plans(*), store:stores(id, name, slug, store_kind, is_verified, is_featured), listing:listings(id, title, price, currency, is_featured, section_type)'
    )
    .single();

  if (error) throw error;

  // Dispatch automatic subscription invoice email immediately in background
  triggerEmailOutboxDispatch().catch(() => {});

  return data as StoreSubscription;
}

export async function fetchAllSubscriptionsAdmin(): Promise<StoreSubscription[]> {
  if (!isSupabaseConfigured) return [];
  const { data, error } = await supabase
    .from('store_subscriptions')
    .select(
      '*, plan:subscription_plans(*), store:stores(id, name, slug, store_kind, is_verified, is_featured), listing:listings(id, title, price, currency, is_featured, section_type), requester:profiles!store_subscriptions_requested_by_fkey(id, full_name, email, phone)'
    )
    .order('created_at', { ascending: false });

  if (error) {
    // Fallback without requester join if FK name differs
    const fallback = await supabase
      .from('store_subscriptions')
      .select(
        '*, plan:subscription_plans(*), store:stores(id, name, slug, store_kind, is_verified, is_featured), listing:listings(id, title, price, currency, is_featured, section_type)'
      )
      .order('created_at', { ascending: false });
    return (fallback.data ?? []) as StoreSubscription[];
  }
  return (data ?? []) as StoreSubscription[];
}

export async function reviewStoreSubscriptionAdmin(
  subscriptionId: string,
  action: 'approve' | 'reject',
  adminNote?: string
): Promise<void> {
  const { error } = await supabase.rpc('review_store_subscription', {
    p_subscription_id: subscriptionId,
    p_action: action,
    p_admin_note: adminNote?.trim() || null,
  });
  if (error) throw error;
  triggerEmailOutboxDispatch().catch(() => {});
}

export async function updateSubscriptionPlanAdmin(
  planId: string,
  updates: Partial<
    Pick<
      SubscriptionPlan,
      | 'name_ar'
      | 'badge_label'
      | 'plan_scope'
      | 'description_ar'
      | 'price_monthly'
      | 'currency'
      | 'duration_days'
      | 'max_products'
      | 'featured_slots'
      | 'grants_featured_store'
      | 'grants_verified_badge'
      | 'features'
      | 'is_active'
    >
  >
): Promise<void> {
  const { error } = await supabase
    .from('subscription_plans')
    .update(updates)
    .eq('id', planId);
  if (error) throw error;
}

export async function createSubscriptionPlanAdmin(payload: {
  name_ar: string;
  badge_label: string;
  plan_scope: PlanScope;
  description_ar?: string;
  price_monthly: number;
  currency: CurrencyType;
  duration_days: number;
  max_products: number;
  featured_slots: number;
  grants_featured_store: boolean;
  grants_verified_badge: boolean;
  features: string[];
}): Promise<SubscriptionPlan> {
  const slug = `plan_${Date.now().toString(36)}`;
  const { data, error } = await supabase
    .from('subscription_plans')
    .insert({
      slug,
      name_ar: payload.name_ar.trim(),
      badge_label: payload.badge_label.trim(),
      plan_scope: payload.plan_scope,
      description_ar: payload.description_ar?.trim() || null,
      price_monthly: payload.price_monthly,
      currency: payload.currency,
      duration_days: payload.duration_days,
      max_products: payload.max_products,
      featured_slots: payload.featured_slots,
      grants_featured_store: payload.grants_featured_store,
      grants_verified_badge: payload.grants_verified_badge,
      features: payload.features,
      sort_order: 20,
      is_active: true,
    })
    .select('*')
    .single();
  if (error) throw error;
  return data as SubscriptionPlan;
}

/* ============================================================================
 * 3. PUSH NOTIFICATION DEVICE REGISTRATION
 * ============================================================================ */

export async function registerDevicePushSubscription(params: {
  userId: string;
  platform: 'web' | 'android' | 'ios';
  endpointOrToken: string;
  p256dh?: string | null;
  authKey?: string | null;
  deviceLabel?: string | null;
}): Promise<void> {
  if (!isSupabaseConfigured) return;
  await supabase.from('push_subscriptions').upsert(
    {
      user_id: params.userId,
      platform: params.platform,
      endpoint_or_token: params.endpointOrToken,
      p256dh: params.p256dh || null,
      auth_key: params.authKey || null,
      device_label: params.deviceLabel || null,
      is_active: true,
      updated_at: new Date().toISOString(),
    },
    { onConflict: 'user_id,endpoint_or_token' }
  );
}

/* ============================================================================
 * 4. STORE STORIES (STORE OWNER CREATE -> ADMIN APPROVE -> LIVE HOME STORIES)
 * ============================================================================ */

export async function fetchApprovedStoreStories(limit = 20): Promise<StoreStory[]> {
  if (!isSupabaseConfigured) return [];
  const { data, error } = await supabase
    .from('store_stories')
    .select(
      '*, store:stores(id, name, slug, logo_url, is_verified, is_featured, phone, whatsapp)'
    )
    .eq('status', 'approved')
    .or(`expires_at.is.null,expires_at.gt.${new Date().toISOString()}`)
    .order('created_at', { ascending: false })
    .limit(limit);

  if (error) return [];
  return (data ?? []) as StoreStory[];
}

export async function fetchStoreStoriesForOwner(
  storeId: string
): Promise<StoreStory[]> {
  if (!isSupabaseConfigured) return [];
  const { data, error } = await supabase
    .from('store_stories')
    .select('*')
    .eq('store_id', storeId)
    .order('created_at', { ascending: false });

  if (error) return [];
  return (data ?? []) as StoreStory[];
}

export async function fetchApprovedStoriesForStore(
  storeId: string
): Promise<StoreStory[]> {
  if (!isSupabaseConfigured) return [];
  const { data, error } = await supabase
    .from('store_stories')
    .select('*')
    .eq('store_id', storeId)
    .eq('status', 'approved')
    .or(`expires_at.is.null,expires_at.gt.${new Date().toISOString()}`)
    .order('created_at', { ascending: false })
    .limit(12);

  if (error) return [];
  return (data ?? []) as StoreStory[];
}

export async function createStoreStory(payload: {
  store_id: string;
  created_by: string;
  title: string;
  caption?: string | null;
  media_url: string;
  price?: number | null;
  currency?: CurrencyType;
  cta_label?: string;
  link_url?: string | null;
  duration_hours: number;
}): Promise<StoreStory> {
  const { data, error } = await supabase
    .from('store_stories')
    .insert({
      store_id: payload.store_id,
      created_by: payload.created_by,
      title: payload.title.trim(),
      caption: payload.caption?.trim() || null,
      media_url: payload.media_url,
      price: payload.price && payload.price > 0 ? payload.price : null,
      currency: payload.currency || 'YER',
      cta_label: payload.cta_label?.trim() || 'زيارة المتجر',
      link_url: payload.link_url?.trim() || null,
      duration_hours: payload.duration_hours || 24,
      status: 'pending',
    })
    .select('*')
    .single();

  if (error) throw error;
  return data as StoreStory;
}

export async function deleteStoreStory(storyId: string): Promise<void> {
  const { error } = await supabase
    .from('store_stories')
    .delete()
    .eq('id', storyId);
  if (error) throw error;
}

export async function fetchAllStoreStoriesAdmin(): Promise<StoreStory[]> {
  if (!isSupabaseConfigured) return [];
  const { data, error } = await supabase
    .from('store_stories')
    .select(
      '*, store:stores(id, name, slug, logo_url, is_verified, is_featured, phone, whatsapp)'
    )
    .order('created_at', { ascending: false })
    .limit(100);

  if (error) return [];
  return (data ?? []) as StoreStory[];
}

export async function reviewStoreStoryAdmin(
  storyId: string,
  action: 'approve' | 'reject',
  reason?: string
): Promise<void> {
  const { error } = await supabase.rpc('review_store_story', {
    p_story_id: storyId,
    p_action: action,
    p_reason: reason?.trim() || null,
  });
  if (error) throw error;
}

export async function recordStoreStoryView(storyId: string): Promise<void> {
  if (!isSupabaseConfigured) return;
  try {
    await supabase.rpc('increment_store_story_view', { p_story_id: storyId });
  } catch {
    // ignore view counter errors silently
  }
}
