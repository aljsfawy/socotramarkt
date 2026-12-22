import React, { useEffect } from 'react';
import { AnimatePresence, motion, type PanInfo } from 'framer-motion';
import { Sparkles, X } from 'lucide-react';
import { cn } from '../../lib/utils';
import { MARKET_EASE } from '../motion/MotionPrimitives';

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

  return (
    <AnimatePresence>
      {isOpen && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center p-0 sm:items-center sm:p-4"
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
            className="fixed inset-0 bg-[#071D17]/65 backdrop-blur-md"
          />

          {/* Exclusive Mobile Bottom Sheet / Desktop Floating Luxury Dialog */}
          <motion.div
            initial={{ opacity: 0, y: 64, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 56, scale: 0.97 }}
            transition={{ duration: 0.28, ease: MARKET_EASE }}
            drag="y"
            dragConstraints={{ top: 0, bottom: 0 }}
            dragElastic={{ top: 0, bottom: 0.35 }}
            dragListener={false}
            onDragEnd={handleDragEnd}
            className={cn(
              'relative z-10 flex max-h-[92dvh] w-full flex-col overflow-hidden rounded-t-[30px] border border-[#DCE4DF]/80 bg-white shadow-[0_-18px_50px_rgba(7,29,23,0.28)] sm:max-h-[88dvh] sm:rounded-3xl sm:shadow-2xl',
              sizeClasses[size],
              className
            )}
          >
            {/* Signature Socotra Emerald-Lime Accent Line */}
            <div className="h-1.5 w-full bg-gradient-to-l from-[#0B5D28] via-[#2EA93F] to-[#8DD558]" />

            {/* Mobile Swipe Drag Pill Handle */}
            <div className="flex justify-center pt-2.5 pb-1 sm:hidden">
              <div className="h-1.5 w-12 rounded-full bg-[#C7DEC9]" />
            </div>

            {(title || subtitle) && (
              <div className="flex items-start justify-between gap-3 border-b border-[#E5F0E8] bg-gradient-to-l from-[#EEFBF0] via-white to-[#F7FAF7] px-5 py-3.5 sm:px-6 sm:py-4">
                <div className="flex min-w-0 items-start gap-2.5">
                  <span className="mt-0.5 hidden h-9 w-9 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-[#2EA93F] to-[#0E6431] text-white shadow-sm sm:flex">
                    <Sparkles className="h-4 w-4" />
                  </span>
                  <div className="min-w-0">
                    {title && (
                      <h3 className="text-base font-black leading-snug text-[#0D5229] sm:text-lg">
                        {title}
                      </h3>
                    )}
                    {subtitle && (
                      <p className="mt-0.5 line-clamp-2 text-xs font-medium text-[#616E6A]">
                        {subtitle}
                      </p>
                    )}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={onClose}
                  aria-label="إغلاق"
                  className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-[#DCE4DF] bg-white text-[#616E6A] shadow-sm transition-all hover:border-[#123D32] hover:bg-[#123D32] hover:text-white active:scale-90"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            )}

            <div className="safe-bottom overflow-y-auto px-5 py-4 sm:px-6 sm:py-5">
              {children}
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
};
