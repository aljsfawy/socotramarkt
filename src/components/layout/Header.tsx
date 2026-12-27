import React, { useEffect, useRef, useState } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import {
  ChevronDown,
  Coins,
  Compass,
  Globe,
  Headphones,
  Heart,
  Home,
  Info,
  LayoutDashboard,
  LayoutGrid,
  LogOut,
  Menu,
  MessageCircle,
  PlusCircle,
  Satellite,
  Search,
  ShieldCheck,
  ShoppingCart,
  Smartphone,
  Store,
  TrendingUp,
  User as UserIcon,
  X,
} from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { useFavorites } from '../../contexts/FavoritesContext';
import { useCart } from '../../contexts/CartContext';
import { useLanguage } from '../../contexts/LanguageContext';
import {
  useCurrency,
  type DisplayCurrencyMode,
} from '../../contexts/CurrencyContext';
import { NotificationBell } from '../notifications/NotificationBell';
import { useSectionsDrawer } from './SectionsDrawer';
import { BrandLogo } from '../ui/BrandLogo';
import { Button } from '../ui/Button';
import { MARKET_EASE } from '../motion/MotionPrimitives';
import { cn } from '../../lib/utils';

const CURRENCY_OPTIONS: { value: DisplayCurrencyMode; labelAr: string; labelEn: string }[] = [
  { value: 'original', labelAr: 'تلقائي', labelEn: 'Auto' },
  { value: 'YER', labelAr: 'ريال يمني', labelEn: 'YER' },
  { value: 'SAR', labelAr: 'سعودي', labelEn: 'SAR' },
  { value: 'AED', labelAr: 'إماراتي', labelEn: 'AED' },
  { value: 'USD', labelAr: 'دولار', labelEn: 'USD' },
];

export const Header: React.FC = () => {
  const { user, profile, managedStores, isSuperAdmin, canModerate, signOut } = useAuth();
  const { favoriteIds } = useFavorites();
  const { totalCount: cartCount, openDrawer: openCart } = useCart();
  const { isEn, toggleLang, t } = useLanguage();
  const { displayCurrency, setDisplayCurrency } = useCurrency();
  const { openDrawer: openSections } = useSectionsDrawer();

  const navigate = useNavigate();
  const location = useLocation();

  const [mobileOpen, setMobileOpen] = useState(false);
  const [userMenuOpen, setUserMenuOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [scrolled, setScrolled] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  // Single authoritative source of ALL platform navigation tabs (zero duplicates)
  const navLinks = [
    { to: '/', label: t('home'), icon: Home, end: true },
    { to: '/stores', label: t('stores'), icon: Store, end: false },
    { to: '/markets', label: t('marketsTab'), icon: TrendingUp, end: false, liveDot: true },
    { to: '/map', label: t('socotraMap'), icon: Satellite, end: false },
    {
      to: '/socotra-guide',
      label: isEn ? 'Socotra Guide' : 'دليل سقطرى',
      icon: Compass,
      end: false,
    },
    { to: '/app', label: t('downloadAppTab'), icon: Smartphone, end: false, highlight: true },
    {
      to: user ? '/messages' : '/auth',
      label: isEn ? 'Messages' : 'المحادثات',
      icon: MessageCircle,
      end: false,
    },
    { to: '/search', label: t('advancedSearch'), icon: Search, end: false },
    {
      to: managedStores.length > 0 ? '/store-dashboard' : '/stores/new',
      label:
        managedStores.length > 0
          ? isEn
            ? 'My Store'
            : 'لوحة متجري'
          : isEn
          ? 'Open Store'
          : 'افتح متجرك',
      icon: Store,
      end: false,
    },
    { to: '/about', label: t('aboutUs'), icon: Info, end: false },
    ...(canModerate
      ? [
          {
            to: '/admin',
            label: isSuperAdmin
              ? isEn
                ? 'Admin Panel'
                : 'لوحة الإدارة'
              : isEn
              ? 'Moderation'
              : 'لوحة الإشراف',
            icon: ShieldCheck,
            end: false,
            highlight: true,
          },
        ]
      : []),
  ];

  // Auto-close mobile dropdown whenever route changes
  useEffect(() => {
    setMobileOpen(false);
  }, [location.pathname, location.search]);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 12);
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    const onClickOutside = (e: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setUserMenuOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setMobileOpen(false);
        setUserMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', onClickOutside);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onClickOutside);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, []);

  const handleQuickSearch = (e: React.FormEvent) => {
    e.preventDefault();
    const q = searchQuery.trim();
    navigate(q ? `/search?q=${encodeURIComponent(q)}` : '/search');
    setMobileOpen(false);
  };

  const handleSignOut = async () => {
    setUserMenuOpen(false);
    setMobileOpen(false);
    await signOut();
    navigate('/');
  };

  const openSupportChat = () => {
    setMobileOpen(false);
    window.dispatchEvent(new CustomEvent('socotra:open-support-chat'));
  };

  return (
    <header
      className={cn(
        'sticky top-0 z-40 w-full border-b transition-all duration-200',
        scrolled
          ? 'border-[#DCEAE0] bg-white/95 shadow-[0_8px_24px_rgba(15,23,42,0.06)] backdrop-blur-md'
          : 'border-[#E3EFE7] bg-white/95 backdrop-blur-sm'
      )}
    >
      {/* Signature Top Socotra Emerald-Lime Ribbon */}
      <div className="h-1 w-full bg-gradient-to-l from-[#0B5D28] via-[#2EA93F] to-[#8DD558]" />

      {/* ROW 1: Clean Brand + Desktop Search + Non-Duplicate Utility Controls */}
      <div className="container-market">
        <div className="flex h-14 items-center justify-between gap-2 sm:h-16 sm:gap-4">
          {/* Brand Logo */}
          <Link to="/" className="min-w-0 shrink-0 focus:outline-none">
            <BrandLogo />
          </Link>

          {/* Desktop/Laptop Search Bar */}
          <form
            onSubmit={handleQuickSearch}
            className="hidden max-w-md flex-1 items-center lg:flex"
          >
            <div className="relative w-full">
              <Search className="pointer-events-none absolute right-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#208568]" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={t('searchPlaceholder')}
                aria-label={t('searchPlaceholder')}
                className="h-10 w-full rounded-2xl border border-[#DCE4DF] bg-[#F6F7F5] pr-10 pl-3.5 text-sm font-medium text-[#252B29] placeholder:text-[#7D8A86] transition-all focus:border-[#208568] focus:bg-white focus:ring-4 focus:ring-[#208568]/15 focus:outline-none"
              />
            </div>
          </form>

          {/* Right/End Utility Controls — Zero Duplication with Tabs */}
          <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
            {/* Desktop/Laptop Currency Selector */}
            <div className="relative hidden items-center lg:flex">
              <Coins className="pointer-events-none absolute right-2 h-3.5 w-3.5 text-[#E9A83A]" />
              <select
                value={displayCurrency}
                onChange={(e) =>
                  setDisplayCurrency(e.target.value as DisplayCurrencyMode)
                }
                aria-label="عملة العرض"
                title="تغيير عملة العرض التلقائي"
                className="h-10 cursor-pointer rounded-xl border border-[#DCE4DF] bg-white pr-7 pl-2 font-latin text-[11px] font-extrabold text-[#123D32] transition hover:border-[#208568] focus:outline-none"
              >
                <option value="original">{isEn ? 'Auto' : 'تلقائي'}</option>
                <option value="YER">YER</option>
                <option value="SAR">SAR</option>
                <option value="AED">AED</option>
                <option value="USD">USD</option>
              </select>
            </div>

            {/* Desktop/Laptop Language Toggle */}
            <button
              type="button"
              onClick={toggleLang}
              aria-label={isEn ? 'التبديل للعربية' : 'Switch to English'}
              title={isEn ? 'التبديل إلى اللغة العربية' : 'Switch to English'}
              className="hidden h-10 items-center gap-1 rounded-xl border border-[#DCE4DF] bg-white px-2.5 font-latin text-[11px] font-black text-[#123D32] transition-colors hover:border-[#208568] lg:flex"
            >
              <Globe className="h-3.5 w-3.5 text-[#208568]" />
              <span>{isEn ? 'عربي' : 'EN'}</span>
            </button>

            {/* Shopping Cart Button (All Screens) */}
            <button
              type="button"
              onClick={openCart}
              aria-label="سلة المشتريات"
              title="سلة المشتريات"
              className="relative flex h-9 w-9 items-center justify-center rounded-xl border border-[#DCE4DF] bg-white text-[#252B29] transition-colors hover:border-[#208568] hover:text-[#123D32] sm:h-10 sm:w-10"
            >
              <ShoppingCart className="h-4 w-4" />
              {cartCount > 0 && (
                <span className="absolute -top-1 -left-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-[#123D32] px-1 font-latin text-[10px] font-extrabold text-[#E9A83A]">
                  {cartCount}
                </span>
              )}
            </button>

            {/* Real-time Notifications Bell (All Screens) */}
            <NotificationBell />

            {/* Favorites shortcut (Desktop/Laptop only) */}
            <Link
              to={user ? '/dashboard?tab=favorites' : '/auth'}
              aria-label="المفضلة"
              title="المفضلة"
              className="relative hidden h-10 w-10 items-center justify-center rounded-xl border border-[#DCE4DF] bg-white text-[#252B29] transition-colors hover:border-[#208568] hover:text-[#123D32] lg:flex"
            >
              <Heart className="h-4 w-4" />
              {favoriteIds.size > 0 && (
                <span className="absolute -top-1 -left-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-[#E9A83A] px-1 text-[10px] font-extrabold text-[#123D32]">
                  {favoriteIds.size}
                </span>
              )}
            </Link>

            {/* User Menu / Auth (Desktop/Laptop only) */}
            {user ? (
              <div className="relative hidden lg:block" ref={dropdownRef}>
                <button
                  type="button"
                  onClick={() => setUserMenuOpen((prev) => !prev)}
                  className="inline-flex h-10 items-center gap-2 rounded-xl border border-[#DCE4DF] bg-white px-3 text-sm font-semibold text-[#123D32] transition-colors hover:border-[#208568] hover:bg-[#F6F7F5]"
                >
                  <div className="flex h-6 w-6 items-center justify-center rounded-full bg-[#123D32] text-xs font-bold text-white">
                    {(profile?.full_name?.[0] || user.email?.[0] || 'م').toUpperCase()}
                  </div>
                  <span className="max-w-[110px] truncate">
                    {profile?.full_name || 'حسابي'}
                  </span>
                  <ChevronDown
                    className={cn(
                      'h-4 w-4 text-[#616E6A] transition-transform duration-200',
                      userMenuOpen && 'rotate-180'
                    )}
                  />
                </button>

                <AnimatePresence>
                  {userMenuOpen && (
                    <motion.div
                      initial={{ opacity: 0, y: 8, scale: 0.97 }}
                      animate={{ opacity: 1, y: 0, scale: 1 }}
                      exit={{ opacity: 0, y: 6, scale: 0.97 }}
                      transition={{ duration: 0.18, ease: MARKET_EASE }}
                      className="absolute left-0 mt-2 w-56 overflow-hidden rounded-2xl border border-[#DCE4DF] bg-white p-1.5 shadow-elevated"
                    >
                      <div className="border-b border-[#DCE4DF] px-3 py-2.5">
                        <p className="truncate text-sm font-bold text-[#123D32]">
                          {profile?.full_name || 'مستخدم سوق سقطرى'}
                        </p>
                        <p className="truncate font-latin text-xs text-[#616E6A]">
                          {user.email}
                        </p>
                      </div>
                      <div className="py-1">
                        <Link
                          to="/dashboard"
                          onClick={() => setUserMenuOpen(false)}
                          className="flex items-center gap-2.5 rounded-xl px-3 py-2 text-sm font-medium text-[#252B29] hover:bg-[#E9F5F0] hover:text-[#123D32]"
                        >
                          <LayoutDashboard className="h-4 w-4 text-[#208568]" />
                          لوحة المستخدم
                        </Link>
                        {managedStores.length > 0 ? (
                          <Link
                            to="/store-dashboard"
                            onClick={() => setUserMenuOpen(false)}
                            className="flex items-center gap-2.5 rounded-xl px-3 py-2 text-sm font-bold text-[#123D32] hover:bg-[#E9F5F0]"
                          >
                            <Store className="h-4 w-4 text-[#208568]" />
                            لوحة متجري / مكتبي
                          </Link>
                        ) : (
                          <Link
                            to="/stores/new"
                            onClick={() => setUserMenuOpen(false)}
                            className="flex items-center gap-2.5 rounded-xl px-3 py-2 text-sm font-bold text-[#208568] hover:bg-[#E9F5F0]"
                          >
                            <Store className="h-4 w-4" />
                            افتح متجرك الآن
                          </Link>
                        )}
                        <Link
                          to="/dashboard?tab=favorites"
                          onClick={() => setUserMenuOpen(false)}
                          className="flex items-center gap-2.5 rounded-xl px-3 py-2 text-sm font-medium text-[#252B29] hover:bg-[#E9F5F0] hover:text-[#123D32]"
                        >
                          <Heart className="h-4 w-4 text-[#208568]" />
                          المفضلة ({favoriteIds.size})
                        </Link>
                        {canModerate && (
                          <Link
                            to="/admin"
                            onClick={() => setUserMenuOpen(false)}
                            className="flex items-center gap-2.5 rounded-xl px-3 py-2 text-sm font-bold text-[#123D32] hover:bg-[#FDF5E6]"
                          >
                            <ShieldCheck className="h-4 w-4 text-[#E9A83A]" />
                            {isSuperAdmin ? 'لوحة الإدارة' : 'لوحة الإشراف'}
                          </Link>
                        )}
                      </div>
                      <div className="border-t border-[#DCE4DF] pt-1">
                        <button
                          type="button"
                          onClick={handleSignOut}
                          className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-sm font-medium text-red-600 hover:bg-red-50"
                        >
                          <LogOut className="h-4 w-4" />
                          تسجيل الخروج
                        </button>
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            ) : (
              <Link to="/auth" className="hidden lg:inline-flex">
                <Button variant="outline" size="md" icon={<UserIcon className="h-4 w-4" />}>
                  {t('loginSignup')}
                </Button>
              </Link>
            )}

            {/* Prominent Add Listing CTA (Desktop/Laptop) */}
            <Link to="/listings/new" className="hidden shrink-0 lg:inline-flex">
              <Button
                variant="accent"
                size="md"
                className="whitespace-nowrap"
                icon={<PlusCircle className="h-4 w-4" />}
              >
                {t('addListing')}
              </Button>
            </Link>

            {/* Small/Medium Screen Professional Dropdown Menu Toggle Button */}
            <button
              type="button"
              onClick={() => setMobileOpen((prev) => !prev)}
              aria-expanded={mobileOpen}
              aria-controls="mobile-header-dropdown"
              aria-label={isEn ? 'Open navigation menu' : 'فتح قائمة التبويبات'}
              className={cn(
                'inline-flex h-9 shrink-0 items-center gap-1.5 rounded-xl px-2.5 text-xs font-black transition-all active:scale-95 sm:h-10 sm:px-3.5 sm:text-sm lg:hidden',
                mobileOpen
                  ? 'bg-[#0A3F20] text-white shadow-inner'
                  : 'socotra-pill-green text-white shadow-sm hover:brightness-105'
              )}
            >
              {mobileOpen ? (
                <X className="h-4 w-4 shrink-0" />
              ) : (
                <Menu className="h-4 w-4 shrink-0" />
              )}
              <span className="hidden min-[350px]:inline">
                {isEn ? 'Menu' : 'القائمة'}
              </span>
              <ChevronDown
                className={cn(
                  'h-3.5 w-3.5 shrink-0 transition-transform duration-200',
                  mobileOpen && 'rotate-180'
                )}
              />
            </button>
          </div>
        </div>
      </div>

      {/* ROW 2 (Desktop & Laptop ONLY): All Platform Tabs Neatly Wrapped with Zero Duplication */}
      <div className="hidden border-t border-[#E8F2EB] bg-[#F5FAF6]/95 lg:block">
        <div className="container-market">
          <nav
            aria-label="جميع تبويبات سوق سقطرى"
            className="flex flex-wrap items-center gap-1.5 py-2"
          >
            {/* Prominent All 20 Categories Glossy Emerald Pill */}
            <button
              type="button"
              onClick={openSections}
              className="socotra-pill-green inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full px-3.5 py-1.5 text-xs font-black text-white transition hover:brightness-105 active:scale-[0.97]"
            >
              <LayoutGrid className="h-3.5 w-3.5 text-[#D8FDE0]" />
              <span>{t('allSections')} (20)</span>
            </button>

            {navLinks.map((item) => {
              const Icon = item.icon;
              return (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.end}
                  className={({ isActive }) =>
                    cn(
                      'inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border px-3.5 py-1.5 text-xs font-extrabold transition-all duration-200 active:scale-[0.97]',
                      isActive
                        ? 'socotra-pill-selected text-[#0D5B2B] shadow-xs'
                        : item.highlight
                        ? 'border-[#E9A83A]/70 bg-[#FFF8E6] text-[#8E5904] hover:bg-[#FCEEC5]'
                        : 'border-[#E2EEE5] bg-white text-[#1D3228] hover:border-[#6BC644] hover:bg-[#EEFAEF] hover:text-[#0D5B2B]'
                    )
                  }
                >
                  {({ isActive }) => (
                    <>
                      <Icon
                        className={cn(
                          'h-3.5 w-3.5',
                          item.highlight
                            ? 'text-[#B87A0B]'
                            : isActive
                            ? 'text-[#0E6E32]'
                            : 'text-[#1E8E3E]'
                        )}
                      />
                      <span>{item.label}</span>
                      {item.liveDot && (
                        <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-[#22C55E]" />
                      )}
                    </>
                  )}
                </NavLink>
              );
            })}

            {/* Direct Contact Admin / Support Tab (Single clean placement) */}
            <button
              type="button"
              onClick={openSupportChat}
              className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border border-[#CBE6D2] bg-[#EEFAEF] px-3.5 py-1.5 text-xs font-extrabold text-[#0D5229] transition hover:border-[#0E6431] hover:bg-[#E1F6E7] active:scale-[0.97]"
            >
              <Headphones className="h-3.5 w-3.5 text-[#0E6431]" />
              <span>{isEn ? 'Contact Admin' : 'مراسلة الإدارة'}</span>
            </button>
          </nav>
        </div>
      </div>

      {/* MOBILE & TABLET PROFESSIONAL SLIDE-DOWN DROPDOWN MENU (< lg) */}
      <AnimatePresence>
        {mobileOpen && (
          <>
            {/* Tap-outside dimmed backdrop */}
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.18 }}
              onClick={() => setMobileOpen(false)}
              className="fixed inset-0 top-[60px] z-30 bg-[#0A2219]/45 backdrop-blur-[2px] lg:hidden"
              aria-hidden="true"
            />

            {/* Anchored Dropdown Panel */}
            <motion.div
              id="mobile-header-dropdown"
              initial={{ opacity: 0, y: -12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              transition={{ duration: 0.22, ease: MARKET_EASE }}
              className="absolute inset-x-0 top-full z-40 max-h-[calc(100dvh-4.25rem)] overflow-y-auto overscroll-contain rounded-b-[26px] border-b border-[#CFE4D5] bg-[#F7FBF8] shadow-[0_24px_48px_rgba(10,45,25,0.22)] lg:hidden"
            >
              <div className="container-market space-y-3.5 py-4">
                {/* 1. Quick Search Bar */}
                <form onSubmit={handleQuickSearch} className="relative">
                  <Search className="pointer-events-none absolute right-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#1E8E3E]" />
                  <input
                    type="search"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder={t('searchPlaceholder')}
                    aria-label={t('searchPlaceholder')}
                    className="h-11 w-full rounded-2xl border border-[#D4E6D9] bg-white pr-10 pl-3.5 text-sm font-semibold text-[#162720] placeholder:text-[#7A8C85] shadow-xs focus:border-[#1E8E3E] focus:ring-4 focus:ring-[#1E8E3E]/15 focus:outline-none"
                  />
                </form>

                {/* 2. Prominent All 20 Sections Pill */}
                <button
                  type="button"
                  onClick={() => {
                    setMobileOpen(false);
                    openSections();
                  }}
                  className="socotra-pill-green flex w-full items-center justify-between rounded-2xl px-4 py-3 text-sm font-black text-white shadow-sm transition hover:brightness-105 active:scale-[0.99]"
                >
                  <span className="inline-flex items-center gap-2">
                    <LayoutGrid className="h-4.5 w-4.5 text-[#D8FDE0]" />
                    <span>{t('allSections')} (20)</span>
                  </span>
                  <span className="rounded-full bg-white/20 px-2.5 py-0.5 text-[11px] font-bold">
                    {isEn ? 'Browse All' : 'تصفح الكل'}
                  </span>
                </button>

                {/* 3. All Platform Tabs in a Clean, Non-Clipped 2-Column Grid */}
                <div>
                  <p className="mb-2 px-1 text-[11px] font-extrabold text-[#5E7068]">
                    {isEn ? 'All Platform Tabs' : 'جميع تبويبات المنصة'}
                  </p>
                  <div className="grid grid-cols-2 gap-2">
                    {navLinks.map((item) => {
                      const Icon = item.icon;
                      return (
                        <NavLink
                          key={item.to}
                          to={item.to}
                          end={item.end}
                          onClick={() => setMobileOpen(false)}
                          className={({ isActive }) =>
                            cn(
                              'flex items-center gap-2 rounded-2xl border px-3 py-2.5 text-xs font-extrabold transition-all active:scale-[0.98]',
                              isActive
                                ? 'socotra-pill-selected border-[#25A244] text-[#0D5B2B] shadow-xs'
                                : item.highlight
                                ? 'border-[#E9A83A]/70 bg-[#FFF8E6] text-[#8E5904]'
                                : 'border-[#E2EEE5] bg-white text-[#1D3228] hover:border-[#6BC644] hover:bg-[#EEFAEF]'
                            )
                          }
                        >
                          {({ isActive }) => (
                            <>
                              <Icon
                                className={cn(
                                  'h-4 w-4 shrink-0',
                                  item.highlight
                                    ? 'text-[#B87A0B]'
                                    : isActive
                                    ? 'text-[#0E6E32]'
                                    : 'text-[#1E8E3E]'
                                )}
                              />
                              <span className="truncate">{item.label}</span>
                              {item.liveDot && (
                                <span className="mr-auto h-2 w-2 shrink-0 animate-pulse rounded-full bg-[#22C55E]" />
                              )}
                            </>
                          )}
                        </NavLink>
                      );
                    })}

                    {/* Direct Contact Admin / Support (Single clean placement) */}
                    <button
                      type="button"
                      onClick={openSupportChat}
                      className="flex items-center gap-2 rounded-2xl border border-[#CBE6D2] bg-[#EEFAEF] px-3 py-2.5 text-xs font-extrabold text-[#0D5229] transition hover:border-[#0E6431] active:scale-[0.98]"
                    >
                      <Headphones className="h-4 w-4 shrink-0 text-[#0E6431]" />
                      <span className="truncate">
                        {isEn ? 'Contact Admin' : 'مراسلة الإدارة'}
                      </span>
                    </button>
                  </div>
                </div>

                {/* 4. Compact Language & Currency Settings Bar */}
                <div className="rounded-2xl border border-[#DFECE2] bg-white p-3 shadow-xs">
                  <div className="mb-2.5 flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 text-xs font-extrabold text-[#123D32]">
                      <Coins className="h-4 w-4 text-[#E9A83A]" />
                      {isEn ? 'Display Currency' : 'عملة العرض'}
                    </span>
                    <button
                      type="button"
                      onClick={toggleLang}
                      className="inline-flex items-center gap-1.5 rounded-full border border-[#D4E6D9] bg-[#F4FAF5] px-3 py-1 font-latin text-[11px] font-black text-[#0D5229] transition hover:border-[#1E8E3E]"
                    >
                      <Globe className="h-3.5 w-3.5 text-[#1E8E3E]" />
                      <span>{isEn ? 'العربية (AR)' : 'English (EN)'}</span>
                    </button>
                  </div>
                  <div className="grid grid-cols-5 gap-1.5">
                    {CURRENCY_OPTIONS.map((curr) => {
                      const active = displayCurrency === curr.value;
                      return (
                        <button
                          key={curr.value}
                          type="button"
                          onClick={() => setDisplayCurrency(curr.value)}
                          className={cn(
                            'rounded-xl border py-1.5 text-[11px] font-extrabold transition',
                            active
                              ? 'border-[#127A37] bg-[#0D5B2B] text-white shadow-xs'
                              : 'border-[#E3EFE7] bg-[#F7FBF8] text-[#1D3228] hover:border-[#6BC644]'
                          )}
                        >
                          {isEn ? curr.labelEn : curr.labelAr}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* 5. Account & Add Listing Quick Row */}
                <div className="flex flex-wrap items-center gap-2 border-t border-[#E2EEE5] pt-3">
                  <Link
                    to="/listings/new"
                    onClick={() => setMobileOpen(false)}
                    className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-2xl bg-[#E9A83A] px-3.5 py-2.5 text-xs font-black text-[#123D32] shadow-xs transition hover:brightness-105"
                  >
                    <PlusCircle className="h-4 w-4" />
                    <span>{t('addListing')}</span>
                  </Link>

                  {user ? (
                    <>
                      <Link
                        to="/dashboard"
                        onClick={() => setMobileOpen(false)}
                        className="inline-flex items-center gap-1.5 rounded-2xl border border-[#D4E6D9] bg-white px-3 py-2.5 text-xs font-extrabold text-[#123D32]"
                      >
                        <LayoutDashboard className="h-4 w-4 text-[#1E8E3E]" />
                        <span>{isEn ? 'Account' : 'حسابي'}</span>
                      </Link>
                      <Link
                        to="/dashboard?tab=favorites"
                        onClick={() => setMobileOpen(false)}
                        className="inline-flex items-center gap-1.5 rounded-2xl border border-[#D4E6D9] bg-white px-3 py-2.5 text-xs font-extrabold text-[#123D32]"
                      >
                        <Heart className="h-4 w-4 text-[#E9A83A]" />
                        <span className="font-latin">{favoriteIds.size}</span>
                      </Link>
                      <button
                        type="button"
                        onClick={handleSignOut}
                        aria-label="تسجيل الخروج"
                        className="inline-flex items-center gap-1 rounded-2xl border border-red-200 bg-red-50 px-3 py-2.5 text-xs font-extrabold text-red-600"
                      >
                        <LogOut className="h-4 w-4" />
                        <span>{isEn ? 'Exit' : 'خروج'}</span>
                      </button>
                    </>
                  ) : (
                    <Link
                      to="/auth"
                      onClick={() => setMobileOpen(false)}
                      className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-2xl border border-[#0D5B2B] bg-white px-3.5 py-2.5 text-xs font-black text-[#0D5B2B]"
                    >
                      <UserIcon className="h-4 w-4" />
                      <span>{t('loginSignup')}</span>
                    </Link>
                  )}
                </div>
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>
    </header>
  );
};
