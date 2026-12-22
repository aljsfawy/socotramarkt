import React, { useEffect } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion, type PanInfo } from 'framer-motion';
import { X } from 'lucide-react';
import { cn } from '../../lib/utils';
import { MARKET_EASE } from '../motion/MotionPrimitives';
import { SOCOTRA_SECTIONS_BANNER } from '../../lib/sectionVisuals';

interface ModalProps {
  isOpen: boolean;
  onClose: () => void;
  title?: string;
  subtitle?: string;
  children: React.ReactNode;
  size?: 'sm' | 'md' | 'lg' | 'xl';
  className?: string;
}

const sizeClasses: Record<NonNullable<ModalProps['size']>, string> = {
  sm: 'sm:max-w-md',
  md: 'sm:max-w-lg',
  lg: 'sm:max-w-2xl',
  xl: 'sm:max-w-4xl',
};

export const Modal: React.FC<ModalProps> = ({
  isOpen,
  onClose,
  title,
  subtitle,
  children,
  size = 'md',
  className,
}) => {
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    if (isOpen) {
      document.addEventListener('keydown', onKeyDown);
      document.body.style.overflow = 'hidden';
    }
    return () => {
      document.removeEventListener('keydown', onKeyDown);
      document.body.style.overflow = '';
    };
  }, [isOpen, onClose]);

  const handleDragEnd = (
    _: MouseEvent | TouchEvent | PointerEvent,
    info: PanInfo
  ) => {
    if (info.offset.y > 90 || info.velocity.y > 500) {
      onClose();
    }
  };

  if (typeof document === 'undefined') return null;

  return createPortal(
    <AnimatePresence>
      {isOpen && (
        <div
          className="fixed inset-0 z-[90] flex items-center justify-center p-3 sm:p-4"
          role="dialog"
          aria-modal="true"
        >
          {/* Deep Luxury Frosted Backdrop */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.22 }}
            onClick={onClose}
            className="fixed inset-0 bg-[#0A2219]/65 backdrop-blur-md"
          />

          {/* Signature Socotra Floating Pearl Popup with Dragon's Blood Tree Header & Flowing Green Waves */}
          <motion.div
            initial={{ opacity: 0, y: 30, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 24, scale: 0.96 }}
            transition={{ duration: 0.24, ease: MARKET_EASE }}
            drag="y"
            dragConstraints={{ top: 0, bottom: 0 }}
            dragElastic={{ top: 0, bottom: 0.3 }}
            dragListener={false}
            onDragEnd={handleDragEnd}
            className={cn(
              'relative z-10 flex max-h-[calc(100dvh-1.5rem)] w-full flex-col overflow-hidden rounded-[30px] border border-white/90 bg-[#F7FAF8] shadow-[0_24px_64px_rgba(7,35,20,0.36)]',
              sizeClasses[size],
              className
            )}
          >
            {/* SIGNATURE SCENIC TOP-LEFT CURVED SOCOTRA DRAGON'S BLOOD TREE HEADER */}
            <div className="relative shrink-0 overflow-hidden bg-white px-5 pt-4 pb-3.5 sm:px-6 sm:pt-5 sm:pb-4">
              {/* Curved Scenic Dragon's Blood Tree Artwork on Top-Left */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute left-0 top-0 h-full w-[48%] overflow-hidden"
                style={{
                  borderBottomRightRadius: '64px',
                }}
              >
                <img
                  src={SOCOTRA_SECTIONS_BANNER}
                  alt=""
                  className="h-full w-full object-cover object-[18%_30%]"
                />
                {/* Soft White Mist Blending Seamlessly into Right Header */}
                <div
                  className="absolute inset-0"
                  style={{
                    background:
                      'linear-gradient(90deg, rgba(255,255,255,0.04) 0%, rgba(255,255,255,0.22) 55%, rgba(255,255,255,0.96) 96%, #FFFFFF 100%)',
                  }}
                />
                <div
                  className="absolute inset-0"
                  style={{
                    background:
                      'linear-gradient(180deg, rgba(255,255,255,0) 65%, rgba(255,255,255,0.92) 100%)',
                  }}
                />
              </div>

              {/* Header Content Row */}
              <div className="relative z-10 flex items-start justify-between gap-3">
                {/* Right Side (RTL Start): Dark Emerald Circular Close Button + Title */}
                <div className="flex min-w-0 flex-1 items-start gap-3">
                  <button
                    type="button"
                    onClick={onClose}
                    aria-label="إغلاق"
                    className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#0D4F28] text-white shadow-md transition hover:bg-[#093A1D] active:scale-90"
                  >
                    <X className="h-4.5 w-4.5 stroke-[2.5]" />
                  </button>

                  {(title || subtitle) && (
                    <div className="min-w-0 flex-1 pt-0.5 text-right">
                      {title && (
                        <h3 className="text-[18px] font-black leading-snug text-[#0D4F28] sm:text-[20px]">
                          {title}
                        </h3>
                      )}
                      {/* Signature Bright Emerald Underline Accent */}
                      {title && (
                        <div className="mt-1.5 h-[3.5px] w-16 rounded-full bg-gradient-to-l from-[#1E9E46] to-[#6BC644]" />
                      )}
                      {subtitle && (
                        <p className="mt-1.5 line-clamp-2 text-xs font-semibold text-[#5E7068]">
                          {subtitle}
                        </p>
                      )}
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* Scrollable Body */}
            <div className="safe-bottom relative z-10 min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 py-4 sm:px-6 sm:py-5">
              {children}
            </div>

            {/* Bottom Subtle Flowing Emerald-Mint Wave Accent */}
            <svg
              viewBox="0 0 420 34"
              preserveAspectRatio="none"
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-0 bottom-0 z-0 h-7 w-full opacity-85"
            >
              <path
                d="M0,10 C65,30 130,34 210,34 C290,34 355,30 420,10 L420,34 L0,34 Z"
                fill="#D7F4DF"
              />
              <path
                d="M0,18 C55,32 105,34 170,34 L0,34 Z M420,18 C365,32 315,34 250,34 L420,34 Z"
                fill="#1D9742"
                opacity="0.72"
              />
            </svg>
          </motion.div>
        </div>
      )}
    </AnimatePresence>,
    document.body
  );
};
