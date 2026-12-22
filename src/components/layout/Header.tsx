import React, { useEffect, useRef, useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import {
  ChevronDown,
  Coins,
  Globe,
  Heart,
  Home,
  Info,
  LayoutDashboard,
  LayoutGrid,
  LogOut,
  Menu,
  MessageCircle,
  Moon,
  PlusCircle,
  Satellite,
  Search,
  ShieldCheck,
  ShoppingCart,
  Smartphone,
  Store,
  Sun,
  TrendingUp,
  User as UserIcon,
  X,
} from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { useFavorites } from '../../contexts/FavoritesContext';
import { useCart } from '../../contexts/CartContext';
import { useTheme } from '../../contexts/ThemeContext';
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

export const Header: React.FC = () => {
  const { user, profile, managedStores, isSuperAdmin, canModerate, signOut } = useAuth();
  const { favoriteIds } = useFavorites();
  const { totalCount: cartCount, openDrawer: openCart } = useCart();
  const { isDark, toggleTheme } = useTheme();
  const { isEn, toggleLang, t } = useLanguage();
  const { displayCurrency, setDisplayCurrency } = useCurrency();
  const { openDrawer: openSections } = useSectionsDrawer();

  const localizedNavLinks = [
    { to: '/', label: t('home'), icon: Home, end: true },
    { to: '/stores', label: t('stores'), icon: Store, end: false },
    { to: '/markets', label: t('marketsTab'), icon: TrendingUp, end: false, liveDot: true },
    { to: '/map', label: t('socotraMap'), icon: Satellite, end: false },
    { to: '/app', label: t('downloadAppTab'), icon: Smartphone, end: false, highlight: true },
    { to: user ? '/messages' : '/auth', label: isEn ? 'Messages' : 'المحادثات', icon: MessageCircle, end: false },
    { to: '/search', label: t('advancedSearch'), icon: Search, end: false },
    { to: '/about', label: t('aboutUs'), icon: Info, end: false },
  ];
  const navigate = useNavigate();

  const [mobileOpen, setMobileOpen] = useState(false);
  const [userMenuOpen, setUserMenuOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [scrolled, setScrolled] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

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
    document.addEventListener('mousedown', onClickOutside);
    return () => document.removeEventListener('mousedown', onClickOutside);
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
      {/* ROW 1: Brand, Search & Primary User Actions */}
      <div className="container-market">
        <div className="flex h-14 items-center justify-between gap-2.5 sm:h-16 sm:gap-4">
          {/* Brand Logo */}
          <Link to="/" className="shrink-0 focus:outline-none">
            <BrandLogo />
          </Link>

          {/* Clean Search Bar (Visible on Tablets, Laptops & Desktops) */}
          <form
            onSubmit={handleQuickSearch}
            className="hidden max-w-md flex-1 items-center md:flex"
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

          {/* Right Actions */}
          <div className="flex items-center gap-1.5 sm:gap-2">
            {/* Live Currency Converter Selector */}
            <div className="relative hidden items-center sm:flex">
              <Coins className="pointer-events-none absolute right-2 h-3.5 w-3.5 text-[#E9A83A]" />
              <select
                value={displayCurrency}
                onChange={(e) =>
                  setDisplayCurrency(e.target.value as DisplayCurrencyMode)
                }
                aria-label="عملة العرض"
                title="تغيير عملة العرض التلقائي"
                className="h-9 cursor-pointer rounded-xl border border-[#DCE4DF] bg-white pr-7 pl-2 font-latin text-[11px] font-extrabold text-[#123D32] transition hover:border-[#208568] focus:outline-none sm:h-10"
              >
                <option value="original">{isEn ? 'Auto' : 'تلقائي'}</option>
                <option value="YER">YER</option>
                <option value="SAR">SAR</option>
                <option value="AED">AED</option>
                <option value="USD">USD</option>
              </select>
            </div>

            {/* Arabic / English Language Toggle */}
            <button
              type="button"
              onClick={toggleLang}
              aria-label={isEn ? 'التبديل للعربية' : 'Switch to English'}
              title={isEn ? 'التبديل إلى اللغة العربية' : 'Switch to English (Tourists & International)'}
              className="flex h-9 items-center gap-1 rounded-xl border border-[#DCE4DF] bg-white px-2 font-latin text-[11px] font-black text-[#123D32] transition-colors hover:border-[#208568] sm:h-10 sm:px-2.5"
            >
              <Globe className="h-3.5 w-3.5 text-[#208568]" />
              <span>{isEn ? 'عربي' : 'EN'}</span>
            </button>

            {/* Dark / Light Mode Toggle */}
            <button
              type="button"
              onClick={toggleTheme}
              aria-label={isDark ? 'التبديل للوضع النهاري' : 'التبديل للوضع الليلي'}
              title={isDark ? 'الوضع النهاري' : 'الوضع الليلي'}
              className="flex h-9 w-9 items-center justify-center rounded-xl border border-[#DCE4DF] bg-white text-[#252B29] transition-colors hover:border-[#208568] hover:text-[#123D32] sm:h-10 sm:w-10"
            >
              {isDark ? (
                <Sun className="h-4 w-4 text-[#E9A83A]" />
              ) : (
                <Moon className="h-4 w-4 text-[#123D32]" />
              )}
            </button>

            {/* Quick Search icon on Phones */}
            <Link
              to="/search"
              aria-label="البحث المتقدم"
              className="flex h-9 w-9 items-center justify-center rounded-xl border border-[#DCE4DF] bg-white text-[#252B29] transition-colors hover:border-[#208568] hover:text-[#123D32] md:hidden"
            >
              <Search className="h-4 w-4" />
            </Link>

            {/* Shopping Cart Button */}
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

            {/* Real-time Notifications Bell */}
            <NotificationBell />

            {/* Chat / Messages shortcut */}
            <Link
              to={user ? '/messages' : '/auth'}
              aria-label="المحادثات الفورية"
              title="المحادثات الفورية"
              className="relative hidden h-10 w-10 items-center justify-center rounded-xl border border-[#DCE4DF] bg-white text-[#252B29] transition-colors hover:border-[#208568] hover:text-[#123D32] sm:flex"
            >
              <MessageCircle className="h-4 w-4" />
            </Link>

            {/* Favorites shortcut */}
            <Link
              to={user ? '/dashboard?tab=favorites' : '/auth'}
              aria-label="المفضلة"
              className="relative hidden h-10 w-10 items-center justify-center rounded-xl border border-[#DCE4DF] bg-white text-[#252B29] transition-colors hover:border-[#208568] hover:text-[#123D32] sm:flex"
            >
              <Heart className="h-4 w-4" />
              {favoriteIds.size > 0 && (
                <span className="absolute -top-1 -left-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-[#E9A83A] px-1 text-[10px] font-extrabold text-[#123D32]">
                  {favoriteIds.size}
                </span>
              )}
            </Link>

            {/* User Menu / Auth */}
            {user ? (
              <div className="relative hidden sm:block" ref={dropdownRef}>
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
                          to="/messages"
                          onClick={() => setUserMenuOpen(false)}
                          className="flex items-center gap-2.5 rounded-xl px-3 py-2 text-sm font-medium text-[#252B29] hover:bg-[#E9F5F0] hover:text-[#123D32]"
                        >
                          <MessageCircle className="h-4 w-4 text-[#208568]" />
                          المحادثات الفورية
                        </Link>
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
              <Link to="/auth" className="hidden sm:inline-flex">
                <Button variant="outline" size="md" icon={<UserIcon className="h-4 w-4" />}>
                  {t('loginSignup')}
                </Button>
              </Link>
            )}

            {/* Prominent Add Listing CTA */}
            <Link to="/listings/new" className="hidden shrink-0 sm:inline-flex">
              <Button
                variant="accent"
                size="md"
                className="whitespace-nowrap"
                icon={<PlusCircle className="h-4 w-4" />}
              >
                {t('addListing')}
              </Button>
            </Link>

            {/* Mobile / Tablet Hamburger Button */}
            <button
              type="button"
              onClick={() => setMobileOpen((prev) => !prev)}
              aria-label="فتح القائمة"
              className="flex h-9 w-9 items-center justify-center rounded-xl border border-[#DCE4DF] bg-white text-[#123D32] sm:h-10 sm:w-10 sm:hidden"
            >
              {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>
          </div>
        </div>
      </div>

      {/* ROW 2: UNIVERSAL ALWAYS-VISIBLE TABS RAIL (Signature Pill Style Across All Screen Sizes) */}
      <div className="border-t border-[#E8F2EB] bg-[#F5FAF6]/95">
        <div className="container-market">
          <nav
            aria-label="جميع تبويبات سوق سقطرى"
            className="no-scrollbar flex flex-nowrap items-center gap-1.5 overflow-x-auto py-2"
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

            {localizedNavLinks.map((item) => {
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
          </nav>
        </div>
      </div>

      {/* Modern Mobile & Tablet Navigation Drawer */}
      <AnimatePresence>
        {mobileOpen && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            transition={{ duration: 0.24, ease: MARKET_EASE }}
            className="max-h-[calc(100dvh-4.5rem)] overflow-y-auto border-t border-[#DCE4DF] bg-white lg:hidden"
          >
            <div className="container-market space-y-4 py-4">
              <form onSubmit={handleQuickSearch} className="relative">
                <Search className="pointer-events-none absolute right-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#616E6A]" />
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="ابحث عن منتج، أرض، أو عقار..."
                  className="input-field pr-10"
                />
              </form>

              <button
                type="button"
                onClick={() => {
                  setMobileOpen(false);
                  openSections();
                }}
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#123D32] px-4 py-3 text-sm font-extrabold text-white shadow-sm transition hover:bg-[#195344]"
              >
                <LayoutGrid className="h-4 w-4 text-[#E9A83A]" />
                تصفح جميع أقسام سوق سقطرى (20)
              </button>

              {/* Mobile Currency & Language Bar */}
              <div className="grid grid-cols-2 gap-2">
                <select
                  value={displayCurrency}
                  onChange={(e) =>
                    setDisplayCurrency(e.target.value as DisplayCurrencyMode)
                  }
                  aria-label="عملة العرض"
                  className="input-field py-2 text-xs font-extrabold"
                >
                  <option value="original">
                    {isEn ? 'Currency: Auto' : 'العملة: تلقائي + المعادل'}
                  </option>
                  <option value="YER">ريال يمني (YER)</option>
                  <option value="SAR">ريال سعودي (SAR)</option>
                  <option value="AED">درهم إماراتي (AED)</option>
                  <option value="USD">دولار أمريكي (USD)</option>
                </select>
                <button
                  type="button"
                  onClick={toggleLang}
                  className="flex items-center justify-center gap-1.5 rounded-xl border border-[#DCE4DF] bg-[#F6F7F5] py-2 text-xs font-extrabold text-[#123D32]"
                >
                  <Globe className="h-4 w-4 text-[#208568]" />
                  {isEn ? 'اللغة العربية (AR)' : 'English (EN)'}
                </button>
              </div>

              <div className="grid grid-cols-2 gap-2">
                {localizedNavLinks.map((item) => {
                  const Icon = item.icon;
                  return (
                    <NavLink
                      key={item.to}
                      to={item.to}
                      onClick={() => setMobileOpen(false)}
                      className={({ isActive }) =>
                        cn(
                          'flex items-center gap-2 rounded-xl border p-3 text-sm font-bold transition-colors',
                          isActive
                            ? 'border-[#208568] bg-[#E9F5F0] text-[#123D32]'
                            : 'border-[#DCE4DF] bg-[#F6F7F5] text-[#252B29]'
                        )
                      }
                    >
                      <Icon className="h-4 w-4 text-[#208568]" />
                      {item.label}
                    </NavLink>
                  );
                })}
              </div>

              <div className="flex flex-col gap-2 border-t border-[#DCE4DF] pt-3">
                <Link to="/listings/new" onClick={() => setMobileOpen(false)}>
                  <Button
                    variant="accent"
                    className="w-full"
                    icon={<PlusCircle className="h-4 w-4" />}
                  >
                    أضف إعلانك مجاناً
                  </Button>
                </Link>

                {user ? (
                  <div className="grid grid-cols-2 gap-2">
                    <Link to="/dashboard" onClick={() => setMobileOpen(false)}>
                      <Button
                        variant="outline"
                        className="w-full"
                        icon={<LayoutDashboard className="h-4 w-4" />}
                      >
                        لوحة المستخدم
                      </Button>
                    </Link>
                    {managedStores.length > 0 ? (
                      <Link to="/store-dashboard" onClick={() => setMobileOpen(false)}>
                        <Button
                          variant="secondary"
                          className="w-full"
                          icon={<Store className="h-4 w-4" />}
                        >
                          لوحة متجري
                        </Button>
                      </Link>
                    ) : (
                      <Link to="/stores/new" onClick={() => setMobileOpen(false)}>
                        <Button
                          variant="outline"
                          className="w-full"
                          icon={<Store className="h-4 w-4" />}
                        >
                          افتح متجرك
                        </Button>
                      </Link>
                    )}
                    {canModerate && (
                      <Link to="/admin" onClick={() => setMobileOpen(false)} className="col-span-2">
                        <Button
                          variant="primary"
                          className="w-full"
                          icon={<ShieldCheck className="h-4 w-4" />}
                        >
                          {isSuperAdmin ? 'لوحة الإدارة' : 'لوحة الإشراف'}
                        </Button>
                      </Link>
                    )}
                    <Button
                      variant="ghost"
                      className="col-span-2 w-full text-red-600"
                      onClick={handleSignOut}
                      icon={<LogOut className="h-4 w-4" />}
                    >
                      تسجيل الخروج
                    </Button>
                  </div>
                ) : (
                  <Link to="/auth" onClick={() => setMobileOpen(false)}>
                    <Button
                      variant="primary"
                      className="w-full"
                      icon={<UserIcon className="h-4 w-4" />}
                    >
                      تسجيل الدخول / إنشاء حساب
                    </Button>
                  </Link>
                )}
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </header>
  );
};
