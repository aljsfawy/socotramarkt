import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Briefcase,
  Car,
  ChevronLeft,
  Coins,
  Globe,
  Headphones,
  Heart,
  Home as HomeIcon,
  Info,
  LayoutDashboard,
  LayoutGrid,
  LogOut,
  MapPin,
  Menu,
  MessageCircle,
  Moon,
  PlusCircle,
  Satellite,
  Search,
  ShieldCheck,
  ShoppingCart,
  Smartphone,
  Store as StoreIcon,
  Sun,
  TrendingUp,
  User as UserIcon,
  Users,
  X,
  Zap,
} from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { useCart } from '../../contexts/CartContext';
import { useFavorites } from '../../contexts/FavoritesContext';
import { useTheme } from '../../contexts/ThemeContext';
import { useLanguage } from '../../contexts/LanguageContext';
import {
  useCurrency,
  type DisplayCurrencyMode,
} from '../../contexts/CurrencyContext';
import { useSectionsDrawer } from '../layout/SectionsDrawer';
import { usePlatformSettings } from '../../contexts/PlatformSettingsContext';
import { SOCOTRA_SECTIONS_BANNER } from '../../lib/sectionVisuals';
import {
  DEFAULT_YEMEN_MARKET_RATES,
  fetchLiveMarketsSnapshot,
} from '../../services/marketRatesService';
import { MARKET_EASE } from '../motion/MotionPrimitives';
import { cn } from '../../lib/utils';

interface MobileHomeHeroProps {
  query: string;
  onQueryChange: (val: string) => void;
  onSearchSubmit: (e: React.FormEvent) => void;
  sectionsCount: number;
}

export const MobileHomeHero: React.FC<MobileHomeHeroProps> = ({
  query,
  onQueryChange,
  onSearchSubmit,
  sectionsCount,
}) => {
  const navigate = useNavigate();
  const { user, profile, managedStores, isSuperAdmin, canModerate, signOut } = useAuth();
  const { totalCount: cartCount, openDrawer: openCart } = useCart();
  const { favoriteIds } = useFavorites();
  const { isDark, toggleTheme } = useTheme();
  const { isEn, toggleLang, t } = useLanguage();
  const { displayCurrency, setDisplayCurrency } = useCurrency();
  const { openDrawer: openSections } = useSectionsDrawer();
  const { identity } = usePlatformSettings();

  const [menuOpen, setMenuOpen] = useState(false);
  const [tempC, setTempC] = useState<number>(27);
  const [usdAden, setUsdAden] = useState<number>(
    DEFAULT_YEMEN_MARKET_RATES.aden_socotra.usd_sell
  );

  useEffect(() => {
    let active = true;
    Promise.allSettled([
      fetch(
        'https://api.open-meteo.com/v1/forecast?latitude=12.65&longitude=54.02&current=temperature_2m'
      ).then((r) => (r.ok ? r.json() : null)),
      fetchLiveMarketsSnapshot(),
    ]).then(([weatherRes, marketsRes]) => {
      if (!active) return;
      if (
        weatherRes.status === 'fulfilled' &&
        typeof weatherRes.value?.current?.temperature_2m === 'number'
      ) {
        setTempC(Math.round(weatherRes.value.current.temperature_2m));
      }
      if (marketsRes.status === 'fulfilled') {
        setUsdAden(marketsRes.value.yemenMarket.aden_socotra.usd_sell);
      }
    });
    return () => {
      active = false;
    };
  }, []);

  const handleSignOut = async () => {
    setMenuOpen(false);
    await signOut();
    navigate('/');
  };

  return (
    <div className="relative overflow-hidden bg-[#F5F9F5] pb-5 lg:hidden">
      {/* 1. IMMERSIVE FULL-BLEED SCENIC SOCOTRA DRAGON'S BLOOD TREE HERO */}
      <div className="relative h-[345px] w-full overflow-hidden bg-[#0E5D2E] sm:h-[380px]">
        <img
          src={SOCOTRA_SECTIONS_BANNER}
          alt="جزيرة سقطرى وشجرة دم الأخوين"
          className="h-full w-full object-cover object-[14%_32%]"
        />

        {/* Soft bright sunlit top-right sky glow behind Brand Logo */}
        <div
          className="pointer-events-none absolute inset-0"
          style={{
            background:
              'radial-gradient(ellipse 68% 42% at 88% 8%, rgba(255,255,255,0.92) 0%, rgba(255,255,255,0.52) 55%, rgba(255,255,255,0) 100%)',
          }}
        />

        {/* Deep coastal emerald veil on right & bottom for crisp Arabic headline legibility */}
        <div
          className="pointer-events-none absolute inset-0"
          style={{
            background:
              'linear-gradient(180deg, rgba(6,44,22,0.06) 0%, rgba(6,52,26,0.22) 38%, rgba(7,60,28,0.72) 78%, rgba(8,66,30,0.92) 100%)',
          }}
        />

        {/* Top Floating Controls Row */}
        <div className="relative z-20 flex items-start justify-between px-4 pt-3.5">
          {/* Top-Right (RTL Start): Official Brand Lockup */}
          <Link to="/" className="flex items-center gap-2 focus:outline-none">
            <img
              src={identity.logo_url || '/app-icon-192.png'}
              alt={identity.name_ar}
              className="h-11 w-11 rounded-2xl object-cover shadow-md ring-2 ring-white"
            />
            <div className="leading-tight">
              <span className="block text-[20px] font-black tracking-tight text-[#0D622F] drop-shadow-[0_1px_2px_rgba(255,255,255,0.95)]">
                {identity.name_ar || 'سوق سقطرى'}
              </span>
              <span className="block font-latin text-[10px] font-black tracking-[0.14em] text-[#116E35] uppercase">
                {identity.name_en || 'SOCOTRA MARKET'}
              </span>
            </div>
          </Link>

          {/* Top-Left (RTL End): Signature Round Green Hamburger Menu + Cart */}
          <div className="flex items-center gap-2">
            {cartCount > 0 && (
              <button
                type="button"
                onClick={openCart}
                aria-label="سلة المشتريات"
                className="relative flex h-10 w-10 items-center justify-center rounded-full bg-white/90 text-[#0D622F] shadow-md backdrop-blur-md active:scale-95"
              >
                <ShoppingCart className="h-4.5 w-4.5" />
                <span className="absolute -top-1 -left-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-[#E9A83A] px-1 font-latin text-[10px] font-black text-[#123D32]">
                  {cartCount}
                </span>
              </button>
            )}
            <button
              type="button"
              onClick={() => setMenuOpen(true)}
              aria-label="فتح القائمة الرئيسية"
              className="flex h-11 w-11 items-center justify-center rounded-full bg-[#0E6A30] text-white shadow-[0_6px_18px_rgba(8,66,30,0.4)] ring-2 ring-white/35 transition active:scale-95"
            >
              <Menu className="h-5.5 w-5.5" />
            </button>
          </div>
        </div>

        {/* Floating Frosted Glass Live FX & Weather Pill (Under Brand Logo on Right) */}
        <div className="relative z-20 mt-2.5 flex justify-start px-4">
          <div className="inline-flex items-center gap-2 rounded-full border border-white/80 bg-white/88 px-3 py-1.5 text-[11px] font-extrabold text-[#123D28] shadow-[0_6px_18px_rgba(10,55,28,0.18)] backdrop-blur-md">
            <Link
              to="/markets"
              className="inline-flex items-center gap-1 hover:text-[#0E6A30]"
            >
              <TrendingUp className="h-3.5 w-3.5 text-[#1A943B]" />
              <span>{isEn ? 'FX:' : 'صرف عدن وسقطرى:'}</span>
              <span className="font-latin font-black text-[#0D622F]">
                1$={usdAden.toLocaleString('en-US')}
              </span>
            </Link>
            <span className="h-3.5 w-[1px] bg-[#C8DCD0]" />
            <Link
              to="/map"
              className="inline-flex items-center gap-1 hover:text-[#0E6A30]"
            >
              <span>{isEn ? 'Hadibo' : 'حديبو'}</span>
              <span className="font-latin font-black text-[#0D622F]">{tempC}°C</span>
              <Sun className="h-3.5 w-3.5 fill-[#F6B92E] text-[#F29F05]" />
            </Link>
          </div>
        </div>

        {/* Hero Headline Positioned Right-Aligned Beside Dragon's Blood Tree */}
        <div className="relative z-10 mt-5 px-4 text-right">
          <div className="mr-auto max-w-[74%] sm:max-w-[66%]">
            <h1 className="text-[24px] font-black leading-[1.22] tracking-tight text-white drop-shadow-[0_3px_12px_rgba(0,0,0,0.45)] sm:text-[28px]">
              {isEn ? 'Socotra Online Market' : 'سوق سقطرى الإلكتروني'}
              <span className="mt-0.5 block text-[#FFE066]">
                {isEn ? 'Used, Lands & Real Estate' : 'للمستعمل والأراضي'}
              </span>
              <span className="block text-[#FFE066]">
                {isEn ? '& Verified Stores' : 'والعقارات'}
              </span>
            </h1>
          </div>

          <p className="mt-3 text-center text-[12px] font-extrabold text-white/95 drop-shadow-[0_2px_6px_rgba(0,0,0,0.5)]">
            {isEn
              ? 'Buy & sell safely in Hadibo, Qalansiyah & all of Socotra'
              : 'بيع واشترِ بسهولة وأمان في حديبو وقلنسية وجميع مناطق سقطرى'}
          </p>
          {/* Thin Golden Accent Arc */}
          <div className="mx-auto mt-1.5 h-[3px] w-24 rounded-full bg-gradient-to-r from-transparent via-[#FFE066] to-transparent" />
        </div>

        {/* Lush Botanical Green Leaf Accents Framing Lower Corners */}
        <svg
          viewBox="0 0 90 90"
          className="pointer-events-none absolute -bottom-2 -right-2 z-10 h-20 w-20 opacity-90"
          aria-hidden="true"
        >
          <path d="M90,90 C54,84 26,60 16,24 C48,30 76,54 90,90 Z" fill="#1E8E3E" />
          <path d="M90,90 C68,66 60,36 68,6 C84,28 94,58 90,90 Z" fill="#46B849" />
          <path d="M90,90 C50,90 22,82 0,62 C32,56 64,68 90,90 Z" fill="#126A2E" />
        </svg>
        <svg
          viewBox="0 0 90 90"
          className="pointer-events-none absolute -bottom-2 -left-2 z-10 h-20 w-20 -scale-x-100 opacity-90"
          aria-hidden="true"
        >
          <path d="M90,90 C54,84 26,60 16,24 C48,30 76,54 90,90 Z" fill="#1E8E3E" />
          <path d="M90,90 C68,66 60,36 68,6 C84,28 94,58 90,90 Z" fill="#46B849" />
          <path d="M90,90 C50,90 22,82 0,62 C32,56 64,68 90,90 Z" fill="#126A2E" />
        </svg>
      </div>

      {/* 2. FLOATING WHITE CAPSULE SEARCH BAR OVERLAPPING HERO SEAM */}
      <form
        onSubmit={onSearchSubmit}
        className="relative z-20 -mt-7 px-3.5"
      >
        <div className="flex h-[52px] items-center rounded-full border-2 border-white bg-white px-3.5 shadow-[0_10px_28px_rgba(12,68,34,0.16)] focus-within:border-[#4CC153]">
          <button
            type="submit"
            aria-label="بحث"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-[#0E6A30] transition hover:bg-[#EEFAEF]"
          >
            <Search className="h-5 w-5 stroke-[2.4]" />
          </button>
          <input
            type="search"
            value={query}
            onChange={(e) => onQueryChange(e.target.value)}
            placeholder={
              isEn
                ? 'Search (e.g. land in Hadibo, iPhone, apartment)'
                : 'ابحث عن (مثال: أرض في حديبو، آيفون، شقة للإيجار)'
            }
            className="h-full w-full bg-transparent pr-1.5 pl-2 text-[13px] font-bold text-[#162720] placeholder:text-[#7E8F87] focus:outline-none"
          />
        </div>
      </form>

      {/* 3. SIGNATURE 2×3 QUICK-CATEGORY GRID (6 CLEAN TILES ABOVE THE FOLD) */}
      <div className="relative z-10 mt-4 px-3.5">
        <div className="grid grid-cols-3 gap-2.5">
          {/* Tile 1: Highlighted Lime-Green "جميع الأقسام (20)" */}
          <button
            type="button"
            onClick={openSections}
            className="group relative flex h-[66px] items-center justify-between gap-1 overflow-hidden rounded-[20px] border-2 border-[#36A844] px-2.5 text-right shadow-[0_8px_20px_rgba(34,160,71,0.20)] transition active:scale-[0.97]"
            style={{
              background: 'linear-gradient(135deg, #D9FABF 0%, #BEF092 100%)',
            }}
          >
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#0F6E32] text-white shadow-sm">
              <LayoutGrid className="h-5 w-5 text-[#FFE066]" />
            </span>
            <span className="min-w-0 flex-1 text-[11.5px] font-black leading-tight text-[#0A4D23]">
              {isEn ? `Sections (${sectionsCount})` : `جميع الأقسام (${sectionsCount})`}
            </span>
          </button>

          {/* Tile 2: الأراضي */}
          <Link
            to="/section/lands"
            className="flex h-[66px] items-center justify-center gap-1.5 rounded-[20px] border border-[#E5EFE8] bg-white px-2 text-right shadow-[0_6px_16px_rgba(15,23,42,0.055)] transition hover:border-[#6BC644] active:scale-[0.97]"
          >
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#E8F8E5] text-[#1D8C3B]">
              <MapPin className="h-5 w-5 fill-[#EF4444]/15 text-[#1D8C3B]" />
            </span>
            <span className="min-w-0 text-[12px] font-black leading-tight text-[#162720]">
              {isEn ? 'Lands' : 'الأراضي'}
            </span>
          </Link>

          {/* Tile 3: العقارات للإيجار */}
          <Link
            to="/section/real_estate_rent"
            className="flex h-[66px] items-center justify-center gap-1.5 rounded-[20px] border border-[#E5EFE8] bg-white px-2 text-right shadow-[0_6px_16px_rgba(15,23,42,0.055)] transition hover:border-[#6BC644] active:scale-[0.97]"
          >
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#FFF3DF] text-[#D97706]">
              <HomeIcon className="h-5 w-5" />
            </span>
            <span className="min-w-0 text-[11.5px] font-black leading-tight text-[#162720]">
              {isEn ? 'Rentals' : 'العقارات للإيجار'}
            </span>
          </Link>

          {/* Tile 4: المواد والخدمات */}
          <Link
            to="/section/groceries"
            className="flex h-[66px] items-center justify-center gap-1.5 rounded-[20px] border border-[#E5EFE8] bg-white px-2 text-right shadow-[0_6px_16px_rgba(15,23,42,0.055)] transition hover:border-[#6BC644] active:scale-[0.97]"
          >
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#E6F9EB] text-[#178A3C]">
              <ShoppingCart className="h-5 w-5" />
            </span>
            <span className="min-w-0 text-[11.5px] font-black leading-tight text-[#162720]">
              {isEn ? 'Goods & Services' : 'المواد والخدمات'}
            </span>
          </Link>

          {/* Tile 5: الوظائف وفرص العمل */}
          <Link
            to="/section/jobs"
            className="flex h-[66px] items-center justify-center gap-1.5 rounded-[20px] border border-[#E5EFE8] bg-white px-2 text-right shadow-[0_6px_16px_rgba(15,23,42,0.055)] transition hover:border-[#6BC644] active:scale-[0.97]"
          >
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#E9F7EC] text-[#0E6A30]">
              <Briefcase className="h-5 w-5" />
            </span>
            <span className="min-w-0 text-[11.5px] font-black leading-tight text-[#162720]">
              {isEn ? 'Jobs & Work' : 'الوظائف وفرص العمل'}
            </span>
          </Link>

          {/* Tile 6: المركبات */}
          <Link
            to="/section/spare_parts"
            className="flex h-[66px] items-center justify-center gap-1.5 rounded-[20px] border border-[#E5EFE8] bg-white px-2 text-right shadow-[0_6px_16px_rgba(15,23,42,0.055)] transition hover:border-[#6BC644] active:scale-[0.97]"
          >
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#E6F2EE] text-[#123D32]">
              <Car className="h-5 w-5" />
            </span>
            <span className="min-w-0 text-[12px] font-black leading-tight text-[#162720]">
              {isEn ? 'Vehicles' : 'المركبات'}
            </span>
          </Link>
        </div>
      </div>

      {/* 4. 4-COLUMN TRUST & VALUE MICRO-STRIP */}
      <div className="relative z-10 mt-5 px-2.5">
        <div className="grid grid-cols-4 divide-x divide-x-reverse divide-[#D8E9DD] text-center">
          <div className="flex flex-col items-center px-1">
            <Users className="h-5.5 w-5.5 text-[#0E6A30]" />
            <span className="mt-1.5 text-[10.5px] font-extrabold leading-tight text-[#1C3227]">
              {isEn ? 'Socotra Community' : 'مجتمع سقطري متكامل'}
            </span>
          </div>
          <div className="flex flex-col items-center px-1">
            <Zap className="h-5.5 w-5.5 fill-[#0E6A30] text-[#0E6A30]" />
            <span className="mt-1.5 text-[10.5px] font-extrabold leading-tight text-[#1C3227]">
              {isEn ? 'Fast & Easy Posting' : 'نشر سريع وسهل'}
            </span>
          </div>
          <div className="flex flex-col items-center px-1">
            <Headphones className="h-5.5 w-5.5 text-[#0E6A30]" />
            <span className="mt-1.5 text-[10.5px] font-extrabold leading-tight text-[#1C3227]">
              {isEn ? 'Support & Help' : 'دعم فني ومساعدة'}
            </span>
          </div>
          <div className="flex flex-col items-center px-1">
            <ShieldCheck className="h-5.5 w-5.5 text-[#0E6A30]" />
            <span className="mt-1.5 text-[10.5px] font-extrabold leading-tight text-[#1C3227]">
              {isEn ? 'Safe & Trusted' : 'موقع آمن وموثوق'}
            </span>
          </div>
        </div>
      </div>

      {/* 5. PROMINENT FULL-WIDTH GLOSSY GREEN CTA PILL ("أضف إعلانك الآن") WITH LEAF ACCENTS */}
      <div className="relative mt-5 px-5">
        {/* Soft Botanical Leaves Framing Left & Right Edges */}
        <svg
          viewBox="0 0 70 90"
          className="pointer-events-none absolute -right-2 -bottom-4 h-20 w-16 opacity-80"
          aria-hidden="true"
        >
          <path d="M70,90 C42,84 18,62 10,24 C38,32 60,54 70,90 Z" fill="#46B849" />
          <path d="M70,90 C54,68 48,38 56,6 C68,28 74,58 70,90 Z" fill="#8DD558" />
        </svg>
        <svg
          viewBox="0 0 70 90"
          className="pointer-events-none absolute -left-2 -bottom-4 h-20 w-16 -scale-x-100 opacity-80"
          aria-hidden="true"
        >
          <path d="M70,90 C42,84 18,62 10,24 C38,32 60,54 70,90 Z" fill="#46B849" />
          <path d="M70,90 C54,68 48,38 56,6 C68,28 74,58 70,90 Z" fill="#8DD558" />
        </svg>

        <Link
          to="/listings/new"
          className="socotra-pill-green relative z-10 flex h-[54px] w-full items-center justify-between rounded-full px-3 text-white transition hover:brightness-105 active:scale-[0.98]"
        >
          <span className="h-8 w-8 shrink-0" aria-hidden="true" />
          <span className="inline-flex items-center gap-2 text-[17px] font-black tracking-tight">
            <span>{isEn ? 'Post Your Ad Now' : 'أضف إعلانك الآن'}</span>
            <PlusCircle className="h-6 w-6 stroke-[2.3]" />
          </span>
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#C6F49B] text-[#0B5B27] shadow-xs">
            <ChevronLeft className="h-5 w-5 stroke-[2.8]" />
          </span>
        </Link>
      </div>

      {/* 6. COMPACT SWIPEABLE QUICK SHORTCUTS (So every platform tab is 1 tap away on phones too!) */}
      <div className="no-scrollbar relative z-10 mt-4 flex flex-nowrap items-center gap-2 overflow-x-auto px-3.5 pb-1">
        <Link
          to="/markets"
          className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-[#DCECE0] bg-white px-3.5 py-1.5 text-xs font-extrabold text-[#0E5B2D] shadow-xs"
        >
          <TrendingUp className="h-3.5 w-3.5 text-[#1E8E3E]" />
          <span>{isEn ? 'FX & Gold' : 'الصرف والذهب'}</span>
          <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-[#22C55E]" />
        </Link>
        <Link
          to="/map"
          className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-[#DCECE0] bg-white px-3.5 py-1.5 text-xs font-extrabold text-[#0E5B2D] shadow-xs"
        >
          <Satellite className="h-3.5 w-3.5 text-[#1E8E3E]" />
          <span>{t('socotraMap')}</span>
        </Link>
        <Link
          to="/stores"
          className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-[#DCECE0] bg-white px-3.5 py-1.5 text-xs font-extrabold text-[#0E5B2D] shadow-xs"
        >
          <StoreIcon className="h-3.5 w-3.5 text-[#1E8E3E]" />
          <span>{t('stores')}</span>
        </Link>
        <Link
          to="/app"
          className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-[#E9A83A]/70 bg-[#FFF8E6] px-3.5 py-1.5 text-xs font-extrabold text-[#8E5904] shadow-xs"
        >
          <Smartphone className="h-3.5 w-3.5 text-[#C58107]" />
          <span>{t('downloadAppTab')}</span>
        </Link>
        <Link
          to={user ? '/messages' : '/auth'}
          className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-[#DCECE0] bg-white px-3.5 py-1.5 text-xs font-extrabold text-[#0E5B2D] shadow-xs"
        >
          <MessageCircle className="h-3.5 w-3.5 text-[#1E8E3E]" />
          <span>{isEn ? 'Messages' : 'المحادثات'}</span>
        </Link>
      </div>

      {/* SLIDE-OUT MOBILE MENU DRAWER (Triggered by Top-Left Round Green Hamburger Button) */}
      <AnimatePresence>
        {menuOpen && (
          <div className="fixed inset-0 z-50 flex justify-end" role="dialog" aria-modal="true">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setMenuOpen(false)}
              className="fixed inset-0 bg-[#071D17]/65 backdrop-blur-md"
            />
            <motion.aside
              initial={{ x: '-100%' }}
              animate={{ x: 0 }}
              exit={{ x: '-100%' }}
              transition={{ duration: 0.26, ease: MARKET_EASE }}
              className="relative z-10 flex h-full w-[310px] max-w-[86vw] flex-col overflow-hidden rounded-r-[28px] bg-white shadow-2xl"
            >
              <div className="socotra-pill-green flex items-center justify-between px-4 py-4 text-white">
                <div className="flex items-center gap-2.5">
                  <img
                    src="/app-icon-192.png"
                    alt="سوق سقطرى"
                    className="h-10 w-10 rounded-xl object-cover ring-2 ring-white/80"
                  />
                  <div>
                    <p className="text-sm font-black">{identity.name_ar}</p>
                    <p className="text-[11px] text-[#D7FCE0]">
                      {profile?.full_name || user?.email || 'القائمة السريعة'}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setMenuOpen(false)}
                  aria-label="إغلاق القائمة"
                  className="flex h-8 w-8 items-center justify-center rounded-full bg-white/15 text-white"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>

              <div className="flex-1 space-y-3 overflow-y-auto p-4">
                {/* Quick Settings: Currency, Language & Dark Mode */}
                <div className="grid grid-cols-3 gap-2">
                  <div className="relative">
                    <Coins className="pointer-events-none absolute right-2 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#E9A83A]" />
                    <select
                      value={displayCurrency}
                      onChange={(e) =>
                        setDisplayCurrency(e.target.value as DisplayCurrencyMode)
                      }
                      aria-label="العملة"
                      className="h-9 w-full rounded-xl border border-[#DCECE0] bg-[#F7FAF7] pr-6 pl-1 font-latin text-[11px] font-black text-[#0D5B2B]"
                    >
                      <option value="original">{isEn ? 'Auto' : 'تلقائي'}</option>
                      <option value="YER">YER</option>
                      <option value="SAR">SAR</option>
                      <option value="AED">AED</option>
                      <option value="USD">USD</option>
                    </select>
                  </div>
                  <button
                    type="button"
                    onClick={toggleLang}
                    className="flex h-9 items-center justify-center gap-1 rounded-xl border border-[#DCECE0] bg-[#F7FAF7] text-xs font-black text-[#0D5B2B]"
                  >
                    <Globe className="h-3.5 w-3.5 text-[#1E8E3E]" />
                    {isEn ? 'عربي' : 'EN'}
                  </button>
                  <button
                    type="button"
                    onClick={toggleTheme}
                    className="flex h-9 items-center justify-center gap-1 rounded-xl border border-[#DCECE0] bg-[#F7FAF7] text-xs font-black text-[#0D5B2B]"
                  >
                    {isDark ? (
                      <Sun className="h-4 w-4 text-[#E9A83A]" />
                    ) : (
                      <Moon className="h-4 w-4 text-[#0D5B2B]" />
                    )}
                    {isDark ? 'نهاري' : 'ليلي'}
                  </button>
                </div>

                {/* Primary Links */}
                <div className="space-y-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      setMenuOpen(false);
                      openSections();
                    }}
                    className="socotra-pill-green flex w-full items-center gap-2.5 rounded-2xl px-3.5 py-2.5 text-sm font-black text-white"
                  >
                    <LayoutGrid className="h-4.5 w-4.5 text-[#D8FDE0]" />
                    <span>جميع الأقسام ({sectionsCount})</span>
                  </button>

                  {[
                    { to: '/stores', label: t('stores'), icon: StoreIcon },
                    { to: '/markets', label: 'أسعار الصرف والذهب والفضة', icon: TrendingUp },
                    { to: '/map', label: 'خريطة سقطرى بالقمر الصناعي', icon: Satellite },
                    { to: '/app', label: 'تحميل التطبيق الرسمي (APK / iOS)', icon: Smartphone },
                    { to: user ? '/messages' : '/auth', label: 'المحادثات الفورية', icon: MessageCircle },
                    { to: user ? '/dashboard?tab=favorites' : '/auth', label: `المفضلة (${favoriteIds.size})`, icon: Heart },
                    { to: '/search', label: 'البحث المتقدم', icon: Search },
                    { to: '/about', label: 'عن المنصة ومن نحن', icon: Info },
                  ].map((item) => {
                    const Icon = item.icon;
                    return (
                      <Link
                        key={item.to}
                        to={item.to}
                        onClick={() => setMenuOpen(false)}
                        className="flex items-center gap-2.5 rounded-2xl border border-[#E9F2EC] bg-[#F8FBF8] px-3.5 py-2.5 text-sm font-bold text-[#162720] hover:border-[#6BC644] hover:bg-[#EEFAEF]"
                      >
                        <Icon className="h-4 w-4 text-[#16813B]" />
                        <span>{item.label}</span>
                      </Link>
                    );
                  })}

                  <button
                    type="button"
                    onClick={() => {
                      setMenuOpen(false);
                      openCart();
                    }}
                    className="flex w-full items-center justify-between rounded-2xl border border-[#E9F2EC] bg-[#F8FBF8] px-3.5 py-2.5 text-sm font-bold text-[#162720]"
                  >
                    <span className="inline-flex items-center gap-2.5">
                      <ShoppingCart className="h-4 w-4 text-[#16813B]" />
                      سلة المشتريات
                    </span>
                    {cartCount > 0 && (
                      <span className="rounded-full bg-[#0E6A30] px-2 py-0.5 font-latin text-xs font-black text-white">
                        {cartCount}
                      </span>
                    )}
                  </button>
                </div>

                {/* User / Admin Actions */}
                <div className="space-y-1.5 border-t border-[#E6EFE8] pt-3">
                  {user ? (
                    <>
                      <Link
                        to="/dashboard"
                        onClick={() => setMenuOpen(false)}
                        className="flex items-center gap-2.5 rounded-2xl bg-[#EEF9EF] px-3.5 py-2.5 text-sm font-extrabold text-[#0D5B2B]"
                      >
                        <LayoutDashboard className="h-4 w-4" />
                        لوحة المستخدم وإعلاناتي
                      </Link>
                      <Link
                        to={managedStores.length > 0 ? '/store-dashboard' : '/stores/new'}
                        onClick={() => setMenuOpen(false)}
                        className="flex items-center gap-2.5 rounded-2xl bg-[#FFF8E6] px-3.5 py-2.5 text-sm font-extrabold text-[#8E5904]"
                      >
                        <StoreIcon className="h-4 w-4" />
                        {managedStores.length > 0 ? 'لوحة متجري / مكتبي' : 'افتح متجرك الآن'}
                      </Link>
                      {canModerate && (
                        <Link
                          to="/admin"
                          onClick={() => setMenuOpen(false)}
                          className="flex items-center gap-2.5 rounded-2xl bg-[#0D5B2B] px-3.5 py-2.5 text-sm font-extrabold text-white"
                        >
                          <ShieldCheck className="h-4 w-4 text-[#FFE066]" />
                          {isSuperAdmin ? 'لوحة إدارة المنصة' : 'لوحة الإشراف'}
                        </Link>
                      )}
                      <button
                        type="button"
                        onClick={handleSignOut}
                        className="flex w-full items-center gap-2.5 rounded-2xl px-3.5 py-2.5 text-sm font-bold text-red-600 hover:bg-red-50"
                      >
                        <LogOut className="h-4 w-4" />
                        تسجيل الخروج
                      </button>
                    </>
                  ) : (
                    <Link
                      to="/auth"
                      onClick={() => setMenuOpen(false)}
                      className={cn(
                        'socotra-pill-green flex w-full items-center justify-center gap-2 rounded-full py-3 text-sm font-black text-white'
                      )}
                    >
                      <UserIcon className="h-4 w-4" />
                      تسجيل الدخول / إنشاء حساب
                    </Link>
                  )}
                </div>
              </div>
            </motion.aside>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
};
