import React, { useState } from 'react';
import { motion } from 'framer-motion';
import {
  Camera,
  ChevronLeft,
  ChevronRight,
  Eye,
  MapPin,
  MessageSquare,
  Phone,
  ShoppingCart,
  Sparkles,
  Store as StoreIcon,
} from 'lucide-react';
import type { Store, StoreProduct } from '../../types/database';
import { formatPrice } from '../../lib/utils';
import { Button } from '../ui/Button';
import { Modal } from '../ui/Modal';

interface StoreVirtualShopfrontProps {
  store: Store;
  products: StoreProduct[];
  onAddToCart: (product: StoreProduct) => void;
  onInquireProduct: (product: StoreProduct) => void;
  onOpenLiveChat: () => void;
}

/**
 * Interactive 3D Boutique Storefront Experience:
 * Lets visitors walk through the store's real interior photos AND browse
 * products arranged on illuminated 3D boutique glass/wood display shelves
 * with hanging green-gold price tags and a live service counter desk.
 */
export const StoreVirtualShopfront: React.FC<StoreVirtualShopfrontProps> = ({
  store,
  products,
  onAddToCart,
  onInquireProduct,
  onOpenLiveChat,
}) => {
  const gallery: string[] = [
    ...(store.shop_photos ?? []),
    ...(store.cover_url ? [store.cover_url] : []),
  ].filter(Boolean);

  const [activePhotoIdx, setActivePhotoIdx] = useState(0);
  const [zoomPhoto, setZoomPhoto] = useState<string | null>(null);
  const [shelfMode, setShelfMode] = useState<'shelves' | 'tour'>(
    products.length > 0 ? 'shelves' : 'tour'
  );

  // Group up to 8 products onto two 3D illuminated display shelves
  const shelf1 = products.slice(0, 4);
  const shelf2 = products.slice(4, 8);
  const shelves = [shelf1, shelf2].filter((s) => s.length > 0);

  if (products.length === 0 && gallery.length === 0) {
    return null;
  }

  return (
    <section className="mt-6 overflow-hidden rounded-[28px] border-2 border-[#CFE8D6] bg-white shadow-[0_14px_38px_rgba(12,68,34,0.10)]">
      {/* Top Boutique Entrance Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E5F1E9] bg-gradient-to-l from-[#EEFBF0] via-white to-[#F7FAF7] px-5 py-4">
        <div className="flex items-center gap-3">
          <span className="socotra-pill-green flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl text-white">
            <StoreIcon className="h-5 w-5 text-[#FFE066]" />
          </span>
          <div>
            <h2 className="text-base font-black text-[#0D5229] sm:text-lg">
              ادخل المحل الحقيقي — {store.name}
            </h2>
            <p className="text-[11.5px] font-semibold text-[#5E7068]">
              تجوّل أمام رفوف العرض المضيئة واختر بضاعتك كأنك داخل المحل مباشرة
            </p>
          </div>
        </div>

        {/* Toggle between 3D Shelves & Interior Photo Tour */}
        <div className="inline-flex rounded-full border border-[#D4E9DA] bg-[#F4FAF5] p-1">
          {products.length > 0 && (
            <button
              type="button"
              onClick={() => setShelfMode('shelves')}
              className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-black transition ${
                shelfMode === 'shelves'
                  ? 'socotra-pill-green text-white'
                  : 'text-[#0D5229] hover:bg-white'
              }`}
            >
              <Sparkles className="h-3.5 w-3.5" />
              رفوف العرض ثلاثية الأبعاد
            </button>
          )}
          {gallery.length > 0 && (
            <button
              type="button"
              onClick={() => setShelfMode('tour')}
              className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-black transition ${
                shelfMode === 'tour'
                  ? 'socotra-pill-green text-white'
                  : 'text-[#0D5229] hover:bg-white'
              }`}
            >
              <Camera className="h-3.5 w-3.5" />
              جولة صور المحل ({gallery.length})
            </button>
          )}
        </div>
      </div>

      {/* MODE A: 3D ILLUMINATED BOUTIQUE DISPLAY SHELVES */}
      {shelfMode === 'shelves' && shelves.length > 0 && (
        <div
          className="relative overflow-hidden px-4 py-6 sm:px-7 sm:py-8"
          style={{
            background:
              'radial-gradient(ellipse 85% 65% at 50% 0%, #FFFFFF 0%, #F2F9F3 55%, #E4F2E7 100%)',
          }}
        >
          {/* Ambient Ceiling Spotlight Cones */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 top-0 flex justify-around opacity-55"
          >
            <div className="h-28 w-40 rounded-b-full bg-gradient-to-b from-[#FFE89C]/55 to-transparent blur-2xl" />
            <div className="hidden h-28 w-40 rounded-b-full bg-gradient-to-b from-[#FFE89C]/55 to-transparent blur-2xl sm:block" />
            <div className="h-28 w-40 rounded-b-full bg-gradient-to-b from-[#FFE89C]/55 to-transparent blur-2xl" />
          </div>

          <div className="relative z-10 space-y-8">
            {shelves.map((row, rowIdx) => (
              <div key={rowIdx} className="relative">
                {/* Products standing on the 3D display shelf */}
                <div className="grid grid-cols-2 gap-3.5 sm:grid-cols-4 sm:gap-5">
                  {row.map((product) => {
                    const img =
                      product.images?.find((x) => x.is_cover)?.image_url ||
                      product.images?.[0]?.image_url ||
                      store.cover_url ||
                      '/sections/socotra-banner.jpg';
                    return (
                      <motion.div
                        key={product.id}
                        whileHover={{ y: -6, scale: 1.02 }}
                        transition={{ duration: 0.2 }}
                        className="group relative flex flex-col items-center"
                      >
                        {/* Boutique Product Showcase Pedestal Card */}
                        <div className="relative w-full overflow-hidden rounded-[20px] border border-[#DCECE0] bg-white p-2 shadow-[0_12px_24px_rgba(12,68,34,0.12)]">
                          <div className="relative aspect-[4/3] w-full overflow-hidden rounded-[14px] bg-[#F4F9F5]">
                            <img
                              src={img}
                              alt={product.title}
                              loading="lazy"
                              className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                            />
                            {/* Hanging Shop Price Tag */}
                            <div className="socotra-pill-green absolute bottom-1.5 right-1.5 rounded-full px-2.5 py-0.5 font-latin text-[11px] font-black text-white shadow-md">
                              {formatPrice(product.price, product.currency)}
                            </div>
                          </div>

                          <p className="mt-2 line-clamp-1 text-center text-xs font-black text-[#0D5229]">
                            {product.title}
                          </p>

                          <div className="mt-2 flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => onAddToCart(product)}
                              className="socotra-pill-green flex flex-1 items-center justify-center gap-1 rounded-full py-1.5 text-[11px] font-black text-white transition hover:brightness-105 active:scale-95"
                            >
                              <ShoppingCart className="h-3 w-3" />
                              للسلة
                            </button>
                            <button
                              type="button"
                              onClick={() => onInquireProduct(product)}
                              aria-label="اسأل البائع"
                              className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-[#D4E9DA] bg-[#F4FAF5] text-[#0D5229] hover:bg-[#E5FAD2]"
                            >
                              <Eye className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </div>
                      </motion.div>
                    );
                  })}
                </div>

                {/* Realistic 3D Wood & Frosted Glass Shelf Ledge Under the Row */}
                <div aria-hidden="true" className="relative -mt-1">
                  <div
                    className="h-3.5 w-full rounded-b-xl border-t border-white/80 shadow-[0_12px_18px_-4px_rgba(11,55,28,0.28)]"
                    style={{
                      background:
                        'linear-gradient(180deg, #E8D5B7 0%, #CFA97A 58%, #9A7248 100%)',
                    }}
                  />
                  <div className="mx-6 h-2 rounded-b-full bg-[#0B3B1E]/15 blur-xs" />
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* MODE B: REAL INTERIOR SHOP PHOTO WALKTHROUGH */}
      {(shelfMode === 'tour' || shelves.length === 0) && gallery.length > 0 && (
        <div className="relative bg-[#0B2D18] p-4 sm:p-6">
          <div className="relative mx-auto aspect-[16/9] max-h-[380px] w-full overflow-hidden rounded-[22px] border-2 border-white/20 shadow-2xl">
            <img
              src={gallery[activePhotoIdx] || gallery[0]}
              alt={`داخل محل ${store.name}`}
              onClick={() => setZoomPhoto(gallery[activePhotoIdx] || gallery[0])}
              className="h-full w-full cursor-zoom-in object-cover transition duration-500"
            />
            <div className="pointer-events-none absolute inset-x-0 bottom-0 h-20 bg-gradient-to-t from-black/70 to-transparent" />
            <div className="absolute bottom-3 right-3 flex items-center gap-2 text-xs font-extrabold text-white">
              <span className="rounded-full bg-[#199D42] px-2.5 py-0.5">
                جولة داخل المحل ({activePhotoIdx + 1} / {gallery.length})
              </span>
              <span className="hidden text-white/85 sm:inline">
                اضغط على الصورة للتكبير
              </span>
            </div>

            {gallery.length > 1 && (
              <>
                <button
                  type="button"
                  onClick={() =>
                    setActivePhotoIdx((i) => (i - 1 + gallery.length) % gallery.length)
                  }
                  aria-label="الصورة السابقة"
                  className="absolute right-3 top-1/2 flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full bg-white/90 text-[#0D5229] shadow-md hover:bg-[#E5FAD2]"
                >
                  <ChevronRight className="h-5 w-5" />
                </button>
                <button
                  type="button"
                  onClick={() => setActivePhotoIdx((i) => (i + 1) % gallery.length)}
                  aria-label="الصورة التالية"
                  className="absolute left-3 top-1/2 flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full bg-white/90 text-[#0D5229] shadow-md hover:bg-[#E5FAD2]"
                >
                  <ChevronLeft className="h-5 w-5" />
                </button>
              </>
            )}
          </div>
        </div>
      )}

      {/* Boutique Service Counter Desk Footer */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#E5F1E9] bg-[#F7FBF8] px-5 py-3.5 text-xs">
        <div className="flex items-center gap-2 font-bold text-[#0D5229]">
          <MapPin className="h-4 w-4 text-[#16813B]" />
          <span>
            مكتب خدمة الزبائن داخل المحل • {store.region?.name_ar ?? 'سقطرى'}
            {store.address ? ` - ${store.address}` : ''}
          </span>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant="primary"
            size="sm"
            onClick={onOpenLiveChat}
            icon={<MessageSquare className="h-3.5 w-3.5" />}
          >
            تحدث مع البائع داخل المحل
          </Button>
          {store.phone && (
            <a href={`tel:${store.phone}`}>
              <Button variant="outline" size="sm" icon={<Phone className="h-3.5 w-3.5" />}>
                اتصال مباشر
              </Button>
            </a>
          )}
        </div>
      </div>

      {/* Fullscreen Shop Tour Zoom Modal */}
      <Modal
        isOpen={Boolean(zoomPhoto)}
        onClose={() => setZoomPhoto(null)}
        title={`جولة داخل ${store.name}`}
        size="xl"
      >
        {zoomPhoto && (
          <img
            src={zoomPhoto}
            alt={store.name}
            className="max-h-[72dvh] w-full rounded-2xl object-contain"
          />
        )}
      </Modal>
    </section>
  );
};
