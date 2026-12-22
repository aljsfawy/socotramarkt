import React, {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useRef,
  useState,
} from 'react';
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

const DEDUPE_WINDOW_MS = 3500;
const MAX_VISIBLE_TOASTS = 3;

export const ToastProvider: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => {
  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const recentKeysRef = useRef<Map<string, number>>(new Map());

  const removeToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const showToast = useCallback(
    (toast: Omit<ToastMessage, 'id'>) => {
      const now = Date.now();
      const key = `${toast.type}|${toast.title}|${toast.description ?? ''}`;
      const lastShown = recentKeysRef.current.get(key);
      if (lastShown && now - lastShown < DEDUPE_WINDOW_MS) {
        return;
      }
      recentKeysRef.current.set(key, now);

      // Keep map tidy
      if (recentKeysRef.current.size > 30) {
        for (const [k, ts] of recentKeysRef.current.entries()) {
          if (now - ts > DEDUPE_WINDOW_MS * 2) {
            recentKeysRef.current.delete(k);
          }
        }
      }

      const id = `${now}-${Math.random().toString(36).slice(2, 7)}`;
      setToasts((prev) => {
        const alreadyVisible = prev.some(
          (item) =>
            item.type === toast.type &&
            item.title === toast.title &&
            item.description === toast.description
        );
        if (alreadyVisible) return prev;
        return [...prev.slice(-(MAX_VISIBLE_TOASTS - 1)), { ...toast, id }];
      });
      window.setTimeout(() => removeToast(id), 4200);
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

  const contextValue = useMemo(
    () => ({ showToast, success, error, info }),
    [showToast, success, error, info]
  );

  return (
    <ToastContext.Provider value={contextValue}>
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
                ? 'bg-[#E5FAD2] text-[#0E6A30]'
                : t.type === 'error'
                ? 'bg-red-500/15 text-red-600'
                : 'bg-[#EEF9EF] text-[#0D5229]';
            const borderAccent =
              t.type === 'success'
                ? 'border-[#8AD666]'
                : t.type === 'error'
                ? 'border-red-200'
                : 'border-[#DCECE0]';

            return (
              <motion.div
                key={t.id}
                layout
                initial={{ opacity: 0, y: -20, scale: 0.94 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: -12, scale: 0.94 }}
                transition={{ duration: 0.24, ease: MARKET_EASE }}
                className={`pointer-events-auto flex w-full max-w-md items-start gap-3 rounded-2xl border bg-white/95 p-3.5 shadow-[0_14px_38px_rgba(12,68,34,0.18)] backdrop-blur-xl ${borderAccent}`}
              >
                <span
                  className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${iconBg}`}
                >
                  <Icon className="h-5 w-5" />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-black text-[#0D5229]">{t.title}</p>
                  {t.description && (
                    <p className="mt-0.5 text-xs font-medium leading-relaxed text-[#5E7068]">
                      {t.description}
                    </p>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => removeToast(t.id)}
                  className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-[#5E7068] hover:bg-[#F1F7F3]"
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
