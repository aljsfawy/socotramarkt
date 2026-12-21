import { isSupabaseConfigured, supabase } from '../lib/supabase';
import { SECTIONS_META } from '../lib/constants';
import type { SectionType } from '../types/database';

const VISITOR_STORAGE_KEY = 'socotra_market_visitor_uid';

export type VisitorEventType =
  | 'section_visit'
  | 'search'
  | 'listing_view'
  | 'store_view'
  | 'whatsapp_click'
  | 'phone_click'
  | 'favorite_add';

export function getPersistentVisitorHash(): string {
  try {
    let hash = localStorage.getItem(VISITOR_STORAGE_KEY);
    if (!hash) {
      hash = `v_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`;
      localStorage.setItem(VISITOR_STORAGE_KEY, hash);
    }
    return hash;
  } catch {
    return `v_${Date.now().toString(36)}`;
  }
}

export function detectDeviceType(): 'mobile' | 'tablet' | 'desktop' {
  if (typeof window === 'undefined') return 'desktop';
  const w = window.innerWidth;
  if (w < 640) return 'mobile';
  if (w < 1024) return 'tablet';
  return 'desktop';
}

export function inferSectionFromPath(pathname: string): string | null {
  if (pathname.startsWith('/section/')) {
    const seg = pathname.replace('/section/', '').split('/')[0];
    if (seg && seg in SECTIONS_META) return seg;
  }
  if (pathname.startsWith('/stores') || pathname.startsWith('/store/')) return 'stores';
  if (pathname.startsWith('/map')) return 'map';
  if (pathname.startsWith('/search')) return 'search';
  if (pathname === '/') return 'home';
  return null;
}

const VISIT_THROTTLE_MS = 5 * 60 * 1000; // 5-minute per-path deduplication window
const VISIT_THROTTLE_PREFIX = 'socotra_visit_ts:';

function shouldRecordPageVisit(pathname: string): boolean {
  try {
    const key = `${VISIT_THROTTLE_PREFIX}${pathname}`;
    const lastTs = Number(window.sessionStorage.getItem(key) || '0');
    const now = Date.now();
    if (lastTs > 0 && now - lastTs < VISIT_THROTTLE_MS) {
      return false;
    }
    window.sessionStorage.setItem(key, String(now));
    return true;
  } catch {
    return true;
  }
}

export async function trackPageVisit(pathname: string): Promise<void> {
  if (!isSupabaseConfigured) return;
  if (pathname.startsWith('/admin')) return;
  if (!shouldRecordPageVisit(pathname)) return;
  try {
    const visitorHash = getPersistentVisitorHash();
    const section = inferSectionFromPath(pathname);
    const device = detectDeviceType();
    const referrer =
      typeof document !== 'undefined' && document.referrer
        ? document.referrer.slice(0, 180)
        : null;

    await supabase.rpc('record_site_visit', {
      p_visitor_hash: visitorHash,
      p_page_path: pathname,
      p_section_type: section,
      p_device_type: device,
      p_referrer: referrer,
    });

    if (
      section &&
      (section in SECTIONS_META || section === 'stores' || section === 'map')
    ) {
      await supabase.rpc('record_visitor_event', {
        p_visitor_hash: visitorHash,
        p_event_type: 'section_visit',
        p_section_type: section,
      });
    }
  } catch {
    // Non-blocking analytics
  }
}

export async function trackVisitorEvent(params: {
  eventType: VisitorEventType;
  sectionType?: string | null;
  targetId?: string | null;
  targetLabel?: string | null;
  searchQuery?: string | null;
}): Promise<void> {
  if (!isSupabaseConfigured) return;
  try {
    await supabase.rpc('record_visitor_event', {
      p_visitor_hash: getPersistentVisitorHash(),
      p_event_type: params.eventType,
      p_section_type: params.sectionType ?? null,
      p_target_id: params.targetId ?? null,
      p_target_label: params.targetLabel ?? null,
      p_search_query: params.searchQuery ?? null,
    });
  } catch {
    // Non-blocking analytics
  }
}

export interface AdminVisitorAnalytics {
  uniqueVisitorsToday: number;
  uniqueVisitors7d: number;
  uniqueVisitors30d: number;
  uniqueVisitorsTotal: number;
  totalPageVisits: number;
  deviceBreakdown: { device: 'mobile' | 'tablet' | 'desktop'; label: string; count: number }[];
  dailyVisitors: { date: string; visitors: number; visits: number }[];
  topSections: { key: string; label: string; count: number }[];
  topSearches: { query: string; count: number }[];
  topAttractingItems: {
    id: string;
    title: string;
    type: 'listing' | 'store';
    score: number;
    views: number;
    contacts: number;
  }[];
  engagementSummary: {
    whatsappClicks: number;
    phoneClicks: number;
    favoriteAdds: number;
    searches: number;
  };
}

const SECTION_AR_LABELS: Record<string, string> = {
  home: 'الصفحة الرئيسية',
  stores: 'المتاجر والمكاتب',
  map: 'خريطة سقطرى المباشرة',
  search: 'البحث المتقدم',
  ...Object.fromEntries(
    (Object.keys(SECTIONS_META) as SectionType[]).map((k) => [
      k,
      SECTIONS_META[k].titleAr,
    ])
  ),
};

export async function fetchAdminVisitorAnalytics(): Promise<AdminVisitorAnalytics> {
  const empty: AdminVisitorAnalytics = {
    uniqueVisitorsToday: 0,
    uniqueVisitors7d: 0,
    uniqueVisitors30d: 0,
    uniqueVisitorsTotal: 0,
    totalPageVisits: 0,
    deviceBreakdown: [
      { device: 'mobile', label: 'الهواتف', count: 0 },
      { device: 'tablet', label: 'الأجهزة اللوحية', count: 0 },
      { device: 'desktop', label: 'الكمبيوتر', count: 0 },
    ],
    dailyVisitors: [],
    topSections: [],
    topSearches: [],
    topAttractingItems: [],
    engagementSummary: {
      whatsappClicks: 0,
      phoneClicks: 0,
      favoriteAdds: 0,
      searches: 0,
    },
  };

  if (!isSupabaseConfigured) return empty;

  const [visitsRes, eventsRes, topListingsRes, topStoresRes] = await Promise.all([
    supabase
      .from('site_visits')
      .select('visitor_hash, section_type, device_type, created_at')
      .order('created_at', { ascending: false })
      .limit(5000),
    supabase
      .from('visitor_events')
      .select('event_type, section_type, target_id, target_label, search_query, created_at')
      .order('created_at', { ascending: false })
      .limit(5000),
    supabase
      .from('listings')
      .select('id, title, views_count, section_type')
      .eq('status', 'approved')
      .order('views_count', { ascending: false })
      .limit(8),
    supabase
      .from('stores')
      .select('id, name, views_count')
      .eq('status', 'approved')
      .order('views_count', { ascending: false })
      .limit(5),
  ]);

  const visits = visitsRes.data ?? [];
  const events = eventsRes.data ?? [];

  const now = Date.now();
  const startOfToday = new Date();
  startOfToday.setHours(0, 0, 0, 0);
  const todayMs = startOfToday.getTime();
  const d7Ms = now - 7 * 86400000;
  const d30Ms = now - 30 * 86400000;

  const setToday = new Set<string>();
  const set7d = new Set<string>();
  const set30d = new Set<string>();
  const setAll = new Set<string>();

  const deviceCounts: Record<'mobile' | 'tablet' | 'desktop', number> = {
    mobile: 0,
    tablet: 0,
    desktop: 0,
  };

  const sectionCounts = new Map<string, number>();

  const dailyBuckets = new Map<string, { visitors: Set<string>; visits: number }>();
  for (let i = 13; i >= 0; i--) {
    const d = new Date();
    d.setDate(d.getDate() - i);
    dailyBuckets.set(d.toISOString().slice(0, 10), {
      visitors: new Set(),
      visits: 0,
    });
  }

  for (const v of visits) {
    const vh = String(v.visitor_hash);
    const ts = new Date(v.created_at).getTime();
    setAll.add(vh);
    if (ts >= todayMs) setToday.add(vh);
    if (ts >= d7Ms) set7d.add(vh);
    if (ts >= d30Ms) set30d.add(vh);

    const dev = (v.device_type as 'mobile' | 'tablet' | 'desktop') || 'desktop';
    if (dev in deviceCounts) deviceCounts[dev]++;

    if (v.section_type && v.section_type !== 'home') {
      sectionCounts.set(
        v.section_type,
        (sectionCounts.get(v.section_type) ?? 0) + 1
      );
    }

    const dayKey = String(v.created_at).slice(0, 10);
    const bucket = dailyBuckets.get(dayKey);
    if (bucket) {
      bucket.visits++;
      bucket.visitors.add(vh);
    }
  }

  const searchMap = new Map<string, number>();
  const itemContactsMap = new Map<string, number>();
  let whatsappClicks = 0;
  let phoneClicks = 0;
  let favoriteAdds = 0;
  let searches = 0;

  for (const ev of events) {
    if (ev.event_type === 'whatsapp_click') {
      whatsappClicks++;
      if (ev.target_id) {
        itemContactsMap.set(
          ev.target_id,
          (itemContactsMap.get(ev.target_id) ?? 0) + 1
        );
      }
    } else if (ev.event_type === 'phone_click') {
      phoneClicks++;
      if (ev.target_id) {
        itemContactsMap.set(
          ev.target_id,
          (itemContactsMap.get(ev.target_id) ?? 0) + 1
        );
      }
    } else if (ev.event_type === 'favorite_add') {
      favoriteAdds++;
    } else if (ev.event_type === 'search' && ev.search_query) {
      searches++;
      const normalized = String(ev.search_query).trim().toLowerCase();
      if (normalized.length >= 2) {
        searchMap.set(normalized, (searchMap.get(normalized) ?? 0) + 1);
      }
    } else if (ev.event_type === 'listing_view' && ev.section_type) {
      sectionCounts.set(
        ev.section_type,
        (sectionCounts.get(ev.section_type) ?? 0) + 1
      );
    }
  }

  const topSections = Array.from(sectionCounts.entries())
    .map(([key, count]) => ({
      key,
      label: SECTION_AR_LABELS[key] || key,
      count,
    }))
    .sort((a, b) => b.count - a.count)
    .slice(0, 6);

  const topSearches = Array.from(searchMap.entries())
    .map(([query, count]) => ({ query, count }))
    .sort((a, b) => b.count - a.count)
    .slice(0, 10);

  const attractingListings = (topListingsRes.data ?? []).map((l) => {
    const contacts = itemContactsMap.get(l.id) ?? 0;
    const views = Number(l.views_count || 0);
    return {
      id: l.id as string,
      title: l.title as string,
      type: 'listing' as const,
      views,
      contacts,
      score: views + contacts * 5,
    };
  });

  const attractingStores = (topStoresRes.data ?? []).map((s) => {
    const contacts = itemContactsMap.get(s.id) ?? 0;
    const views = Number(s.views_count || 0);
    return {
      id: s.id as string,
      title: s.name as string,
      type: 'store' as const,
      views,
      contacts,
      score: views + contacts * 5,
    };
  });

  const topAttractingItems = [...attractingListings, ...attractingStores]
    .sort((a, b) => b.score - a.score)
    .slice(0, 8);

  return {
    uniqueVisitorsToday: setToday.size,
    uniqueVisitors7d: set7d.size,
    uniqueVisitors30d: set30d.size,
    uniqueVisitorsTotal: setAll.size,
    totalPageVisits: visits.length,
    deviceBreakdown: [
      { device: 'mobile', label: 'الهواتف', count: deviceCounts.mobile },
      { device: 'tablet', label: 'الأجهزة اللوحية', count: deviceCounts.tablet },
      { device: 'desktop', label: 'الكمبيوتر', count: deviceCounts.desktop },
    ],
    dailyVisitors: Array.from(dailyBuckets.entries()).map(([date, b]) => ({
      date: date.slice(5),
      visitors: b.visitors.size,
      visits: b.visits,
    })),
    topSections,
    topSearches,
    topAttractingItems,
    engagementSummary: {
      whatsappClicks,
      phoneClicks,
      favoriteAdds,
      searches,
    },
  };
}
