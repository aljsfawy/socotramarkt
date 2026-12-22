import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  BadgeCheck,
  Building2,
  ExternalLink,
  KeyRound,
  Layers,
  Map,
  MapPin,
  PanelRightClose,
  PanelRightOpen,
  Satellite,
  Search,
  ShoppingBag,
  Store as StoreIcon,
} from 'lucide-react';
import { fetchApprovedListings } from '../services/listingsService';
import { fetchApprovedStores } from '../services/storesService';
import { fetchRegions } from '../services/metaService';
import { useSeo } from '../hooks/useSeo';
import type { Listing, Region, SectionType, Store } from '../types/database';
import { SECTIONS_META, STORE_KIND_LABELS } from '../lib/constants';
import { cn, formatPrice, getPrimaryImageUrl } from '../lib/utils';
import { SocotraMap, type MapFocusTarget } from '../components/listings/SocotraMap';
import { PageTransition } from '../components/motion/MotionPrimitives';
import { SkeletonBox } from '../components/ui/Skeleton';

type ExplorerFilter = 'all' | SectionType | 'stores';

export const SocotraMapExplorerPage: React.FC = () => {
  useSeo({
    title: 'خريطة جزيرة سقطرى المباشرة بالقمر الصناعي | سوق سقطرى',
    description:
      'استكشف جزيرة سقطرى بالتصوير الفضائي الحقيقي في الوقت الحقيقي: الأراضي، العقارات للبيع والإيجار، سوق المستعمل، والمتاجر والمكاتب العقارية في حديبو وقلنسية وجميع مناطق سقطرى.',
  });

  const [loading, setLoading] = useState(true);
  const [listings, setListings] = useState<Listing[]>([]);
  const [stores, setStores] = useState<Store[]>([]);
  const [regions, setRegions] = useState<Region[]>([]);

  const [filter, setFilter] = useState<ExplorerFilter>('all');
  const [regionId, setRegionId] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [selectedKey, setSelectedKey] = useState<string | null>(null);
  const [focusTarget, setFocusTarget] = useState<MapFocusTarget | null>(null);

  useEffect(() => {
    let active = true;
    setLoading(true);
    Promise.all([
      fetchApprovedListings({}, 150).catch(() => ({ data: [] as Listing[] })),
      fetchApprovedStores({}, 100).catch(() => [] as Store[]),
      fetchRegions().catch(() => [] as Region[]),
    ])
      .then(([listingsRes, storesRes, regsRes]) => {
        if (!active) return;
        setListings(listingsRes.data);
        setStores(storesRes);
        setRegions(regsRes);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  const filteredListings = useMemo(() => {
    if (filter === 'stores') return [];
    const q = searchQuery.trim().toLowerCase();
    return listings.filter((item) => {
      if (filter !== 'all' && item.section_type !== filter) return false;
      if (regionId && item.region_id !== regionId) return false;
      if (q) {
        const hay = `${item.title} ${item.description || ''} ${item.region?.name_ar || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return Boolean((item.latitude && item.longitude) || (item.region?.latitude && item.region?.longitude));
    });
  }, [listings, filter, regionId, searchQuery]);

  const filteredStores = useMemo(() => {
    if (filter !== 'all' && filter !== 'stores') return [];
    const q = searchQuery.trim().toLowerCase();
    return stores.filter((st) => {
      if (regionId && st.region_id !== regionId) return false;
      if (q) {
        const hay = `${st.name} ${st.description || ''} ${st.region?.name_ar || ''} ${st.address || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return Boolean((st.latitude && st.longitude) || (st.region?.latitude && st.region?.longitude));
    });
  }, [stores, filter, regionId, searchQuery]);

  const counts = useMemo(() => {
    const withCoords = (l: Listing) =>
      Boolean((l.latitude && l.longitude) || (l.region?.latitude && l.region?.longitude));
    const storesWithCoords = stores.filter((s) =>
      Boolean((s.latitude && s.longitude) || (s.region?.latitude && s.region?.longitude))
    );
    const allListings = listings.filter(withCoords);
    return {
      all: allListings.length + storesWithCoords.length,
      lands: allListings.filter((l) => l.section_type === 'lands').length,
      real_estate_sale: allListings.filter((l) => l.section_type === 'real_estate_sale').length,
      real_estate_rent: allListings.filter((l) => l.section_type === 'real_estate_rent').length,
      used: allListings.filter((l) => l.section_type === 'used').length,
      stores: storesWithCoords.length,
    };
  }, [listings, stores]);

  const totalVisible = filteredListings.length + filteredStores.length;

  const filterButtons: {
    id: ExplorerFilter;
    label: string;
    count: number;
    icon: React.FC<{ className?: string }>;
    dotColor?: string;
  }[] = [
    { id: 'all', label: 'الكل', count: counts.all, icon: Layers },
    { id: 'lands', label: 'الأراضي', count: counts.lands, icon: Map, dotColor: 'bg-[#D97706]' },
    {
      id: 'real_estate_sale',
      label: 'عقارات للبيع',
      count: counts.real_estate_sale,
      icon: Building2,
      dotColor: 'bg-[#059669]',
    },
    {
      id: 'real_estate_rent',
      label: 'للإيجار',
      count: counts.real_estate_rent,
      icon: KeyRound,
      dotColor: 'bg-[#0284C7]',
    },
    {
      id: 'used',
      label: 'المستعمل',
      count: counts.used,
      icon: ShoppingBag,
      dotColor: 'bg-[#123D32]',
    },
    {
      id: 'stores',
      label: 'المتاجر والمكاتب',
      count: counts.stores,
      icon: StoreIcon,
      dotColor: 'bg-[#7C3AED]',
    },
  ];

  const handleFocusListing = (item: Listing) => {
    const lat = item.latitude ?? item.region?.latitude;
    const lng = item.longitude ?? item.region?.longitude;
    if (!lat || !lng) return;
    const key = `listing:${item.id}`;
    setSelectedKey(key);
    setFocusTarget({ lat, lng, zoom: 16, markerKey: key });
  };

  const handleFocusStore = (st: Store) => {
    const lat = st.latitude ?? st.region?.latitude;
    const lng = st.longitude ?? st.region?.longitude;
    if (!lat || !lng) return;
    const key = `store:${st.id}`;
    setSelectedKey(key);
    setFocusTarget({ lat, lng, zoom: 16, markerKey: key });
  };

  return (
    <PageTransition className="flex flex-col pb-6">
      {/* Signature Compact Top Control Bar */}
      <div className="border-b border-[#DCECE0] bg-white">
        <div className="mx-auto max-w-[1600px] px-4 py-3.5 sm:px-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="socotra-pill-green flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl text-white">
                <Satellite className="h-5 w-5 text-[#FFE066]" />
              </div>
              <div>
                <h1 className="text-lg font-black text-[#0D5229] sm:text-xl">
                  خريطة جزيرة سقطرى الشاملة بالقمر الصناعي المباشر
                </h1>
                <p className="text-xs text-[#616E6A]">
                  تصفّح جميع الأراضي، العقارات، المستعمل، والمتاجر والمكاتب العقارية مباشرةً فوق التصوير الفضائي الحقيقي.
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="relative">
                <Search className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#616E6A]" />
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="ابحث على الخريطة..."
                  className="input-field w-48 py-2 pr-9 text-xs sm:w-60"
                />
              </div>

              <select
                aria-label="تصفية حسب المنطقة"
                value={regionId}
                onChange={(e) => setRegionId(e.target.value)}
                className="input-field w-40 py-2 text-xs"
              >
                <option value="">كل مناطق سقطرى</option>
                {regions.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.name_ar}
                  </option>
                ))}
              </select>

              <button
                type="button"
                onClick={() => setSidebarOpen((v) => !v)}
                className="hidden items-center gap-1.5 rounded-xl border border-[#DCE4DF] bg-[#F6F7F5] px-3 py-2 text-xs font-bold text-[#123D32] transition hover:bg-[#E9F5F0] lg:inline-flex"
              >
                {sidebarOpen ? (
                  <>
                    <PanelRightClose className="h-4 w-4" />
                    توسيع الخريطة
                  </>
                ) : (
                  <>
                    <PanelRightOpen className="h-4 w-4" />
                    إظهار القائمة ({totalVisible})
                  </>
                )}
              </button>
            </div>
          </div>

          {/* Filter Pills (Swipeable single row on mobile, wrap on desktop) */}
          <div className="no-scrollbar mt-3 flex flex-nowrap items-center gap-1.5 overflow-x-auto pb-0.5 sm:flex-wrap sm:overflow-visible">
            {filterButtons.map((btn) => {
              const Icon = btn.icon;
              const active = filter === btn.id;
              return (
                <button
                  key={btn.id}
                  type="button"
                  onClick={() => setFilter(btn.id)}
                  className={cn(
                    'inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-xl px-3 py-1.5 text-xs font-extrabold transition',
                    active
                      ? 'bg-[#123D32] text-white shadow-sm'
                      : 'border border-[#DCE4DF] bg-[#F6F7F5] text-[#252B29] hover:border-[#208568]/50 hover:bg-white'
                  )}
                >
                  {btn.dotColor ? (
                    <span
                      className={cn(
                        'h-2.5 w-2.5 rounded-full ring-2',
                        btn.dotColor,
                        active ? 'ring-white/70' : 'ring-white'
                      )}
                    />
                  ) : (
                    <Icon className="h-3.5 w-3.5" />
                  )}
                  <span>{btn.label}</span>
                  <span
                    className={cn(
                      'rounded-full px-1.5 py-0.5 font-latin text-[10px] font-black',
                      active
                        ? 'bg-white/20 text-[#E9A83A]'
                        : 'bg-white text-[#123D32]'
                    )}
                  >
                    {btn.count}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Main Split Map + Live Sidebar Explorer */}
      <div className="mx-auto w-full max-w-[1600px] px-3 pt-3 sm:px-6">
        <div className="flex flex-col gap-4 lg:flex-row">
          {/* Interactive Results Sidebar */}
          {sidebarOpen && (
            <aside className="order-2 flex w-full shrink-0 flex-col overflow-hidden rounded-2xl border border-[#DCE4DF] bg-white shadow-soft lg:order-1 lg:h-[calc(100vh-230px)] lg:min-h-[540px] lg:w-[360px]">
              <div className="flex items-center justify-between border-b border-[#EDF2EE] bg-[#F6F7F5] px-4 py-3">
                <span className="text-xs font-extrabold text-[#123D32]">
                  العناصر الظاهرة على الخريطة ({totalVisible})
                </span>
                <span className="text-[11px] font-semibold text-[#616E6A]">
                  انقر للانتقال للموقع
                </span>
              </div>

              <div className="flex-1 divide-y divide-[#EDF2EE] overflow-y-auto p-2 max-h-[420px] lg:max-h-none">
                {loading ? (
                  <div className="space-y-3 p-2">
                    {[1, 2, 3, 4, 5].map((i) => (
                      <SkeletonBox key={i} className="h-20 w-full rounded-xl" />
                    ))}
                  </div>
                ) : totalVisible === 0 ? (
                  <div className="p-8 text-center">
                    <MapPin className="mx-auto mb-2 h-8 w-8 text-[#9AA8A3]" />
                    <p className="text-sm font-extrabold text-[#123D32]">
                      لا توجد نتائج مطابقة على الخريطة
                    </p>
                    <p className="mt-1 text-xs text-[#616E6A]">
                      جرّب تغيير الفلتر أو اختيار «كل مناطق سقطرى».
                    </p>
                  </div>
                ) : (
                  <>
                    {/* Stores */}
                    {filteredStores.map((st) => {
                      const key = `store:${st.id}`;
                      const isSelected = selectedKey === key;
                      return (
                        <div
                          key={key}
                          onClick={() => handleFocusStore(st)}
                          className={cn(
                            'cursor-pointer rounded-xl p-2.5 transition',
                            isSelected
                              ? 'bg-[#F3EEFF] ring-2 ring-[#7C3AED]/40'
                              : 'hover:bg-[#F6F7F5]'
                          )}
                        >
                          <div className="flex items-center gap-3">
                            <div className="h-14 w-14 shrink-0 overflow-hidden rounded-xl bg-[#123D32] text-white flex items-center justify-center font-black">
                              {st.logo_url || st.cover_url ? (
                                <img
                                  src={st.logo_url || st.cover_url || ''}
                                  alt={st.name}
                                  className="h-full w-full object-cover"
                                  loading="lazy"
                                />
                              ) : (
                                st.name[0]
                              )}
                            </div>
                            <div className="min-w-0 flex-1">
                              <div className="flex items-center gap-1">
                                <span className="rounded-full bg-[#7C3AED] px-2 py-0.5 text-[10px] font-extrabold text-white">
                                  {STORE_KIND_LABELS[st.store_kind]}
                                </span>
                                {st.is_verified && (
                                  <BadgeCheck className="h-3.5 w-3.5 text-[#208568]" />
                                )}
                              </div>
                              <p className="mt-1 truncate text-xs font-extrabold text-[#123D32]">
                                {st.name}
                              </p>
                              <div className="mt-0.5 flex items-center justify-between gap-2 text-[11px] text-[#616E6A]">
                                <span className="truncate">
                                  {st.region?.name_ar || 'سقطرى'}
                                </span>
                                <Link
                                  to={`/store/${st.slug}`}
                                  onClick={(e) => e.stopPropagation()}
                                  className="inline-flex shrink-0 items-center gap-0.5 font-bold text-[#7C3AED] hover:underline"
                                >
                                  زيارة
                                  <ExternalLink className="h-3 w-3" />
                                </Link>
                              </div>
                            </div>
                          </div>
                        </div>
                      );
                    })}

                    {/* Listings */}
                    {filteredListings.map((item) => {
                      const key = `listing:${item.id}`;
                      const isSelected = selectedKey === key;
                      const thumb = getPrimaryImageUrl(item.images);
                      const secMeta = SECTIONS_META[item.section_type];

                      return (
                        <div
                          key={key}
                          onClick={() => handleFocusListing(item)}
                          className={cn(
                            'cursor-pointer rounded-xl p-2.5 transition',
                            isSelected
                              ? 'bg-[#E9F5F0] ring-2 ring-[#208568]/40'
                              : 'hover:bg-[#F6F7F5]'
                          )}
                        >
                          <div className="flex items-center gap-3">
                            <div className="h-14 w-16 shrink-0 overflow-hidden rounded-xl bg-[#EAF0EC]">
                              {thumb ? (
                                <img
                                  src={thumb}
                                  alt={item.title}
                                  className="h-full w-full object-cover"
                                  loading="lazy"
                                />
                              ) : (
                                <div className="flex h-full w-full items-center justify-center text-[#9AA8A3]">
                                  <MapPin className="h-5 w-5" />
                                </div>
                              )}
                            </div>
                            <div className="min-w-0 flex-1">
                              <div className="flex items-center justify-between gap-1">
                                <span
                                  className={cn(
                                    'rounded-full px-2 py-0.5 text-[10px] font-extrabold',
                                    secMeta.badgeBg,
                                    secMeta.badgeText
                                  )}
                                >
                                  {secMeta.titleAr}
                                </span>
                                <span className="truncate text-[10px] font-semibold text-[#616E6A]">
                                  {item.region?.name_ar || 'سقطرى'}
                                </span>
                              </div>
                              <p className="mt-1 truncate text-xs font-extrabold text-[#123D32]">
                                {item.title}
                              </p>
                              <div className="mt-0.5 flex items-center justify-between gap-2">
                                <span className="font-latin text-xs font-black text-[#208568]">
                                  {formatPrice(item.price, item.currency)}
                                </span>
                                <Link
                                  to={`/listings/${item.id}`}
                                  onClick={(e) => e.stopPropagation()}
                                  className="inline-flex shrink-0 items-center gap-0.5 text-[11px] font-bold text-[#123D32] hover:text-[#208568] hover:underline"
                                >
                                  التفاصيل
                                  <ExternalLink className="h-3 w-3" />
                                </Link>
                              </div>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </>
                )}
              </div>
            </aside>
          )}

          {/* Expansive Live Satellite Map */}
          <div className="order-1 min-w-0 flex-1 lg:order-2">
            <SocotraMap
              listings={filteredListings}
              stores={filteredStores}
              focusTarget={focusTarget}
              showLegend
              heightClass="h-[460px] sm:h-[540px] lg:h-[calc(100vh-230px)] lg:min-h-[540px]"
            />
          </div>
        </div>
      </div>
    </PageTransition>
  );
};
