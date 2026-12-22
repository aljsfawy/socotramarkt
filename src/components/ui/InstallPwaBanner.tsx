import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Download, Sparkles, X } from 'lucide-react';
import { usePlatformSettings } from '../../contexts/PlatformSettingsContext';
import { MARKET_EASE } from '../motion/MotionPrimitives';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

const DISMISS_KEY = 'socotra_pwa_banner_dismissed';

export const InstallPwaBanner: React.FC = () => {
  const { identity } = usePlatformSettings();
  const [promptEvent, setPromptEvent] =
    useState<BeforeInstallPromptEvent | null>(null);
  const [dismissed, setDismissed] = useState<boolean>(() => {
    try {
      return window.localStorage.getItem(DISMISS_KEY) === '1';
    } catch {
      return false;
    }
  });

  useEffect(() => {
    const onBeforeInstall = (e: Event) => {
      e.preventDefault();
      setPromptEvent(e as BeforeInstallPromptEvent);
    };
    window.addEventListener('beforeinstallprompt', onBeforeInstall);
    return () => {
      window.removeEventListener('beforeinstallprompt', onBeforeInstall);
    };
  }, []);

  const handleInstall = async () => {
    if (!promptEvent) return;
    try {
      await promptEvent.prompt();
      const choice = await promptEvent.userChoice;
      if (choice.outcome === 'accepted') {
        setPromptEvent(null);
      }
    } catch {
      setPromptEvent(null);
    }
  };

  const handleDismiss = () => {
    setDismissed(true);
    try {
      window.localStorage.setItem(DISMISS_KEY, '1');
    } catch {
      // ignore storage errors
    }
  };

  return (
    <AnimatePresence>
      {promptEvent && !dismissed && (
        <motion.div
          initial={{ opacity: 0, y: 40, scale: 0.96 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: 32, scale: 0.96 }}
          transition={{ duration: 0.28, ease: MARKET_EASE }}
          className="fixed right-3 bottom-20 left-3 z-40 overflow-hidden rounded-3xl border border-[#E9A83A]/45 bg-gradient-to-l from-[#0D2B23]/95 via-[#123D32]/95 to-[#185142]/95 p-4 text-white shadow-[0_18px_45px_rgba(7,29,23,0.45)] backdrop-blur-xl sm:left-auto sm:right-5 sm:max-w-sm lg:bottom-5"
        >
          <div className="flex items-start gap-3">
            <img
              src="/app-icon-192.png"
              alt={identity.name_ar}
              className="h-12 w-12 shrink-0 rounded-2xl border-2 border-[#E9A83A] bg-white object-cover shadow-md"
            />
            <div className="min-w-0 flex-1">
              <p className="flex items-center gap-1 text-xs font-black text-white">
                <Sparkles className="h-3.5 w-3.5 text-[#E9A83A]" />
                ثبّت تطبيق {identity.name_ar} الرسمي
              </p>
              <p className="mt-0.5 text-[11px] leading-relaxed text-white/80">
                واجهة أسرع على شبكة سقطرى، خريطة فضائية، ستوريات المتاجر وإشعارات فورية.
              </p>
              <div className="mt-3 flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleInstall}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-l from-[#E9A83A] to-[#F3C167] px-3.5 py-1.5 text-xs font-black text-[#123D32] shadow-sm transition active:scale-95"
                >
                  <Download className="h-3.5 w-3.5" />
                  تثبيت الآن
                </button>
                <button
                  type="button"
                  onClick={handleDismiss}
                  className="rounded-xl px-2.5 py-1.5 text-[11px] font-bold text-white/75 hover:bg-white/10 hover:text-white"
                >
                  لاحقاً
                </button>
              </div>
            </div>
            <button
              type="button"
              onClick={handleDismiss}
              aria-label="إغلاق"
              className="flex h-7 w-7 items-center justify-center rounded-full bg-white/10 text-white/75 hover:bg-white/20 hover:text-white"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
