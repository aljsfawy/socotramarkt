import React, { useEffect, useState } from 'react';
import { Download, Smartphone, X } from 'lucide-react';
import { usePlatformSettings } from '../../contexts/PlatformSettingsContext';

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

  if (!promptEvent || dismissed) return null;

  const handleInstall = async () => {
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
    <div className="fixed right-3 bottom-20 left-3 z-40 rounded-2xl border border-[#208568]/40 bg-[#123D32] p-3.5 text-white shadow-2xl sm:left-auto sm:right-4 sm:max-w-sm lg:bottom-5">
      <div className="flex items-start gap-3">
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white/10 text-[#E9A83A]">
          <Smartphone className="h-5 w-5" />
        </div>
        <div className="min-w-0 flex-1">
          <p className="text-xs font-black text-white">
            ثبّت تطبيق {identity.name_ar} على جوالك
          </p>
          <p className="mt-0.5 text-[11px] leading-relaxed text-white/80">
            تصفح أسرع على شبكة سقطرى، دخول مباشر للخريطة الفضائية، وإشعارات فورية.
          </p>
          <div className="mt-2.5 flex items-center gap-2">
            <button
              type="button"
              onClick={handleInstall}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#E9A83A] px-3 py-1.5 text-xs font-black text-[#123D32] transition hover:bg-[#f2ba58]"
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
          className="rounded-lg p-1 text-white/60 hover:bg-white/10 hover:text-white"
        >
          <X className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
};
