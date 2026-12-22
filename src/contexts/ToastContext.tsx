import React, { createContext, useCallback, useContext, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { AlertCircle, CheckCircle2, Info, X } from 'lucide-react';
import { MARKET_EASE } from '../components/motion/MotionPrimitives';

type ToastType = 'success' | 'error' | 'info' | 'warning';

interface ToastMessage {
  id: string;
  type: ToastType;
  title: string;
  description?: string;
}

interface ToastContextValue {
  showToast: (toast: Omit<ToastMessage, 'id'>) => void;
  success: (title: string, description?: string) => void;
  error: (title: string, description?: string) => void;
  info: (title: string, description?: string) => void;
}

const ToastContext = createContext<ToastContextValue | null>(null);

export const ToastProvider: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => {
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const removeToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const showToast = useCallback(
    (toast: Omit<ToastMessage, 'id'>) => {
      const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      setToasts((prev) => [...prev, { ...toast, id }]);
      window.setTimeout(() => removeToast(id), 4500);
    },
    [removeToast]
  );

  const success = useCallback(
    (title: string, description?: string) =>
      showToast({ type: 'success', title, description }),
    [showToast]
  );

  const error = useCallback(
    (title: string, description?: string) =>
      showToast({ type: 'error', title, description }),
    [showToast]
  );

  const info = useCallback(
    (title: string, description?: string) =>
      showToast({ type: 'info', title, description }),
    [showToast]
  );

  return (
    <ToastContext.Provider value={{ showToast, success, error, info }}>
      {children}
      <div
        aria-live="polite"
        className="pointer-events-none fixed inset-x-3 top-4 z-[100] flex flex-col items-center gap-2.5 sm:inset-x-auto sm:top-auto sm:bottom-5 sm:left-5 sm:w-full sm:max-w-sm sm:items-stretch"
      >
        <AnimatePresence mode="popLayout">
          {toasts.map((t) => {
            const Icon =
              t.type === 'success'
                ? CheckCircle2
                : t.type === 'error'
                ? AlertCircle
                : Info;
            const iconBg =
              t.type === 'success'
                ? 'bg-emerald-500/15 text-emerald-600'
                : t.type === 'error'
                ? 'bg-red-500/15 text-red-600'
                : 'bg-[#123D32]/10 text-[#123D32]';
            const borderAccent =
              t.type === 'success'
                ? 'border-emerald-200/90'
                : t.type === 'error'
                ? 'border-red-200/90'
                : 'border-[#DCE4DF]';

            return (
              <motion.div
                key={t.id}
                layout
                initial={{ opacity: 0, y: -20, scale: 0.94 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: -12, scale: 0.94 }}
                transition={{ duration: 0.24, ease: MARKET_EASE }}
                className={`pointer-events-auto flex w-full max-w-md items-start gap-3 rounded-2xl border bg-white/95 p-3.5 shadow-[0_14px_38px_rgba(7,29,23,0.18)] backdrop-blur-xl ${borderAccent}`}
              >
                <span
                  className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${iconBg}`}
                >
                  <Icon className="h-5 w-5" />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-black text-[#123D32]">{t.title}</p>
                  {t.description && (
                    <p className="mt-0.5 text-xs font-medium leading-relaxed text-[#616E6A]">
                      {t.description}
                    </p>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => removeToast(t.id)}
                  className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-[#616E6A] hover:bg-[#F6F7F5]"
                  aria-label="إغلاق الإشعار"
                >
                  <X className="h-4 w-4" />
                </button>
              </motion.div>
            );
          })}
        </AnimatePresence>
      </div>
    </ToastContext.Provider>
  );
};

export function useToast() {
  const ctx = useContext(ToastContext);
  if (!ctx) throw new Error('useToast must be used within ToastProvider');
  return ctx;
}
