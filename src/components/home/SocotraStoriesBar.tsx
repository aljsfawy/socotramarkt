import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import {
  BadgeCheck,
  ChevronLeft,
  ChevronRight,
  Crown,
  Flame,
  MessageCircle,
  Pause,
  Play,
  Sparkles,
  X,
} from 'lucide-react';
import type { Listing, Store, StoreDeal, StoreStory } from '../../types/database';
import { recordStoreStoryView } from '../../services/growthService';
import {
  buildWhatsAppLink,
  formatPrice,
  getPrimaryImageUrl,
} from '../../lib/utils';
import { useLanguage } from '../../contexts/LanguageContext';

interface StoryItem {
  id: string;
  storyDbId?: string;
  kind: 'story' | 'deal' | 'store' | 'listing';
  label: string;
  badge: string;
  avatarUrl: string | null;
  mediaUrl: string | null;
  title: string;
  subtitle: string;
  priceText?: string;
  ctaLabel?: string;
  linkTo: string;
  whatsappPhone?: string | null;
  isVerified?: boolean;
}

interface SocotraStoriesBarProps {
  storeStories?: StoreStory[];
  deals: StoreDeal[];
  stores: Store[];
  featuredListings: Listing[];
}

const STORY_DURATION_MS = 6000;

export const SocotraStoriesBar: React.FC<SocotraStoriesBarProps> = ({
  storeStories = [],
  deals,
  stores,
  featuredListings,
}) => {
  const { isEn } = useLanguage();
  const [activeIndex, setActiveIndex] = useState<number | null>(null);
  const [paused, setPaused] = useState(false);

  const stories = useMemo<StoryItem[]>(() => {
    const list: StoryItem[] = [];

    // 1. Real Approved Store Stories Published by Store Owners (Highest Priority!)
    storeStories.forEach((st) => {
      list.push({
        id: `story-${st.id}`,
        storyDbId: st.id,
        kind: 'story',
        label: st.store?.name || st.title,
        badge: 'ستوري المتجر',
        avatarUrl: st.store?.logo_url || st.media_url,
        mediaUrl: st.media_url,
        title: st.title,
        subtitle: st.caption || `حالة مباشرة من ${st.store?.name || 'متجر في سوق سقطرى'}`,
        priceText: st.price && st.price > 0 ? formatPrice(st.price, st.currency) : undefined,
        ctaLabel: st.cta_label || 'زيارة المتجر',
        linkTo:
          st.link_url && st.link_url.startsWith('/') && !st.link_url.startsWith('//')
            ? st.link_url
            : st.store?.slug
            ? `/store/${st.store.slug}`
            : '/stores',
        whatsappPhone: st.store?.whatsapp || st.store?.phone,
        isVerified: st.store?.is_verified,
      });
    });

    deals.slice(0, 6).forEach((d) => {
      list.push({
        id: `deal-${d.id}`,
        kind: 'deal',
        label: d.store?.name || 'عرض اليوم',
        badge: `خصم -${d.discount_percent}%`,
        avatarUrl: d.store?.logo_url || d.image_url || null,
        mediaUrl: d.image_url || d.store?.logo_url || null,
        title: d.title,
        subtitle: d.coupon_code
          ? `استخدم كود الخصم ${d.coupon_code} عند الطلب من السلة`
          : d.description || 'عرض مؤقت وحصري عبر سوق سقطرى',
        priceText: formatPrice(d.deal_price, d.currency),
        linkTo: d.store?.slug ? `/store/${d.store.slug}` : '/stores',
        isVerified: d.store?.is_verified,
      });
    });

    stores.slice(0, 6).forEach((s) => {
      list.push({
        id: `store-${s.id}`,
        kind: 'store',
        label: s.name,
        badge: s.is_featured ? 'متجر مميز' : s.is_verified ? 'متجر موثق' : 'متجر سقطرى',
        avatarUrl: s.logo_url || s.cover_url || null,
        mediaUrl: s.cover_url || s.logo_url || null,
        title: s.name,
        subtitle: s.description || `تسوّق أحدث المنتجات والعروض من ${s.name} في سقطرى`,
        linkTo: `/store/${s.slug}`,
        whatsappPhone: s.whatsapp || s.phone,
        isVerified: s.is_verified,
      });
    });

    featuredListings.slice(0, 6).forEach((l) => {
      const img = getPrimaryImageUrl(l.images);
      list.push({
        id: `listing-${l.id}`,
        kind: 'listing',
        label: l.title,
        badge: 'إعلان مميز',
        avatarUrl: img,
        mediaUrl: img,
        title: l.title,
        subtitle: `${l.region?.name_ar || 'جزيرة سقطرى'} • ${l.description.slice(0, 110)}`,
        priceText: formatPrice(l.price, l.currency),
        linkTo: `/listings/${l.id}`,
        whatsappPhone: l.contact_whatsapp || l.contact_phone,
      });
    });

    return list;
  }, [storeStories, deals, stores, featuredListings]);

  // Record real story view in Supabase when a user opens an approved store story
  useEffect(() => {
    if (activeIndex === null) return;
    const current = stories[activeIndex];
    if (current?.storyDbId) {
      recordStoreStoryView(current.storyDbId);
    }
  }, [activeIndex, stories]);

  // Auto-advance active story every 6 seconds
  useEffect(() => {
    if (activeIndex === null || paused || stories.length === 0) return;
    const timer = window.setTimeout(() => {
      setActiveIndex((prev) => {
        if (prev === null) return null;
        return prev + 1 < stories.length ? prev + 1 : null;
      });
    }, STORY_DURATION_MS);
    return () => window.clearTimeout(timer);
  }, [activeIndex, paused, stories.length]);

  useEffect(() => {
    if (activeIndex === null) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setActiveIndex(null);
      if (e.key === 'ArrowLeft')
        setActiveIndex((i) =>
          i !== null && i + 1 < stories.length ? i + 1 : null
        );
      if (e.key === 'ArrowRight')
        setActiveIndex((i) => (i !== null && i > 0 ? i - 1 : i));
    };
    document.addEventListener('keydown', onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = prev;
    };
  }, [activeIndex, stories.length]);

  if (stories.length === 0) return null;

  const activeStory = activeIndex !== null ? stories[activeIndex] : null;

  return (
    <>
      <section className="container-market pt-6 pb-2">
        <div className="mb-3 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="flex h-7 w-7 items-center justify-center rounded-xl bg-gradient-to-br from-[#E9A83A] to-[#D48E1D] text-[#123D32]">
              <Flame className="h-4 w-4" />
            </span>
            <h2 className="text-sm font-black text-[#123D32] sm:text-base">
              {isEn
                ? 'Socotra Stories • Deals & Featured Stores'
                : 'حالات وستوريات سوق سقطرى (المتاجر والعروض)'}
            </h2>
          </div>
          <span className="text-[11px] font-bold text-[#616E6A]">
            {isEn ? 'Tap any circle to view' : 'اضغط على أي دائرة للمشاهدة'}
          </span>
        </div>

        <div className="no-scrollbar flex flex-nowrap items-start gap-3.5 overflow-x-auto pb-2">
          {stories.map((story, idx) => {
            const ringClass =
              story.kind === 'story'
                ? 'from-fuchsia-500 via-[#E9A83A] to-[#208568]'
                : story.kind === 'deal'
                ? 'from-red-500 via-[#E9A83A] to-amber-400'
                : story.kind === 'store'
                ? 'from-[#E9A83A] via-[#208568] to-[#123D32]'
                : 'from-[#208568] via-emerald-400 to-[#E9A83A]';

            return (
              <button
                key={story.id}
                type="button"
                onClick={() => {
                  setPaused(false);
                  setActiveIndex(idx);
                }}
                className="group flex w-[76px] shrink-0 flex-col items-center text-center focus:outline-none sm:w-[84px]"
              >
                <div
                  className={`relative rounded-full bg-gradient-to-tr ${ringClass} p-[2.5px] shadow-sm transition-transform duration-200 group-hover:scale-105`}
                >
                  <div className="flex h-16 w-16 items-center justify-center overflow-hidden rounded-full border-2 border-white bg-[#123D32] text-base font-black text-white sm:h-[70px] sm:w-[70px]">
                    {story.avatarUrl ? (
                      <img
                        src={story.avatarUrl}
                        alt={story.label}
                        loading="lazy"
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      story.label[0]
                    )}
                  </div>
                  <span className="absolute -bottom-1 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-full bg-[#123D32] px-1.5 py-0.5 text-[9px] font-extrabold text-[#E9A83A] shadow">
                    {story.kind === 'deal' ? (
                      <Flame className="inline h-2.5 w-2.5" />
                    ) : story.kind === 'store' ? (
                      <Crown className="inline h-2.5 w-2.5" />
                    ) : (
                      <Sparkles className="inline h-2.5 w-2.5" />
                    )}
                  </span>
                </div>
                <span className="mt-2 line-clamp-1 w-full text-[11px] font-bold text-[#123D32] group-hover:text-[#208568]">
                  {story.label}
                </span>
              </button>
            );
          })}
        </div>
      </section>

      {/* FULL-SCREEN INSTAGRAM / WHATSAPP STYLE STORY VIEWER */}
      <AnimatePresence>
        {activeStory && activeIndex !== null && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[70] flex items-center justify-center bg-black/90 p-0 backdrop-blur-md sm:p-6"
          >
            <motion.div
              initial={{ scale: 0.94, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.94, opacity: 0 }}
              transition={{ duration: 0.2 }}
              className="relative flex h-[100dvh] w-full max-w-md flex-col overflow-hidden bg-[#0D2B23] text-white shadow-2xl sm:h-[82vh] sm:rounded-3xl sm:border sm:border-white/15"
            >
              {/* Progress Bars */}
              <div className="absolute inset-x-3 top-3 z-20 flex gap-1">
                {stories.map((s, idx) => (
                  <div
                    key={s.id}
                    className="h-1 flex-1 overflow-hidden rounded-full bg-white/25"
                  >
                    {idx < activeIndex ? (
                      <div className="h-full w-full bg-[#E9A83A]" />
                    ) : idx === activeIndex ? (
                      <motion.div
                        key={`${s.id}-${paused}`}
                        initial={{ width: '0%' }}
                        animate={{ width: paused ? '50%' : '100%' }}
                        transition={{
                          duration: paused ? 0 : STORY_DURATION_MS / 1000,
                          ease: 'linear',
                        }}
                        className="h-full bg-[#E9A83A]"
                      />
                    ) : null}
                  </div>
                ))}
              </div>

              {/* Top Header */}
              <div className="absolute inset-x-3 top-7 z-20 flex items-center justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <div className="flex h-10 w-10 items-center justify-center overflow-hidden rounded-full border-2 border-[#E9A83A] bg-[#123D32] text-sm font-black">
                    {activeStory.avatarUrl ? (
                      <img
                        src={activeStory.avatarUrl}
                        alt={activeStory.label}
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      activeStory.label[0]
                    )}
                  </div>
                  <div>
                    <p className="flex items-center gap-1 text-xs font-black text-white">
                      {activeStory.label}
                      {activeStory.isVerified && (
                        <BadgeCheck className="h-3.5 w-3.5 text-[#E9A83A]" />
                      )}
                    </p>
                    <span className="rounded-full bg-[#E9A83A] px-2 py-0.5 text-[10px] font-black text-[#123D32]">
                      {activeStory.badge}
                    </span>
                  </div>
                </div>

                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setPaused((p) => !p)}
                    aria-label={paused ? 'تشغيل' : 'إيقاف مؤقت'}
                    className="flex h-8 w-8 items-center justify-center rounded-full bg-black/45 text-white hover:bg-black/70"
                  >
                    {paused ? (
                      <Play className="h-4 w-4" />
                    ) : (
                      <Pause className="h-4 w-4" />
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveIndex(null)}
                    aria-label="إغلاق الحالة"
                    className="flex h-8 w-8 items-center justify-center rounded-full bg-black/45 text-white hover:bg-black/70"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
              </div>

              {/* Story Media Background */}
              <div className="relative flex-1 bg-gradient-to-b from-[#123D32] via-[#175142] to-[#0B231D]">
                {activeStory.mediaUrl ? (
                  <img
                    src={activeStory.mediaUrl}
                    alt={activeStory.title}
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <div className="flex h-full items-center justify-center">
                    <Sparkles className="h-20 w-20 text-[#E9A83A]/40" />
                  </div>
                )}
                <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/90 via-black/25 to-black/50" />

                {/* Previous / Next Navigation Buttons */}
                {activeIndex > 0 && (
                  <button
                    type="button"
                    onClick={() => setActiveIndex((i) => (i !== null && i > 0 ? i - 1 : 0))}
                    aria-label="السابق"
                    className="absolute top-1/2 right-3 z-20 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full bg-black/45 text-white backdrop-blur-sm hover:bg-black/70"
                  >
                    <ChevronRight className="h-5 w-5" />
                  </button>
                )}
                {activeIndex + 1 < stories.length && (
                  <button
                    type="button"
                    onClick={() =>
                      setActiveIndex((i) =>
                        i !== null && i + 1 < stories.length ? i + 1 : null
                      )
                    }
                    aria-label="التالي"
                    className="absolute top-1/2 left-3 z-20 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full bg-black/45 text-white backdrop-blur-sm hover:bg-black/70"
                  >
                    <ChevronLeft className="h-5 w-5" />
                  </button>
                )}
              </div>

              {/* Bottom Caption & Direct CTA */}
              <div className="absolute inset-x-0 bottom-0 z-20 space-y-3 p-5">
                {activeStory.priceText && (
                  <span className="inline-block rounded-xl bg-[#E9A83A] px-3 py-1 font-latin text-base font-black text-[#123D32] shadow">
                    {activeStory.priceText}
                  </span>
                )}
                <h3 className="text-lg font-black leading-snug text-white">
                  {activeStory.title}
                </h3>
                <p className="line-clamp-2 text-xs leading-relaxed text-white/85">
                  {activeStory.subtitle}
                </p>

                <div className="flex items-center gap-2 pt-1">
                  <Link
                    to={activeStory.linkTo}
                    onClick={() => setActiveIndex(null)}
                    className="flex-1 rounded-2xl bg-white py-3 text-center text-xs font-black text-[#123D32] shadow transition hover:bg-[#E9A83A]"
                  >
                    {activeStory.ctaLabel ||
                      (activeStory.kind === 'store'
                        ? 'زيارة صفحة المتجر الآن'
                        : 'عرض التفاصيل والطلب')}
                  </Link>
                  {activeStory.whatsappPhone && (
                    <a
                      href={buildWhatsAppLink(
                        activeStory.whatsappPhone,
                        activeStory.title,
                        `https://socotra-markting.com${activeStory.linkTo}`
                      )}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-[#25D366] text-white shadow transition hover:bg-[#1ebe5d]"
                      aria-label="واتساب"
                    >
                      <MessageCircle className="h-5 w-5" />
                    </a>
                  )}
                </div>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
};
