import React from 'react';
import { Link } from 'react-router-dom';
import { BadgeCheck, Clock, Copy, Flame, Tag } from 'lucide-react';
import type { StoreDeal } from '../../types/database';
import { formatPrice } from '../../lib/utils';
import { useToast } from '../../contexts/ToastContext';

interface DailyDealsStripProps {
  deals: StoreDeal[];
}

function formatRemainingAr(endsAt: string): string {
  const diffMs = new Date(endsAt).getTime() - Date.now();
  if (diffMs <= 0) return 'ينتهي قريباً';
  const hours = Math.floor(diffMs / (1000 * 60 * 60));
  if (hours < 24) return `ينتهي خلال ${Math.max(1, hours)} س`;
  const days = Math.ceil(hours / 24);
  return `متبقي ${days} ${days === 1 ? 'يوم' : 'أيام'}`;
}

export const DailyDealsStrip: React.FC<DailyDealsStripProps> = ({ deals }) => {
  const toast = useToast();

  if (deals.length === 0) return null;

  const copyCoupon = async (code: string) => {
    try {
      await navigator.clipboard.writeText(code);
      toast.success(`تم نسخ كود الخصم: ${code}`, 'أدخله في سلة المشتريات لتطبيق الخصم فوراً.');
    } catch {
      toast.info(`كود الخصم: ${code}`);
    }
  };

  return (
    <section className="container-market pb-8 sm:pb-10">
      <div className="rounded-3xl border border-[#E9A83A]/40 bg-gradient-to-l from-[#FDF5E6]/90 via-white to-[#E9F5F0]/70 p-4 shadow-soft sm:p-5">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-gradient-to-br from-[#E9A83A] to-[#D48E1D] text-[#123D32] shadow-sm">
              <Flame className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-base font-black text-[#123D32] sm:text-lg">
                عروض وتخفيضات اليوم في سقطرى
              </h2>
              <p className="text-[11px] font-semibold text-[#616E6A]">
                خصومات مؤقتة وكوبونات مباشرة من المتاجر المعتمدة
              </p>
            </div>
          </div>

          <Link
            to="/stores"
            className="inline-flex items-center gap-1 rounded-xl border border-[#DCE4DF] bg-white px-3 py-1.5 text-xs font-extrabold text-[#123D32] transition hover:border-[#208568]"
          >
            <Tag className="h-3.5 w-3.5 text-[#E9A83A]" />
            تصفح المتاجر المشاركة
          </Link>
        </div>

        <div className="no-scrollbar flex flex-nowrap gap-3 overflow-x-auto pb-1">
          {deals.map((deal) => (
            <div
              key={deal.id}
              className="flex w-[260px] shrink-0 flex-col justify-between overflow-hidden rounded-2xl border border-[#DCE4DF] bg-white p-3.5 shadow-sm transition hover:-translate-y-0.5 hover:shadow-card sm:w-[280px]"
            >
              <div>
                <div className="mb-2.5 flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1 rounded-full bg-red-600 px-2.5 py-0.5 font-latin text-[11px] font-black text-white">
                    -{deal.discount_percent}%
                  </span>
                  <span className="inline-flex items-center gap-1 rounded-full bg-[#FDF5E6] px-2 py-0.5 text-[10px] font-extrabold text-[#8A5A08]">
                    <Clock className="h-3 w-3" />
                    {formatRemainingAr(deal.ends_at)}
                  </span>
                </div>

                <Link
                  to={deal.store?.slug ? `/store/${deal.store.slug}` : '/stores'}
                  className="line-clamp-1 text-sm font-black text-[#123D32] hover:text-[#208568]"
                >
                  {deal.title}
                </Link>

                {deal.store?.name && (
                  <Link
                    to={`/store/${deal.store.slug}`}
                    className="mt-1 inline-flex items-center gap-1 text-[11px] font-bold text-[#208568]"
                  >
                    <span>{deal.store.name}</span>
                    {deal.store.is_verified && (
                      <BadgeCheck className="h-3.5 w-3.5 text-[#E9A83A]" />
                    )}
                  </Link>
                )}

                <div className="mt-2.5 flex items-baseline gap-2">
                  <span className="font-latin text-base font-black text-[#123D32]">
                    {formatPrice(deal.deal_price, deal.currency)}
                  </span>
                  {deal.original_price > deal.deal_price && (
                    <span className="font-latin text-xs font-semibold text-[#7D8A86] line-through">
                      {formatPrice(deal.original_price, deal.currency)}
                    </span>
                  )}
                </div>
              </div>

              <div className="mt-3 flex items-center justify-between gap-2 border-t border-[#EDF2EE] pt-2.5">
                {deal.coupon_code ? (
                  <button
                    type="button"
                    onClick={() => copyCoupon(deal.coupon_code!)}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-dashed border-[#208568] bg-[#E9F5F0] px-2.5 py-1 font-latin text-[11px] font-black text-[#123D32] transition hover:bg-[#123D32] hover:text-white"
                  >
                    <Copy className="h-3 w-3" />
                    {deal.coupon_code}
                  </button>
                ) : (
                  <span className="text-[10px] font-semibold text-[#616E6A]">
                    خصم مباشر في المتجر
                  </span>
                )}

                <Link
                  to={deal.store?.slug ? `/store/${deal.store.slug}` : '/stores'}
                  className="text-xs font-extrabold text-[#208568] hover:underline"
                >
                  زيارة المتجر ←
                </Link>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
};
