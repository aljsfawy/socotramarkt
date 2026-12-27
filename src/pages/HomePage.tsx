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
import { SECTION_VISUALS, SOCOTRA_SECTIONS_BANNER } from '../lib/sectionVisuals';
import { Button } from '../components/ui/Button';
import { ListingCard } from '../components/listings/ListingCard';
import { PropertyCard } from '../components/listings/PropertyCard';
import { StoreCard } from '../components/stores/StoreCard';
import { DailyDealsStrip } from '../components/deals/DailyDealsStrip';
import { SocotraStoriesBar } from '../components/home/SocotraStoriesBar';
import { MobileHomeHero } from '../components/home/MobileHomeHero';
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

  // On-demand Satellite Map mount (appears only when the user asks to show it!)
  const mapSectionRef = useRef<HTMLDivElement>(null);
  const [shouldMountMap, setShouldMountMap] = useState(false);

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
      {/* DEDICATED SIGNATURE MOBILE APP HOME HERO (EXACT MOCKUP EXPERIENCE ON PHONES/TABLETS) */}
      <MobileHomeHero
        query={query}
        onQueryChange={setQuery}
        onSearchSubmit={handleHeroSearch}
        sectionsCount={activeSectionKeys.length}
      />

      {/* DESKTOP SIGNATURE SUNLIT SOCOTRA SCENIC HERO SECTION */}
      <section className="relative hidden overflow-hidden bg-[#0C5629] text-white lg:block">
        {/* Real Scenic Dragon's Blood Tree & Turquoise Socotra Coastline Backdrop */}
        <div className="pointer-events-none absolute inset-0">
          <img
            src={SOCOTRA_SECTIONS_BANNER}
            alt="جزيرة سقطرى وشجرة دم الأخوين"
            className="h-full w-full object-cover object-[20%_35%]"
          />
          <div
            className="absolute inset-0"
            style={{
              background:
                'linear-gradient(180deg, rgba(8,66,32,0.58) 0%, rgba(11,84,40,0.68) 55%, rgba(8,54,28,0.82) 100%)',
            }}
          />
        </div>

        <div className="container-market relative z-10 pt-10 pb-16 sm:pt-16 sm:pb-22 lg:pt-20 lg:pb-24">
          <div className="mx-auto max-w-4xl text-center">
            <motion.div
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.28, ease: MARKET_EASE }}
              className="mb-4 inline-flex items-center gap-2 rounded-full border border-white/30 bg-white/15 px-4 py-1.5 text-xs font-extrabold text-[#FFF3C4] shadow-sm backdrop-blur-md sm:text-sm"
            >
              <MapPin className="h-4 w-4 text-[#E9A83A]" />
              <span>{isEn ? t('heroBadge') : homeContent.hero_badge}</span>
            </motion.div>

            <motion.h1
              initial={{ opacity: 0, y: 18 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.32, delay: 0.06, ease: MARKET_EASE }}
              className="text-3xl font-black leading-tight tracking-tight text-white drop-shadow-[0_3px_14px_rgba(0,0,0,0.35)] sm:text-5xl lg:text-[54px]"
            >
              {isEn ? t('heroTitleMain') : homeContent.hero_title_main}{' '}
              <span className="text-[#FFE07D]">
                {isEn ? t('heroTitleAccent') : homeContent.hero_title_accent}
              </span>
            </motion.h1>

            <motion.p
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.32, delay: 0.12, ease: MARKET_EASE }}
              className="mx-auto mt-3.5 max-w-2xl text-sm font-semibold leading-relaxed text-white/90 sm:text-lg"
            >
              {isEn ? t('heroSubtitle') : homeContent.hero_subtitle}
            </motion.p>

            {/* Floating Signature Luxury Search Pill Card */}
            <motion.form
              onSubmit={handleHeroSearch}
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.34, delay: 0.18, ease: MARKET_EASE }}
              className="mt-7 rounded-[26px] border-2 border-white/60 bg-white/95 p-2.5 text-[#162720] shadow-[0_20px_48px_rgba(7,35,19,0.28)] backdrop-blur-md sm:p-3"
            >
              <div className="grid grid-cols-1 gap-2.5 md:grid-cols-12">
                <div className="relative md:col-span-5">
                  <Search className="pointer-events-none absolute right-3.5 top-1/2 h-5 w-5 -translate-y-1/2 text-[#1E8E3E]" />
                  <input
                    type="text"
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    placeholder={
                      isEn ? t('searchPlaceholder') : homeContent.hero_search_placeholder
                    }
                    className="h-12 w-full rounded-2xl border border-[#DCEAE0] bg-[#F7FAF7] pr-11 pl-4 text-sm font-semibold text-[#162720] placeholder:text-[#7B8B84] focus:border-[#1E8E3E] focus:bg-white focus:outline-none"
                  />
                </div>

                <div className="md:col-span-3">
                  <select
                    value={selectedSection}
                    onChange={(e) =>
                      setSelectedSection(e.target.value as SectionType | '')
                    }
                    aria-label="اختر القسم"
                    className="h-12 w-full rounded-2xl border border-[#DCEAE0] bg-[#F7FAF7] px-3.5 text-sm font-bold text-[#162720] focus:border-[#1E8E3E] focus:bg-white focus:outline-none"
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
                    className="h-12 w-full rounded-2xl border border-[#DCEAE0] bg-[#F7FAF7] px-3.5 text-sm font-bold text-[#162720] focus:border-[#1E8E3E] focus:bg-white focus:outline-none"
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
                    className="h-12 w-full rounded-2xl text-sm font-black"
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
              className="mt-6 flex flex-wrap items-center justify-center gap-2.5 sm:gap-3"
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
              <button
                type="button"
                onClick={openSectionsDrawer}
                className="socotra-pill-green inline-flex items-center gap-2 rounded-full border border-white/40 px-5 py-3 text-sm font-black text-white transition hover:brightness-110 active:scale-[0.98]"
              >
                <LayoutGrid className="h-5 w-5 text-[#D8FDE0]" />
                {isEn ? 'All 20 Sections' : 'جميع الأقسام (20)'}
              </button>
              <Link to="/map">
                <Button
                  variant="ghost"
                  size="lg"
                  className="rounded-full border border-white/35 bg-[#083B1E]/60 text-white backdrop-blur-md hover:bg-[#083B1E]/85 hover:text-white"
                  icon={<Satellite className="h-5 w-5 text-[#FFE07D]" />}
                >
                  {t('liveSatelliteMap')}
                </Button>
              </Link>
            </motion.div>

            <div className="mt-7 flex flex-wrap items-center justify-center gap-5 text-xs font-bold text-white/90 sm:text-sm">
              <span className="inline-flex items-center gap-1.5">
                <ShieldCheck className="h-4 w-4 text-[#FFE07D]" />
                إعلانات مراجَعة ومعتمدة
              </span>
              <span className="inline-flex items-center gap-1.5">
                <MapPin className="h-4 w-4 text-[#FFE07D]" />
                تغطية شاملة لمناطق سقطرى ({regions.length || 12} منطقة)
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Sparkles className="h-4 w-4 text-[#FFE07D]" />
                دعم الريال اليمني والسعودي والدرهم والدولار
              </span>
            </div>
          </div>
        </div>

        {/* Signature Smooth Convex Pearl Wave Divider into Content */}
        <svg
          viewBox="0 0 1440 54"
          preserveAspectRatio="none"
          className="pointer-events-none absolute -bottom-[1px] left-0 h-8 w-full sm:h-12"
          aria-hidden="true"
        >
          <path
            d="M0,54 L0,28 Q720,-22 1440,28 L1440,54 Z"
            fill="var(--color-bg)"
          />
        </svg>
      </section>

      {/* QUICK VISUAL GUIDE STRIP: DESKTOP ENTRY CARDS (Mobile uses the signature 2x3 tiles above) */}
      <section className="container-market relative z-20 -mt-6 hidden pb-2 lg:block">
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

      {/* ALL 20 MARKETPLACE SECTIONS UNIFIED TOGETHER IN SIGNATURE SOCOTRA STYLE */}
      <section className="container-market py-8 sm:py-10">
        <RevealOnScroll>
          <div className="rounded-[28px] border border-[#DFECE2] bg-white p-4 shadow-[0_8px_28px_rgba(15,23,42,0.06)] sm:p-5">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="socotra-pill-green flex h-11 w-11 items-center justify-center rounded-2xl text-white">
                  <LayoutGrid className="h-5 w-5" />
                </div>
                <div>
                  <h2 className="text-base font-black text-[#0D5229] sm:text-lg">
                    {t('allSectionsTitle')} ({activeSectionKeys.length})
                  </h2>
                  <p className="text-[11px] font-semibold text-[#616E6A]">
                    {t('allSectionsSub')}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={openSectionsDrawer}
                  className="socotra-pill-green inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-black text-white transition hover:brightness-105 active:scale-[0.98]"
                >
                  <LayoutGrid className="h-3.5 w-3.5 text-[#D8FDE0]" />
                  {t('openSideMenu')}
                </button>
                <Link
                  to="/search"
                  className="hidden items-center gap-1 rounded-full border border-[#D8E8DD] bg-[#F7FAF7] px-3.5 py-2 text-xs font-extrabold text-[#0E6A30] transition hover:border-[#22A047] hover:bg-[#EEFAEF] sm:inline-flex"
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
              <div className="space-y-2.5">
                <div className="flex justify-end">
                  <button
                    type="button"
                    onClick={() => setShouldMountMap(false)}
                    className="rounded-full border border-[#CBE6D2] bg-white px-3.5 py-1.5 text-xs font-extrabold text-[#0D5229] hover:bg-[#EEFAEF]"
                  >
                    إخفاء الخريطة
                  </button>
                </div>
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
              </div>
            ) : (
              <div className="flex flex-col items-center justify-center gap-3 rounded-2xl border border-[#DCE4DF] bg-gradient-to-br from-[#0B2E1C] via-[#0F4929] to-[#176838] px-5 py-10 text-center text-white">
                <Satellite className="h-9 w-9 text-[#E9A83A]" />
                <p className="text-sm font-black">
                  خريطة سقطرى المباشرة بالقمر الصناعي جاهزة عند الطلب
                </p>
                <p className="max-w-md text-xs text-white/80">
                  أخفينا الخريطة تلقائياً لسرعة التصفح وتوفير الإنترنت — اضغط أدناه لإظهارها متى ما رغبت.
                </p>
                <button
                  type="button"
                  onClick={() => setShouldMountMap(true)}
                  className="socotra-pill-green inline-flex items-center gap-2 rounded-full border border-white/30 px-6 py-2.5 text-xs font-black text-white shadow-lg"
                >
                  <Satellite className="h-4 w-4 text-[#FFE066]" />
                  إظهار خريطة سقطرى المباشرة الآن
                </button>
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
