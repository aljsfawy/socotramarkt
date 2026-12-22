import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Check,
  Satellite,
  Search,
  Smartphone,
  Store as StoreIcon,
  Tag,
  TrendingUp,
  X,
} from 'lucide-react';
import { fetchCategories } from '../../services/metaService';
import { SECTIONS_META } from '../../lib/constants';
import { SECTION_VISUALS, SOCOTRA_SECTIONS_BANNER } from '../../lib/sectionVisuals';
import type { Category, SectionType } from '../../types/database';
import { MARKET_EASE } from '../motion/MotionPrimitives';
import { cn } from '../../lib/utils';
import { useLanguage } from '../../contexts/LanguageContext';

interface SectionsDrawerContextValue {
  isOpen: boolean;
  openDrawer: () => void;
  closeDrawer: () => void;
}

const SectionsDrawerContext = createContext<SectionsDrawerContextValue>({
  isOpen: false,
  openDrawer: () => {},
  closeDrawer: () => {},
});

export const useSectionsDrawer = () => useContext(SectionsDrawerContext);

export const SectionsDrawerProvider: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => {
  const [isOpen, setIsOpen] = useState(false);

  return (
    <SectionsDrawerContext.Provider
      value={{
        isOpen,
        openDrawer: () => setIsOpen(true),
        closeDrawer: () => setIsOpen(false),
      }}
    >
      {children}
      <SectionsDrawer isOpen={isOpen} onClose={() => setIsOpen(false)} />
    </SectionsDrawerContext.Provider>
  );
};

const SectionsDrawer: React.FC<{ isOpen: boolean; onClose: () => void }> = ({
  isOpen,
  onClose,
}) => {
  const navigate = useNavigate();
  const location = useLocation();
  const { isEn, t } = useLanguage();

  const [categories, setCategories] = useState<Category[]>([]);
  const [search, setSearch] = useState('');
  const [showTools, setShowTools] = useState(false);
  const [selectedSection, setSelectedSection] = useState<SectionType>('used');

  // Sync default selected section with current route whenever opened
  useEffect(() => {
    if (!isOpen) return;
    const match = location.pathname.match(/^\/section\/([a-z_]+)/);
    if (match && match[1] in SECTIONS_META) {
      setSelectedSection(match[1] as SectionType);
    }
  }, [isOpen, location.pathname]);

  useEffect(() => {
    if (!isOpen || categories.length > 0) return;
    fetchCategories()
      .then(setCategories)
      .catch(() => {});
  }, [isOpen, categories.length]);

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

  const activeSections = useMemo(() => {
    const roots = categories.filter((c) => c.parent_id === null && c.is_active);
    const keys: SectionType[] =
      roots.length > 0
        ? roots
            .map((r) => r.section_type)
            .filter((k): k is SectionType => k in SECTIONS_META)
        : (Object.keys(SECTIONS_META) as SectionType[]);

    const q = search.trim().toLowerCase();
    if (!q) return keys;

    return keys.filter((sec) => {
      const meta = SECTIONS_META[sec];
      if (
        meta.titleAr.toLowerCase().includes(q) ||
        meta.titleEn.toLowerCase().includes(q) ||
        meta.shortDesc.toLowerCase().includes(q)
      ) {
        return true;
      }
      return categories.some(
        (c) =>
          c.section_type === sec &&
          c.parent_id !== null &&
          c.is_active &&
          c.name_ar.toLowerCase().includes(q)
      );
    });
  }, [categories, search]);

  const handleConfirm = () => {
    const target = SECTIONS_META[selectedSection] || SECTIONS_META.used;
    onClose();
    navigate(target.route);
  };

  const handleRowClick = (secKey: SectionType) => {
    if (selectedSection === secKey) {
      // Second tap on already-selected item confirms directly for fast navigation
      const target = SECTIONS_META[secKey];
      onClose();
      navigate(target.route);
      return;
    }
    setSelectedSection(secKey);
  };

  if (typeof document === 'undefined') return null;

  return createPortal(
    <AnimatePresence>
      {isOpen && (
        <div
          className="fixed inset-0 z-[90] flex justify-start"
          role="dialog"
          aria-modal="true"
          aria-label="جميع أقسام سوق سقطرى"
        >
          {/* Frosted Backdrop */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.22 }}
            onClick={onClose}
            className="fixed inset-0 bg-[#071D17]/65 backdrop-blur-md"
          />

          {/* Signature Socotra Full-Height Mobile Sheet / Desktop Side Sheet */}
          <motion.aside
            initial={{ y: '100%', opacity: 0.95 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: '100%', opacity: 0.95 }}
            transition={{ duration: 0.3, ease: MARKET_EASE }}
            className="relative z-10 flex h-full w-full flex-col overflow-hidden bg-[#F7FAF7] shadow-[0_24px_60px_rgba(7,29,23,0.45)] sm:w-[430px] sm:max-w-[94vw] sm:rounded-l-[32px]"
          >
            {/* 1. SCENIC SOCOTRA HERO HEADER WITH DRAGON'S BLOOD TREE */}
            <div className="relative h-[154px] w-full shrink-0 overflow-hidden bg-[#7BC4EC] sm:h-[164px]">
              <img
                src={SOCOTRA_SECTIONS_BANNER}
                alt="جزيرة سقطرى وشجرة دم الأخوين"
                className="h-full w-full object-cover object-[18%_35%]"
              />
              {/* Subtle soft white radiance behind brand logo on the right sky area */}
              <div
                className="pointer-events-none absolute inset-0"
                style={{
                  background:
                    'linear-gradient(105deg, rgba(255,255,255,0) 42%, rgba(255,255,255,0.52) 76%, rgba(255,255,255,0.72) 100%)',
                }}
              />

              {/* Close Button (Top-Left visually in RTL) */}
              <button
                type="button"
                onClick={onClose}
                aria-label="إغلاق الأقسام"
                className="absolute left-3.5 top-3.5 z-20 flex h-9 w-9 items-center justify-center rounded-full bg-[#0C2B23]/45 text-white shadow-md backdrop-blur-md transition hover:bg-[#0C2B23]/70 active:scale-95"
              >
                <X className="h-5 w-5" />
              </button>

              {/* Brand Lockup (Top-Right over clear sky, matching signature mockup) */}
              <div className="absolute right-4 top-3.5 z-10 flex flex-col items-center text-center">
                <div className="flex items-center gap-1.5">
                  <img
                    src="/app-icon-192.png"
                    alt="شعار سوق سقطرى"
                    className="h-10 w-10 rounded-2xl object-cover shadow-md ring-2 ring-white/90"
                  />
                </div>
                <span className="mt-1 text-[17px] font-black leading-none tracking-tight text-[#0D622F] drop-shadow-[0_1px_2px_rgba(255,255,255,0.95)]">
                  سوق سقطرى
                </span>
                <span className="mt-0.5 text-[9.5px] font-extrabold tracking-widest text-[#145834]/90">
                  — Socotra Market —
                </span>
              </div>

              {/* Smooth Organic Convex White Wave Divider */}
              <svg
                viewBox="0 0 430 42"
                preserveAspectRatio="none"
                className="pointer-events-none absolute -bottom-[1px] left-0 h-[34px] w-full"
                aria-hidden="true"
              >
                <path
                  d="M0,42 L0,22 Q215,-10 430,22 L430,42 Z"
                  fill="#F7FAF7"
                />
              </svg>
            </div>

            {/* 2. FLOATING GLOSSY EMERALD PILL HEADER ("جميع الأقسام (20)") */}
            <div className="relative z-20 -mt-8 px-4 sm:px-5">
              <div
                className="relative flex items-center justify-between overflow-hidden rounded-[26px] px-4 py-3 text-white shadow-[0_12px_26px_rgba(16,115,53,0.32)] ring-2 ring-white/75"
                style={{
                  background:
                    'linear-gradient(135deg, #2EA93F 0%, #157F37 52%, #0B5D28 100%)',
                }}
              >
                {/* Top glossy glass sheen */}
                <div
                  className="pointer-events-none absolute inset-x-4 top-0 h-1/2 rounded-b-full opacity-20"
                  style={{
                    background:
                      'linear-gradient(180deg, #FFFFFF 0%, rgba(255,255,255,0) 100%)',
                  }}
                />

                {/* Right Icon: Bold White Tilted Tag */}
                <div className="relative z-10 flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-white/15 backdrop-blur-sm">
                  <Tag className="h-6 w-6 -rotate-12 fill-white text-white drop-shadow-sm" />
                </div>

                {/* Center Title & Subtitle */}
                <div className="relative z-10 flex-1 px-2 text-center">
                  <h2 className="text-[18px] font-black leading-tight tracking-tight text-white sm:text-[19px]">
                    {isEn
                      ? `All Sections (${activeSections.length})`
                      : `جميع الأقسام (${activeSections.length})`}
                  </h2>
                  <p className="mt-0.5 text-[11.5px] font-semibold text-[#D6FCE0]">
                    {isEn ? 'Choose your section' : 'اختر القسم المناسب لك'}
                  </p>
                </div>

                {/* Left Action: Toggle Compact Search & Shortcuts */}
                <button
                  type="button"
                  onClick={() => setShowTools((prev) => !prev)}
                  aria-label="بحث سريع وروابط المنصة"
                  className={cn(
                    'relative z-10 flex h-9 w-9 shrink-0 items-center justify-center rounded-full transition active:scale-95',
                    showTools
                      ? 'bg-white text-[#0E6A30] shadow-sm'
                      : 'bg-white/15 text-white hover:bg-white/25'
                  )}
                >
                  <Search className="h-4 w-4" />
                </button>
              </div>

              {/* Optional Collapsible Search & Platform Quick Links (hidden by default for pure mockup aesthetics) */}
              <AnimatePresence initial={false}>
                {showTools && (
                  <motion.div
                    initial={{ height: 0, opacity: 0 }}
                    animate={{ height: 'auto', opacity: 1 }}
                    exit={{ height: 0, opacity: 0 }}
                    transition={{ duration: 0.2 }}
                    className="overflow-hidden"
                  >
                    <div className="mt-2.5 space-y-2 rounded-2xl border border-[#DCEADF] bg-white p-2.5 shadow-sm">
                      <div className="relative">
                        <Search className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#616E6A]" />
                        <input
                          type="search"
                          value={search}
                          onChange={(e) => setSearch(e.target.value)}
                          placeholder={t('drawerSearch')}
                          className="w-full rounded-xl border border-[#DCE8E0] bg-[#F7FAF7] py-2 pr-9 pl-3 text-xs font-semibold text-[#15241E] outline-none focus:border-[#1E8E3E]"
                        />
                      </div>
                      <div className="grid grid-cols-2 gap-1.5">
                        <Link
                          to="/map"
                          onClick={onClose}
                          className="flex items-center justify-center gap-1.5 rounded-xl bg-[#123D32] px-2.5 py-2 text-[11px] font-extrabold text-white"
                        >
                          <Satellite className="h-3.5 w-3.5 text-[#E9A83A]" />
                          {t('socotraMap')}
                        </Link>
                        <Link
                          to="/stores"
                          onClick={onClose}
                          className="flex items-center justify-center gap-1.5 rounded-xl border border-[#DCE4DF] bg-[#F7FAF7] px-2.5 py-2 text-[11px] font-extrabold text-[#123D32]"
                        >
                          <StoreIcon className="h-3.5 w-3.5 text-[#1A843B]" />
                          {t('stores')}
                        </Link>
                        <Link
                          to="/markets"
                          onClick={onClose}
                          className="flex items-center justify-center gap-1.5 rounded-xl border border-[#E9A83A]/50 bg-[#FDF5E6] px-2.5 py-2 text-[11px] font-extrabold text-[#123D32]"
                        >
                          <TrendingUp className="h-3.5 w-3.5 text-[#B87A0B]" />
                          {isEn ? 'FX & Gold' : 'الصرف والذهب'}
                        </Link>
                        <Link
                          to="/app"
                          onClick={onClose}
                          className="flex items-center justify-center gap-1.5 rounded-xl bg-gradient-to-l from-[#127A37] to-[#239945] px-2.5 py-2 text-[11px] font-extrabold text-white"
                        >
                          <Smartphone className="h-3.5 w-3.5 text-[#E9A83A]" />
                          {isEn ? 'Mobile App' : 'تطبيق الجوال'}
                        </Link>
                      </div>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>

            {/* 3. SCROLLABLE LIST OF ALL 20 SIGNATURE PHOTO-PILL CARDS */}
            <div className="flex-1 overflow-y-auto px-3.5 pt-3.5 pb-5">
              {activeSections.length === 0 ? (
                <div className="rounded-3xl bg-white py-12 text-center shadow-sm">
                  <p className="text-sm font-bold text-[#616E6A]">
                    {isEn ? 'No matching sections found' : 'لا توجد أقسام مطابقة لبحثك'}
                  </p>
                </div>
              ) : (
                <div className="space-y-2.5">
                  {activeSections.map((secKey) => {
                    const meta = SECTIONS_META[secKey];
                    const visual = SECTION_VISUALS[secKey];
                    const isSelected = selectedSection === secKey;
                    const subcats = categories.filter(
                      (c) =>
                        c.section_type === secKey &&
                        c.parent_id !== null &&
                        c.is_active
                    );

                    return (
                      <div key={secKey} className="space-y-1.5">
                        <button
                          type="button"
                          onClick={() => handleRowClick(secKey)}
                          className={cn(
                            'group relative flex h-[62px] w-full items-center justify-between overflow-hidden rounded-[22px] border text-right transition-all duration-200 active:scale-[0.985]',
                            isSelected
                              ? 'border-[#6BC644] shadow-[0_7px_20px_rgba(34,160,71,0.18)]'
                              : 'border-[#EBF0EC] bg-white shadow-[0_4px_14px_rgba(15,23,42,0.055)] hover:border-[#C5E4CB] hover:shadow-[0_6px_18px_rgba(15,23,42,0.08)]'
                          )}
                          style={
                            isSelected
                              ? {
                                  background:
                                    'linear-gradient(90deg, #DCF8C6 0%, #E9FCD6 52%, #CBF0A3 100%)',
                                }
                              : undefined
                          }
                        >
                          {/* RIGHT (RTL Start): Curved Color-Framed Photo Thumbnail */}
                          <div
                            className="relative h-full w-[112px] shrink-0 overflow-hidden rounded-l-[42px] pl-[6px] sm:w-[124px]"
                            style={{ backgroundColor: visual.accentHex }}
                          >
                            <div
                              className="h-full w-full overflow-hidden rounded-l-[38px]"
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

                          {/* CENTER: Clean Bold Section Title */}
                          <div className="min-w-0 flex-1 px-3.5 text-right">
                            <p className="truncate text-[15px] font-extrabold text-[#162720] sm:text-[15.5px]">
                              {isEn ? meta.titleEn : meta.titleAr}
                            </p>
                          </div>

                          {/* LEFT (RTL End): Crisp Circular Radio Indicator */}
                          <div className="flex shrink-0 items-center pl-4 pr-1">
                            <span
                              className={cn(
                                'flex h-[24px] w-[24px] items-center justify-center rounded-full border-2 transition-all duration-200',
                                isSelected
                                  ? 'border-[#107535] bg-white shadow-sm'
                                  : 'border-[#B4BFC0] bg-white group-hover:border-[#6BC644]'
                              )}
                            >
                              <span
                                className={cn(
                                  'h-3 w-3 rounded-full bg-[#107535] transition-transform duration-200',
                                  isSelected ? 'scale-100' : 'scale-0'
                                )}
                              />
                            </span>
                          </div>
                        </button>

                        {/* Optional compact subcategories chips when selected */}
                        <AnimatePresence initial={false}>
                          {isSelected && subcats.length > 0 && (
                            <motion.div
                              initial={{ height: 0, opacity: 0 }}
                              animate={{ height: 'auto', opacity: 1 }}
                              exit={{ height: 0, opacity: 0 }}
                              transition={{ duration: 0.18 }}
                              className="overflow-hidden"
                            >
                              <div className="no-scrollbar flex items-center gap-1.5 overflow-x-auto px-1 pb-1">
                                <Link
                                  to={meta.route}
                                  onClick={onClose}
                                  className="shrink-0 rounded-full bg-[#127A37] px-3 py-1 text-[11px] font-extrabold text-white shadow-xs"
                                >
                                  {isEn ? 'All' : 'الكل'}
                                </Link>
                                {subcats.map((sub) => (
                                  <Link
                                    key={sub.id}
                                    to={`${meta.route}?subcategory=${sub.id}`}
                                    onClick={onClose}
                                    className="shrink-0 rounded-full border border-[#CFE6D4] bg-white px-3 py-1 text-[11px] font-bold text-[#144729] transition hover:border-[#127A37] hover:bg-[#E7F9EC]"
                                  >
                                    {sub.name_ar}
                                  </Link>
                                ))}
                              </div>
                            </motion.div>
                          )}
                        </AnimatePresence>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* 4. STICKY BOTTOM BAR WITH SOFT LEAF ACCENTS & GLOSSY CONFIRM CTA */}
            <div className="safe-bottom relative shrink-0 overflow-hidden border-t border-[#E6EFE9] bg-white/95 px-4 pt-3 pb-3.5 shadow-[0_-10px_28px_rgba(15,23,42,0.06)] backdrop-blur-md">
              {/* Subtle Botanical Leaf Corner Accents */}
              <svg
                viewBox="0 0 60 60"
                className="pointer-events-none absolute -bottom-1 -right-1 h-14 w-14 opacity-45"
                aria-hidden="true"
              >
                <path
                  d="M60,60 C35,55 15,38 10,12 C32,16 52,32 60,60 Z"
                  fill="#B4E584"
                />
                <path
                  d="M60,60 C44,44 38,24 44,4 C56,18 62,38 60,60 Z"
                  fill="#8DD558"
                />
              </svg>
              <svg
                viewBox="0 0 60 60"
                className="pointer-events-none absolute -bottom-1 -left-1 h-14 w-14 -scale-x-100 opacity-45"
                aria-hidden="true"
              >
                <path
                  d="M60,60 C35,55 15,38 10,12 C32,16 52,32 60,60 Z"
                  fill="#B4E584"
                />
                <path
                  d="M60,60 C44,44 38,24 44,4 C56,18 62,38 60,60 Z"
                  fill="#8DD558"
                />
              </svg>

              <button
                type="button"
                onClick={handleConfirm}
                className="relative z-10 flex h-[50px] w-full items-center justify-center gap-2.5 rounded-full text-[16px] font-black text-white shadow-[0_10px_24px_rgba(16,115,53,0.34)] transition hover:brightness-105 active:scale-[0.98]"
                style={{
                  background:
                    'linear-gradient(135deg, #279B38 0%, #117534 55%, #0B5926 100%)',
                }}
              >
                <span>{isEn ? 'Confirm Selection' : 'تأكيد الاختيار'}</span>
                <span className="flex h-6 w-6 items-center justify-center rounded-full bg-white text-[#117534] shadow-xs">
                  <Check className="h-4 w-4 stroke-[3]" />
                </span>
              </button>
            </div>
          </motion.aside>
        </div>
      )}
    </AnimatePresence>,
    document.body
  );
};
