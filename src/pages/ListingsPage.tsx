import React, { useEffect, useMemo, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import {
  LayoutGrid,
  LocateFixed,
  Map as MapIcon,
  PlusCircle,
  SearchX,
  SlidersHorizontal,
} from 'lucide-react';
import { fetchApprovedListings } from '../services/listingsService';
import { fetchCategories, fetchRegions } from '../services/metaService';
import { trackVisitorEvent } from '../services/analyticsService';
import { useSeo } from '../hooks/useSeo';
import { useToast } from '../contexts/ToastContext';
import {
  formatDistanceAr,
  haversineKm,
  requestUserLocation,
  type GeoPoint,
} from '../lib/geo';
import type {
  Category,
  Listing,
  ListingFilters,
  Region,
  SectionType,
} from '../types/database';
import { SECTIONS_META } from '../lib/constants';
import { SECTION_VISUALS, SOCOTRA_SECTIONS_BANNER } from '../lib/sectionVisuals';
import { isPropertySection } from '../lib/utils';
import { FilterSidebar } from '../components/listings/FilterSidebar';
import { ListingCard } from '../components/listings/ListingCard';
import { PropertyCard } from '../components/listings/PropertyCard';
import { SocotraMap } from '../components/listings/SocotraMap';
import { ListingGridSkeleton } from '../components/ui/Skeleton';
import { EmptyState } from '../components/ui/EmptyState';
import { Button } from '../components/ui/Button';
import {
  PageTransition,
  StaggerCard,
  StaggerGrid,
} from '../components/motion/MotionPrimitives';

const PAGE_SIZE = 12;

export const ListingsPage: React.FC = () => {
  const { sectionType } = useParams<{ sectionType?: SectionType }>();
  const [searchParams, setSearchParams] = useSearchParams();

  const lockedSection: SectionType | undefined =
    sectionType && sectionType in SECTIONS_META ? sectionType : undefined;

  const [filters, setFilters] = useState<ListingFilters>(() => ({
    query: searchParams.get('q') ?? '',
    section_type:
      lockedSection || (searchParams.get('section') as SectionType) || '',
    region_id: searchParams.get('region') ?? '',
    subcategory_id:
      searchParams.get('subcategory') ?? searchParams.get('sub') ?? '',
    featured_only: searchParams.get('featured') === '1',
    sort: 'newest',
  }));

  const [categories, setCategories] = useState<Category[]>([]);
  const [regions, setRegions] = useState<Region[]>([]);
  const [listings, setListings] = useState<Listing[]>([]);
  const [totalCount, setTotalCount] = useState(0);
  const [page, setPage] = useState(0);
  const [loading, setLoading] = useState(true);
  const [mobileFilterOpen, setMobileFilterOpen] = useState(false);
  const [viewMode, setViewMode] = useState<'grid' | 'map'>('grid');
  const [userLoc, setUserLoc] = useState<GeoPoint | null>(null);
  const [locating, setLocating] = useState(false);
  const toast = useToast();

  // Sync locked section & URL query params when navigating between sections or subcategories
  useEffect(() => {
    setFilters((prev) => ({
      ...prev,
      section_type:
        lockedSection || (searchParams.get('section') as SectionType) || '',
      query: searchParams.get('q') ?? (lockedSection ? '' : prev.query),
      region_id: searchParams.get('region') ?? prev.region_id,
      subcategory_id:
        searchParams.get('subcategory') ?? searchParams.get('sub') ?? '',
      property_type: '',
      featured_only: searchParams.get('featured') === '1',
    }));
    setPage(0);
    setViewMode('grid');
  }, [lockedSection, searchParams]);

  useEffect(() => {
    Promise.all([fetchCategories(), fetchRegions()])
      .then(([cats, regs]) => {
        setCategories(cats);
        setRegions(regs);
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    let active = true;
    const timer = window.setTimeout(async () => {
      setLoading(true);
      try {
        const res = await fetchApprovedListings(
          { ...filters, section_type: lockedSection || filters.section_type },
          PAGE_SIZE,
          page * PAGE_SIZE
        );
        if (!active) return;
        setListings(res.data);
        setTotalCount(res.count);
        if (filters.query && filters.query.trim().length >= 2) {
          trackVisitorEvent({
            eventType: 'search',
            searchQuery: filters.query.trim(),
            sectionType: lockedSection || filters.section_type || null,
          });
        }
      } catch {
        if (active) {
          setListings([]);
          setTotalCount(0);
        }
      } finally {
        if (active) setLoading(false);
      }
    }, 180);

    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [filters, lockedSection, page]);

  const activeSection = lockedSection || filters.section_type || '';
  const propertyView = isPropertySection(activeSection);
  const sectionMeta = lockedSection ? SECTIONS_META[lockedSection] : null;

  useSeo({
    title: sectionMeta
      ? `${sectionMeta.titleAr} في سقطرى اليمن`
      : 'البحث في سوق سقطرى – مستعمل، أراضي وعقارات سقطرى',
    description: sectionMeta
      ? `تصفح أحدث عروض ${sectionMeta.titleAr} في جزيرة سقطرى – اليمن (حديبو، قلنسية، دكسم، نوجد) مع الأسعار والموقع على الخريطة.`
      : 'ابحث في سوق سقطرى عن المنتجات المستعملة والأراضي والعقارات للبيع والإيجار في جميع مناطق جزيرة سقطرى – اليمن.',
  });

  const sectionSubcategories = useMemo(
    () =>
      categories.filter(
        (c) => c.parent_id !== null && activeSection && c.section_type === activeSection
      ),
    [categories, activeSection]
  );

  const handleFiltersChange = (next: ListingFilters) => {
    setFilters(next);
    setPage(0);
  };

  const handleReset = () => {
    setFilters({
      query: '',
      section_type: lockedSection || '',
      region_id: '',
      subcategory_id: '',
      min_price: '',
      max_price: '',
      currency: '',
      listing_type: '',
      condition: '',
      property_type: '',
      rent_period: '',
      furnishing_status: '',
      min_area: '',
      max_area: '',
      rooms: '',
      featured_only: false,
      sort: 'newest',
    });
    setPage(0);
    if (!lockedSection) setSearchParams({});
  };

  const handleToggleNearby = async () => {
    if (userLoc) {
      setUserLoc(null);
      return;
    }
    setLocating(true);
    try {
      const loc = await requestUserLocation();
      setUserLoc(loc);
      toast.success('تم تحديد موقعك وترتيب الإعلانات من الأقرب إليك!');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'تعذر تحديد موقعك');
    } finally {
      setLocating(false);
    }
  };

  const displayedListings = useMemo(() => {
    if (!userLoc) {
      return listings.map((item) => ({ item, distanceKm: null as number | null }));
    }
    return listings
      .map((item) => {
        const lat = item.latitude ?? item.region?.latitude ?? null;
        const lng = item.longitude ?? item.region?.longitude ?? null;
        const distanceKm =
          lat !== null && lng !== null ? haversineKm(userLoc, { lat, lng }) : null;
        return { item, distanceKm };
      })
      .sort((a, b) => {
        if (a.distanceKm === null && b.distanceKm === null) return 0;
        if (a.distanceKm === null) return 1;
        if (b.distanceKm === null) return -1;
        return a.distanceKm - b.distanceKm;
      });
  }, [listings, userLoc]);

  const totalPages = Math.ceil(totalCount / PAGE_SIZE);

  return (
    <PageTransition className="container-market py-8">
      {/* Signature Socotra Section Header Banner with Curved Artwork */}
      <div className="relative mb-7 overflow-hidden rounded-[28px] border border-[#DFECE2] bg-white shadow-[0_10px_30px_rgba(15,23,42,0.06)]">
        {/* Scenic Top Accent Bar */}
        <div
          className="relative h-24 w-full overflow-hidden sm:h-28"
          style={{
            backgroundColor: lockedSection
              ? SECTION_VISUALS[lockedSection].accentHex
              : '#127A37',
          }}
        >
          <img
            src={
              lockedSection
                ? SECTION_VISUALS[lockedSection].image
                : SOCOTRA_SECTIONS_BANNER
            }
            alt={sectionMeta ? sectionMeta.titleAr : 'سوق سقطرى'}
            className="h-full w-full object-cover opacity-85"
          />
          <div
            className="absolute inset-0"
            style={{
              background:
                'linear-gradient(120deg, rgba(11,93,40,0.78) 0%, rgba(19,121,54,0.55) 60%, rgba(11,93,40,0.28) 100%)',
            }}
          />
          <svg
            viewBox="0 0 1200 36"
            preserveAspectRatio="none"
            className="pointer-events-none absolute -bottom-[1px] left-0 h-5 w-full sm:h-7"
            aria-hidden="true"
          >
            <path d="M0,36 L0,18 Q600,-12 1200,18 L1200,36 Z" fill="#FFFFFF" />
          </svg>
        </div>

        <div className="relative -mt-6 px-5 pb-6 sm:px-8 sm:pb-7">
          <div className="flex flex-col justify-between gap-4 md:flex-row md:items-end">
            <div className="flex items-center gap-3.5">
              {lockedSection && (
                <div
                  className="hidden h-16 w-24 shrink-0 overflow-hidden rounded-[18px] p-[3px] shadow-md ring-2 ring-white sm:block"
                  style={{ backgroundColor: SECTION_VISUALS[lockedSection].accentHex }}
                >
                  <img
                    src={SECTION_VISUALS[lockedSection].image}
                    alt={sectionMeta?.titleAr ?? ''}
                    className="h-full w-full rounded-[15px] object-cover"
                  />
                </div>
              )}
              <div>
                <span className="socotra-pill-green inline-block rounded-full px-3 py-0.5 text-[11px] font-black text-white">
                  {sectionMeta ? sectionMeta.titleEn : 'Socotra Smart Search'}
                </span>
                <h1 className="mt-1.5 text-2xl font-black text-[#0D5229] sm:text-3xl">
                  {sectionMeta ? sectionMeta.titleAr : 'البحث المتقدم في سوق سقطرى'}
                </h1>
                <p className="mt-1 text-sm font-medium text-[#5A6B64]">
                  {sectionMeta
                    ? sectionMeta.shortDesc
                    : 'ابحث وصفّ الإعلانات المعتمدة حسب القسم، التصنيف، المنطقة، السعر، والمواصفات.'}
                </p>
              </div>
            </div>
            <Link
              to={
                lockedSection
                  ? `/listings/new?section=${lockedSection}`
                  : '/listings/new'
              }
              className="shrink-0"
            >
              <Button variant="primary" size="lg" icon={<PlusCircle className="h-4 w-4" />}>
                أضف إعلاناً في هذا القسم
              </Button>
            </Link>
          </div>

          {/* Subcategory Quick Pills */}
          {sectionSubcategories.length > 0 && (
            <div className="mt-5 flex flex-wrap items-center gap-2 border-t border-[#E8F2EB] pt-4">
              <button
                type="button"
                onClick={() => handleFiltersChange({ ...filters, subcategory_id: '' })}
                className={`rounded-full px-3.5 py-1.5 text-xs font-extrabold transition-all ${
                  !filters.subcategory_id
                    ? 'socotra-pill-green text-white'
                    : 'border border-[#DCECE0] bg-[#F7FAF7] text-[#162720] hover:border-[#6BC644] hover:bg-[#EEFAEF]'
                }`}
              >
                الكل
              </button>
              {sectionSubcategories.map((sub) => (
                <button
                  key={sub.id}
                  type="button"
                  onClick={() =>
                    handleFiltersChange({ ...filters, subcategory_id: sub.id })
                  }
                  className={`rounded-full px-3.5 py-1.5 text-xs font-extrabold transition-all ${
                    filters.subcategory_id === sub.id
                      ? 'socotra-pill-green text-white'
                      : 'border border-[#DCECE0] bg-[#F7FAF7] text-[#162720] hover:border-[#6BC644] hover:bg-[#EEFAEF]'
                  }`}
                >
                  {sub.name_ar}
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Main Content Layout: Filter Sidebar + Results */}
      <div className="flex flex-col gap-6 lg:flex-row">
        <FilterSidebar
          filters={filters}
          onChange={handleFiltersChange}
          onReset={handleReset}
          categories={categories}
          regions={regions}
          lockedSection={lockedSection}
          mobileOpen={mobileFilterOpen}
          onCloseMobile={() => setMobileFilterOpen(false)}
        />

        <div className="min-w-0 flex-1">
          {/* Toolbar */}
          <div className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#DCE4DF] bg-white px-4 py-3 shadow-soft">
            <div className="flex items-center gap-2.5">
              <Button
                variant="outline"
                size="sm"
                className="lg:hidden"
                onClick={() => setMobileFilterOpen(true)}
                icon={<SlidersHorizontal className="h-4 w-4" />}
              >
                الفلاتر
              </Button>
              <span className="text-sm font-bold text-[#123D32]">
                {loading ? 'جاري البحث...' : `${totalCount} إعلان معتمد`}
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleToggleNearby}
                disabled={locating}
                className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-extrabold transition ${
                  userLoc
                    ? 'border-[#123D32] bg-[#123D32] text-white'
                    : 'border-[#DCE4DF] bg-[#F6F7F5] text-[#123D32] hover:border-[#208568]'
                }`}
              >
                <LocateFixed className={`h-3.5 w-3.5 ${userLoc ? 'text-[#E9A83A]' : 'text-[#208568]'}`} />
                {locating ? 'جاري تحديد الموقع...' : userLoc ? 'الأقرب إليّ ✓' : 'الأقرب إليّ'}
              </button>

              {propertyView && (
                <div className="inline-flex rounded-xl border border-[#DCE4DF] bg-[#F6F7F5] p-0.5">
                  <button
                    type="button"
                    onClick={() => setViewMode('grid')}
                    className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-bold transition-colors ${
                      viewMode === 'grid'
                        ? 'bg-white text-[#123D32] shadow-sm'
                        : 'text-[#616E6A]'
                    }`}
                  >
                    <LayoutGrid className="h-3.5 w-3.5" />
                    بطاقات
                  </button>
                  <button
                    type="button"
                    onClick={() => setViewMode('map')}
                    className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-bold transition-colors ${
                      viewMode === 'map'
                        ? 'bg-white text-[#123D32] shadow-sm'
                        : 'text-[#616E6A]'
                    }`}
                  >
                    <MapIcon className="h-3.5 w-3.5" />
                    الخريطة
                  </button>
                </div>
              )}

              <select
                value={filters.sort ?? 'newest'}
                onChange={(e) =>
                  handleFiltersChange({
                    ...filters,
                    sort: e.target.value as ListingFilters['sort'],
                  })
                }
                aria-label="ترتيب الإعلانات"
                className="rounded-xl border border-[#DCE4DF] bg-[#F6F7F5] px-3 py-1.5 text-xs font-bold text-[#252B29] focus:border-[#208568] focus:outline-none"
              >
                <option value="newest">الأحدث أولاً</option>
                <option value="price_asc">السعر: من الأقل للأعلى</option>
                <option value="price_desc">السعر: من الأعلى للأقل</option>
                <option value="views_desc">الأكثر مشاهدة</option>
                <option value="oldest">الأقدم أولاً</option>
              </select>
            </div>
          </div>

          {/* Results Area */}
          {loading ? (
            <ListingGridSkeleton count={6} />
          ) : listings.length === 0 ? (
            <EmptyState
              icon={<SearchX className="h-8 w-8" />}
              title="لم يتم العثور على إعلانات مطابقة"
              description="جرّب توسيع نطاق البحث أو تعديل الفلاتر، أو كن أول من ينشر إعلاناً في هذا القسم."
              action={
                <div className="flex flex-wrap justify-center gap-2">
                  <Button variant="outline" onClick={handleReset}>
                    مسح جميع الفلاتر
                  </Button>
                  <Link to="/listings/new">
                    <Button variant="primary">أضف إعلانك</Button>
                  </Link>
                </div>
              }
            />
          ) : viewMode === 'map' && propertyView ? (
            <div className="space-y-4">
              <SocotraMap listings={listings} heightClass="h-[520px]" />
              <p className="text-center text-xs text-[#616E6A]">
                انقر على أي دبوس على خريطة سقطرى لمعاينة تفاصيل العقار أو الأرض
                والانتقال للإعلان.
              </p>
            </div>
          ) : (
            <>
              <StaggerGrid className="grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-3">
                {displayedListings.map(({ item, distanceKm }) => (
                  <StaggerCard key={item.id}>
                    <div className="relative h-full">
                      {distanceKm !== null && (
                        <div className="pointer-events-none absolute top-3 left-3 z-20 inline-flex items-center gap-1 rounded-full bg-[#123D32]/90 px-2.5 py-1 text-[11px] font-extrabold text-[#E9A83A] shadow-md backdrop-blur-sm">
                          <LocateFixed className="h-3 w-3" />
                          يبعد {formatDistanceAr(distanceKm)}
                        </div>
                      )}
                      {isPropertySection(item.section_type) ? (
                        <PropertyCard listing={item} />
                      ) : (
                        <ListingCard listing={item} />
                      )}
                    </div>
                  </StaggerCard>
                ))}
              </StaggerGrid>

              {/* Pagination */}
              {totalPages > 1 && (
                <div className="mt-8 flex items-center justify-center gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={page === 0}
                    onClick={() => setPage((p) => Math.max(0, p - 1))}
                  >
                    السابق
                  </Button>
                  <span className="px-3 text-sm font-bold text-[#123D32]">
                    صفحة {page + 1} من {totalPages}
                  </span>
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={page + 1 >= totalPages}
                    onClick={() => setPage((p) => p + 1)}
                  >
                    التالي
                  </Button>
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </PageTransition>
  );
};
