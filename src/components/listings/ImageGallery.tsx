import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  ChevronLeft,
  ChevronRight,
  ImageOff,
  Maximize2,
  X,
} from 'lucide-react';
import type { ListingImage } from '../../types/database';
import { cn } from '../../lib/utils';
import { MARKET_EASE } from '../motion/MotionPrimitives';

interface ImageGalleryProps {
  images: ListingImage[];
  title: string;
}

export const ImageGallery: React.FC<ImageGalleryProps> = ({ images, title }) => {
  const [activeIndex, setActiveIndex] = useState(0);
  const [lightboxOpen, setLightboxOpen] = useState(false);

  const count = images.length;
  const current = images[activeIndex];

  const goNext = () => setActiveIndex((i) => (i + 1) % count);
  const goPrev = () => setActiveIndex((i) => (i - 1 + count) % count);

  useEffect(() => {
    if (!lightboxOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setLightboxOpen(false);
      if (e.key === 'ArrowLeft' && count > 1) goNext();
      if (e.key === 'ArrowRight' && count > 1) goPrev();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [lightboxOpen, count]);

  if (count === 0) {
    return (
      <div className="flex aspect-[16/10] w-full flex-col items-center justify-center gap-3 rounded-2xl border border-[#DCE4DF] bg-[#EEF3EF] text-[#7D8A86]">
        <ImageOff className="h-12 w-12 stroke-[1.4]" />
        <p className="text-sm font-semibold">لا توجد صور مرفقة لهذا الإعلان</p>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {/* Main Image Frame */}
      <div className="group relative aspect-[16/10] w-full overflow-hidden rounded-2xl border border-[#DCE4DF] bg-[#123D32]/5">
        <AnimatePresence mode="wait">
          <motion.img
            key={current.id}
            src={current.image_url}
            alt={`${title} - صورة ${activeIndex + 1}`}
            initial={{ opacity: 0.4, scale: 1.02 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0.3 }}
            transition={{ duration: 0.24, ease: MARKET_EASE }}
            onClick={() => setLightboxOpen(true)}
            className="h-full w-full cursor-zoom-in object-cover"
          />
        </AnimatePresence>

        {/* Zoom button */}
        <button
          type="button"
          onClick={() => setLightboxOpen(true)}
          aria-label="تكبير الصورة"
          className="absolute top-3 left-3 inline-flex items-center gap-1.5 rounded-xl bg-black/55 px-3 py-1.5 text-xs font-bold text-white backdrop-blur-sm transition-colors hover:bg-black/75"
        >
          <Maximize2 className="h-3.5 w-3.5" />
          تكبير
        </button>

        {/* Counter */}
        <div className="absolute bottom-3 left-3 rounded-full bg-black/55 px-3 py-1 font-latin text-xs font-semibold text-white backdrop-blur-sm">
          {activeIndex + 1} / {count}
        </div>

        {/* Navigation Arrows */}
        {count > 1 && (
          <>
            <button
              type="button"
              onClick={goPrev}
              aria-label="الصورة السابقة"
              className="absolute top-1/2 right-3 flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full bg-white/90 text-[#123D32] shadow-md transition-all hover:bg-white"
            >
              <ChevronRight className="h-5 w-5" />
            </button>
            <button
              type="button"
              onClick={goNext}
              aria-label="الصورة التالية"
              className="absolute top-1/2 left-3 flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full bg-white/90 text-[#123D32] shadow-md transition-all hover:bg-white"
            >
              <ChevronLeft className="h-5 w-5" />
            </button>
          </>
        )}
      </div>

      {/* Thumbnails Strip */}
      {count > 1 && (
        <div className="flex gap-2.5 overflow-x-auto pb-1">
          {images.map((img, idx) => (
            <button
              key={img.id}
              type="button"
              onClick={() => setActiveIndex(idx)}
              className={cn(
                'relative h-16 w-20 shrink-0 overflow-hidden rounded-xl border-2 transition-all sm:h-20 sm:w-24',
                idx === activeIndex
                  ? 'border-[#123D32] ring-2 ring-[#208568]/30'
                  : 'border-transparent opacity-70 hover:opacity-100'
              )}
            >
              <img
                src={img.image_url}
                alt={`مصغرة ${idx + 1}`}
                loading="lazy"
                className="h-full w-full object-cover"
              />
            </button>
          ))}
        </div>
      )}

      {/* Fullscreen Lightbox Modal */}
      <AnimatePresence>
        {lightboxOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[80] flex items-center justify-center bg-black/92 p-4 backdrop-blur-sm"
            onClick={() => setLightboxOpen(false)}
          >
            <button
              type="button"
              onClick={() => setLightboxOpen(false)}
              aria-label="إغلاق المعرض"
              className="absolute top-5 left-5 flex h-11 w-11 items-center justify-center rounded-full bg-white/15 text-white transition-colors hover:bg-white/25"
            >
              <X className="h-6 w-6" />
            </button>

            <div
              className="relative flex max-h-[88vh] max-w-5xl items-center justify-center"
              onClick={(e) => e.stopPropagation()}
            >
              <motion.img
                key={current.id}
                src={current.image_url}
                alt={title}
                initial={{ opacity: 0, scale: 0.96 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ duration: 0.2 }}
                className="max-h-[85vh] max-w-full rounded-xl object-contain"
              />

              {count > 1 && (
                <>
                  <button
                    type="button"
                    onClick={goPrev}
                    aria-label="الصورة السابقة"
                    className="absolute right-3 flex h-11 w-11 items-center justify-center rounded-full bg-white/20 text-white backdrop-blur-sm hover:bg-white/35"
                  >
                    <ChevronRight className="h-6 w-6" />
                  </button>
                  <button
                    type="button"
                    onClick={goNext}
                    aria-label="الصورة التالية"
                    className="absolute left-3 flex h-11 w-11 items-center justify-center rounded-full bg-white/20 text-white backdrop-blur-sm hover:bg-white/35"
                  >
                    <ChevronLeft className="h-6 w-6" />
                  </button>
                </>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};
