import React, { Suspense, lazy, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  ArrowLeft,
  Building2,
  KeyRound,
  LayoutGrid,
  MapPin,
  PlusCircle,
  Satellite,
  Search,
  ShieldCheck,
  ShoppingBag,
  Smartphone,
  Sparkles,
  Store as StoreIcon,
  TrendingUp,
} from 'lucide-react';
import { fetchApprovedListings } from '../services/listingsService';
import { fetchCategories, fetchRegions } from '../services/metaService';
import { fetchApprovedStores } from '../services/storesService';
import {
  fetchActiveDeals,
  fetchApprovedStoreStories,
} from '../services/growthService';
import { trackVisitorEvent } from '../services/analyticsService';
import { inspectInputForThreats } from '../lib/securityFirewall';
import { reportSecurityThreat } from '../services/securityService';
import { useToast } from '../contexts/ToastContext';
import { useSeo } from '../hooks/useSeo';
import { usePlatformSettings } from '../contexts/PlatformSettingsContext';
import { useLanguage } from '../contexts/LanguageContext';
import { useSectionsDrawer } from '../components/layout/SectionsDrawer';
import type { Category, Listing, Region, SectionType, Store, StoreDeal, StoreStory } from '../types/database';
import { SECTIONS_META } from '../lib/constants';
import { SECTION_VISUALS } from '../lib/sectionVisuals';
import { Button } from '../components/ui/Button';
import { ListingCard } from '../components/listings/ListingCard';
import { PropertyCard } from '../components/listings/PropertyCard';
import { StoreCard } from '../components/stores/StoreCard';
import { DailyDealsStrip } from '../components/deals/DailyDealsStrip';
import { SocotraStoriesBar } from '../components/home/SocotraStoriesBar';
import { ListingGridSkeleton, SkeletonBox } from '../components/ui/Skeleton';
import { EmptyState } from '../components/ui/EmptyState';

// Lazy-load Leaflet satellite map only when the user scrolls near it (saves ~150 KB on initial load!)
const LazySocotraMap = lazy(() =>
  import('../components/listings/SocotraMap').then((m) => ({
    default: m.SocotraMap,
  }))
);
import {
  MARKET_EASE,
  PageTransition,
  RevealOnScroll,
  StaggerCard,
  StaggerGrid,
} from '../components/motion/MotionPrimitives';

export const HomePage: React.FC = () => {
  const navigate = useNavigate();
  const toast = useToast();
  const { homeContent } = usePlatformSettings();
  const { isEn, t } = useLanguage();
  const { openDrawer: openSectionsDrawer } = useSectionsDrawer();

  useSeo({
    title:
      'سوق سقطرى | Socotra Market – جزيرة سقطرى اليمن، سوق المستعمل، الأراضي والعقارات والمتاجر',
    description:
      'سوق سقطرى (Socotra Market) المنصة الإلكترونية المحلية الأولى في جزيرة سقطرى – اليمن لسوق المستعمل، الأراضي، العقارات للبيع والإيجار، المتاجر الموثقة، ودليل سقطرى وشجرة دم الأخوين.',
  });

  const [query, setQuery] = useState('');
  const [selectedSection, setSelectedSection] = useState<SectionType | ''>('');
  const [selectedRegion, setSelectedRegion] = useState('');

  const [regions, setRegions] = useState<Region[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [featured, setFeatured] = useState<Listing[]>([]);
  const [latestUsed, setLatestUsed] = useState<Listing[]>([]);
  const [latestLandsAndSale, setLatestLandsAndSale] = useState<Listing[]>([]);
  const [latestRent, setLatestRent] = useState<Listing[]>([]);
  const [approvedStores, setApprovedStores] = useState<Store[]>([]);
  const [dailyDeals, setDailyDeals] = useState<StoreDeal[]>([]);
  const [storeStories, setStoreStories] = useState<StoreStory[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    const loadHomeData = async () => {
      setLoading(true);
      try {
        const [
          regionsData,
          categoriesData,
          featRes,
          usedRes,
          landsRes,
          saleRes,
          rentRes,
          storesRes,
          dealsRes,
          storiesRes,
        ] = await Promise.all([
          fetchRegions(),
          fetchCategories(),
          fetchApprovedListings({ featured_only: true }, 4),
          fetchApprovedListings({ section_type: 'used' }, 4),
          fetchApprovedListings({ section_type: 'lands' }, 4),
          fetchApprovedListings({ section_type: 'real_estate_sale' }, 4),
          fetchApprovedListings({ section_type: 'real_estate_rent' }, 4),
          fetchApprovedStores({}, 3),
          fetchActiveDeals(10),
          fetchApprovedStoreStories(20),
        ]);

        if (!active) return;
        setRegions(regionsData);
        setCategories(categoriesData);
        setFeatured(featRes.data);
        setLatestUsed(usedRes.data);
        setApprovedStores(storesRes);
        setDailyDeals(dealsRes);
        setStoreStories(storiesRes);

        // Merge latest lands & real estate for sale sorted by newest
        const combinedRealEstate = [...landsRes.data, ...saleRes.data]
          .sort(
            (a, b) =>
              new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
          )
          .slice(0, 4);
        setLatestLandsAndSale(combinedRealEstate);
        setLatestRent(rentRes.data);
      } catch {
        // Handled cleanly via empty state / setup notice
      } finally {
        if (active) setLoading(false);
      }
    };

    loadHomeData();
    return () => {
      active = false;
    };
  }, []);

  const activeSectionKeys: SectionType[] = (() => {
    const activeRoots = categories.filter((c) => c.parent_id === null && c.is_active);
    if (activeRoots.length === 0) return Object.keys(SECTIONS_META) as SectionType[];
    return activeRoots
      .map((c) => c.section_type)
      .filter((k): k is SectionType => k in SECTIONS_META);
  })();

  // On-viewport lazy mount for Satellite Map (massive speed boost on mobile data!)
  const mapSectionRef = useRef<HTMLDivElement>(null);
  const [shouldMountMap, setShouldMountMap] = useState(false);

  useEffect(() => {
    const el = mapSectionRef.current;
    if (!el || shouldMountMap) return;
    if (typeof IntersectionObserver === 'undefined') {
      setShouldMountMap(true);
      return;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setShouldMountMap(true);
          observer.disconnect();
        }
      },
      { rootMargin: '240px 0px' }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [shouldMountMap]);

  const mapListings = useMemo(
    () =>
      Array.from(
        new globalThis.Map(
          [
            ...featured,
            ...latestLandsAndSale,
            ...latestRent,
            ...latestUsed,
          ].map((item) => [item.id, item] as const)
        ).values()
      ),
    [featured, latestLandsAndSale, latestRent, latestUsed]
  );

  const handleHeroSearch = (e: React.FormEvent) => {
    e.preventDefault();
    const threat = inspectInputForThreats(query);
    if (threat.isThreat && threat.eventType && threat.severity) {
      reportSecurityThreat({
        eventType: threat.eventType,
        severity: threat.severity,
        targetPath: '/search',
        payloadSample: threat.matchedSample,
        actionTaken: 'blocked',
      });
      toast.error(
        'تم حظر عبارة البحث بواسطة نظام الدفاع السيبراني',
        'تم رصد محاولة حقن غير آمنة وتوثيق بيانات الجهاز.'
      );
      return;
    }
    const params = new URLSearchParams();
    if (query.trim()) {
      params.set('q', query.trim());
      trackVisitorEvent({
        eventType: 'search',
        searchQuery: query.trim(),
        sectionType: selectedSection || null,
      });
    }
    if (selectedSection) params.set('section', selectedSection);
    if (selectedRegion) params.set('region', selectedRegion);
    navigate(`/search?${params.toString()}`);
  };

  return (
    <PageTransition>
      {/* HERO SECTION */}
      <section className="relative overflow-hidden bg-[#123D32] text-white">
        {/* Socotra Nature Inspired Layered Background Artwork */}
        <div className="pointer-events-none absolute inset-0">
          <div className="absolute -top-32 -left-24 h-[440px] w-[440px] rounded-full bg-[#208568]/35 blur-3xl" />
          <div className="absolute -bottom-24 right-1/4 h-[360px] w-[360px] rounded-full bg-[#E9A83A]/15 blur-3xl" />
          {/* Subtle Socotra Mountain & Dragon's Blood Tree SVG Horizon */}
          <svg
            viewBox="0 0 1440 320"
            preserveAspectRatio="none"
            className="absolute bottom-0 left-0 h-32 w-full opacity-20 sm:h-44"
            aria-hidden="true"
          >
            <path
              fill="#208568"
              d="M0,256L60,240C120,224,240,192,360,181.3C480,171,600,181,720,202.7C840,224,960,256,1080,245.3C1200,235,1320,181,1380,154.7L1440,128L1440,320L0,320Z"
            />
            <path
              fill="#0B2921"
              d="M0,288L80,277.3C160,267,320,245,480,245.3C640,245,800,267,960,261.3C1120,256,1280,224,1360,208L1440,192L1440,320L0,320Z"
            />
          </svg>
        </div>

        <div className="container-market relative z-10 py-14 sm:py-20 lg:py-24">
          <div className="mx-auto max-w-4xl text-center">
            <motion.div
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.28, ease: MARKET_EASE }}
              className="mb-5 inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/10 px-4 py-1.5 text-xs font-bold text-[#E9A83A] backdrop-blur-sm sm:text-sm"
            >
              <MapPin className="h-4 w-4" />
              <span>{isEn ? t('heroBadge') : homeContent.hero_badge}</span>
            </motion.div>

            <motion.h1
              initial={{ opacity: 0, y: 18 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.32, delay: 0.06, ease: MARKET_EASE }}
              className="text-3xl font-black leading-tight tracking-tight text-white sm:text-5xl lg:text-[54px]"
            >
              {isEn ? t('heroTitleMain') : homeContent.hero_title_main}{' '}
              <span className="text-[#E9A83A]">
                {isEn ? t('heroTitleAccent') : homeContent.hero_title_accent}
              </span>
            </motion.h1>

            <motion.p
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.32, delay: 0.12, ease: MARKET_EASE }}
              className="mx-auto mt-4 max-w-2xl text-base leading-relaxed text-white/80 sm:text-lg"
            >
              {isEn ? t('heroSubtitle') : homeContent.hero_subtitle}
            </motion.p>

            {/* Hero Search Card */}
            <motion.form
              onSubmit={handleHeroSearch}
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.34, delay: 0.18, ease: MARKET_EASE }}
              className="mt-8 rounded-2xl border border-white/15 bg-white p-2.5 text-[#252B29] shadow-elevated sm:p-3"
            >
              <div className="grid grid-cols-1 gap-2.5 md:grid-cols-12">
                <div className="relative md:col-span-5">
                  <Search className="pointer-events-none absolute right-3.5 top-1/2 h-5 w-5 -translate-y-1/2 text-[#208568]" />
                  <input
                    type="text"
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    placeholder={
                      isEn ? t('searchPlaceholder') : homeContent.hero_search_placeholder
                    }
                    className="h-12 w-full rounded-xl border border-[#DCE4DF] bg-[#F6F7F5] pr-11 pl-4 text-sm font-medium text-[#252B29] placeholder:text-[#7D8A86] focus:border-[#208568] focus:bg-white focus:outline-none"
                  />
                </div>

                <div className="md:col-span-3">
                  <select
                    value={selectedSection}
                    onChange={(e) =>
                      setSelectedSection(e.target.value as SectionType | '')
                    }
                    aria-label="اختر القسم"
                    className="h-12 w-full rounded-xl border border-[#DCE4DF] bg-[#F6F7F5] px-3.5 text-sm font-semibold text-[#252B29] focus:border-[#208568] focus:bg-white focus:outline-none"
                  >
                    <option value="">
                      {t('allSections')} ({activeSectionKeys.length})
                    </option>
                    {activeSectionKeys.map((key) => (
                      <option key={key} value={key}>
                        {isEn ? SECTIONS_META[key].titleEn : SECTIONS_META[key].titleAr}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="md:col-span-2">
                  <select
                    value={selectedRegion}
                    onChange={(e) => setSelectedRegion(e.target.value)}
                    aria-label="اختر المنطقة"
                    className="h-12 w-full rounded-xl border border-[#DCE4DF] bg-[#F6F7F5] px-3.5 text-sm font-semibold text-[#252B29] focus:border-[#208568] focus:bg-white focus:outline-none"
                  >
                    <option value="">{t('allRegions')}</option>
                    {regions.map((reg) => (
                      <option key={reg.id} value={reg.id}>
                        {isEn && reg.name_en ? reg.name_en : reg.name_ar}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="md:col-span-2">
                  <Button
                    type="submit"
                    variant="primary"
                    className="h-12 w-full text-sm font-bold"
                    icon={<Search className="h-4 w-4" />}
                  >
                    {t('heroSearchBtn')}
                  </Button>
                </div>
              </div>
            </motion.form>

            {/* Hero Secondary CTA & Trust Pills */}
            <motion.div
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.3, delay: 0.24, ease: MARKET_EASE }}
              className="mt-6 flex flex-wrap items-center justify-center gap-3"
            >
              <Link to="/listings/new">
                <Button
                  variant="accent"
                  size="lg"
                  icon={<PlusCircle className="h-5 w-5" />}
                >
                  {isEn ? t('addListing') : homeContent.hero_cta_add}
                </Button>
              </Link>
              <Link to="/search">
                <Button
                  variant="ghost"
                  size="lg"
                  className="border border-white/25 bg-white/10 text-white hover:bg-white/20 hover:text-white"
                >
                  {isEn ? t('browseAll') : homeContent.hero_cta_browse}
                </Button>
              </Link>
              <Link to="/map">
                <Button
                  variant="ghost"
                  size="lg"
                  className="border border-[#E9A83A]/50 bg-[#0D2B23]/60 text-[#FDF5E6] hover:bg-[#0D2B23]/90 hover:text-white"
                  icon={<Satellite className="h-5 w-5 text-[#E9A83A]" />}
                >
                  {t('liveSatelliteMap')}
                </Button>
              </Link>
            </motion.div>

            <div className="mt-8 flex flex-wrap items-center justify-center gap-6 text-xs font-semibold text-white/75 sm:text-sm">
              <span className="inline-flex items-center gap-1.5">
                <ShieldCheck className="h-4 w-4 text-[#E9A83A]" />
                إعلانات مراجَعة ومعتمدة
              </span>
              <span className="inline-flex items-center gap-1.5">
                <MapPin className="h-4 w-4 text-[#E9A83A]" />
                تغطية شاملة لمناطق سقطرى ({regions.length || 12} منطقة)
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Sparkles className="h-4 w-4 text-[#E9A83A]" />
                دعم الريال اليمني والسعودي والدرهم والدولار
              </span>
            </div>
          </div>
        </div>
      </section>

      {/* QUICK VISUAL GUIDE STRIP: CRYSTAL-CLEAR ENTRY FOR EVERY NEW VISITOR */}
      <section className="container-market -mt-6 relative z-20 pb-2">
        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4 sm:gap-3.5">
          <Link
            to="/listings/new"
            className="group flex items-center gap-3 rounded-2xl border border-[#E9A83A]/50 bg-white p-3.5 shadow-card transition hover:-translate-y-0.5 hover:border-[#E9A83A]"
          >
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-[#E9A83A] to-[#D48E1D] text-[#123D32] shadow-sm">
              <PlusCircle className="h-5 w-5" />
            </span>
            <div className="min-w-0">
              <p className="truncate text-xs font-black text-[#123D32] sm:text-sm">
                {isEn ? 'Post Ad Free' : 'أضف إعلانك مجاناً'}
              </p>
              <p className="truncate text-[10px] font-semibold text-[#616E6A]">
                {isEn ? 'Sell in minutes' : 'بيع أو تأجير خلال دقيقة'}
              </p>
            </div>
          </Link>

          <Link
            to="/stores/new"
            className="group flex items-center gap-3 rounded-2xl border border-[#DCE4DF] bg-white p-3.5 shadow-card transition hover:-translate-y-0.5 hover:border-[#208568]"
          >
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#123D32] text-[#E9A83A] shadow-sm">
              <StoreIcon className="h-5 w-5" />
            </span>
            <div className="min-w-0">
              <p className="truncate text-xs font-black text-[#123D32] sm:text-sm">
                {isEn ? 'Open Your Store' : 'افتح متجرك أو مكتبك'}
              </p>
              <p className="truncate text-[10px] font-semibold text-[#616E6A]">
                {isEn ? 'Page + Stories + QR' : 'صفحة مستقلة + ستوري + QR'}
              </p>
            </div>
          </Link>

          <Link
            to="/markets"
            className="group flex items-center gap-3 rounded-2xl border border-[#DCE4DF] bg-white p-3.5 shadow-card transition hover:-translate-y-0.5 hover:border-[#208568]"
          >
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#E9F5F0] text-[#208568] shadow-sm">
              <TrendingUp className="h-5 w-5" />
            </span>
            <div className="min-w-0">
              <p className="truncate text-xs font-black text-[#123D32] sm:text-sm">
                {isEn ? 'Yemen FX & Gold' : 'الصرف والذهب والفضة'}
              </p>
              <p className="truncate text-[10px] font-semibold text-[#616E6A]">
                {isEn ? 'Live spot & calculator' : 'أسعار حية + حاسبة فورية'}
              </p>
            </div>
          </Link>

          <Link
            to="/app"
            className="group flex items-center gap-3 rounded-2xl border border-[#DCE4DF] bg-white p-3.5 shadow-card transition hover:-translate-y-0.5 hover:border-[#208568]"
          >
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-[#123D32] to-[#208568] text-white shadow-sm">
              <Smartphone className="h-5 w-5 text-[#E9A83A]" />
            </span>
            <div className="min-w-0">
              <p className="truncate text-xs font-black text-[#123D32] sm:text-sm">
                {isEn ? 'Get Mobile App' : 'حمّل تطبيق الجوال'}
              </p>
              <p className="truncate text-[10px] font-semibold text-[#616E6A]">
                {isEn ? 'Android APK & iPhone' : 'أندرويد APK وآيفون رسمي'}
              </p>
            </div>
          </Link>
        </div>
      </section>

      {/* SOCOTRA STORIES (WHATSAPP / INSTAGRAM STYLE DEALS & FEATURED STORES) */}
      <SocotraStoriesBar
        storeStories={storeStories}
        deals={dailyDeals}
        stores={approvedStores}
        featuredListings={featured}
      />

      {/* ALL 20 MARKETPLACE SECTIONS UNIFIED TOGETHER IN ONE CLEAN COMPACT STRIP */}
      <section className="container-market py-8 sm:py-10">
        <RevealOnScroll>
          <div className="rounded-3xl border border-[#DCE4DF] bg-white p-4 shadow-soft sm:p-5">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-[#123D32] text-[#E9A83A] shadow-sm">
                  <LayoutGrid className="h-5 w-5" />
                </div>
                <div>
                  <h2 className="text-base font-black text-[#123D32] sm:text-lg">
                    {t('allSectionsTitle')} ({activeSectionKeys.length})
                  </h2>
                  <p className="text-[11px] font-medium text-[#616E6A]">
                    {t('allSectionsSub')}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={openSectionsDrawer}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#123D32] px-3.5 py-2 text-xs font-extrabold text-white shadow-sm transition hover:bg-[#195344]"
                >
                  <LayoutGrid className="h-3.5 w-3.5 text-[#E9A83A]" />
                  {t('openSideMenu')}
                </button>
                <Link
                  to="/search"
                  className="hidden items-center gap-1 rounded-xl border border-[#DCE4DF] px-3 py-2 text-xs font-bold text-[#208568] transition hover:border-[#208568] hover:text-[#123D32] sm:inline-flex"
                >
                  {t('advancedSearch')}
                  <ArrowLeft className="h-3.5 w-3.5" />
                </Link>
              </div>
            </div>

            <div className="no-scrollbar flex flex-nowrap items-stretch gap-2.5 overflow-x-auto pb-1.5">
              {activeSectionKeys.map((secKey) => {
                const meta = SECTIONS_META[secKey];
                const visual = SECTION_VISUALS[secKey];
                const subCount = categories.filter(
                  (c) => c.section_type === secKey && c.parent_id !== null && c.is_active
                ).length;

                return (
                  <Link
                    key={secKey}
                    to={meta.route}
                    className="group flex w-[138px] shrink-0 flex-col overflow-hidden rounded-[20px] border border-[#E4EDE7] bg-white text-center shadow-[0_4px_12px_rgba(15,23,42,0.05)] transition-all duration-200 hover:-translate-y-0.5 hover:border-[#22A047]/70 hover:shadow-card sm:w-[152px]"
                  >
                    <div
                      className="relative h-[74px] w-full overflow-hidden pb-[4px]"
                      style={{ backgroundColor: visual.accentHex }}
                    >
                      <div
                        className="h-full w-full overflow-hidden rounded-b-[18px]"
                        style={{ backgroundColor: visual.tintHex }}
                      >
                        <img
                          src={visual.image}
                          alt={meta.titleAr}
                          loading="lazy"
                          className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                        />
                      </div>
                    </div>
                    <div className="px-2 py-2.5">
                      <span className="line-clamp-1 block text-xs font-extrabold text-[#123D32] group-hover:text-[#127A37]">
                        {isEn ? meta.titleEn : meta.titleAr}
                      </span>
                      <span className="mt-0.5 block text-[10px] font-semibold text-[#616E6A]">
                        {subCount > 0 ? `${subCount} ${t('subcategories')}` : t('browseSection')}
                      </span>
                    </div>
                  </Link>
                );
              })}
            </div>
          </div>
        </RevealOnScroll>
      </section>

      {/* DAILY DEALS & COUPONS SHOWCASE */}
      <DailyDealsStrip deals={dailyDeals} />

      {/* LIVE SATELLITE MAP OF SOCOTRA ISLAND (LAZY-LOADED FOR FAST INITIAL PAINT) */}
      <section ref={mapSectionRef} className="container-market pb-12 sm:pb-14">
        <RevealOnScroll>
          <div className="surface-card overflow-hidden p-4 sm:p-6">
            <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
              <div>
                <span className="inline-flex items-center gap-1.5 text-xs font-extrabold text-[#208568]">
                  <Satellite className="h-4 w-4" />
                  تصوير قمر صناعي حقيقي ومباشر لأرخبيل سقطرى
                </span>
                <h2 className="section-heading mt-1">
                  استكشف كل سقطرى على القمر الصناعي المباشر
                </h2>
                <p className="mt-1 text-xs text-[#616E6A]">
                  شاهد جميع الأراضي، العقارات، سوق المستعمل، والمتاجر والمكاتب مباشرةً على
                  التصوير الفضائي الحقيقي (قمر HD / ArcGIS / بث NASA / رادار الطقس اللحظي).
                </p>
              </div>
              <Link to="/map">
                <Button
                  variant="primary"
                  size="sm"
                  icon={<Satellite className="h-4 w-4 text-[#E9A83A]" />}
                >
                  افتح الخريطة الشاملة لتصفح كل شيء
                </Button>
              </Link>
            </div>

            {shouldMountMap ? (
              <Suspense
                fallback={
                  <SkeletonBox className="h-[420px] w-full rounded-2xl sm:h-[480px]" />
                }
              >
                <LazySocotraMap
                  listings={mapListings}
                  stores={approvedStores}
                  showLegend
                  heightClass="h-[420px] sm:h-[480px]"
                />
              </Suspense>
            ) : (
              <div className="flex h-[420px] w-full flex-col items-center justify-center gap-3 rounded-2xl border border-[#DCE4DF] bg-[#0B231D]/95 text-white sm:h-[480px]">
                <Satellite className="h-9 w-9 animate-pulse text-[#E9A83A]" />
                <p className="text-sm font-extrabold">
                  جاري تجهيز خريطة سقطرى بالقمر الصناعي المباشر...
                </p>
              </div>
            )}
          </div>
        </RevealOnScroll>
      </section>

      {/* FEATURED LISTINGS */}
      <section className="border-y border-[#DCE4DF]/70 bg-white/60 py-12 sm:py-16">
        <div className="container-market">
          <RevealOnScroll>
            <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
              <div>
                <span className="inline-flex items-center gap-1.5 text-xs font-extrabold text-[#B87A0B]">
                  <Sparkles className="h-3.5 w-3.5 text-[#E9A83A]" />
                  مختارات مميزة
                </span>
                <h2 className="section-heading mt-1">الإعلانات المميزة</h2>
              </div>
              <Link
                to="/search?featured=1"
                className="inline-flex items-center gap-1.5 text-sm font-bold text-[#208568] hover:text-[#123D32]"
              >
                مشاهدة المزيد
                <ArrowLeft className="h-4 w-4" />
              </Link>
            </div>
          </RevealOnScroll>

          {loading ? (
            <ListingGridSkeleton count={4} />
          ) : featured.length > 0 ? (
            <StaggerGrid className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
              {featured.map((item) => (
                <StaggerCard key={item.id}>
                  <ListingCard listing={item} />
                </StaggerCard>
              ))}
            </StaggerGrid>
          ) : (
            <EmptyState
              icon={<Sparkles className="h-7 w-7" />}
              title="لا توجد إعلانات مميزة حالياً"
              description="أضف إعلانك الأول واطلب تمييزه ليظهر في مقدمة الصفحة الرئيسية لجميع زوار سوق سقطرى."
              action={
                <Link to="/listings/new">
                  <Button variant="accent" icon={<PlusCircle className="h-4 w-4" />}>
                    أضف إعلانك الآن
                  </Button>
                </Link>
              }
            />
          )}
        </div>
      </section>

      {/* LATEST USED MARKET */}
      <section className="container-market py-12 sm:py-16">
        <RevealOnScroll>
          <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
            <div>
              <span className="text-xs font-extrabold text-[#208568]">
                أثاث، إلكترونيات، سيارات ومعدات
              </span>
              <h2 className="section-heading mt-1">أحدث إعلانات المستعمل</h2>
            </div>
            <Link
              to="/section/used"
              className="inline-flex items-center gap-1.5 text-sm font-bold text-[#208568] hover:text-[#123D32]"
            >
              عرض كل المستعمل
              <ArrowLeft className="h-4 w-4" />
            </Link>
          </div>
        </RevealOnScroll>

        {loading ? (
          <ListingGridSkeleton count={4} />
        ) : latestUsed.length > 0 ? (
          <StaggerGrid className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {latestUsed.map((item) => (
              <StaggerCard key={item.id}>
                <ListingCard listing={item} />
              </StaggerCard>
            ))}
          </StaggerGrid>
        ) : (
          <EmptyState
            icon={<ShoppingBag className="h-7 w-7" />}
            title="لم تُنشر إعلانات في سوق المستعمل بعد"
            description="هل لديك هاتف، أثاث، سيارة، أو معدات ترغب ببيعها في سقطرى؟ انشر إعلانك الآن مجاناً."
            action={
              <Link to="/listings/new?section=used">
                <Button variant="primary">أضف منتجاً للمستعمل</Button>
              </Link>
            }
          />
        )}
      </section>

      {/* LATEST LANDS & REAL ESTATE FOR SALE */}
      <section className="border-y border-[#DCE4DF]/70 bg-white/60 py-12 sm:py-16">
        <div className="container-market">
          <RevealOnScroll>
            <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
              <div>
                <span className="text-xs font-extrabold text-[#208568]">
                  أراضٍ موثقة، منازل، فلل ومحلات
                </span>
                <h2 className="section-heading mt-1">أحدث الأراضي والعقارات للبيع</h2>
              </div>
              <div className="flex items-center gap-4">
                <Link
                  to="/section/lands"
                  className="text-sm font-bold text-[#208568] hover:text-[#123D32]"
                >
                  الأراضي
                </Link>
                <Link
                  to="/section/real_estate_sale"
                  className="inline-flex items-center gap-1.5 text-sm font-bold text-[#208568] hover:text-[#123D32]"
                >
                  العقارات للبيع
                  <ArrowLeft className="h-4 w-4" />
                </Link>
              </div>
            </div>
          </RevealOnScroll>

          {loading ? (
            <ListingGridSkeleton count={4} />
          ) : latestLandsAndSale.length > 0 ? (
            <StaggerGrid className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
              {latestLandsAndSale.map((item) => (
                <StaggerCard key={item.id}>
                  <PropertyCard listing={item} />
                </StaggerCard>
              ))}
            </StaggerGrid>
          ) : (
            <EmptyState
              icon={<Building2 className="h-7 w-7" />}
              title="لا توجد أراضٍ أو عقارات معروضة للبيع حالياً"
              description="اعرض أرضك أو عقارك مع تفاصيل المساحة، الموقع على خريطة سقطرى، وحالة وثائق الملكية."
              action={
                <Link to="/listings/new?section=lands">
                  <Button variant="primary">أضف أرضاً أو عقاراً</Button>
                </Link>
              }
            />
          )}
        </div>
      </section>

      {/* LATEST RENTALS */}
      <section className="container-market py-12 sm:py-16">
        <RevealOnScroll>
          <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
            <div>
              <span className="text-xs font-extrabold text-[#208568]">
                إيجار يومي وشهري وسنوي في سقطرى
              </span>
              <h2 className="section-heading mt-1">أحدث عروض الإيجار</h2>
            </div>
            <Link
              to="/section/real_estate_rent"
              className="inline-flex items-center gap-1.5 text-sm font-bold text-[#208568] hover:text-[#123D32]"
            >
              عرض كل الإيجارات
              <ArrowLeft className="h-4 w-4" />
            </Link>
          </div>
        </RevealOnScroll>

        {loading ? (
          <ListingGridSkeleton count={4} />
        ) : latestRent.length > 0 ? (
          <StaggerGrid className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {latestRent.map((item) => (
              <StaggerCard key={item.id}>
                <PropertyCard listing={item} />
              </StaggerCard>
            ))}
          </StaggerGrid>
        ) : (
          <EmptyState
            icon={<KeyRound className="h-7 w-7" />}
            title="لا توجد عروض إيجار منشورة حالياً"
            description="لديك شقة، منزل، محل، مكتب أو مخزن للإيجار في سقطرى؟ أضفه الآن ليصل للباحثين فوراً."
            action={
              <Link to="/listings/new?section=real_estate_rent">
                <Button variant="primary">أضف عرض إيجار</Button>
              </Link>
            }
          />
        )}
      </section>

      {/* STORES & REAL ESTATE OFFICES SHOWCASE */}
      <section className="border-t border-[#DCE4DF]/70 bg-white/60 py-12 sm:py-16">
        <div className="container-market">
          <RevealOnScroll>
            <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
              <div>
                <span className="inline-flex items-center gap-1.5 text-xs font-extrabold text-[#208568]">
                  <StoreIcon className="h-3.5 w-3.5" />
                  متاجر ومكاتب معتمدة في سقطرى
                </span>
                <h2 className="section-heading mt-1">
                  المتاجر الإلكترونية والمكاتب العقارية
                </h2>
              </div>
              <Link
                to="/stores"
                className="inline-flex items-center gap-1.5 text-sm font-bold text-[#208568] hover:text-[#123D32]"
              >
                تصفح جميع المتاجر والمكاتب
                <ArrowLeft className="h-4 w-4" />
              </Link>
            </div>
          </RevealOnScroll>

          {loading ? (
            <ListingGridSkeleton count={3} />
          ) : approvedStores.length > 0 ? (
            <StaggerGrid className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {approvedStores.map((st) => (
                <StaggerCard key={st.id}>
                  <StoreCard store={st} />
                </StaggerCard>
              ))}
            </StaggerGrid>
          ) : (
            <EmptyState
              icon={<StoreIcon className="h-7 w-7" />}
              title="افتح أول متجر أو مكتب عقاري في سوق سقطرى"
              description="احصل على صفحة مستقلة لمتجرك أو مكتبك العقاري، لوحة تحكم لإدارة المنتجات والعقارات، وشارة التوثيق الرسمية."
              action={
                <div className="flex flex-wrap justify-center gap-2">
                  <Link to="/stores/new?kind=business_store">
                    <Button variant="accent">افتح متجرك الآن</Button>
                  </Link>
                  <Link to="/stores/new?kind=real_estate_office">
                    <Button variant="primary">سجّل مكتبك العقاري</Button>
                  </Link>
                </div>
              }
            />
          )}
        </div>
      </section>

      {/* CTA BANNER */}
      <section className="container-market py-8 pb-4">
        <RevealOnScroll>
          <div className="relative overflow-hidden rounded-3xl bg-gradient-to-l from-[#123D32] via-[#164E3F] to-[#208568] p-8 text-white shadow-card sm:p-12">
            <div className="relative z-10 flex flex-col items-start justify-between gap-6 lg:flex-row lg:items-center">
              <div className="max-w-2xl">
                <h2 className="text-2xl font-black sm:text-3xl">
                  {homeContent.cta_title}
                </h2>
                <p className="mt-2 text-sm leading-relaxed text-white/85 sm:text-base">
                  {homeContent.cta_subtitle}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-3">
                <Link to="/stores/new?kind=business_store">
                  <Button
                    variant="accent"
                    size="lg"
                    icon={<StoreIcon className="h-5 w-5" />}
                  >
                    افتح متجرك الآن
                  </Button>
                </Link>
                <Link to="/stores/new?kind=real_estate_office">
                  <Button
                    variant="ghost"
                    size="lg"
                    className="border border-white/25 bg-white/10 text-white hover:bg-white/20 hover:text-white"
                    icon={<Building2 className="h-5 w-5" />}
                  >
                    سجّل مكتبك العقاري
                  </Button>
                </Link>
              </div>
            </div>
          </div>
        </RevealOnScroll>
      </section>

      {/* SEO & Socotra Island Discovery Strip */}
      <section className="container-market pt-4 pb-6">
        <div className="surface-card flex flex-col justify-between gap-4 p-6 md:flex-row md:items-center">
          <div className="max-w-3xl space-y-1.5">
            <h2 className="text-base font-extrabold text-[#123D32]">
              {homeContent.about_title}
            </h2>
            <p className="text-xs leading-relaxed text-[#616E6A]">
              {homeContent.about_body}
            </p>
          </div>
          <Link to="/socotra-guide" className="shrink-0">
            <Button variant="outline" size="sm">
              دليل سقطرى وشجرة دم الأخوين ←
            </Button>
          </Link>
        </div>
      </section>
    </PageTransition>
  );
};
