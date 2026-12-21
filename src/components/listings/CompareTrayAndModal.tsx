import React from 'react';
import { Link } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { Scale, Trash2, X } from 'lucide-react';
import { useCompare } from '../../contexts/CompareContext';
import { useCurrency } from '../../contexts/CurrencyContext';
import {
  CONDITION_LABELS,
  FURNISHING_LABELS,
  OWNERSHIP_DOC_LABELS,
  PROPERTY_TYPE_LABELS,
  SECTIONS_META,
} from '../../lib/constants';
import { formatRelativeTime, getPrimaryImageUrl } from '../../lib/utils';
import { Button } from '../ui/Button';
import { Modal } from '../ui/Modal';

export const CompareTrayAndModal: React.FC = () => {
  const {
    items,
    modalOpen,
    removeCompare,
    clearCompare,
    openCompareModal,
    closeCompareModal,
  } = useCompare();
  const { formatWithEquivalent, convertPrice } = useCurrency();

  const lowestUsd =
    items.length >= 2
      ? Math.min(
          ...items.map((l) => convertPrice(l.price, l.currency, 'USD'))
        )
      : null;

  return (
    <>
      {/* Compact Floating Compare Tray */}
      <AnimatePresence>
        {items.length > 0 && !modalOpen && (
          <motion.div
            initial={{ y: 80, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: 80, opacity: 0 }}
            className="fixed bottom-20 left-1/2 z-40 w-[94vw] max-w-xl -translate-x-1/2 rounded-2xl border border-[#E9A83A]/60 bg-[#123D32] px-3.5 py-2.5 text-white shadow-2xl lg:bottom-5"
          >
            <div className="flex flex-wrap items-center justify-between gap-2.5">
              <div className="flex items-center gap-2">
                <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#E9A83A] text-[#123D32]">
                  <Scale className="h-4 w-4" />
                </span>
                <div className="flex items-center gap-1.5">
                  {items.map((item) => {
                    const img = getPrimaryImageUrl(item.images);
                    return (
                      <div key={item.id} className="relative">
                        <div className="h-9 w-9 overflow-hidden rounded-lg border border-white/30 bg-white/10">
                          {img ? (
                            <img
                              src={img}
                              alt={item.title}
                              className="h-full w-full object-cover"
                            />
                          ) : (
                            <span className="flex h-full items-center justify-center text-[10px] font-bold">
                              {item.title[0]}
                            </span>
                          )}
                        </div>
                        <button
                          type="button"
                          onClick={() => removeCompare(item.id)}
                          aria-label="إزالة"
                          className="absolute -top-1 -left-1 flex h-4 w-4 items-center justify-center rounded-full bg-red-600 text-white"
                        >
                          <X className="h-2.5 w-2.5" />
                        </button>
                      </div>
                    );
                  })}
                </div>
                <span className="text-xs font-extrabold">
                  المقارنة ({items.length}/3)
                </span>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={clearCompare}
                  className="rounded-lg p-1.5 text-white/75 hover:bg-white/10 hover:text-white"
                  title="مسح الكل"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
                <Button
                  variant="accent"
                  size="sm"
                  disabled={items.length < 2}
                  onClick={openCompareModal}
                >
                  {items.length < 2 ? 'اختر إعلاناً آخر' : 'قارن الآن'}
                </Button>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Side-by-Side Comparison Modal */}
      <Modal
        isOpen={modalOpen}
        onClose={closeCompareModal}
        title="المقارنة الذكية بين الإعلانات والعقارات"
        subtitle="قارن السعر، المساحة، المواصفات، المنطقة والمعادل بالعملات جنباً إلى جنب"
        size="xl"
      >
        {items.length < 2 ? (
          <p className="py-8 text-center text-xs font-bold text-[#616E6A]">
            اختر إعلانين على الأقل للبدء بالمقارنة.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[520px] border-collapse text-right text-xs">
              <thead>
                <tr className="border-b border-[#DCE4DF]">
                  <th className="w-32 bg-[#F8FAF8] p-3 font-black text-[#123D32]">
                    المعيار
                  </th>
                  {items.map((item) => {
                    const img = getPrimaryImageUrl(item.images);
                    return (
                      <th key={item.id} className="p-3 align-top">
                        <div className="space-y-2">
                          <div className="relative aspect-[4/3] overflow-hidden rounded-xl bg-[#EEF3EF]">
                            {img ? (
                              <img
                                src={img}
                                alt={item.title}
                                className="h-full w-full object-cover"
                              />
                            ) : null}
                            <button
                              type="button"
                              onClick={() => removeCompare(item.id)}
                              className="absolute top-1.5 left-1.5 rounded-full bg-black/60 p-1 text-white hover:bg-red-600"
                            >
                              <X className="h-3 w-3" />
                            </button>
                          </div>
                          <Link
                            to={`/listings/${item.id}`}
                            onClick={closeCompareModal}
                            className="line-clamp-2 text-sm font-black text-[#123D32] hover:text-[#208568]"
                          >
                            {item.title}
                          </Link>
                        </div>
                      </th>
                    );
                  })}
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EDF2EE]">
                <tr>
                  <td className="bg-[#F8FAF8] p-3 font-extrabold text-[#123D32]">
                    السعر والمعادل
                  </td>
                  {items.map((item) => {
                    const price = formatWithEquivalent(item.price, item.currency);
                    const usdVal = convertPrice(item.price, item.currency, 'USD');
                    const isBestPrice = lowestUsd !== null && usdVal === lowestUsd;
                    return (
                      <td key={item.id} className="p-3">
                        <p className="font-latin text-base font-black text-[#123D32]">
                          {price.primary}
                        </p>
                        {price.secondary && (
                          <p className="font-latin text-[11px] font-bold text-[#208568]">
                            {price.secondary}
                          </p>
                        )}
                        {isBestPrice && (
                          <span className="mt-1 inline-block rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-black text-emerald-800">
                            ✓ السعر الأنسب
                          </span>
                        )}
                      </td>
                    );
                  })}
                </tr>

                <tr>
                  <td className="bg-[#F8FAF8] p-3 font-extrabold text-[#123D32]">
                    القسم والمنطقة
                  </td>
                  {items.map((item) => (
                    <td key={item.id} className="p-3 font-bold text-[#252B29]">
                      {SECTIONS_META[item.section_type].titleAr}
                      <p className="mt-0.5 text-[11px] text-[#616E6A]">
                        {item.region?.name_ar || 'جزيرة سقطرى'}
                      </p>
                    </td>
                  ))}
                </tr>

                <tr>
                  <td className="bg-[#F8FAF8] p-3 font-extrabold text-[#123D32]">
                    الحالة / نوع العقار
                  </td>
                  {items.map((item) => (
                    <td key={item.id} className="p-3 font-semibold text-[#252B29]">
                      {item.property_details?.property_type
                        ? PROPERTY_TYPE_LABELS[item.property_details.property_type]
                        : item.condition
                        ? CONDITION_LABELS[item.condition]
                        : '—'}
                    </td>
                  ))}
                </tr>

                {items.some((x) => x.property_details) && (
                  <>
                    <tr>
                      <td className="bg-[#F8FAF8] p-3 font-extrabold text-[#123D32]">
                        المساحة / الغرف
                      </td>
                      {items.map((item) => {
                        const p = item.property_details;
                        return (
                          <td key={item.id} className="p-3 font-semibold text-[#252B29]">
                            {p?.area_sqm ? `${p.area_sqm} م²` : '—'}
                            {p?.rooms ? ` • ${p.rooms} غرف` : ''}
                            {p?.bathrooms ? ` • ${p.bathrooms} حمام` : ''}
                          </td>
                        );
                      })}
                    </tr>
                    <tr>
                      <td className="bg-[#F8FAF8] p-3 font-extrabold text-[#123D32]">
                        التأثيث والوثائق
                      </td>
                      {items.map((item) => {
                        const p = item.property_details;
                        return (
                          <td key={item.id} className="p-3 text-[#252B29]">
                            {p?.furnishing_status
                              ? FURNISHING_LABELS[p.furnishing_status]
                              : '—'}
                            {p?.ownership_doc_status && (
                              <p className="mt-0.5 text-[11px] font-bold text-[#9A6708]">
                                {OWNERSHIP_DOC_LABELS[p.ownership_doc_status]}
                              </p>
                            )}
                          </td>
                        );
                      })}
                    </tr>
                  </>
                )}

                <tr>
                  <td className="bg-[#F8FAF8] p-3 font-extrabold text-[#123D32]">
                    المشاهدات والنشر
                  </td>
                  {items.map((item) => (
                    <td key={item.id} className="p-3 text-[#616E6A]">
                      <span className="font-latin font-bold text-[#123D32]">
                        {item.views_count}
                      </span>{' '}
                      مشاهدة • {formatRelativeTime(item.created_at)}
                    </td>
                  ))}
                </tr>
              </tbody>
            </table>
          </div>
        )}
      </Modal>
    </>
  );
};
