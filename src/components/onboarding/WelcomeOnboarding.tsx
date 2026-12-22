import React, { useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { AnimatePresence, motion, type PanInfo } from 'framer-motion';
import {
  ArrowLeft,
  ArrowRight,
  BadgeCheck,
  Building2,
  Compass,
  FileCheck2,
  MapPin,
  Satellite,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  Store,
  UserCheck,
} from 'lucide-react';
import { usePlatformSettings } from '../../contexts/PlatformSettingsContext';
import { MARKET_EASE } from '../motion/MotionPrimitives';

const STORAGE_KEY = 'socotra_market_onboarding_seen_v1';

interface SlideItem {
  id: string;
  badge: string;
  title: string;
  subtitle: string;
  accentGradient: string;
}

const SLIDES: SlideItem[] = [
  {
    id: 'brand',
    badge: 'أهلاً بك في أرخبيل سقطرى',
    title: 'مرحباً بك في سوق سقطرى',
    subtitle:
      'المنصة الإلكترونية المحلية الأولى في جزيرة سقطرى – اليمن لبيع وشراء المستعمل، الأراضي، العقارات، والمتاجر والخدمات في تطبيق واحد سريع وآمن.',
    accentGradient: 'from-[#0A251E] via-[#123D32] to-[#1D6B54]',
  },
  {
    id: 'sections',
    badge: '20 قسماً شاملاً ومتاجر موثقة',
    title: 'كل ما تحتاجه في سقطرى بضغطة واحدة',
    subtitle:
      'تصفح سوق المستعمل والأراضي والعقارات، إضافةً إلى 16 قسماً تجارياً وخدمياً (الإلكترونيات، السياحة، الصيد، الزراعة، الوظائف، والمطاعم) أو افتح متجرك الخاص.',
    accentGradient: 'from-[#0E2B2A] via-[#14473B] to-[#208568]',
  },
  {
    id: 'satellite',
    badge: 'تقنية القمر الصناعي المباشر',
    title: 'خريطة سقطرى بالتصوير الفضائي الحقيقي',
    subtitle:
      'عاين مواقع الأراضي والعقارات والمتاجر مباشرةً فوق صور الأقمار الصناعية عالية الدقة لجزيرة سقطرى مع رادار الطقس المباشر وتحديد موقعك عبر GPS.',
    accentGradient: 'from-[#081E2B] via-[#0F3847] to-[#19655C]',
  },
  {
    id: 'trust',
    badge: 'حماية وموثوقية رسمية',
    title: 'أمان عالٍ وفواتير رسمية معتمدة PDF',
    subtitle:
      'مراجعة إدارية لكل إعلان قبل النشر، تواصل فوري بالدردشة وواتساب، دعم الحوالات المحلية (الكريمي والعمقي)، وفواتير رسمية مختومة من إدارة المنصة.',
    accentGradient: 'from-[#0C261F] via-[#123D32] to-[#1A5B49]',
  },
];

export const WelcomeOnboarding: React.FC = () => {
  const { identity } = usePlatformSettings();
  const navigate = useNavigate();
  const location = useLocation();

  const [visible, setVisible] = useState(false);
  const [index, setIndex] = useState(0);
  const [direction, setDirection] = useState(1);

  // Show on first app/site launch, or whenever ?welcome=1 is explicitly requested
  useEffect(() => {
    const params = new URLSearchParams(location.search);
    const forceShow = params.get('welcome') === '1';

    if (forceShow) {
      setIndex(0);
      setVisible(true);
      return;
    }

    // Never interrupt auth callback or admin routes
    if (
      location.pathname.startsWith('/auth') ||
      location.pathname.startsWith('/admin')
    ) {
      return;
    }

    try {
      const seen = window.localStorage.getItem(STORAGE_KEY);
      if (!seen) {
        setVisible(true);
      }
    } catch {
      // Ignore storage restrictions
    }
  }, [location.search, location.pathname]);

  // Lock background scroll while onboarding is open
  useEffect(() => {
    if (!visible) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prev;
    };
  }, [visible]);

  const finishOnboarding = (goToAuth = false) => {
    try {
      window.localStorage.setItem(STORAGE_KEY, '1');
    } catch {
      // ignore
    }
    setVisible(false);

    // Strip ?welcome=1 cleanly from URL if present
    const params = new URLSearchParams(location.search);
    if (params.has('welcome')) {
      params.delete('welcome');
      const nextSearch = params.toString();
      navigate(
        goToAuth ? '/auth' : `${location.pathname}${nextSearch ? `?${nextSearch}` : ''}`,
        { replace: true }
      );
      return;
    }

    if (goToAuth) {
      navigate('/auth');
    }
  };

  const goNext = () => {
    if (index < SLIDES.length - 1) {
      setDirection(1);
      setIndex((i) => i + 1);
    } else {
      finishOnboarding(false);
    }
  };

  const goPrev = () => {
    if (index > 0) {
      setDirection(-1);
      setIndex((i) => i - 1);
    }
  };

  const handleDragEnd = (_: MouseEvent | TouchEvent | PointerEvent, info: PanInfo) => {
    // RTL swipe: dragging right-to-left (negative x) or left-to-right (positive x)
    if (info.offset.x > 55) {
      goNext();
    } else if (info.offset.x < -55) {
      goPrev();
    }
  };

  const current = SLIDES[index];
  const isLast = index === SLIDES.length - 1;
  const officialLogo = identity.logo_url || '/socotra-logo.jpg';

  return (
    <AnimatePresence>
      {visible && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.25 }}
          className={`fixed inset-0 z-[100] flex flex-col overflow-hidden bg-gradient-to-br ${current.accentGradient} text-white transition-colors duration-500`}
          dir="rtl"
          role="dialog"
          aria-modal="true"
          aria-label="الواجهات الترحيبية لتطبيق سوق سقطرى"
        >
          {/* Subtle Scenic Socotra Dragon's Blood Tree Background */}
          <img
            src="/sections/socotra-banner.jpg"
            alt=""
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 h-full w-full object-cover object-[20%_35%] opacity-20 mix-blend-luminosity"
          />
          {/* Ambient Soft Glows */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -top-28 -right-24 h-80 w-80 rounded-full bg-[#E9A83A]/15 blur-3xl"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -bottom-28 -left-24 h-80 w-80 rounded-full bg-emerald-400/15 blur-3xl"
          />

          {/* Top Bar: Slide Counter + Skip Button */}
          <div className="relative z-10 mx-auto flex w-full max-w-xl items-center justify-between px-5 pt-5 sm:pt-7">
            <span className="rounded-full border border-white/15 bg-white/10 px-3 py-1 font-latin text-xs font-bold text-[#E9A83A] backdrop-blur-sm">
              {index + 1} / {SLIDES.length}
            </span>
            <button
              type="button"
              onClick={() => finishOnboarding(false)}
              className="rounded-xl px-3.5 py-1.5 text-xs font-extrabold text-white/85 transition hover:bg-white/15 hover:text-white"
            >
              تخطي
            </button>
          </div>

          {/* Center Swipeable Slide Area */}
          <div className="relative z-10 mx-auto flex flex-1 w-full max-w-xl flex-col items-center justify-center px-6 py-4">
            <AnimatePresence mode="wait" custom={direction}>
              <motion.div
                key={current.id}
                custom={direction}
                drag="x"
                dragConstraints={{ left: 0, right: 0 }}
                dragElastic={0.22}
                onDragEnd={handleDragEnd}
                initial={{ opacity: 0, x: direction * -48, scale: 0.97 }}
                animate={{ opacity: 1, x: 0, scale: 1 }}
                exit={{ opacity: 0, x: direction * 48, scale: 0.97 }}
                transition={{ duration: 0.28, ease: MARKET_EASE }}
                className="flex w-full cursor-grab flex-col items-center text-center active:cursor-grabbing"
              >
                {/* Dynamic Illustration per Slide */}
                <div className="mb-7 flex h-56 w-full max-w-[300px] items-center justify-center sm:h-64">
                  {current.id === 'brand' && (
                    <motion.div
                      initial={{ scale: 0.88, opacity: 0 }}
                      animate={{ scale: 1, opacity: 1 }}
                      transition={{ duration: 0.36, ease: MARKET_EASE }}
                      className="relative"
                    >
                      <div className="absolute -inset-3 rounded-[32px] bg-gradient-to-tr from-[#E9A83A]/40 via-emerald-400/20 to-transparent blur-xl" />
                      <div className="relative overflow-hidden rounded-[28px] border-2 border-[#E9A83A]/65 bg-[#06120E] p-4 shadow-2xl">
                        <img
                          src={officialLogo}
                          alt={identity.name_ar}
                          className="h-40 w-56 object-contain sm:h-44 sm:w-64"
                        />
                      </div>
                    </motion.div>
                  )}

                  {current.id === 'sections' && (
                    <div className="grid w-full grid-cols-2 gap-3">
                      {[
                        {
                          icon: ShoppingBag,
                          label: 'سوق المستعمل',
                          color: 'bg-emerald-500/20 text-emerald-300 border-emerald-400/30',
                        },
                        {
                          icon: Building2,
                          label: 'الأراضي والعقارات',
                          color: 'bg-amber-500/20 text-[#E9A83A] border-amber-400/30',
                        },
                        {
                          icon: Store,
                          label: 'متاجر موثقة',
                          color: 'bg-purple-500/20 text-purple-200 border-purple-400/30',
                        },
                        {
                          icon: Compass,
                          label: 'سياحة وخدمات',
                          color: 'bg-sky-500/20 text-sky-200 border-sky-400/30',
                        },
                      ].map((tile, idx) => {
                        const Icon = tile.icon;
                        return (
                          <motion.div
                            key={tile.label}
                            initial={{ opacity: 0, y: 14 }}
                            animate={{ opacity: 1, y: 0 }}
                            transition={{ delay: idx * 0.07, duration: 0.28 }}
                            className={`flex flex-col items-center justify-center gap-2 rounded-2xl border p-4 backdrop-blur-md ${tile.color}`}
                          >
                            <Icon className="h-7 w-7" />
                            <span className="text-xs font-extrabold text-white">
                              {tile.label}
                            </span>
                          </motion.div>
                        );
                      })}
                    </div>
                  )}

                  {current.id === 'satellite' && (
                    <div className="relative flex h-52 w-52 items-center justify-center">
                      <span className="absolute h-48 w-48 animate-ping rounded-full border border-[#E9A83A]/25" />
                      <span className="absolute h-40 w-40 rounded-full border border-emerald-300/30 bg-emerald-500/10 backdrop-blur-sm" />
                      <div className="relative flex h-28 w-28 flex-col items-center justify-center rounded-3xl border-2 border-[#E9A83A]/70 bg-[#08221B]/90 shadow-2xl">
                        <Satellite className="h-11 w-11 text-[#E9A83A]" />
                        <span className="mt-1 inline-flex items-center gap-1 text-[10px] font-extrabold text-emerald-300">
                          <MapPin className="h-3 w-3" />
                          سقطرى مباشر
                        </span>
                      </div>
                    </div>
                  )}

                  {current.id === 'trust' && (
                    <div className="flex flex-col items-center gap-3">
                      <div className="flex h-28 w-28 items-center justify-center rounded-[28px] border-2 border-[#E9A83A]/70 bg-white/10 shadow-2xl backdrop-blur-md">
                        <ShieldCheck className="h-14 w-14 text-[#E9A83A]" />
                      </div>
                      <div className="flex flex-wrap justify-center gap-2">
                        <span className="inline-flex items-center gap-1 rounded-full bg-white/15 px-3 py-1 text-[11px] font-bold">
                          <FileCheck2 className="h-3.5 w-3.5 text-[#E9A83A]" />
                          فواتير PDF رسمية
                        </span>
                        <span className="inline-flex items-center gap-1 rounded-full bg-white/15 px-3 py-1 text-[11px] font-bold">
                          <BadgeCheck className="h-3.5 w-3.5 text-emerald-300" />
                          مراجعة إدارية
                        </span>
                      </div>
                    </div>
                  )}
                </div>

                {/* Slide Badge */}
                <span className="mb-3 inline-flex items-center gap-1.5 rounded-full border border-[#E9A83A]/40 bg-[#E9A83A]/15 px-3.5 py-1 text-xs font-extrabold text-[#FDF5E6]">
                  <Sparkles className="h-3.5 w-3.5 text-[#E9A83A]" />
                  {current.badge}
                </span>

                {/* Headline & Description */}
                <h1 className="text-2xl font-black leading-snug text-white sm:text-3xl">
                  {current.title}
                </h1>
                <p className="mt-3 max-w-md text-sm leading-7 text-white/85 sm:text-base">
                  {current.subtitle}
                </p>
              </motion.div>
            </AnimatePresence>
          </div>

          {/* Bottom Controls: Animated Indicator Pills + Next/Start Actions */}
          <div className="safe-bottom relative z-10 mx-auto w-full max-w-xl space-y-5 px-6 pb-7">
            {/* Progress Dots */}
            <div className="flex items-center justify-center gap-2">
              {SLIDES.map((s, i) => {
                const active = i === index;
                return (
                  <button
                    key={s.id}
                    type="button"
                    aria-label={`الشاشة ${i + 1}`}
                    onClick={() => {
                      setDirection(i > index ? 1 : -1);
                      setIndex(i);
                    }}
                    className={`h-2 rounded-full transition-all duration-300 ${
                      active
                        ? 'w-8 bg-[#E9A83A]'
                        : 'w-2 bg-white/30 hover:bg-white/55'
                    }`}
                  />
                );
              })}
            </div>

            {isLast ? (
              <div className="space-y-2.5">
                <button
                  type="button"
                  onClick={() => finishOnboarding(false)}
                  className="flex w-full items-center justify-center gap-2 rounded-2xl bg-[#E9A83A] py-3.5 text-sm font-black text-[#123D32] shadow-lg transition hover:bg-[#f2ba58] active:scale-[0.98]"
                >
                  <span>ابدأ التصفح في سوق سقطرى الآن</span>
                  <ArrowLeft className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() => finishOnboarding(true)}
                  className="flex w-full items-center justify-center gap-2 rounded-2xl border border-white/25 bg-white/10 py-3 text-xs font-extrabold text-white backdrop-blur-sm transition hover:bg-white/20 active:scale-[0.98]"
                >
                  <UserCheck className="h-4 w-4 text-[#E9A83A]" />
                  <span>تسجيل الدخول أو الانضمام بحساب جوجل</span>
                </button>
              </div>
            ) : (
              <div className="flex items-center justify-between gap-3">
                <button
                  type="button"
                  onClick={goPrev}
                  disabled={index === 0}
                  aria-label="السابق"
                  className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl border border-white/20 bg-white/10 text-white transition hover:bg-white/20 disabled:opacity-30"
                >
                  <ArrowRight className="h-5 w-5" />
                </button>

                <button
                  type="button"
                  onClick={goNext}
                  className="flex h-12 flex-1 items-center justify-center gap-2 rounded-2xl bg-[#E9A83A] px-6 text-sm font-black text-[#123D32] shadow-lg transition hover:bg-[#f2ba58] active:scale-[0.98]"
                >
                  <span>التالي</span>
                  <ArrowLeft className="h-4 w-4" />
                </button>
              </div>
            )}
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
