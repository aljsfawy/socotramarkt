import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { Link, useNavigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Check,
  Compass,
  Globe,
  Headphones,
  Home,
  Info,
  LayoutDashboard,
  LayoutGrid,
  LogOut,
  MapPin,
  MessageCircle,
  Scale,
  Search,
  ShieldCheck,
  ShoppingCart,
  Smartphone,
  Store as StoreIcon,
  TrendingUp,
  User as UserIcon,
  Wallet,
  X,
} from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { useCart } from '../../contexts/CartContext';
import { useLanguage } from '../../contexts/LanguageContext';
import {
  useCurrency,
  type DisplayCurrencyMode,
} from '../../contexts/CurrencyContext';
import { useSectionsDrawer } from './SectionsDrawer';
import { SOCOTRA_SECTIONS_BANNER } from '../../lib/sectionVisuals';
import { MARKET_EASE } from '../motion/MotionPrimitives';
import { cn } from '../../lib/utils';

interface MobileMenuModalProps {
  isOpen: boolean;
  onClose: () => void;
}

/** Crisp inline SVG flags so flags render cleanly on both Windows and Android/iOS */
const CurrencyFlag: React.FC<{ code: 'YER' | 'SAR' | 'AED' | 'USD' }> = ({ code }) => {
  if (code === 'YER') {
    return (
      <svg viewBox="0 0 28 20" className="h-5 w-7 rounded-[4px] shadow-xs ring-1 ring-black/10">
        <rect width="28" height="6.67" fill="#CE1126" />
        <rect y="6.67" width="28" height="6.67" fill="#FFFFFF" />
        <rect y="13.34" width="28" height="6.66" fill="#111111" />
      </svg>
    );
  }
  if (code === 'SAR') {
    return (
      <svg viewBox="0 0 28 20" className="h-5 w-7 rounded-[4px] shadow-xs ring-1 ring-black/10">
        <rect width="28" height="20" fill="#006C35" />
        <rect x="6" y="7" width="16" height="2.2" rx="1" fill="#FFFFFF" opacity="0.92" />
        <rect x="8" y="11.5" width="12" height="1.5" rx="0.75" fill="#FFFFFF" />
      </svg>
    );
  }
  if (code === 'AED') {
    return (
      <svg viewBox="0 0 28 20" className="h-5 w-7 rounded-[4px] shadow-xs ring-1 ring-black/10">
        <rect x="7" width="21" height="6.67" fill="#00732F" />
        <rect x="7" y="6.67" width="21" height="6.67" fill="#FFFFFF" />
        <rect x="7" y="13.34" width="21" height="6.66" fill="#111111" />
        <rect width="7" height="20" fill="#FF0000" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 28 20" className="h-5 w-7 rounded-[4px] shadow-xs ring-1 ring-black/10">
      <rect width="28" height="20" fill="#FFFFFF" />
      <rect y="0" width="28" height="2.8" fill="#B22234" />
      <rect y="5.6" width="28" height="2.8" fill="#B22234" />
      <rect y="11.2" width="28" height="2.8" fill="#B22234" />
      <rect y="16.8" width="28" height="3.2" fill="#B22234" />
      <rect width="12" height="10.8" fill="#3C3B6E" />
    </svg>
  );
};

const CURRENCY_ROWS: {
  code: 'YER' | 'SAR' | 'AED' | 'USD';
  labelAr: string;
  labelEn: string;
}[] = [
  { code: 'YER', labelAr: 'ريال يمني (YER)', labelEn: 'Yemeni Rial (YER)' },
  { code: 'SAR', labelAr: 'ريال سعودي (SAR)', labelEn: 'Saudi Riyal (SAR)' },
  { code: 'AED', labelAr: 'درهم إماراتي (AED)', labelEn: 'UAE Dirham (AED)' },
  { code: 'USD', labelAr: 'دولار أمريكي (USD)', labelEn: 'US Dollar (USD)' },
];

export const MobileMenuModal: React.FC<MobileMenuModalProps> = ({
  isOpen,
  onClose,
}) => {
  const navigate = useNavigate();
  const { user, managedStores, isSuperAdmin, canModerate, signOut } = useAuth();
  const { totalCount: cartCount, openDrawer: openCart } = useCart();
  const { isEn, toggleLang } = useLanguage();
  const { displayCurrency, setDisplayCurrency } = useCurrency();
  const { openDrawer: openSections } = useSectionsDrawer();

  const [pendingCurrency, setPendingCurrency] =
    useState<DisplayCurrencyMode>(displayCurrency);

  useEffect(() => {
    if (isOpen) {
      setPendingCurrency(displayCurrency);
    }
  }, [isOpen, displayCurrency]);

  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = prev;
    };
  }, [isOpen, onClose]);

  const handleSave = () => {
    setDisplayCurrency(pendingCurrency);
    onClose();
  };

  const handleSignOut = async () => {
    onClose();
    await signOut();
    navigate('/');
  };

  const navPills = [
    { to: '/', label: isEn ? 'Home' : 'الرئيسية', icon: Home },
    { to: '/stores', label: isEn ? 'Stores & Offices' : 'المتاجر والمكاتب', icon: StoreIcon },
    { to: '/markets', label: isEn ? 'FX & Gold' : 'الصرف والذهب', icon: TrendingUp },
    { to: '/map', label: isEn ? 'Socotra Map' : 'خريطة سقطرى', icon: MapPin },
    { to: '/socotra-guide', label: isEn ? 'Socotra Guide' : 'دليل سقطرى', icon: Compass },
    { to: '/app', label: isEn ? 'Mobile App' : 'تحميل التطبيق', icon: Smartphone },
    { to: user ? '/messages' : '/auth', label: isEn ? 'Messages' : 'المحادثات', icon: MessageCircle },
    { to: '/search', label: isEn ? 'Advanced Search' : 'البحث المتقدم', icon: Search },
    { to: '/about', label: isEn ? 'About Us' : 'من نحن', icon: Info },
  ];

  if (typeof document === 'undefined') return null;

  return createPortal(
    <AnimatePresence>
      {isOpen && (
        <div
          className="fixed inset-0 z-[90] flex items-center justify-center p-3 sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-label="القائمة السريعة والعملة"
        >
          {/* Frosted Backdrop */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.22 }}
            onClick={onClose}
            className="fixed inset-0 bg-[#0A2219]/65 backdrop-blur-md"
          />

          {/* Signature Floating Socotra Modal Matching Official Mockup 1-to-1 */}
          <motion.div
            initial={{ opacity: 0, y: 28, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 20, scale: 0.96 }}
            transition={{ duration: 0.24, ease: MARKET_EASE }}
            className="relative z-10 flex max-h-[calc(100dvh-1.5rem)] w-full max-w-[430px] flex-col overflow-hidden rounded-[30px] border border-white/90 bg-[#F7FAF8] shadow-[0_24px_64px_rgba(7,35,20,0.38)]"
          >
            {/* 1. SCENIC TOP-LEFT DRAGON'S BLOOD TREE HEADER */}
            <div className="relative shrink-0 overflow-hidden bg-white px-5 pt-5 pb-4">
              {/* Top-Left Scenic Socotra Dragon's Blood Tree Photo */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute left-0 top-0 h-full w-[48%] overflow-hidden"
                style={{ borderBottomRightRadius: '64px' }}
              >
                <img
                  src={SOCOTRA_SECTIONS_BANNER}
                  alt=""
                  className="h-full w-full object-cover object-[18%_30%]"
                />
                <div
                  className="absolute inset-0"
                  style={{
                    background:
                      'linear-gradient(90deg, rgba(255,255,255,0.03) 0%, rgba(255,255,255,0.20) 56%, rgba(255,255,255,0.96) 96%, #FFFFFF 100%)',
                  }}
                />
                <div
                  className="absolute inset-0"
                  style={{
                    background:
                      'linear-gradient(180deg, rgba(255,255,255,0) 68%, rgba(255,255,255,0.94) 100%)',
                  }}
                />
              </div>

              <div className="relative z-10 flex items-start justify-between gap-2">
                {/* Dark Emerald Circular Close Button */}
                <button
                  type="button"
                  onClick={onClose}
                  aria-label="إغلاق القائمة"
                  className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#0D4F28] text-white shadow-md transition hover:bg-[#093A1D] active:scale-90"
                >
                  <X className="h-4.5 w-4.5 stroke-[2.6]" />
                </button>

                <div className="min-w-0 flex-1 pr-2 text-center">
                  <h2 className="text-[20px] font-black leading-tight text-[#0D4F28]">
                    {isEn ? 'Menu & Currency' : 'القائمة والعملة'}
                  </h2>
                  <div className="mx-auto mt-1.5 h-[3.5px] w-16 rounded-full bg-gradient-to-l from-[#1E9E46] to-[#6BC644]" />
                  <p className="mt-1.5 text-[11.5px] font-bold text-[#5E7068]">
                    {isEn
                      ? 'Choose your currency & navigate quickly'
                      : 'اختر العملة والقسم المناسب لك'}
                  </p>
                </div>

                {/* Spacer to balance center alignment visually */}
                <span className="w-4 shrink-0" aria-hidden="true" />
              </div>
            </div>

            {/* 2. SCROLLABLE BODY: 2-COL WHITE PILL GRID + CURRENCY SELECTOR CARD */}
            <div className="relative z-10 min-h-0 flex-1 space-y-3 overflow-y-auto overscroll-contain px-4 pt-3 pb-4">
              {/* Row 1: Active Lime-Emerald Currency Pill + Language Pill */}
              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => setPendingCurrency('original')}
                  className={cn(
                    'flex h-[46px] items-center justify-between gap-1.5 rounded-full border-2 px-3 text-right transition active:scale-[0.98]',
                    pendingCurrency === 'original'
                      ? 'border-[#25A244] bg-gradient-to-l from-[#DDF9C8] to-[#EEFEE0] text-[#0A5226] shadow-xs'
                      : 'border-[#E3EFE7] bg-white text-[#162720] shadow-xs'
                  )}
                >
                  <span className="flex items-center gap-1.5 truncate text-[11.5px] font-black">
                    <Scale className="h-4 w-4 shrink-0 text-[#127A37]" />
                    <span className="truncate">
                      {isEn ? 'Auto + Equiv.' : 'تلقائي + المعادل'}
                    </span>
                  </span>
                  <span
                    className={cn(
                      'flex h-5 w-5 shrink-0 items-center justify-center rounded-full',
                      pendingCurrency === 'original'
                        ? 'bg-[#127A37] text-white'
                        : 'border border-[#C5D5CA]'
                    )}
                  >
                    {pendingCurrency === 'original' && (
                      <Check className="h-3.5 w-3.5 stroke-[3]" />
                    )}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={toggleLang}
                  className="flex h-[46px] items-center justify-center gap-2 rounded-full border border-[#E3EFE7] bg-white px-3 text-[12.5px] font-black text-[#162720] shadow-[0_3px_10px_rgba(15,23,42,0.045)] transition hover:border-[#6BC644] hover:bg-[#F1FBF2] active:scale-[0.98]"
                >
                  <Globe className="h-4.5 w-4.5 text-[#14813B]" />
                  <span className="font-latin">
                    {isEn ? 'العربية (AR)' : 'English (EN)'}
                  </span>
                </button>
              </div>

              {/* 2-Column Crisp White Navigation Pills (Exact Mockup Style) */}
              <div className="grid grid-cols-2 gap-2.5">
                {navPills.map((item) => {
                  const Icon = item.icon;
                  return (
                    <Link
                      key={item.to}
                      to={item.to}
                      onClick={onClose}
                      className="flex h-[44px] items-center gap-2 rounded-full border border-[#E3EFE7] bg-white px-3.5 text-[12.5px] font-extrabold text-[#162720] shadow-[0_3px_10px_rgba(15,23,42,0.045)] transition hover:border-[#6BC644] hover:bg-[#EEFAEF] hover:text-[#0D5B2B] active:scale-[0.98]"
                    >
                      <Icon className="h-4.5 w-4.5 shrink-0 text-[#14813B]" />
                      <span className="truncate">{item.label}</span>
                    </Link>
                  );
                })}

                {/* All 20 Sections Quick Pill */}
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    window.dispatchEvent(
                      new CustomEvent('socotra:open-support-chat')
                    );
                  }}
                  className="flex h-[44px] items-center gap-2 rounded-full border border-[#CBE6D2] bg-[#F2FBF4] px-3.5 text-[12.5px] font-extrabold text-[#0D5229] shadow-[0_3px_10px_rgba(15,23,42,0.045)] transition hover:border-[#0E6431] hover:bg-[#E4F7E9] active:scale-[0.98]"
                >
                  <Headphones className="h-4.5 w-4.5 shrink-0 text-[#0E6431]" />
                  <span className="truncate">
                    {isEn ? 'Contact Admin' : 'مراسلة الإدارة'}
                  </span>
                </button>

                {/* All 20 Sections Quick Pill */}
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    openSections();
                  }}
                  className="flex h-[44px] items-center gap-2 rounded-full border border-[#E3EFE7] bg-white px-3.5 text-[12.5px] font-extrabold text-[#162720] shadow-[0_3px_10px_rgba(15,23,42,0.045)] transition hover:border-[#6BC644] hover:bg-[#EEFAEF] hover:text-[#0D5B2B] active:scale-[0.98]"
                >
                  <LayoutGrid className="h-4.5 w-4.5 shrink-0 text-[#14813B]" />
                  <span className="truncate">
                    {isEn ? 'Sections (20)' : 'جميع الأقسام (20)'}
                  </span>
                </button>

                {/* Shopping Cart Quick Pill */}
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    openCart();
                  }}
                  className="flex h-[44px] items-center justify-between gap-2 rounded-full border border-[#E3EFE7] bg-white px-3.5 text-[12.5px] font-extrabold text-[#162720] shadow-[0_3px_10px_rgba(15,23,42,0.045)] transition hover:border-[#6BC644] hover:bg-[#EEFAEF] active:scale-[0.98]"
                >
                  <span className="flex items-center gap-2 truncate">
                    <ShoppingCart className="h-4.5 w-4.5 shrink-0 text-[#14813B]" />
                    <span className="truncate">{isEn ? 'Cart' : 'سلة المشتريات'}</span>
                  </span>
                  {cartCount > 0 && (
                    <span className="flex h-5 min-w-[20px] items-center justify-center rounded-full bg-[#127A37] px-1.5 font-latin text-[10px] font-black text-white">
                      {cartCount}
                    </span>
                  )}
                </button>
              </div>

              {/* 3. SIGNATURE CURRENCY SELECTOR CARD (EXACT MOCKUP MATCH!) */}
              <div className="overflow-hidden rounded-[22px] border border-[#DCECE0] bg-white shadow-[0_8px_22px_rgba(15,23,42,0.06)]">
                {/* Deep Emerald Auto-Currency Header Row */}
                <button
                  type="button"
                  onClick={() => setPendingCurrency('original')}
                  className="flex w-full items-center justify-between px-4 py-3.5 text-white transition hover:brightness-105"
                  style={{
                    background:
                      'linear-gradient(135deg, #0D612C 0%, #0A4D23 100%)',
                  }}
                >
                  <span className="flex items-center gap-3">
                    <span
                      className={cn(
                        'flex h-5.5 w-5.5 items-center justify-center rounded-full border-2 border-white/90',
                        pendingCurrency === 'original' ? 'bg-[#36B951]' : 'bg-transparent'
                      )}
                    >
                      {pendingCurrency === 'original' && (
                        <span className="h-2.5 w-2.5 rounded-full bg-white" />
                      )}
                    </span>
                    <span className="text-[14px] font-black">
                      {isEn
                        ? 'Currency: Auto + Equivalent'
                        : 'العملة: تلقائي + المعادل'}
                    </span>
                  </span>
                  <Wallet className="h-5 w-5 text-white/90" />
                </button>

                {/* 4 Crisp White Flag Currency Rows */}
                <div className="divide-y divide-[#EDF4EF]">
                  {CURRENCY_ROWS.map((curr) => {
                    const active = pendingCurrency === curr.code;
                    return (
                      <button
                        key={curr.code}
                        type="button"
                        onClick={() => setPendingCurrency(curr.code)}
                        className={cn(
                          'flex w-full items-center justify-between px-4 py-3 text-right transition',
                          active ? 'bg-[#EEFAEF]' : 'bg-white hover:bg-[#F7FBF8]'
                        )}
                      >
                        <span className="flex items-center gap-3">
                          <span
                            className={cn(
                              'flex h-5 w-5 items-center justify-center rounded-full border-2 transition',
                              active
                                ? 'border-[#127A37] bg-white'
                                : 'border-[#B9C7BF] bg-white'
                            )}
                          >
                            <span
                              className={cn(
                                'h-2.5 w-2.5 rounded-full bg-[#127A37] transition-transform',
                                active ? 'scale-100' : 'scale-0'
                              )}
                            />
                          </span>
                          <span
                            className={cn(
                              'text-[13.5px] font-extrabold',
                              active ? 'text-[#0D5B2B]' : 'text-[#1E3128]'
                            )}
                          >
                            {isEn ? curr.labelEn : curr.labelAr}
                          </span>
                        </span>
                        <CurrencyFlag code={curr.code} />
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Compact Account / Store / Admin Row */}
              <div className="flex flex-wrap items-center justify-center gap-2 pt-0.5">
                {user ? (
                  <>
                    <Link
                      to="/dashboard"
                      onClick={onClose}
                      className="inline-flex items-center gap-1.5 rounded-full border border-[#D4E8D9] bg-[#EEFAEF] px-3.5 py-1.5 text-xs font-extrabold text-[#0D5B2B]"
                    >
                      <LayoutDashboard className="h-3.5 w-3.5" />
                      لوحة المستخدم
                    </Link>
                    <Link
                      to={managedStores.length > 0 ? '/store-dashboard' : '/stores/new'}
                      onClick={onClose}
                      className="inline-flex items-center gap-1.5 rounded-full border border-[#F0D59C] bg-[#FFF8E6] px-3.5 py-1.5 text-xs font-extrabold text-[#8E5904]"
                    >
                      <StoreIcon className="h-3.5 w-3.5" />
                      {managedStores.length > 0 ? 'لوحة متجري' : 'افتح متجرك'}
                    </Link>
                    {canModerate && (
                      <Link
                        to="/admin"
                        onClick={onClose}
                        className="inline-flex items-center gap-1.5 rounded-full bg-[#0D4F28] px-3.5 py-1.5 text-xs font-extrabold text-white"
                      >
                        <ShieldCheck className="h-3.5 w-3.5 text-[#FFE066]" />
                        {isSuperAdmin ? 'الإدارة' : 'الإشراف'}
                      </Link>
                    )}
                    <button
                      type="button"
                      onClick={handleSignOut}
                      className="inline-flex items-center gap-1 rounded-full border border-red-200 bg-red-50 px-3 py-1.5 text-xs font-bold text-red-600"
                    >
                      <LogOut className="h-3.5 w-3.5" />
                      خروج
                    </button>
                  </>
                ) : (
                  <Link
                    to="/auth"
                    onClick={onClose}
                    className="inline-flex items-center gap-1.5 rounded-full border border-[#D4E8D9] bg-[#EEFAEF] px-4 py-1.5 text-xs font-extrabold text-[#0D5B2B]"
                  >
                    <UserIcon className="h-3.5 w-3.5" />
                    تسجيل الدخول / إنشاء حساب
                  </Link>
                )}
              </div>
            </div>

            {/* 4. BOTTOM FLOWING EMERALD-MINT WAVES + GLOSSY "حفظ الاختيار ✓" BUTTON */}
            <div className="safe-bottom relative shrink-0 overflow-hidden bg-white px-5 pt-3 pb-4">
              <svg
                viewBox="0 0 430 64"
                preserveAspectRatio="none"
                aria-hidden="true"
                className="pointer-events-none absolute inset-x-0 bottom-0 h-16 w-full"
              >
                <path
                  d="M0,14 C75,46 150,56 215,56 C280,56 355,46 430,14 L430,64 L0,64 Z"
                  fill="#D6F5DE"
                />
                <path
                  d="M0,28 C65,54 125,62 190,64 L0,64 Z M430,28 C365,54 305,62 240,64 L430,64 Z"
                  fill="#1C9A43"
                  opacity="0.88"
                />
              </svg>

              <button
                type="button"
                onClick={handleSave}
                className="socotra-pill-green relative z-10 mx-auto flex h-[50px] w-full max-w-[300px] items-center justify-center gap-2.5 rounded-full text-[16px] font-black text-white transition hover:brightness-105 active:scale-[0.98]"
              >
                <span>{isEn ? 'Save Selection' : 'حفظ الاختيار'}</span>
                <span className="flex h-6 w-6 items-center justify-center rounded-full bg-white text-[#0E6A30] shadow-xs">
                  <Check className="h-4 w-4 stroke-[3]" />
                </span>
              </button>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>,
    document.body
  );
};
