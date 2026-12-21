import {
  isSupabaseConfigured,
  LISTING_IMAGES_BUCKET,
  supabase,
} from '../lib/supabase';
import { getOrCreateSessionHash } from '../lib/utils';
import type {
  Listing,
  ListingFilters,
  ListingImage,
  PropertyDetails,
} from '../types/database';

const LISTING_SELECT = `
  *,
  category:categories!listings_category_id_fkey(*),
  subcategory:categories!listings_subcategory_id_fkey(*),
  region:regions(*),
  seller:profiles!listings_user_id_fkey(id, full_name, avatar_url, is_verified, created_at),
  store:stores(id, name, slug, logo_url, is_verified, store_kind),
  images:listing_images(*),
  property_details(*)
`;

function normalizeListing(raw: Record<string, unknown>): Listing {
  const details = Array.isArray(raw.property_details)
    ? raw.property_details[0] ?? null
    : raw.property_details ?? null;
  const images = Array.isArray(raw.images)
    ? [...(raw.images as ListingImage[])].sort((a, b) => {
        if (a.is_primary !== b.is_primary) return a.is_primary ? -1 : 1;
        return a.sort_order - b.sort_order;
      })
    : [];

  return {
    ...(raw as unknown as Listing),
    images,
    property_details: details as PropertyDetails | null,
  };
}

export async function fetchApprovedListings(
  filters: ListingFilters = {},
  limit = 24,
  offset = 0
): Promise<{ data: Listing[]; count: number }> {
  if (!isSupabaseConfigured) return { data: [], count: 0 };

  const needsInnerPropertyJoin = Boolean(
    filters.property_type ||
      filters.rent_period ||
      filters.furnishing_status ||
      filters.min_area ||
      filters.max_area ||
      filters.rooms
  );

  const selectClause = needsInnerPropertyJoin
    ? LISTING_SELECT.replace('property_details(*)', 'property_details!inner(*)')
    : LISTING_SELECT;

  let q = supabase
    .from('listings')
    .select(selectClause, { count: 'exact' })
    .eq('status', 'approved')
    .or(`expires_at.is.null,expires_at.gt.${new Date().toISOString()}`);

  if (filters.query && filters.query.trim()) {
    const term = filters.query.trim().replace(/,/g, ' ');
    q = q.or(`title.ilike.%${term}%,description.ilike.%${term}%,address_text.ilike.%${term}%`);
  }
  if (filters.section_type) q = q.eq('section_type', filters.section_type);
  if (filters.category_id) q = q.eq('category_id', filters.category_id);
  if (filters.subcategory_id) q = q.eq('subcategory_id', filters.subcategory_id);
  if (filters.region_id) q = q.eq('region_id', filters.region_id);
  if (filters.currency) q = q.eq('currency', filters.currency);
  if (filters.listing_type) q = q.eq('listing_type', filters.listing_type);
  if (filters.condition) q = q.eq('condition', filters.condition);
  if (filters.featured_only) q = q.eq('is_featured', true);
  if (filters.min_price !== '' && filters.min_price !== undefined) {
    q = q.gte('price', Number(filters.min_price));
  }
  if (filters.max_price !== '' && filters.max_price !== undefined) {
    q = q.lte('price', Number(filters.max_price));
  }

  // Property-specific filters
  if (filters.property_type) {
    q = q.eq('property_details.property_type', filters.property_type);
  }
  if (filters.rent_period) {
    q = q.eq('property_details.rent_period', filters.rent_period);
  }
  if (filters.furnishing_status) {
    q = q.eq('property_details.furnishing_status', filters.furnishing_status);
  }
  if (filters.min_area !== '' && filters.min_area !== undefined) {
    q = q.gte('property_details.area_sqm', Number(filters.min_area));
  }
  if (filters.max_area !== '' && filters.max_area !== undefined) {
    q = q.lte('property_details.area_sqm', Number(filters.max_area));
  }
  if (filters.rooms !== '' && filters.rooms !== undefined) {
    q = q.gte('property_details.rooms', Number(filters.rooms));
  }

  switch (filters.sort) {
    case 'oldest':
      q = q.order('created_at', { ascending: true });
      break;
    case 'price_asc':
      q = q.order('price', { ascending: true });
      break;
    case 'price_desc':
      q = q.order('price', { ascending: false });
      break;
    case 'views_desc':
      q = q.order('views_count', { ascending: false });
      break;
    case 'newest':
    default:
      q = q.order('is_featured', { ascending: false }).order('created_at', { ascending: false });
      break;
  }

  q = q.range(offset, offset + limit - 1);

  const { data, error, count } = await q;
  if (error) throw error;
  return {
    data: (data ?? []).map((row) => normalizeListing(row as unknown as Record<string, unknown>)),
    count: count ?? 0,
  };
}

export async function fetchListingById(id: string): Promise<Listing | null> {
  if (!isSupabaseConfigured) return null;
  const { data, error } = await supabase
    .from('listings')
    .select(LISTING_SELECT)
    .eq('id', id)
    .maybeSingle();

  if (error) throw error;
  if (!data) return null;
  return normalizeListing(data as unknown as Record<string, unknown>);
}

export async function fetchSimilarListings(listing: Listing, limit = 4): Promise<Listing[]> {
  if (!isSupabaseConfigured) return [];
  const { data, error } = await supabase
    .from('listings')
    .select(LISTING_SELECT)
    .eq('status', 'approved')
    .or(`expires_at.is.null,expires_at.gt.${new Date().toISOString()}`)
    .eq('section_type', listing.section_type)
    .neq('id', listing.id)
    .order('is_featured', { ascending: false })
    .order('created_at', { ascending: false })
    .limit(limit);

  if (error) throw error;
  return (data ?? []).map((row) => normalizeListing(row as unknown as Record<string, unknown>));
}

export async function fetchUserListings(userId: string): Promise<Listing[]> {
  if (!isSupabaseConfigured) return [];
  const { data, error } = await supabase
    .from('listings')
    .select(LISTING_SELECT)
    .eq('user_id', userId)
    .order('created_at', { ascending: false });

  if (error) throw error;
  return (data ?? []).map((row) => normalizeListing(row as unknown as Record<string, unknown>));
}

export async function recordListingView(listingId: string): Promise<void> {
  if (!isSupabaseConfigured) return;
  const sessionHash = getOrCreateSessionHash();
  await supabase.rpc('record_listing_view', {
    p_listing_id: listingId,
    p_session_hash: sessionHash,
  });
}

export interface UpsertListingPayload {
  store_id?: string | null;
  category_id: string;
  subcategory_id: string | null;
  region_id: string;
  section_type: Listing['section_type'];
  listing_type: Listing['listing_type'];
  title: string;
  description: string;
  price: number;
  currency: Listing['currency'];
  is_negotiable: boolean;
  condition: Listing['condition'];
  contact_phone: string;
  contact_whatsapp: string | null;
  address_text: string | null;
  latitude: number | null;
  longitude: number | null;
}

export type UpsertPropertyPayload = Omit<PropertyDetails, 'listing_id' | 'created_at' | 'updated_at'>;

export async function uploadListingImages(
  userId: string,
  listingId: string,
  files: File[],
  primaryFileIndex: number,
  startingSortOrder = 0,
  onProgress?: (percent: number) => void
): Promise<ListingImage[]> {
  const inserted: ListingImage[] = [];
  const total = files.length;

  for (let i = 0; i < total; i++) {
    const file = files[i];
    const ext = file.name.split('.').pop()?.toLowerCase() || 'jpg';
    const fileName = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;
    const storagePath = `${userId}/${listingId}/${fileName}`;

    const { error: uploadError } = await supabase.storage
      .from(LISTING_IMAGES_BUCKET)
      .upload(storagePath, file, {
        cacheControl: '3600',
        upsert: false,
      });

    if (uploadError) throw uploadError;

    const { data: urlData } = supabase.storage
      .from(LISTING_IMAGES_BUCKET)
      .getPublicUrl(storagePath);

    const { data: imgRow, error: dbErr } = await supabase
      .from('listing_images')
      .insert({
        listing_id: listingId,
        image_url: urlData.publicUrl,
        storage_path: storagePath,
        is_primary: i === primaryFileIndex,
        sort_order: startingSortOrder + i,
      })
      .select('*')
      .single();

    if (dbErr) throw dbErr;
    inserted.push(imgRow as ListingImage);

    if (onProgress) {
      onProgress(Math.round(((i + 1) / total) * 100));
    }
  }

  return inserted;
}

export async function createListingWithMedia(params: {
  userId: string;
  listing: UpsertListingPayload;
  propertyDetails: UpsertPropertyPayload | null;
  imageFiles: File[];
  primaryIndex: number;
  onUploadProgress?: (percent: number) => void;
}): Promise<Listing> {
  if (!isSupabaseConfigured) {
    throw new Error('قاعدة بيانات Supabase غير مهيأة بعد.');
  }

  const { data: created, error } = await supabase
    .from('listings')
    .insert({
      ...params.listing,
      user_id: params.userId,
      status: 'pending',
    })
    .select('*')
    .single();

  if (error) throw error;
  const listingId = created.id as string;

  if (params.propertyDetails) {
    const { error: propErr } = await supabase.from('property_details').insert({
      listing_id: listingId,
      ...params.propertyDetails,
    });
    if (propErr) throw propErr;
  }

  if (params.imageFiles.length > 0) {
    await uploadListingImages(
      params.userId,
      listingId,
      params.imageFiles,
      params.primaryIndex,
      0,
      params.onUploadProgress
    );
  }

  const full = await fetchListingById(listingId);
  if (!full) throw new Error('تعذر جلب الإعلان بعد إنشائه');
  return full;
}

export async function updateListingWithMedia(params: {
  listingId: string;
  userId: string;
  listing: UpsertListingPayload;
  propertyDetails: UpsertPropertyPayload | null;
  removedImageIds: string[];
  removedStoragePaths: string[];
  existingImages: ListingImage[];
  newImageFiles: File[];
  primaryKey: { type: 'existing'; id: string } | { type: 'new'; index: number };
  onUploadProgress?: (percent: number) => void;
}): Promise<Listing> {
  if (!isSupabaseConfigured) {
    throw new Error('قاعدة بيانات Supabase غير مهيأة بعد.');
  }

  const { error: updateErr } = await supabase
    .from('listings')
    .update({
      ...params.listing,
      status: 'pending',
    })
    .eq('id', params.listingId);

  if (updateErr) throw updateErr;

  if (params.propertyDetails) {
    const { error: propErr } = await supabase
      .from('property_details')
      .upsert({
        listing_id: params.listingId,
        ...params.propertyDetails,
      });
    if (propErr) throw propErr;
  } else {
    await supabase
      .from('property_details')
      .delete()
      .eq('listing_id', params.listingId);
  }

  if (params.removedImageIds.length > 0) {
    await supabase
      .from('listing_images')
      .delete()
      .in('id', params.removedImageIds);
  }

  if (params.removedStoragePaths.length > 0) {
    await supabase.storage
      .from(LISTING_IMAGES_BUCKET)
      .remove(params.removedStoragePaths);
  }

  // Update primary flags on remaining existing images
  for (const img of params.existingImages) {
    const shouldBePrimary =
      params.primaryKey.type === 'existing' && params.primaryKey.id === img.id;
    if (img.is_primary !== shouldBePrimary) {
      await supabase
        .from('listing_images')
        .update({ is_primary: shouldBePrimary })
        .eq('id', img.id);
    }
  }

  if (params.newImageFiles.length > 0) {
    await uploadListingImages(
      params.userId,
      params.listingId,
      params.newImageFiles,
      params.primaryKey.type === 'new' ? params.primaryKey.index : -1,
      params.existingImages.length,
      params.onUploadProgress
    );
  }

  const full = await fetchListingById(params.listingId);
  if (!full) throw new Error('تعذر جلب الإعلان بعد تحديثه');
  return full;
}

export async function updateListingStatusByOwner(
  listingId: string,
  status: 'sold' | 'archived'
): Promise<void> {
  const { error } = await supabase
    .from('listings')
    .update({ status })
    .eq('id', listingId);
  if (error) throw error;
}

export async function deleteListingWithMedia(listing: Listing): Promise<void> {
  const paths = (listing.images ?? [])
    .map((img) => img.storage_path)
    .filter((p): p is string => Boolean(p));

  if (paths.length > 0) {
    await supabase.storage.from(LISTING_IMAGES_BUCKET).remove(paths);
  }

  const { error } = await supabase
    .from('listings')
    .delete()
    .eq('id', listing.id);
  if (error) throw error;
}
