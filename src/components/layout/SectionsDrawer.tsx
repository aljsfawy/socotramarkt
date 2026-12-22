import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import {
  ChevronDown,
  LayoutGrid,
  Satellite,
  Search,
  Smartphone,
  Store as StoreIcon,
  TrendingUp,
  X,
} from 'lucide-react';
import { fetchCategories } from '../../services/metaService';
import { SECTIONS_META } from '../../lib/constants';
import { SECTION_GRADIENTS, SECTION_ICONS } from '../../lib/sectionIcons';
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
  const { isEn, t } = useLanguage();
  const [categories, setCategories] = useState<Category[]>([]);
  const [search, setSearch] = useState('');
  const [expanded, setExpanded] = useState<SectionType | null>(null);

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

  return (
    <AnimatePresence>
      {isOpen && (
        <div
          className="fixed inset-0 z-50 flex justify-start"
          role="dialog"
          aria-modal="true"
          aria-label="القائمة الجانبية لجميع أقسام سوق سقطرى"
        >
          {/* Backdrop */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            onClick={onClose}
            className="fixed inset-0 bg-[#0B231D]/55 backdrop-blur-sm"
          />

          {/* RTL Right-Side Sliding Panel (Exclusive Rounded Edge) */}
          <motion.aside
            initial={{ x: '100%' }}
            animate={{ x: 0 }}
            exit={{ x: '100%' }}
            transition={{ duration: 0.28, ease: MARKET_EASE }}
            className="relative z-10 flex h-full w-[340px] max-w-[88vw] flex-col overflow-hidden rounded-l-[28px] bg-white shadow-2xl"
          >
            {/* Header */}
            <div className="flex items-center justify-between border-b border-white/15 bg-gradient-to-l from-[#0C2B23] via-[#123D32] to-[#1A5847] px-4 py-4 text-white">
              <div className="flex items-center gap-2.5">
                <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-white/15 text-[#E9A83A]">
                  <LayoutGrid className="h-5 w-5" />
                </div>
                <div>
                  <h2 className="text-sm font-black">{t('drawerTitle')}</h2>
                  <p className="text-[11px] text-white/75">
                    {isEn
                      ? `${activeSections.length} active categories`
                      : `${activeSections.length} قسماً متاحاً للتصفح`}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="إغلاق الأقسام"
                className="rounded-xl p-1.5 text-white/80 hover:bg-white/15 hover:text-white"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {/* Search & Quick Links */}
            <div className="space-y-2.5 border-b border-[#EDF2EE] bg-[#F6F7F5] p-3">
              <div className="relative">
                <Search className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#616E6A]" />
                <input
                  type="search"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder={t('drawerSearch')}
                  className="input-field py-2 pr-9 text-xs"
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <Link
                  to="/map"
                  onClick={onClose}
                  className="flex items-center justify-center gap-1.5 rounded-xl bg-[#123D32] px-2.5 py-2 text-[11px] font-extrabold text-white transition hover:bg-[#195344]"
                >
                  <Satellite className="h-3.5 w-3.5 text-[#E9A83A]" />
                  {t('socotraMap')}
                </Link>
                <Link
                  to="/stores"
                  onClick={onClose}
                  className="flex items-center justify-center gap-1.5 rounded-xl border border-[#DCE4DF] bg-white px-2.5 py-2 text-[11px] font-extrabold text-[#123D32] transition hover:bg-[#E9F5F0]"
                >
                  <StoreIcon className="h-3.5 w-3.5 text-[#208568]" />
                  {t('stores')}
                </Link>
              </div>

              <Link
                to="/markets"
                onClick={onClose}
                className="flex items-center justify-center gap-1.5 rounded-xl border border-[#E9A83A]/50 bg-[#FDF5E6] px-3 py-2 text-[11px] font-black text-[#123D32] transition hover:bg-[#E9A83A]/30"
              >
                <TrendingUp className="h-3.5 w-3.5 text-[#B87A0B]" />
                {isEn
                  ? 'Live Yemen FX, Gold & Silver Prices'
                  : 'أسعار الصرف في اليمن والذهب والفضة لحظياً'}
              </Link>

              <Link
                to="/app"
                onClick={onClose}
                className="flex items-center justify-center gap-1.5 rounded-xl bg-gradient-to-l from-[#123D32] to-[#208568] px-3 py-2 text-[11px] font-black text-white shadow-sm transition hover:opacity-95"
              >
                <Smartphone className="h-3.5 w-3.5 text-[#E9A83A]" />
                {isEn
                  ? 'Download Official App (Android APK & iOS)'
                  : 'تحميل التطبيق الرسمي (أندرويد APK وآيفون)'}
              </Link>
            </div>

            {/* Scrollable Clean Accordion List of All 20 Sections */}
            <div className="flex-1 divide-y divide-[#F0F4F1] overflow-y-auto px-2.5 py-2">
              {activeSections.length === 0 ? (
                <p className="py-10 text-center text-xs font-semibold text-[#616E6A]">
                  لا توجد أقسام مطابقة لبحثك
                </p>
              ) : (
                activeSections.map((secKey) => {
                  const meta = SECTIONS_META[secKey];
                  const Icon = SECTION_ICONS[secKey];
                  const gradient = SECTION_GRADIENTS[secKey];
                  const subcats = categories.filter(
                    (c) =>
                      c.section_type === secKey &&
                      c.parent_id !== null &&
                      c.is_active
                  );
                  const isOpenItem = expanded === secKey || Boolean(search.trim());

                  return (
                    <div key={secKey} className="py-1">
                      <div className="flex items-center gap-1.5">
                        <Link
                          to={meta.route}
                          onClick={onClose}
                          className="flex min-w-0 flex-1 items-center gap-2.5 rounded-xl p-2 transition hover:bg-[#E9F5F0]/70"
                        >
                          <div
                            className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br ${gradient} text-white shadow-sm`}
                          >
                            <Icon className="h-4 w-4" />
                          </div>
                          <div className="min-w-0 flex-1">
                            <p className="truncate text-xs font-extrabold text-[#123D32]">
                              {isEn ? meta.titleEn : meta.titleAr}
                            </p>
                            <p className="truncate text-[10px] text-[#616E6A]">
                              {subcats.length > 0
                                ? `${subcats.length} ${t('subcategories')}`
                                : meta.shortDesc}
                            </p>
                          </div>
                        </Link>

                        {subcats.length > 0 && (
                          <button
                            type="button"
                            onClick={() =>
                              setExpanded((prev) =>
                                prev === secKey ? null : secKey
                              )
                            }
                            aria-label={`عرض تصنيفات ${meta.titleAr}`}
                            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-[#616E6A] hover:bg-[#F6F7F5] hover:text-[#123D32]"
                          >
                            <ChevronDown
                              className={cn(
                                'h-4 w-4 transition-transform duration-200',
                                isOpenItem && 'rotate-180 text-[#208568]'
                              )}
                            />
                          </button>
                        )}
                      </div>

                      {/* Subcategories Accordion */}
                      <AnimatePresence initial={false}>
                        {isOpenItem && subcats.length > 0 && (
                          <motion.div
                            initial={{ height: 0, opacity: 0 }}
                            animate={{ height: 'auto', opacity: 1 }}
                            exit={{ height: 0, opacity: 0 }}
                            transition={{ duration: 0.18 }}
                            className="overflow-hidden"
                          >
                            <div className="mt-1 mr-10 mb-2 flex flex-wrap gap-1.5 border-r-2 border-[#DCE4DF] pr-2.5">
                              {subcats.map((sub) => (
                                <Link
                                  key={sub.id}
                                  to={`${meta.route}?subcategory=${sub.id}`}
                                  onClick={onClose}
                                  className="rounded-lg bg-[#F6F7F5] px-2.5 py-1 text-[11px] font-bold text-[#252B29] transition hover:bg-[#123D32] hover:text-white"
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
                })
              )}
            </div>
          </motion.aside>
        </div>
      )}
    </AnimatePresence>
  );
};
