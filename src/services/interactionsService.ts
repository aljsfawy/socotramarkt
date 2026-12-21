import { isSupabaseConfigured, supabase } from '../lib/supabase';
import type {
  Favorite,
  FeaturedRequest,
  Inquiry,
  Listing,
  ReportReason,
} from '../types/database';

export async function fetchUserFavoriteIds(userId: string): Promise<string[]> {
  if (!isSupabaseConfigured) return [];
  const { data, error } = await supabase
    .from('favorites')
    .select('listing_id')
    .eq('user_id', userId);
  if (error) throw error;
  return (data ?? []).map((r) => r.listing_id as string);
}

export async function fetchUserFavorites(userId: string): Promise<Favorite[]> {
  if (!isSupabaseConfigured) return [];
  const { data, error } = await supabase
    .from('favorites')
    .select(
      `
      *,
      listing:listings(
        *,
        category:categories!listings_category_id_fkey(*),
        region:regions(*),
        images:listing_images(*),
        property_details(*)
      )
    `
    )
    .eq('user_id', userId)
    .order('created_at', { ascending: false });

  if (error) throw error;
  return (data ?? []).map((row) => {
    const rawListing = row.listing as Record<string, unknown> | null;
    if (rawListing && Array.isArray(rawListing.property_details)) {
      rawListing.property_details = rawListing.property_details[0] ?? null;
    }
    return row as unknown as Favorite;
  });
}

export async function toggleFavoriteInDb(
  userId: string,
  listingId: string,
  currentlyFavorite: boolean
): Promise<boolean> {
  if (currentlyFavorite) {
    const { error } = await supabase
      .from('favorites')
      .delete()
      .eq('user_id', userId)
      .eq('listing_id', listingId);
    if (error) throw error;
    return false;
  }

  const { error } = await supabase
    .from('favorites')
    .insert({ user_id: userId, listing_id: listingId });
  if (error) throw error;
  return true;
}

export async function sendInquiry(params: {
  listing_id: string;
  sender_id: string;
  receiver_id: string;
  sender_name: string;
  sender_phone?: string;
  message: string;
}): Promise<Inquiry> {
  const { data, error } = await supabase
    .from('inquiries')
    .insert({
      listing_id: params.listing_id,
      sender_id: params.sender_id,
      receiver_id: params.receiver_id,
      sender_name: params.sender_name,
      sender_phone: params.sender_phone || null,
      message: params.message,
    })
    .select('*')
    .single();

  if (error) throw error;
  return data as Inquiry;
}

export async function fetchUserInquiries(userId: string): Promise<{
  received: Inquiry[];
  sent: Inquiry[];
}> {
  if (!isSupabaseConfigured) return { received: [], sent: [] };

  const select = `
    *,
    listing:listings(id, title, price, currency),
    sender:profiles!inquiries_sender_id_fkey(id, full_name, phone),
    receiver:profiles!inquiries_receiver_id_fkey(id, full_name, phone)
  `;

  const [recRes, sentRes] = await Promise.all([
    supabase
      .from('inquiries')
      .select(select)
      .eq('receiver_id', userId)
      .order('created_at', { ascending: false }),
    supabase
      .from('inquiries')
      .select(select)
      .eq('sender_id', userId)
      .order('created_at', { ascending: false }),
  ]);

  if (recRes.error) throw recRes.error;
  if (sentRes.error) throw sentRes.error;

  return {
    received: (recRes.data ?? []) as Inquiry[],
    sent: (sentRes.data ?? []) as Inquiry[],
  };
}

export async function replyToInquiry(
  inquiryId: string,
  replyText: string
): Promise<void> {
  const { error } = await supabase
    .from('inquiries')
    .update({
      reply_text: replyText,
      replied_at: new Date().toISOString(),
      is_read: true,
    })
    .eq('id', inquiryId);
  if (error) throw error;
}

export async function markInquiryRead(inquiryId: string): Promise<void> {
  const { error } = await supabase
    .from('inquiries')
    .update({ is_read: true })
    .eq('id', inquiryId);
  if (error) throw error;
}

export async function submitListingReport(params: {
  listing_id: string;
  reporter_id: string;
  reason: ReportReason;
  details: string;
}): Promise<void> {
  const { error } = await supabase.from('reports').insert({
    listing_id: params.listing_id,
    reporter_id: params.reporter_id,
    reason: params.reason,
    details: params.details || null,
  });
  if (error) throw error;
}

export async function createFeaturedRequest(params: {
  listing_id: string;
  user_id: string;
  duration_days: number;
  notes?: string;
}): Promise<FeaturedRequest> {
  const { data, error } = await supabase
    .from('featured_requests')
    .insert({
      listing_id: params.listing_id,
      user_id: params.user_id,
      duration_days: params.duration_days,
      notes: params.notes || null,
    })
    .select('*')
    .single();

  if (error) throw error;
  return data as FeaturedRequest;
}

export async function fetchUserViewTimeline(
  userListings: Listing[]
): Promise<{ date: string; views: number }[]> {
  if (!isSupabaseConfigured || userListings.length === 0) return [];
  const listingIds = userListings.map((l) => l.id);
  const since = new Date();
  since.setDate(since.getDate() - 13);

  const { data, error } = await supabase
    .from('listing_views')
    .select('created_at')
    .in('listing_id', listingIds)
    .gte('created_at', since.toISOString());

  if (error) return [];

  const countsByDay = new Map<string, number>();
  for (let i = 13; i >= 0; i--) {
    const d = new Date();
    d.setDate(d.getDate() - i);
    const key = d.toISOString().slice(0, 10);
    countsByDay.set(key, 0);
  }

  for (const row of data ?? []) {
    const key = String(row.created_at).slice(0, 10);
    if (countsByDay.has(key)) {
      countsByDay.set(key, (countsByDay.get(key) ?? 0) + 1);
    }
  }

  return Array.from(countsByDay.entries()).map(([date, views]) => ({
    date: date.slice(5),
    views,
  }));
}
