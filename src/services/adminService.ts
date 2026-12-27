import { isSupabaseConfigured, supabase } from '../lib/supabase';
import { clearMetaCache } from './metaService';
import type {
  AccountType,
  AdminLog,
  Category,
  FeaturedRequest,
  Listing,
  PlatformSetting,
  Profile,
  Region,
  Report,
  ReportStatus,
  SectionType,
  Store,
  StoreProduct,
  StoreShowroom3DConfig,
  StoreStatus,
  UserRole,
} from '../types/database';

export async function logAdminAction(
  adminId: string,
  action: string,
  targetType: string,
  targetId: string | null,
  details: Record<string, unknown> = {}
): Promise<void> {
  if (!isSupabaseConfigured) return;
  await supabase.from('admin_logs').insert({
    admin_id: adminId,
    action,
    target_type: targetType,
    target_id: targetId,
    details,
  });
}

export interface AdminOverviewStats {
  totalListings: number;
  pendingListings: number;
  approvedListings: number;
  rejectedListings: number;
  featuredListings: number;
  totalUsers: number;
  openReports: number;
  pendingFeaturedRequests: number;
  totalViews: number;
  sectionCounts: { section: SectionType; count: number }[];
  dailyListings: { date: string; count: number }[];
}

export async function fetchAdminOverviewStats(): Promise<AdminOverviewStats> {
  if (!isSupabaseConfigured) {
    return {
      totalListings: 0,
      pendingListings: 0,
      approvedListings: 0,
      rejectedListings: 0,
      featuredListings: 0,
      totalUsers: 0,
      openReports: 0,
      pendingFeaturedRequests: 0,
      totalViews: 0,
      sectionCounts: [],
      dailyListings: [],
    };
  }

  const [listingsRes, usersRes, reportsRes, featReqRes] = await Promise.all([
    supabase
      .from('listings')
      .select('id, status, section_type, is_featured, views_count, created_at'),
    supabase.from('profiles').select('id', { count: 'exact', head: true }),
    supabase
      .from('reports')
      .select('id', { count: 'exact', head: true })
      .in('status', ['open', 'reviewing']),
    supabase
      .from('featured_requests')
      .select('id', { count: 'exact', head: true })
      .eq('status', 'pending'),
  ]);

  const rows = listingsRes.data ?? [];
  const sectionMap = new Map<SectionType, number>([
    ['used', 0],
    ['lands', 0],
    ['real_estate_sale', 0],
    ['real_estate_rent', 0],
  ]);

  const dailyMap = new Map<string, number>();
  for (let i = 13; i >= 0; i--) {
    const d = new Date();
    d.setDate(d.getDate() - i);
    dailyMap.set(d.toISOString().slice(0, 10), 0);
  }

  let pendingListings = 0;
  let approvedListings = 0;
  let rejectedListings = 0;
  let featuredListings = 0;
  let totalViews = 0;

  for (const r of rows) {
    if (r.status === 'pending') pendingListings++;
    else if (r.status === 'approved') approvedListings++;
    else if (r.status === 'rejected') rejectedListings++;
    if (r.is_featured) featuredListings++;
    totalViews += Number(r.views_count || 0);

    const sec = r.section_type as SectionType;
    sectionMap.set(sec, (sectionMap.get(sec) ?? 0) + 1);

    const day = String(r.created_at).slice(0, 10);
    if (dailyMap.has(day)) {
      dailyMap.set(day, (dailyMap.get(day) ?? 0) + 1);
    }
  }

  return {
    totalListings: rows.length,
    pendingListings,
    approvedListings,
    rejectedListings,
    featuredListings,
    totalUsers: usersRes.count ?? 0,
    openReports: reportsRes.count ?? 0,
    pendingFeaturedRequests: featReqRes.count ?? 0,
    totalViews,
    sectionCounts: Array.from(sectionMap.entries()).map(([section, count]) => ({
      section,
      count,
    })),
    dailyListings: Array.from(dailyMap.entries()).map(([date, count]) => ({
      date: date.slice(5),
      count,
    })),
  };
}

export async function fetchAllListingsAdmin(): Promise<Listing[]> {
  if (!isSupabaseConfigured) return [];
  const { data, error } = await supabase
    .from('listings')
    .select(
      `
      *,
      category:categories!listings_category_id_fkey(*),
      subcategory:categories!listings_subcategory_id_fkey(*),
      region:regions(*),
      seller:profiles!listings_user_id_fkey(id, full_name, email, phone, is_banned),
      images:listing_images(*),
      property_details(*)
    `
    )
    .order('created_at', { ascending: false });

  if (error) throw error;
  return (data ?? []).map((row) => {
    const raw = row as unknown as Record<string, unknown>;
    if (Array.isArray(raw.property_details)) {
      raw.property_details = raw.property_details[0] ?? null;
    }
    return raw as unknown as Listing;
  });
}

export async function approveListingAdmin(
  listingId: string,
  adminId: string,
  durationDays: number | null = 30
): Promise<void> {
  const now = new Date();
  const expiresAt =
    durationDays && durationDays > 0
      ? new Date(now.getTime() + durationDays * 86400000).toISOString()
      : null;

  const { error } = await supabase
    .from('listings')
    .update({
      status: 'approved',
      rejection_reason: null,
      approved_by: adminId,
      approved_at: now.toISOString(),
      display_duration_days: durationDays && durationDays > 0 ? durationDays : null,
      expires_at: expiresAt,
    })
    .eq('id', listingId);

  if (error) throw error;
  await logAdminAction(adminId, 'approve_listing', 'listing', listingId, {
    duration_days: durationDays,
    expires_at: expiresAt,
  });
}

export async function extendListingDurationAdmin(
  listingId: string,
  adminId: string,
  durationDays: number | null
): Promise<void> {
  const now = new Date();
  const expiresAt =
    durationDays && durationDays > 0
      ? new Date(now.getTime() + durationDays * 86400000).toISOString()
      : null;

  const { error } = await supabase
    .from('listings')
    .update({
      status: 'approved',
      display_duration_days: durationDays && durationDays > 0 ? durationDays : null,
      expires_at: expiresAt,
    })
    .eq('id', listingId);

  if (error) throw error;
  await logAdminAction(adminId, 'extend_listing_duration', 'listing', listingId, {
    duration_days: durationDays,
    expires_at: expiresAt,
  });
}

export async function rejectListingAdmin(
  listingId: string,
  adminId: string,
  reason: string
): Promise<void> {
  const { error } = await supabase
    .from('listings')
    .update({
      status: 'rejected',
      rejection_reason: reason,
      is_featured: false,
    })
    .eq('id', listingId);

  if (error) throw error;
  await logAdminAction(adminId, 'reject_listing', 'listing', listingId, { reason });
}

export async function toggleFeaturedListingAdmin(
  listingId: string,
  adminId: string,
  isFeatured: boolean,
  durationDays = 7
): Promise<void> {
  const featuredUntil = isFeatured
    ? new Date(Date.now() + durationDays * 86400000).toISOString()
    : null;

  const { error } = await supabase
    .from('listings')
    .update({
      is_featured: isFeatured,
      featured_until: featuredUntil,
    })
    .eq('id', listingId);

  if (error) throw error;
  await logAdminAction(
    adminId,
    isFeatured ? 'feature_listing' : 'unfeature_listing',
    'listing',
    listingId,
    { durationDays }
  );
}

export async function deleteListingAdmin(
  listingId: string,
  adminId: string
): Promise<void> {
  const { error } = await supabase.from('listings').delete().eq('id', listingId);
  if (error) throw error;
  await logAdminAction(adminId, 'delete_listing', 'listing', listingId);
}

export async function fetchAllUsersAdmin(): Promise<Profile[]> {
  if (!isSupabaseConfigured) return [];
  const { data, error } = await supabase
    .from('profiles')
    .select('*, region:regions(*)')
    .order('created_at', { ascending: false });

  if (error) throw error;
  return (data ?? []) as Profile[];
}

export async function updateUserAdmin(
  userId: string,
  adminId: string,
  patch: Partial<Pick<Profile, 'role' | 'is_banned' | 'is_verified'>>
): Promise<void> {
  const { error } = await supabase
    .from('profiles')
    .update(patch)
    .eq('id', userId);
  if (error) throw error;
  await logAdminAction(adminId, 'update_user', 'profile', userId, patch);
}

export async function createUserAdmin(params: {
  email: string;
  password: string;
  fullName: string;
  phone?: string;
  whatsapp?: string;
  role: UserRole;
  accountType: AccountType;
  isVerified: boolean;
}): Promise<string> {
  const { data, error } = await supabase.rpc('admin_create_user', {
    p_email: params.email.trim(),
    p_password: params.password,
    p_full_name: params.fullName.trim(),
    p_phone: params.phone?.trim() || null,
    p_whatsapp: params.whatsapp?.trim() || params.phone?.trim() || null,
    p_role: params.role,
    p_account_type: params.accountType,
    p_is_verified: params.isVerified,
  });
  if (error) throw error;
  return String(data);
}

export async function createCategoryAdmin(
  adminId: string,
  payload: Omit<Category, 'id' | 'created_at'>
): Promise<Category> {
  const { data, error } = await supabase
    .from('categories')
    .insert(payload)
    .select('*')
    .single();
  if (error) throw error;
  clearMetaCache();
  await logAdminAction(adminId, 'create_category', 'category', data.id, {
    name_ar: payload.name_ar,
  });
  return data as Category;
}

export async function updateCategoryAdmin(
  categoryId: string,
  adminId: string,
  patch: Partial<Category>
): Promise<void> {
  const { error } = await supabase
    .from('categories')
    .update(patch)
    .eq('id', categoryId);
  if (error) throw error;
  clearMetaCache();
  await logAdminAction(adminId, 'update_category', 'category', categoryId, patch);
}

export async function createRegionAdmin(
  adminId: string,
  payload: Omit<Region, 'id' | 'created_at'>
): Promise<Region> {
  const { data, error } = await supabase
    .from('regions')
    .insert(payload)
    .select('*')
    .single();
  if (error) throw error;
  clearMetaCache();
  await logAdminAction(adminId, 'create_region', 'region', data.id, {
    name_ar: payload.name_ar,
  });
  return data as Region;
}

export async function updateRegionAdmin(
  regionId: string,
  adminId: string,
  patch: Partial<Region>
): Promise<void> {
  const { error } = await supabase
    .from('regions')
    .update(patch)
    .eq('id', regionId);
  if (error) throw error;
  clearMetaCache();
  await logAdminAction(adminId, 'update_region', 'region', regionId, patch);
}

export async function fetchReportsAdmin(): Promise<Report[]> {
  if (!isSupabaseConfigured) return [];
  const { data, error } = await supabase
    .from('reports')
    .select(
      `
      *,
      listing:listings(id, title, status, section_type),
      reporter:profiles!reports_reporter_id_fkey(id, full_name, email)
    `
    )
    .order('created_at', { ascending: false });
  if (error) throw error;
  return (data ?? []) as Report[];
}

export async function updateReportStatusAdmin(
  reportId: string,
  adminId: string,
  status: ReportStatus,
  adminNotes: string
): Promise<void> {
  const { error } = await supabase
    .from('reports')
    .update({
      status,
      admin_notes: adminNotes || null,
      resolved_by: adminId,
      resolved_at:
        status === 'resolved' || status === 'dismissed'
          ? new Date().toISOString()
          : null,
    })
    .eq('id', reportId);
  if (error) throw error;
  await logAdminAction(adminId, 'update_report', 'report', reportId, {
    status,
    adminNotes,
  });
}

export async function fetchFeaturedRequestsAdmin(): Promise<FeaturedRequest[]> {
  if (!isSupabaseConfigured) return [];
  const { data, error } = await supabase
    .from('featured_requests')
    .select(
      `
      *,
      listing:listings(id, title, status, is_featured, section_type),
      user:profiles!featured_requests_user_id_fkey(id, full_name, phone, email)
    `
    )
    .order('created_at', { ascending: false });
  if (error) throw error;
  return (data ?? []) as FeaturedRequest[];
}

export async function reviewFeaturedRequestAdmin(params: {
  requestId: string;
  listingId: string;
  adminId: string;
  status: 'approved' | 'rejected';
  durationDays: number;
  adminNotes?: string;
}): Promise<void> {
  const { error } = await supabase
    .from('featured_requests')
    .update({
      status: params.status,
      admin_notes: params.adminNotes || null,
      reviewed_by: params.adminId,
      reviewed_at: new Date().toISOString(),
    })
    .eq('id', params.requestId);

  if (error) throw error;

  if (params.status === 'approved') {
    await toggleFeaturedListingAdmin(
      params.listingId,
      params.adminId,
      true,
      params.durationDays
    );
  }

  await logAdminAction(
    params.adminId,
    `featured_request_${params.status}`,
    'featured_request',
    params.requestId,
    { listingId: params.listingId, durationDays: params.durationDays }
  );
}

export async function fetchAdminLogs(): Promise<AdminLog[]> {
  if (!isSupabaseConfigured) return [];
  const { data, error } = await supabase
    .from('admin_logs')
    .select('*, admin:profiles!admin_logs_admin_id_fkey(id, full_name, email)')
    .order('created_at', { ascending: false })
    .limit(150);
  if (error) throw error;
  return (data ?? []) as AdminLog[];
}

export async function updatePlatformSettingAdmin(
  key: string,
  value: Record<string, unknown>,
  adminId: string
): Promise<PlatformSetting> {
  const { data, error } = await supabase
    .from('platform_settings')
    .upsert({
      key,
      value,
      updated_by: adminId,
      updated_at: new Date().toISOString(),
    })
    .select('*')
    .single();
  if (error) throw error;
  await logAdminAction(adminId, 'update_platform_setting', 'platform_settings', null, {
    key,
  });
  return data as PlatformSetting;
}

// =============================================================================
// Multi-Vendor Stores & Store Products Moderation (Moderator & Super Admin)
// =============================================================================
export async function fetchAllStoresAdmin(): Promise<Store[]> {
  if (!isSupabaseConfigured) return [];
  const { data, error } = await supabase
    .from('stores')
    .select(
      `
      *,
      region:regions(*),
      owner:profiles!stores_owner_id_fkey(id, full_name, email, phone, avatar_url)
    `
    )
    .order('created_at', { ascending: false });
  if (error) throw error;
  return (data ?? []) as Store[];
}

export async function updateStore3DConfigAdmin(params: {
  storeId: string;
  adminId: string;
  existingExtraInfo?: Record<string, unknown> | null;
  config: StoreShowroom3DConfig;
}): Promise<void> {
  const nextExtraInfo: Record<string, unknown> = {
    ...(params.existingExtraInfo && typeof params.existingExtraInfo === 'object'
      ? params.existingExtraInfo
      : {}),
    showroom_3d: params.config,
  };

  const { error } = await supabase
    .from('stores')
    .update({ extra_info: nextExtraInfo })
    .eq('id', params.storeId);
  if (error) throw error;

  await logAdminAction(
    params.adminId,
    'update_store_3d_config',
    'store',
    params.storeId,
    {
      shop_size: params.config.shop_size,
      shelf_tiers: params.config.shelf_tiers,
      shelves_per_wall: params.config.shelves_per_wall,
      decor_theme: params.config.decor_theme,
      show_owner_avatar: params.config.show_owner_avatar,
    }
  );
}

export async function updateStoreStatusAdmin(params: {
  storeId: string;
  adminId: string;
  status: StoreStatus;
  rejectionReason?: string | null;
}): Promise<void> {
  const { error } = await supabase
    .from('stores')
    .update({
      status: params.status,
      rejection_reason:
        params.status === 'rejected' || params.status === 'suspended'
          ? params.rejectionReason || null
          : null,
    })
    .eq('id', params.storeId);
  if (error) throw error;
  await logAdminAction(
    params.adminId,
    `store_status_${params.status}`,
    'store',
    params.storeId,
    { reason: params.rejectionReason }
  );
}

export async function toggleStoreVerifiedAdmin(
  storeId: string,
  adminId: string,
  isVerified: boolean
): Promise<void> {
  const { error } = await supabase
    .from('stores')
    .update({ is_verified: isVerified })
    .eq('id', storeId);
  if (error) throw error;
  await logAdminAction(
    adminId,
    isVerified ? 'verify_store' : 'unverify_store',
    'store',
    storeId
  );
}

export async function fetchAllStoreProductsAdmin(): Promise<StoreProduct[]> {
  if (!isSupabaseConfigured) return [];
  const { data, error } = await supabase
    .from('store_products')
    .select(
      `
      *,
      category:store_categories(*),
      images:store_images(*),
      store:stores(id, name, slug, status, is_verified)
    `
    )
    .order('created_at', { ascending: false });
  if (error) throw error;
  return (data ?? []) as StoreProduct[];
}

export async function moderateStoreProductAdmin(params: {
  productId: string;
  adminId: string;
  status: 'approved' | 'rejected';
  rejectionReason?: string;
}): Promise<void> {
  const { error } = await supabase
    .from('store_products')
    .update({
      status: params.status,
      rejection_reason:
        params.status === 'rejected' ? params.rejectionReason || null : null,
    })
    .eq('id', params.productId);
  if (error) throw error;
  await logAdminAction(
    params.adminId,
    `store_product_${params.status}`,
    'store_product',
    params.productId,
    { reason: params.rejectionReason }
  );
}

export async function toggleStoreProductFeaturedAdmin(
  productId: string,
  adminId: string,
  isFeatured: boolean
): Promise<void> {
  const { error } = await supabase
    .from('store_products')
    .update({ is_featured: isFeatured })
    .eq('id', productId);
  if (error) throw error;
  await logAdminAction(
    adminId,
    isFeatured ? 'feature_store_product' : 'unfeature_store_product',
    'store_product',
    productId
  );
}
