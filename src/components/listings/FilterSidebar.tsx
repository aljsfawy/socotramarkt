import React from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { RotateCcw, Search, SlidersHorizontal, X } from 'lucide-react';
import type {
  Category,
  ConditionType,
  CurrencyType,
  FurnishingStatus,
  ListingFilters,
  ListingType,
  PropertyType,
  Region,
  RentPeriod,
  SectionType,
} from '../../types/database';
import {
  CONDITION_LABELS,
  FURNISHING_LABELS,
  LISTING_TYPE_LABELS,
  PROPERTY_TYPE_LABELS,
  PROPERTY_TYPES_BY_SECTION,
  RENT_PERIOD_LABELS,
  SECTIONS_META,
} from '../../lib/constants';
import { isPropertySection } from '../../lib/utils';
import { Button } from '../ui/Button';
import { MARKET_EASE } from '../motion/MotionPrimitives';

interface FilterSidebarProps {
  filters: ListingFilters;
  onChange: (next: ListingFilters) => void;
  onReset: () => void;
  categories: Category[];
  regions: Region[];
  lockedSection?: SectionType;
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

export const FilterSidebar: React.FC<FilterSidebarProps> = ({
  filters,
  onChange,
  onReset,
  categories,
  regions,
  lockedSection,
  mobileOpen,
  onCloseMobile,
}) => {
  const activeSection = lockedSection || filters.section_type || '';
  const showPropertyFields = isPropertySection(activeSection);

  const activeRootSections: SectionType[] = (() => {
    const roots = categories.filter((c) => c.parent_id === null && c.is_active);
    if (roots.length === 0) return Object.keys(SECTIONS_META) as SectionType[];
    return roots
      .map((r) => r.section_type)
      .filter((k): k is SectionType => k in SECTIONS_META);
  })();

  const subcategories = categories.filter(
    (c) =>
      c.parent_id !== null &&
      (!activeSection || c.section_type === activeSection)
  );

  const allowedPropertyTypes: PropertyType[] = activeSection
    ? PROPERTY_TYPES_BY_SECTION[activeSection as SectionType] ?? []
    : (Object.keys(PROPERTY_TYPE_LABELS) as PropertyType[]);

  const update = <K extends keyof ListingFilters>(key: K, value: ListingFilters[K]) => {
    onChange({ ...filters, [key]: value });
  };

  const formContent = (
    <div className="space-y-5">
      {/* Search Keyword */}
      <div>
        <label className="mb-1.5 block text-xs font-bold text-[#123D32]">
          البحث بالاسم أو الوصف
        </label>
        <div className="relative">
          <Search className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#616E6A]" />
          <input
            type="text"
            value={filters.query ?? ''}
            onChange={(e) => update('query', e.target.value)}
            placeholder="مثال: أرض حديبو، هاتف، فيلا..."
            className="input-field pr-9"
          />
        </div>
      </div>

      {/* Main Section (if not locked) */}
      {!lockedSection && (
        <div>
          <label className="mb-1.5 block text-xs font-bold text-[#123D32]">
            القسم الرئيسي
          </label>
          <select
            value={filters.section_type ?? ''}
            onChange={(e) =>
              onChange({
                ...filters,
                section_type: e.target.value as SectionType | '',
                subcategory_id: '',
                property_type: '',
              })
            }
            className="input-field"
          >
            <option value="">جميع الأقسام</option>
            {activeRootSections.map((key) => (
              <option key={key} value={key}>
                {SECTIONS_META[key].titleAr}
              </option>
            ))}
          </select>
        </div>
      )}

      {/* Subcategory */}
      <div>
        <label className="mb-1.5 block text-xs font-bold text-[#123D32]">
          التصنيف الفرعي
        </label>
        <select
          value={filters.subcategory_id ?? ''}
          onChange={(e) => update('subcategory_id', e.target.value)}
          className="input-field"
        >
          <option value="">كل التصنيفات</option>
          {subcategories.map((cat) => (
            <option key={cat.id} value={cat.id}>
              {cat.name_ar}
            </option>
          ))}
        </select>
      </div>

      {/* Socotra Region */}
      <div>
        <label className="mb-1.5 block text-xs font-bold text-[#123D32]">
          المنطقة في سقطرى
        </label>
        <select
          value={filters.region_id ?? ''}
          onChange={(e) => update('region_id', e.target.value)}
          className="input-field"
        >
          <option value="">جميع مناطق سقطرى</option>
          {regions.map((r) => (
            <option key={r.id} value={r.id}>
              {r.name_ar}
            </option>
          ))}
        </select>
      </div>

      {/* Price & Currency */}
      <div>
        <label className="mb-1.5 block text-xs font-bold text-[#123D32]">
          نطاق السعر والعملة
        </label>
        <div className="mb-2 grid grid-cols-3 gap-1.5 sm:grid-cols-5">
          {(['', 'YER', 'SAR', 'AED', 'USD'] as (CurrencyType | '')[]).map((cur) => (
            <button
              key={cur || 'all'}
              type="button"
              onClick={() => update('currency', cur)}
              className={`rounded-xl border py-1.5 text-[11px] font-bold transition-colors ${
                (filters.currency ?? '') === cur
                  ? 'border-[#123D32] bg-[#123D32] text-white'
                  : 'border-[#DCE4DF] bg-white text-[#252B29] hover:border-[#208568]'
              }`}
            >
              {cur === ''
                ? 'الكل'
                : cur === 'YER'
                ? 'يمني'
                : cur === 'SAR'
                ? 'سعودي'
                : cur === 'AED'
                ? 'درهم'
                : 'دولار'}
            </button>
          ))}
        </div>
        <div className="grid grid-cols-2 gap-2">
          <input
            type="number"
            min={0}
            value={filters.min_price ?? ''}
            onChange={(e) =>
              update('min_price', e.target.value === '' ? '' : Number(e.target.value))
            }
            placeholder="السعر الأدنى"
            className="input-field font-latin"
          />
          <input
            type="number"
            min={0}
            value={filters.max_price ?? ''}
            onChange={(e) =>
              update('max_price', e.target.value === '' ? '' : Number(e.target.value))
            }
            placeholder="السعر الأعلى"
            className="input-field font-latin"
          />
        </div>
      </div>

      {/* Listing Type */}
      {!lockedSection && (
        <div>
          <label className="mb-1.5 block text-xs font-bold text-[#123D32]">
            نوع الإعلان
          </label>
          <select
            value={filters.listing_type ?? ''}
            onChange={(e) => update('listing_type', e.target.value as ListingType | '')}
            className="input-field"
          >
            <option value="">جميع الأنواع</option>
            {(Object.keys(LISTING_TYPE_LABELS) as ListingType[]).map((lt) => (
              <option key={lt} value={lt}>
                {LISTING_TYPE_LABELS[lt]}
              </option>
            ))}
          </select>
        </div>
      )}

      {/* Product Condition */}
      {(!activeSection || SECTIONS_META[activeSection as SectionType]?.hasCondition) && (
        <div>
          <label className="mb-1.5 block text-xs font-bold text-[#123D32]">
            حالة المنتج
          </label>
          <select
            value={filters.condition ?? ''}
            onChange={(e) => update('condition', e.target.value as ConditionType | '')}
            className="input-field"
          >
            <option value="">جميع الحالات</option>
            {(Object.keys(CONDITION_LABELS) as ConditionType[]).map((c) => (
              <option key={c} value={c}>
                {CONDITION_LABELS[c]}
              </option>
            ))}
          </select>
        </div>
      )}

      {/* Real Estate & Lands Specialized Filters */}
      {showPropertyFields && (
        <div className="space-y-4 rounded-2xl border border-[#DCE4DF] bg-[#F6F7F5] p-3.5">
          <p className="text-xs font-extrabold text-[#123D32]">
            فلاتر العقارات والأراضي
          </p>

          <div>
            <label className="mb-1 block text-xs font-semibold text-[#616E6A]">
              نوع العقار / الأرض
            </label>
            <select
              value={filters.property_type ?? ''}
              onChange={(e) =>
                update('property_type', e.target.value as PropertyType | '')
              }
              className="input-field"
            >
              <option value="">الكل</option>
              {allowedPropertyTypes.map((pt) => (
                <option key={pt} value={pt}>
                  {PROPERTY_TYPE_LABELS[pt]}
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#616E6A]">
                أقل مساحة (م²)
              </label>
              <input
                type="number"
                min={0}
                value={filters.min_area ?? ''}
                onChange={(e) =>
                  update('min_area', e.target.value === '' ? '' : Number(e.target.value))
                }
                placeholder="مثال: 200"
                className="input-field font-latin"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#616E6A]">
                أعلى مساحة (م²)
              </label>
              <input
                type="number"
                min={0}
                value={filters.max_area ?? ''}
                onChange={(e) =>
                  update('max_area', e.target.value === '' ? '' : Number(e.target.value))
                }
                placeholder="مثال: 2000"
                className="input-field font-latin"
              />
            </div>
          </div>

          {activeSection !== 'lands' && (
            <>
              <div>
                <label className="mb-1 block text-xs font-semibold text-[#616E6A]">
                  عدد الغرف (على الأقل)
                </label>
                <select
                  value={filters.rooms ?? ''}
                  onChange={(e) =>
                    update('rooms', e.target.value === '' ? '' : Number(e.target.value))
                  }
                  className="input-field"
                >
                  <option value="">أي عدد</option>
                  {[1, 2, 3, 4, 5, 6].map((n) => (
                    <option key={n} value={n}>
                      {n}+ غرف
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-[#616E6A]">
                  حالة التأثيث
                </label>
                <select
                  value={filters.furnishing_status ?? ''}
                  onChange={(e) =>
                    update(
                      'furnishing_status',
                      e.target.value as FurnishingStatus | ''
                    )
                  }
                  className="input-field"
                >
                  <option value="">الكل</option>
                  {(Object.keys(FURNISHING_LABELS) as FurnishingStatus[]).map((f) => (
                    <option key={f} value={f}>
                      {FURNISHING_LABELS[f]}
                    </option>
                  ))}
                </select>
              </div>
            </>
          )}

          {activeSection === 'real_estate_rent' && (
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#616E6A]">
                مدة الإيجار
              </label>
              <select
                value={filters.rent_period ?? ''}
                onChange={(e) =>
                  update('rent_period', e.target.value as RentPeriod | '')
                }
                className="input-field"
              >
                <option value="">يومي، شهري، وسنوي</option>
                {(Object.keys(RENT_PERIOD_LABELS) as RentPeriod[]).map((rp) => (
                  <option key={rp} value={rp}>
                    {RENT_PERIOD_LABELS[rp]}
                  </option>
                ))}
              </select>
            </div>
          )}
        </div>
      )}

      {/* Featured Only */}
      <label className="flex cursor-pointer items-center gap-2.5 rounded-xl border border-[#DCE4DF] bg-[#FDF5E6]/60 px-3.5 py-2.5 text-sm font-bold text-[#123D32]">
        <input
          type="checkbox"
          checked={Boolean(filters.featured_only)}
          onChange={(e) => update('featured_only', e.target.checked)}
          className="h-4 w-4 rounded border-[#DCE4DF] accent-[#123D32]"
        />
        عرض الإعلانات المميزة فقط
      </label>

      <Button
        variant="outline"
        className="w-full"
        onClick={onReset}
        icon={<RotateCcw className="h-4 w-4" />}
      >
        إعادة ضبط الفلاتر
      </Button>
    </div>
  );

  return (
    <>
      {/* Desktop Sticky Sidebar */}
      <aside className="hidden w-72 shrink-0 lg:block xl:w-80">
        <div className="sticky top-24 rounded-2xl border border-[#DCE4DF] bg-white p-5 shadow-soft">
          <div className="mb-4 flex items-center justify-between border-b border-[#EDF2EE] pb-3">
            <h2 className="flex items-center gap-2 text-base font-extrabold text-[#123D32]">
              <SlidersHorizontal className="h-4 w-4 text-[#208568]" />
              تصفية النتائج
            </h2>
          </div>
          {formContent}
        </div>
      </aside>

      {/* Mobile Collapsible Drawer */}
      <AnimatePresence>
        {mobileOpen && (
          <div className="fixed inset-0 z-50 flex lg:hidden">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={onCloseMobile}
              className="fixed inset-0 bg-[#123D32]/50 backdrop-blur-sm"
            />
            <motion.div
              initial={{ x: '100%' }}
              animate={{ x: 0 }}
              exit={{ x: '100%' }}
              transition={{ duration: 0.28, ease: MARKET_EASE }}
              className="relative z-10 mr-auto flex h-full w-full max-w-sm flex-col bg-white shadow-elevated"
            >
              <div className="flex items-center justify-between border-b border-[#DCE4DF] px-5 py-4">
                <h2 className="flex items-center gap-2 text-base font-extrabold text-[#123D32]">
                  <SlidersHorizontal className="h-4 w-4 text-[#208568]" />
                  البحث والتصفية
                </h2>
                <button
                  type="button"
                  onClick={onCloseMobile}
                  aria-label="إغلاق الفلاتر"
                  className="rounded-lg p-1.5 text-[#616E6A] hover:bg-[#F6F7F5]"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
              <div className="flex-1 overflow-y-auto p-5">{formContent}</div>
              <div className="border-t border-[#DCE4DF] p-4">
                <Button
                  variant="primary"
                  className="w-full"
                  onClick={onCloseMobile}
                >
                  تطبيق وعرض النتائج
                </Button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </>
  );
};
