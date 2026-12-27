import {
  isSupabaseConfigured,
  STORE_MEDIA_BUCKET,
  supabase,
} from '../lib/supabase';
import type {
  BusinessType,
  CurrencyType,
  Listing,
  ProductAvailability,
  ProductDisplayStyle,
  ShelfSlotType,
  Store,
  StoreCategory,
  StoreImage,
  StoreInquiry,
  StoreKind,
  StoreMember,
  StoreMemberRole,
  StoreProduct,
  StoreReview,
  StoreShowroom3DConfig,
} from '../types/database';

const STORE_SELECT = `
  *,
  region:regions(*),
  owner:profiles!stores_owner_id_fkey(id, full_name, avatar_url, is_verified)
`;

const PRODUCT_SELECT = `
  *,
  category:store_categories(*),
  images:store_images(*)
`;

function normalizeProduct(raw: Record<string, unknown>): StoreProduct {
  const images = Array.isArray(raw.images)
    ? [...(raw.images as StoreImage[])].sort((a, b) => {
        if (a.is_cover !== b.is_cover) return a.is_cover ? -1 : 1;
        return a.sort_order - b.sort_order;
      })
    : [];
  return { ...(raw as unknown as StoreProduct), images };
}

export async function uploadStoreMediaFile(
  userId: string,
  folder: string,
  file: File
): Promise<{ publicUrl: string; storagePath: string }> {
  const ext = file.name.split('.').pop()?.toLowerCase() || 'png';
  const fileName = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;
  const storagePath = `${userId}/${folder}/${fileName}`;

  const uploadPromise = supabase.storage
    .from(STORE_MEDIA_BUCKET)
    .upload(storagePath, file, {
      cacheControl: '3600',
      upsert: true,
      contentType: file.type || 'image/png',
    });

  const timeoutPromise = new Promise<never>((_, reject) =>
    window.setTimeout(
      () => reject(new Error('انتهت مهلة الرفع إلى التخزين السحابي')),
      15000
    )
  );

  const { error } = await Promise.race([uploadPromise, timeoutPromise]);

  if (error) throw error;
  const { data } = supabase.storage
    .from(STORE_MEDIA_BUCKET)
    .getPublicUrl(storagePath);

  return { publicUrl: data.publicUrl, storagePath };
}

export async function compressLogoImage(
  file: File,
  maxDim = 320
): Promise<{ file: File; dataUrl: string }> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('تعذر قراءة ملف الصورة'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('ملف الصورة غير صالح'));
      img.onload = () => {
        const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
        const w = Math.max(1, Math.round(img.width * scale));
        const h = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('تعذر معالجة الصورة'));
          return;
        }
        ctx.drawImage(img, 0, 0, w, h);
        const dataUrl = canvas.toDataURL('image/png', 0.9);
        canvas.toBlob(
          (blob) => {
            if (!blob) {
              reject(new Error('تعذر ضغط الصورة'));
              return;
            }
            const optimized = new File([blob], 'platform-logo.png', {
              type: 'image/png',
            });
            resolve({ file: optimized, dataUrl });
          },
          'image/png',
          0.9
        );
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

export interface StoreDirectoryFilters {
  query?: string;
  store_kind?: StoreKind | '';
  business_type?: BusinessType | '';
  region_id?: string;
  verified_only?: boolean;
}

export async function fetchApprovedStores(
  filters: StoreDirectoryFilters = {},
  limit = 24
): Promise<Store[]> {
  if (!isSupabaseConfigured) return [];
  let q = supabase
    .from('stores')
    .select(STORE_SELECT)
    .eq('status', 'approved')
    .order('is_verified', { ascending: false })
    .order('created_at', { ascending: false })
    .limit(limit);

  if (filters.query && filters.query.trim()) {
    const term = filters.query.trim().replace(/,/g, ' ');
    q = q.or(`name.ilike.%${term}%,description.ilike.%${term}%,address.ilike.%${term}%`);
  }
  if (filters.store_kind) q = q.eq('store_kind', filters.store_kind);
  if (filters.business_type) q = q.eq('business_type', filters.business_type);
  if (filters.region_id) q = q.eq('region_id', filters.region_id);
  if (filters.verified_only) q = q.eq('is_verified', true);

  const { data, error } = await q;
  if (error) throw error;
  const stores = ([...(data ?? [])] as Store[]).sort((a, b) => {
    const aFeat = a.is_featured ? 1 : 0;
    const bFeat = b.is_featured ? 1 : 0;
    if (aFeat !== bFeat) return bFeat - aFeat;
    return 0;
  });

  if (stores.length === 0) return [];

  // Enrich with followers count & average rating
  const storeIds = stores.map((s) => s.id);
  const [followersRes, reviewsRes] = await Promise.all([
    supabase.from('store_followers').select('store_id').in('store_id', storeIds),
    supabase.from('store_reviews').select('store_id, rating').in('store_id', storeIds),
  ]);

  const followerMap = new Map<string, number>();
  for (const f of followersRes.data ?? []) {
    followerMap.set(f.store_id, (followerMap.get(f.store_id) ?? 0) + 1);
  }

  const ratingMap = new Map<string, { sum: number; count: number }>();
  for (const r of reviewsRes.data ?? []) {
    const cur = ratingMap.get(r.store_id) ?? { sum: 0, count: 0 };
    cur.sum += Number(r.rating);
    cur.count += 1;
    ratingMap.set(r.store_id, cur);
  }

  return stores.map((s) => {
    const stats = ratingMap.get(s.id);
    return {
      ...s,
      followers_count: followerMap.get(s.id) ?? 0,
      reviews_count: stats?.count ?? 0,
      average_rating: stats ? Number((stats.sum / stats.count).toFixed(1)) : 0,
    };
  });
}

export async function fetchStoreBySlug(slug: string): Promise<Store | null> {
  if (!isSupabaseConfigured) return null;
  const { data, error } = await supabase
    .from('stores')
    .select(STORE_SELECT)
    .eq('slug', slug)
    .maybeSingle();

  if (error) throw error;
  if (!data) return null;

  const store = data as Store;
  const [followersRes, reviewsRes] = await Promise.all([
    supabase
      .from('store_followers')
      .select('id', { count: 'exact', head: true })
      .eq('store_id', store.id),
    supabase.from('store_reviews').select('rating').eq('store_id', store.id),
  ]);

  const ratings = reviewsRes.data ?? [];
  const avg =
    ratings.length > 0
      ? Number(
          (
            ratings.reduce((acc, r) => acc + Number(r.rating), 0) /
            ratings.length
          ).toFixed(1)
        )
      : 0;

  return {
    ...store,
    followers_count: followersRes.count ?? 0,
    reviews_count: ratings.length,
    average_rating: avg,
  };
}

export async function fetchStoreById(id: string): Promise<Store | null> {
  if (!isSupabaseConfigured) return null;
  const { data, error } = await supabase
    .from('stores')
    .select(STORE_SELECT)
    .eq('id', id)
    .maybeSingle();
  if (error) throw error;
  return (data as Store) ?? null;
}

export async function fetchMyManagedStores(userId: string): Promise<Store[]> {
  if (!isSupabaseConfigured) return [];
  const [ownedRes, memberRes] = await Promise.all([
    supabase
      .from('stores')
      .select(STORE_SELECT)
      .eq('owner_id', userId)
      .order('created_at', { ascending: false }),
    supabase
      .from('store_members')
      .select(`store:stores(${STORE_SELECT})`)
      .eq('user_id', userId),
  ]);

  if (ownedRes.error) throw ownedRes.error;
  const map = new Map<string, Store>();
  for (const s of (ownedRes.data ?? []) as Store[]) {
    map.set(s.id, s);
  }
  for (const row of memberRes.data ?? []) {
    const st = (row as unknown as { store: Store | null }).store;
    if (st && !map.has(st.id)) {
      map.set(st.id, st);
    }
  }
  return Array.from(map.values());
}

export async function checkStoreSlugAvailable(
  slug: string,
  excludeStoreId?: string
): Promise<boolean> {
  if (!isSupabaseConfigured) return true;
  let q = supabase.from('stores').select('id').eq('slug', slug);
  if (excludeStoreId) q = q.neq('id', excludeStoreId);
  const { data } = await q.maybeSingle();
  return !data;
}

export interface UpsertStorePayload {
  name: string;
  slug: string;
  description: string | null;
  logo_url: string | null;
  cover_url: string | null;
  store_kind: StoreKind;
  business_type: BusinessType;
  phone: string;
  whatsapp: string | null;
  region_id: string | null;
  address: string | null;
  latitude: number | null;
  longitude: number | null;
  opening_hours: string | null;
  shop_photos: string[];
  extra_info: Record<string, unknown>;
}

export async function createStore(
  ownerId: string,
  payload: UpsertStorePayload
): Promise<Store> {
  const { data, error } = await supabase
    .from('stores')
    .insert({
      ...payload,
      owner_id: ownerId,
      status: 'pending',
    })
    .select(STORE_SELECT)
    .single();
  if (error) throw error;
  return data as Store;
}

export async function updateStore(
  storeId: string,
  payload: Partial<UpsertStorePayload>
): Promise<Store> {
  const { data, error } = await supabase
    .from('stores')
    .update(payload)
    .eq('id', storeId)
    .select(STORE_SELECT)
    .single();
  if (error) throw error;
  return data as Store;
}

export async function recordStoreView(storeId: string): Promise<void> {
  if (!isSupabaseConfigured) return;
  await supabase.rpc('record_store_view', { p_store_id: storeId });
}

// =============================================================================
// Store Categories
// =============================================================================
export async function fetchStoreCategories(
  storeId: string
): Promise<StoreCategory[]> {
  if (!isSupabaseConfigured) return [];
  const { data, error } = await supabase
    .from('store_categories')
    .select('*')
    .eq('store_id', storeId)
    .order('created_at', { ascending: true });
  if (error) throw error;
  return (data ?? []) as StoreCategory[];
}

export async function createStoreCategory(
  storeId: string,
  name: string
): Promise<StoreCategory> {
  const { data, error } = await supabase
    .from('store_categories')
    .insert({ store_id: storeId, name: name.trim() })
    .select('*')
    .single();
  if (error) throw error;
  return data as StoreCategory;
}

export async function deleteStoreCategory(categoryId: string): Promise<void> {
  const { error } = await supabase
    .from('store_categories')
    .delete()
    .eq('id', categoryId);
  if (error) throw error;
}

// =============================================================================
// Store Products & Product Images
// =============================================================================
export async function fetchStoreProducts(
  storeId: string,
  onlyApproved = false
): Promise<StoreProduct[]> {
  if (!isSupabaseConfigured) return [];
  let q = supabase
    .from('store_products')
    .select(PRODUCT_SELECT)
    .eq('store_id', storeId)
    .order('is_featured', { ascending: false })
    .order('created_at', { ascending: false });

  if (onlyApproved) q = q.eq('status', 'approved');
  const { data, error } = await q;
  if (error) throw error;
  return (data ?? []).map((row) =>
    normalizeProduct(row as unknown as Record<string, unknown>)
  );
}

export async function uploadStore3DModelFile(
  userId: string,
  file: File,
  maxSizeMb = 12
): Promise<{ publicUrl: string; storagePath: string }> {
  const lower = file.name.toLowerCase();
  if (!lower.endsWith('.glb') && !lower.endsWith('.gltf')) {
    throw new Error('يرجى رفع ملف ثلاثي الأبعاد بصيغة GLB أو GLTF فقط');
  }
  const maxBytes = maxSizeMb * 1024 * 1024;
  if (file.size > maxBytes) {
    throw new Error(
      `حجم ملف المجسم (${(file.size / 1024 / 1024).toFixed(1)} MB) يتجاوز الحد الأقصى المسموح (${maxSizeMb} MB)`
    );
  }

  const ext = lower.endsWith('.gltf') ? 'gltf' : 'glb';
  const fileName = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;
  const storagePath = `${userId}/models-3d/${fileName}`;
  const contentType =
    ext === 'glb' ? 'model/gltf-binary' : 'model/gltf+json';

  const { error } = await supabase.storage
    .from(STORE_MEDIA_BUCKET)
    .upload(storagePath, file, {
      cacheControl: '3600',
      upsert: true,
      contentType,
    });

  if (error) {
    // Fallback with generic binary mime if bucket mime list wasn't updated yet
    if (/mime|type/i.test(error.message || '')) {
      const retry = await supabase.storage
        .from(STORE_MEDIA_BUCKET)
        .upload(storagePath, file, {
          cacheControl: '3600',
          upsert: true,
          contentType: 'application/octet-stream',
        });
      if (retry.error) throw retry.error;
    } else {
      throw error;
    }
  }

  const { data } = supabase.storage
    .from(STORE_MEDIA_BUCKET)
    .getPublicUrl(storagePath);

  return { publicUrl: data.publicUrl, storagePath };
}

export async function updateStoreShowroom3DForOwner(params: {
  storeId: string;
  existingExtraInfo?: Record<string, unknown> | null;
  config: StoreShowroom3DConfig;
}): Promise<Store> {
  const nextExtraInfo: Record<string, unknown> = {
    ...(params.existingExtraInfo && typeof params.existingExtraInfo === 'object'
      ? params.existingExtraInfo
      : {}),
    showroom_3d: params.config,
  };

  const { data, error } = await supabase
    .from('stores')
    .update({ extra_info: nextExtraInfo })
    .eq('id', params.storeId)
    .select(STORE_SELECT)
    .single();

  if (error) throw error;
  return data as Store;
}

export interface UpsertStoreProductPayload {
  category_id: string | null;
  title: string;
  description: string;
  price: number;
  currency: CurrencyType;
  quantity: number;
  availability_status: ProductAvailability;
  shelf_slot?: ShelfSlotType | null;
  display_style?: ProductDisplayStyle | null;
  model_3d_url?: string | null;
  model_storage_path?: string | null;
  model_scale?: number | null;
  model_rotation_y?: number | null;
}

export async function createStoreProductWithImages(params: {
  userId: string;
  storeId: string;
  payload: UpsertStoreProductPayload;
  imageFiles: File[];
  coverIndex: number;
}): Promise<StoreProduct> {
  let { data: created, error } = await supabase
    .from('store_products')
    .insert({
      store_id: params.storeId,
      ...params.payload,
      status: 'pending',
    })
    .select('*')
    .single();

  // Graceful fallback if migrations 021/023 (shelf_slot/model_3d_url) have not been applied yet
  if (
    error &&
    /shelf_slot|display_style|model_3d_url|model_storage_path|model_scale|model_rotation_y/i.test(
      error.message || ''
    )
  ) {
    const {
      shelf_slot: _s,
      display_style: _d,
      model_3d_url: _m,
      model_storage_path: _mp,
      model_scale: _ms,
      model_rotation_y: _mr,
      ...basePayload
    } = params.payload;
    const retry = await supabase
      .from('store_products')
      .insert({
        store_id: params.storeId,
        ...basePayload,
        status: 'pending',
      })
      .select('*')
      .single();
    created = retry.data;
    error = retry.error;
  }
  if (error) throw error;

  const productId = created.id as string;

  for (let i = 0; i < params.imageFiles.length; i++) {
    const { publicUrl, storagePath } = await uploadStoreMediaFile(
      params.userId,
      `products/${productId}`,
      params.imageFiles[i]
    );
    const { error: imgErr } = await supabase.from('store_images').insert({
      product_id: productId,
      image_url: publicUrl,
      storage_path: storagePath,
      sort_order: i,
      is_cover: i === params.coverIndex,
    });
    if (imgErr) throw imgErr;
  }

  const { data: full, error: fetchErr } = await supabase
    .from('store_products')
    .select(PRODUCT_SELECT)
    .eq('id', productId)
    .single();
  if (fetchErr) throw fetchErr;
  return normalizeProduct(full as unknown as Record<string, unknown>);
}

export async function updateStoreProductWithImages(params: {
  userId: string;
  productId: string;
  payload: UpsertStoreProductPayload;
  newImageFiles: File[];
  removedImageIds: string[];
  removedStoragePaths: string[];
}): Promise<StoreProduct> {
  let { error } = await supabase
    .from('store_products')
    .update(params.payload)
    .eq('id', params.productId);
  if (
    error &&
    /shelf_slot|display_style|model_3d_url|model_storage_path|model_scale|model_rotation_y/i.test(
      error.message || ''
    )
  ) {
    const {
      shelf_slot: _s,
      display_style: _d,
      model_3d_url: _m,
      model_storage_path: _mp,
      model_scale: _ms,
      model_rotation_y: _mr,
      ...basePayload
    } = params.payload;
    const retry = await supabase
      .from('store_products')
      .update(basePayload)
      .eq('id', params.productId);
    error = retry.error;
  }
  if (error) throw error;

  if (params.removedImageIds.length > 0) {
    await supabase
      .from('store_images')
      .delete()
      .in('id', params.removedImageIds);
  }
  if (params.removedStoragePaths.length > 0) {
    await supabase.storage
      .from(STORE_MEDIA_BUCKET)
      .remove(params.removedStoragePaths);
  }

  for (let i = 0; i < params.newImageFiles.length; i++) {
    const { publicUrl, storagePath } = await uploadStoreMediaFile(
      params.userId,
      `products/${params.productId}`,
      params.newImageFiles[i]
    );
    await supabase.from('store_images').insert({
      product_id: params.productId,
      image_url: publicUrl,
      storage_path: storagePath,
      sort_order: 10 + i,
      is_cover: false,
    });
  }

  const { data: full, error: fetchErr } = await supabase
    .from('store_products')
    .select(PRODUCT_SELECT)
    .eq('id', params.productId)
    .single();
  if (fetchErr) throw fetchErr;
  return normalizeProduct(full as unknown as Record<string, unknown>);
}

export async function deleteStoreProduct(product: StoreProduct): Promise<void> {
  const paths = (product.images ?? [])
    .map((img) => img.storage_path)
    .filter((p): p is string => Boolean(p));
  if (paths.length > 0) {
    await supabase.storage.from(STORE_MEDIA_BUCKET).remove(paths);
  }
  const { error } = await supabase
    .from('store_products')
    .delete()
    .eq('id', product.id);
  if (error) throw error;
}

// =============================================================================
// Store Real Estate Listings (linked via listings.store_id)
// =============================================================================
export async function fetchStoreListings(
  storeId: string,
  onlyApproved = false
): Promise<Listing[]> {
  if (!isSupabaseConfigured) return [];
  let q = supabase
    .from('listings')
    .select(
      `
      *,
      category:categories!listings_category_id_fkey(*),
      subcategory:categories!listings_subcategory_id_fkey(*),
      region:regions(*),
      images:listing_images(*),
      property_details(*)
    `
    )
    .eq('store_id', storeId)
    .order('created_at', { ascending: false });

  if (onlyApproved) q = q.eq('status', 'approved');
  const { data, error } = await q;
  if (error) throw error;
  return (data ?? []).map((row) => {
    const raw = row as unknown as Record<string, unknown>;
    if (Array.isArray(raw.property_details)) {
      raw.property_details = raw.property_details[0] ?? null;
    }
    return raw as unknown as Listing;
  });
}

// =============================================================================
// Store Reviews & Followers & Inquiries & Team Members
// =============================================================================
export async function fetchStoreReviews(storeId: string): Promise<StoreReview[]> {
  if (!isSupabaseConfigured) return [];
  const { data, error } = await supabase
    .from('store_reviews')
    .select('*, user:profiles!store_reviews_user_id_fkey(id, full_name, avatar_url)')
    .eq('store_id', storeId)
    .order('created_at', { ascending: false });
  if (error) throw error;
  return (data ?? []) as StoreReview[];
}

export async function submitStoreReview(params: {
  storeId: string;
  userId: string;
  rating: number;
  comment: string;
}): Promise<StoreReview> {
  const { data, error } = await supabase
    .from('store_reviews')
    .insert({
      store_id: params.storeId,
      user_id: params.userId,
      rating: params.rating,
      comment: params.comment.trim() || null,
    })
    .select('*, user:profiles!store_reviews_user_id_fkey(id, full_name, avatar_url)')
    .single();
  if (error) throw error;
  return data as StoreReview;
}

export async function checkIsFollowingStore(
  storeId: string,
  userId: string
): Promise<boolean> {
  if (!isSupabaseConfigured) return false;
  const { data } = await supabase
    .from('store_followers')
    .select('id')
    .eq('store_id', storeId)
    .eq('user_id', userId)
    .maybeSingle();
  return Boolean(data);
}

export async function toggleFollowStore(
  storeId: string,
  userId: string,
  currentlyFollowing: boolean
): Promise<boolean> {
  if (currentlyFollowing) {
    const { error } = await supabase
      .from('store_followers')
      .delete()
      .eq('store_id', storeId)
      .eq('user_id', userId);
    if (error) throw error;
    return false;
  }
  const { error } = await supabase
    .from('store_followers')
    .insert({ store_id: storeId, user_id: userId });
  if (error) throw error;
  return true;
}

export async function fetchStoreMembers(storeId: string): Promise<StoreMember[]> {
  if (!isSupabaseConfigured) return [];
  const { data, error } = await supabase
    .from('store_members')
    .select(
      '*, profile:profiles!store_members_user_id_fkey(id, full_name, email, phone, avatar_url)'
    )
    .eq('store_id', storeId)
    .order('created_at', { ascending: true });
  if (error) throw error;
  return (data ?? []) as StoreMember[];
}

export async function addStoreMemberByEmail(params: {
  storeId: string;
  email: string;
  memberRole: StoreMemberRole;
}): Promise<StoreMember> {
  const { data: lookup, error: lookupErr } = await supabase.rpc(
    'lookup_user_for_store_member',
    { p_email: params.email }
  );
  if (lookupErr) throw lookupErr;
  const found = Array.isArray(lookup) ? lookup[0] : lookup;
  if (!found?.id) {
    throw new Error('لم يتم العثور على مستخدم مسجّل بهذا البريد الإلكتروني.');
  }

  const { data, error } = await supabase
    .from('store_members')
    .insert({
      store_id: params.storeId,
      user_id: found.id,
      member_role: params.memberRole,
    })
    .select(
      '*, profile:profiles!store_members_user_id_fkey(id, full_name, email, phone, avatar_url)'
    )
    .single();
  if (error) throw error;
  return data as StoreMember;
}

export async function removeStoreMember(memberId: string): Promise<void> {
  const { error } = await supabase
    .from('store_members')
    .delete()
    .eq('id', memberId);
  if (error) throw error;
}

export async function sendStoreInquiry(params: {
  storeId: string;
  productId?: string | null;
  senderId: string;
  senderName: string;
  senderPhone?: string;
  message: string;
}): Promise<StoreInquiry> {
  const { data, error } = await supabase
    .from('store_inquiries')
    .insert({
      store_id: params.storeId,
      product_id: params.productId ?? null,
      sender_id: params.senderId,
      sender_name: params.senderName,
      sender_phone: params.senderPhone || null,
      message: params.message.trim(),
    })
    .select('*')
    .single();
  if (error) throw error;
  return data as StoreInquiry;
}

export async function fetchStoreInquiries(
  storeId: string
): Promise<StoreInquiry[]> {
  if (!isSupabaseConfigured) return [];
  const { data, error } = await supabase
    .from('store_inquiries')
    .select('*, product:store_products(id, title)')
    .eq('store_id', storeId)
    .order('created_at', { ascending: false });
  if (error) throw error;
  return (data ?? []) as StoreInquiry[];
}

export async function replyToStoreInquiry(
  inquiryId: string,
  replyText: string
): Promise<void> {
  const { error } = await supabase
    .from('store_inquiries')
    .update({
      reply_text: replyText.trim(),
      replied_at: new Date().toISOString(),
      is_read: true,
    })
    .eq('id', inquiryId);
  if (error) throw error;
}
