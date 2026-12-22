import React, { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import {
  Bell,
  CheckCircle2,
  Download,
  ExternalLink,
  Moon,
  QrCode,
  Satellite,
  Share,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Zap,
} from 'lucide-react';
import {
  DEFAULT_APP_RELEASE_CONFIG,
  fetchMobileAppReleaseConfig,
  fetchPublicAppDownloadsCount,
  recordAppDownload,
  type MobileAppReleaseConfig,
} from '../services/appReleasesService';
import { useLanguage } from '../contexts/LanguageContext';
import { useToast } from '../contexts/ToastContext';
import { useSeo } from '../hooks/useSeo';
import { Button } from '../components/ui/Button';
import { PageTransition } from '../components/motion/MotionPrimitives';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

export const DownloadAppPage: React.FC = () => {
  const { isEn } = useLanguage();
  const toast = useToast();

  useSeo({
    title: 'تحميل تطبيق سوق سقطرى الرسمي للأندرويد (APK) والآيفون | Socotra Market',
    description:
      'حمّل تطبيق سوق سقطرى الرسمي لهواتف الأندرويد (ملف APK مباشر) والآيفون (iOS) لتصفح السوق، العقارات، المتاجر، خريطة سقطرى، وأسعار الصرف والذهب لحظياً.',
  });

  const [config, setConfig] = useState<MobileAppReleaseConfig>(
    DEFAULT_APP_RELEASE_CONFIG
  );
  const [downloadsCount, setDownloadsCount] = useState<number>(0);
  const [qrUrl, setQrUrl] = useState<string>('');
  const [deferredPrompt, setDeferredPrompt] =
    useState<BeforeInstallPromptEvent | null>(null);
  const [showIosGuide, setShowIosGuide] = useState(false);
  const [busyPlatform, setBusyPlatform] = useState<string | null>(null);

  useEffect(() => {
    Promise.all([
      fetchMobileAppReleaseConfig(),
      fetchPublicAppDownloadsCount(),
    ]).then(([cfg, cnt]) => {
      setConfig(cfg);
      setDownloadsCount(cnt);
    });

    QRCode.toDataURL('https://socotra-markting.com/app', {
      width: 240,
      margin: 2,
      color: { dark: '#123D32', light: '#FFFFFF' },
    })
      .then(setQrUrl)
      .catch(() => {});

    const onBeforeInstall = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
    };
    window.addEventListener('beforeinstallprompt', onBeforeInstall);
    return () =>
      window.removeEventListener('beforeinstallprompt', onBeforeInstall);
  }, []);

  const handleDownloadAndroidApk = async () => {
    setBusyPlatform('android_apk');
    try {
      const updatedCount = await recordAppDownload('android_apk', config.app_version);
      if (updatedCount > 0) setDownloadsCount(updatedCount);

      if (config.android_apk_url && config.android_apk_url.trim()) {
        window.open(config.android_apk_url.trim(), '_blank', 'noopener,noreferrer');
        toast.success(
          'جاري بدء تحميل ملف تطبيق سوق سقطرى للأندرويد (APK)!',
          'بعد اكتمال التحميل افتح الملف واضغط «تثبيت».'
        );
      } else if (deferredPrompt) {
        await deferredPrompt.prompt();
        const choice = await deferredPrompt.userChoice;
        if (choice.outcome === 'accepted') {
          toast.success('تم تثبيت تطبيق سوق سقطرى على جهازك الأندرويد بنجاح!');
        }
        setDeferredPrompt(null);
      } else {
        toast.info(
          'للتثبيت المباشر على الأندرويد الآن:',
          'افتح قائمة المتصفح (⋮) في الأعلى ثم اختر «تثبيت التطبيق / Install App» ليظهر بأيقونته الرسمية على شاشتك.'
        );
      }
    } finally {
      setBusyPlatform(null);
    }
  };

  const handleOpenExternalStore = async (
    platform: 'android_play' | 'ios_appstore',
    url: string
  ) => {
    setBusyPlatform(platform);
    try {
      const updatedCount = await recordAppDownload(platform, config.app_version);
      if (updatedCount > 0) setDownloadsCount(updatedCount);
      window.open(url, '_blank', 'noopener,noreferrer');
    } finally {
      setBusyPlatform(null);
    }
  };

  const handleInstallIos = async () => {
    setBusyPlatform('ios_pwa');
    try {
      const updatedCount = await recordAppDownload('ios_pwa', config.app_version);
      if (updatedCount > 0) setDownloadsCount(updatedCount);
      setShowIosGuide(true);
      toast.info(
        'خطوات تثبيت تطبيق سوق سقطرى على الآيفون',
        'اتبع الخطوات الثلاث البسيطة الظاهرة أدناه من متصفح Safari.'
      );
    } finally {
      setBusyPlatform(null);
    }
  };

  return (
    <PageTransition className="container-market py-6 sm:py-10">
      {/* SIGNATURE SCENIC SOCOTRA APP DOWNLOAD HERO */}
      <div className="relative mb-8 overflow-hidden rounded-[28px] bg-[#0B5D28] p-6 text-white shadow-[0_16px_38px_rgba(16,115,53,0.25)] sm:p-10">
        <img
          src="/sections/socotra-banner.jpg"
          alt="تطبيق سوق سقطرى الرسمي"
          className="pointer-events-none absolute inset-0 h-full w-full object-cover object-[20%_35%] opacity-35"
        />
        <div
          className="pointer-events-none absolute inset-0"
          style={{
            background:
              'linear-gradient(125deg, rgba(11,93,40,0.92) 0%, rgba(21,127,55,0.82) 55%, rgba(46,169,63,0.72) 100%)',
          }}
        />
        <div className="relative z-10 grid grid-cols-1 items-center gap-8 lg:grid-cols-12">
          <div className="space-y-4 lg:col-span-8">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-[#E9A83A] px-3 py-1 text-xs font-black text-[#123D32]">
                <Smartphone className="h-3.5 w-3.5" />
                {isEn
                  ? `Official App v${config.app_version}`
                  : `التطبيق الرسمي – الإصدار v${config.app_version}`}
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-full border border-white/20 bg-white/10 px-3 py-1 text-xs font-bold text-white">
                <Download className="h-3.5 w-3.5 text-[#E9A83A]" />
                <span className="font-latin font-black">
                  {downloadsCount.toLocaleString('en-US')}
                </span>{' '}
                {isEn ? 'downloads' : 'عملية تحميل وتثبيت'}
              </span>
            </div>

            <div className="flex items-center gap-4">
              <img
                src="/app-icon-192.png"
                alt="أيقونة تطبيق سوق سقطرى"
                className="h-16 w-16 shrink-0 rounded-2xl border-2 border-[#E9A83A] bg-white object-cover shadow-lg sm:h-20 sm:w-20"
              />
              <div>
                <h1 className="text-2xl font-black leading-tight sm:text-4xl">
                  {isEn
                    ? 'Download Socotra Market Official App'
                    : 'حمّل تطبيق سوق سقطرى الرسمي على جوالك'}
                </h1>
                <p className="mt-1 text-xs font-semibold text-[#E9A83A] sm:text-sm">
                  Android (APK) • iPhone & iPad (iOS) • خفيف وسريع على شبكة سقطرى
                </p>
              </div>
            </div>

            <p className="max-w-2xl text-xs leading-relaxed text-white/85 sm:text-sm">
              {config.release_notes}
            </p>
          </div>

          {/* QR Code Box for Instant Phone Scan */}
          <div className="flex flex-col items-center justify-center rounded-3xl border border-white/15 bg-white/10 p-5 text-center backdrop-blur-md lg:col-span-4">
            {qrUrl ? (
              <img
                src={qrUrl}
                alt="QR تحميل تطبيق سوق سقطرى"
                className="h-36 w-36 rounded-2xl border-4 border-white bg-white p-1.5 shadow-lg"
              />
            ) : (
              <QrCode className="h-24 w-24 text-[#E9A83A]" />
            )}
            <p className="mt-3 text-xs font-extrabold text-white">
              امسح الباركود بكاميرا جوالك
            </p>
            <p className="mt-0.5 text-[11px] text-white/75">
              لفتح صفحة التحميل المباشر على هاتفك فوراً
            </p>
          </div>
        </div>
      </div>

      {/* DOWNLOAD CARDS: ANDROID + IPHONE */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* ANDROID CARD */}
        <div className="surface-card flex flex-col justify-between p-6 sm:p-7">
          <div className="space-y-4">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-emerald-100 text-emerald-700">
                  <Smartphone className="h-6 w-6" />
                </div>
                <div>
                  <h2 className="text-lg font-black text-[#123D32]">
                    تطبيق الأندرويد الرسمي (Android APK)
                  </h2>
                  <p className="text-xs font-semibold text-[#616E6A]">
                    متوافق مع جميع هواتف سامسونج، شاومي، هواوي، ريلمي، أوبو وغيرها
                  </p>
                </div>
              </div>
              <span className="rounded-full bg-[#E9F5F0] px-3 py-1 font-latin text-xs font-black text-[#123D32]">
                {config.apk_size_mb || '9.2'} MB
              </span>
            </div>

            <ul className="space-y-2 text-xs font-semibold text-[#252B29]">
              <li className="flex items-center gap-2">
                <CheckCircle2 className="h-4 w-4 shrink-0 text-[#208568]" />
                ملف تثبيت مباشر وآمن بصيغة APK (إصدار {config.app_version})
              </li>
              <li className="flex items-center gap-2">
                <CheckCircle2 className="h-4 w-4 shrink-0 text-[#208568]" />
                يدعم إشعارات الجوال الفورية للطلبات والرسائل وتحديثات الأسعار
              </li>
              <li className="flex items-center gap-2">
                <CheckCircle2 className="h-4 w-4 shrink-0 text-[#208568]" />
                تحديد موقع متجرك أو عقارك تلقائياً عبر الـ GPS
              </li>
            </ul>
          </div>

          <div className="mt-6 space-y-2.5">
            <Button
              variant="primary"
              size="lg"
              className="w-full"
              loading={busyPlatform === 'android_apk'}
              onClick={handleDownloadAndroidApk}
              icon={<Download className="h-5 w-5 text-[#E9A83A]" />}
            >
              {config.android_apk_url
                ? `تحميل ملف الأندرويد المباشر (APK • ${config.apk_size_mb} MB)`
                : 'تثبيت تطبيق الأندرويد الرسمي الآن'}
            </Button>

            {config.android_play_url && (
              <Button
                variant="outline"
                size="md"
                className="w-full"
                loading={busyPlatform === 'android_play'}
                onClick={() =>
                  handleOpenExternalStore('android_play', config.android_play_url)
                }
                icon={<ExternalLink className="h-4 w-4" />}
              >
                التحميل عبر متجر Google Play
              </Button>
            )}
          </div>
        </div>

        {/* IPHONE / IOS CARD */}
        <div className="surface-card flex flex-col justify-between p-6 sm:p-7">
          <div className="space-y-4">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#123D32] text-[#E9A83A]">
                  <Smartphone className="h-6 w-6" />
                </div>
                <div>
                  <h2 className="text-lg font-black text-[#123D32]">
                    تطبيق الآيفون والآيباد (iOS)
                  </h2>
                  <p className="text-xs font-semibold text-[#616E6A]">
                    متوافق مع جميع أجهزة iPhone و iPad بواجهة عربية كاملة
                  </p>
                </div>
              </div>
              <span className="rounded-full bg-[#FDF5E6] px-3 py-1 font-latin text-xs font-black text-[#9A6708]">
                iOS
              </span>
            </div>

            <ul className="space-y-2 text-xs font-semibold text-[#252B29]">
              <li className="flex items-center gap-2">
                <CheckCircle2 className="h-4 w-4 shrink-0 text-[#208568]" />
                تثبيت فوري بأيقونة «سوق سقطرى» الرسمية على شاشة الآيفون الرئيسية
              </li>
              <li className="flex items-center gap-2">
                <CheckCircle2 className="h-4 w-4 shrink-0 text-[#208568]" />
                يعمل بشاشة كاملة بدون شريط المتصفح مع حفظ تسجيل الدخول
              </li>
              <li className="flex items-center gap-2">
                <CheckCircle2 className="h-4 w-4 shrink-0 text-[#208568]" />
                تحديثات تلقائية فورية بدون الحاجة لإعادة التحميل
              </li>
            </ul>

            {showIosGuide && (
              <div className="rounded-2xl border border-[#E9A83A]/50 bg-[#FDF5E6]/70 p-4 text-xs space-y-2">
                <p className="font-black text-[#123D32]">
                  خطوات التثبيت السريع على الآيفون (10 ثوانٍ فقط):
                </p>
                <ol className="list-decimal space-y-1.5 pr-4 font-bold text-[#252B29]">
                  <li>
                    افتح الموقع من متصفح <strong>Safari</strong> على الآيفون.
                  </li>
                  <li>
                    اضغط على زر <strong>المشاركة</strong> أسفل الشاشة{' '}
                    <Share className="inline h-3.5 w-3.5 text-[#208568]" />.
                  </li>
                  <li>
                    اختر <strong>«إضافة إلى الشاشة الرئيسية / Add to Home Screen»</strong>{' '}
                    ثم اضغط <strong>«إضافة»</strong>.
                  </li>
                </ol>
              </div>
            )}
          </div>

          <div className="mt-6 space-y-2.5">
            {config.ios_appstore_url && (
              <Button
                variant="accent"
                size="lg"
                className="w-full"
                loading={busyPlatform === 'ios_appstore'}
                onClick={() =>
                  handleOpenExternalStore('ios_appstore', config.ios_appstore_url)
                }
                icon={<ExternalLink className="h-5 w-5" />}
              >
                التحميل من متجر Apple App Store
              </Button>
            )}

            <Button
              variant={config.ios_appstore_url ? 'outline' : 'accent'}
              size="lg"
              className="w-full"
              loading={busyPlatform === 'ios_pwa'}
              onClick={handleInstallIos}
              icon={<Download className="h-5 w-5" />}
            >
              تثبيت تطبيق الآيفون الآن (تثبيت فوري عبر Safari)
            </Button>
          </div>
        </div>
      </div>

      {/* APP HIGHLIGHTS */}
      <div className="mt-8 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {[
          {
            icon: Zap,
            title: 'سرعة فائقة في سقطرى',
            desc: 'مصمم ليعمل بسلاسة وخفة حتى على شبكات الجوال البطيئة.',
          },
          {
            icon: Satellite,
            title: 'خريطة قمر صناعي حية',
            desc: 'استكشف الأراضي والعقارات والمتاجر بتصوير فضائي مباشر.',
          },
          {
            icon: Bell,
            title: 'إشعارات لحظية',
            desc: 'تنبيه فوري بالرسائل، الطلبات، والستوريات والعروض اليومية.',
          },
          {
            icon: Moon,
            title: 'الوضع الليلي + عربي/إنجليزي',
            desc: 'تجربة استخدام مريحة ليلاً ونهاراً مع دعم تحويل العملات.',
          },
        ].map((f) => {
          const Icon = f.icon;
          return (
            <div key={f.title} className="surface-card p-5">
              <div className="mb-3 flex h-10 w-10 items-center justify-center rounded-xl bg-[#E9F5F0] text-[#123D32]">
                <Icon className="h-5 w-5 text-[#208568]" />
              </div>
              <h3 className="text-sm font-black text-[#123D32]">{f.title}</h3>
              <p className="mt-1 text-xs leading-relaxed text-[#616E6A]">
                {f.desc}
              </p>
            </div>
          );
        })}
      </div>

      {/* Security Trust Footer */}
      <div className="mt-6 flex flex-wrap items-center justify-center gap-2 rounded-2xl border border-[#DCE4DF] bg-white px-4 py-3 text-xs font-bold text-[#123D32]">
        <ShieldCheck className="h-4 w-4 text-[#208568]" />
        <span>
          التطبيق الرسمي المعتمد حصرياً من منصة سوق سقطرى (Socotra Market) — آمن 100% وخالٍ من أي إعلانات مزعجة.
        </span>
        <Sparkles className="h-4 w-4 text-[#E9A83A]" />
      </div>
    </PageTransition>
  );
};
