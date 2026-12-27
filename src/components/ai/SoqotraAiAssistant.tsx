import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useLocation, useNavigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Bot,
  Check,
  Copy,
  ExternalLink,
  Send,
  ShoppingBag,
  Sparkles,
  Store as StoreIcon,
  Trash2,
  X,
} from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { useLanguage } from '../../contexts/LanguageContext';
import { useToast } from '../../contexts/ToastContext';
import {
  askSoqotraAi,
  fetchSoqotraAiSettings,
} from '../../services/soqotraAiService';
import type { AiAssistantMode, AiResultCard } from '../../types/database';
import { cn } from '../../lib/utils';
import { MARKET_EASE } from '../motion/MotionPrimitives';
import { SOCOTRA_SECTIONS_BANNER } from '../../lib/sectionVisuals';

interface ChatBubble {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  cards?: AiResultCard[];
  providerUsed?: 'cloudflare_workers_ai' | 'db_grounded_fallback';
  mode?: AiAssistantMode;
}

const BUYER_PROMPTS_AR = [
  'أبحث عن عسل سقطري أصلي مع السعر',
  'أرني المتاجر المعتمدة في سقطرى',
  'قارن لي أسعار الأراضي أو الشقق المتوفرة',
  'كيف أشتري منتجاً من المتجر الـ 3D؟',
];

const BUYER_PROMPTS_EN = [
  'Find authentic Socotra honey with real prices',
  'Show me verified stores in Socotra',
  'Compare available lands or apartments',
  'How do I buy from a 3D store?',
];

const SELLER_PROMPTS_AR = [
  'اكتب وصفاً احترافياً لمنتج عسل سقطري فاخر',
  'اقترح 3 عناوين إعلانية جذابة لمتجر ملابس',
  'حسّن وصف متجري الإلكتروني في سقطرى',
  'كيف أرتب منتجاتي على الرفوف الـ 3D؟',
];

const SELLER_PROMPTS_EN = [
  'Write a product description for Socotra honey',
  'Suggest catchy ad titles for a clothing boutique',
  'Improve my Socotra store bio',
  'How should I arrange products on 3D shelves?',
];

export const SoqotraAiAssistant: React.FC = () => {
  const { user } = useAuth();
  const { lang } = useLanguage();
  const toast = useToast();
  const location = useLocation();
  const navigate = useNavigate();

  const [open, setOpen] = useState(false);
  const [aiEnabled, setAiEnabled] = useState(true);
  const [chatLang, setChatLang] = useState<'ar' | 'en'>(
    lang === 'en' ? 'en' : 'ar'
  );
  const [mode, setMode] = useState<AiAssistantMode>('buyer');
  const [messages, setMessages] = useState<ChatBubble[]>([]);
  const [draft, setDraft] = useState('');
  const [loading, setLoading] = useState(false);
  const [remainingToday, setRemainingToday] = useState<number | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [sellerContext, setSellerContext] = useState<{
    storeName?: string;
    productTitle?: string;
  }>({});

  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setChatLang(lang === 'en' ? 'en' : 'ar');
  }, [lang]);

  useEffect(() => {
    fetchSoqotraAiSettings()
      .then((s) => setAiEnabled(s.enabled))
      .catch(() => {});
  }, []);

  // Auto-switch default mode to Seller when on Store Dashboard
  useEffect(() => {
    if (
      location.pathname.startsWith('/store-dashboard') ||
      location.pathname.startsWith('/stores/new')
    ) {
      setMode('seller');
    }
  }, [location.pathname]);

  // Allow any button in the platform (e.g. StoreDashboard) to launch SOQOTRA AI directly
  useEffect(() => {
    const handler = (ev: Event) => {
      const detail = (ev as CustomEvent<{
        mode?: AiAssistantMode;
        prompt?: string;
        storeName?: string;
        productTitle?: string;
      }>).detail;
      if (detail?.mode) setMode(detail.mode);
      if (detail?.storeName || detail?.productTitle) {
        setSellerContext({
          storeName: detail.storeName,
          productTitle: detail.productTitle,
        });
      }
      if (detail?.prompt) setDraft(detail.prompt);
      setOpen(true);
    };
    window.addEventListener('socotra:open-ai', handler);
    return () => window.removeEventListener('socotra:open-ai', handler);
  }, []);

  useEffect(() => {
    if (open) {
      endRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages.length, loading, open]);

  if (!aiEnabled) return null;

  const isAr = chatLang === 'ar';
  const suggestions =
    mode === 'seller'
      ? isAr
        ? SELLER_PROMPTS_AR
        : SELLER_PROMPTS_EN
      : isAr
      ? BUYER_PROMPTS_AR
      : BUYER_PROMPTS_EN;

  const handleSend = async (overrideText?: string) => {
    const text = (overrideText ?? draft).trim();
    if (!text || loading) return;

    const userMsg: ChatBubble = {
      id: `u-${Date.now()}`,
      role: 'user',
      content: text,
      mode,
    };
    const nextHistory = [...messages, userMsg];
    setMessages(nextHistory);
    if (!overrideText) setDraft('');
    setLoading(true);

    try {
      const res = await askSoqotraAi({
        message: text,
        mode,
        language: chatLang,
        history: nextHistory.slice(-6).map((m) => ({
          role: m.role,
          content: m.content,
        })),
        sellerContext,
        userId: user?.id ?? null,
      });

      if (typeof res.remainingToday === 'number') {
        setRemainingToday(res.remainingToday);
      }

      setMessages((prev) => [
        ...prev,
        {
          id: `a-${Date.now()}`,
          role: 'assistant',
          content: res.reply,
          cards: res.cards,
          providerUsed: res.providerUsed,
          mode,
        },
      ]);
    } catch (err) {
      setMessages((prev) => [
        ...prev,
        {
          id: `e-${Date.now()}`,
          role: 'assistant',
          content:
            err instanceof Error
              ? err.message
              : isAr
              ? 'تعذر الاتصال بمساعد SOQOTRA AI مؤقتاً، حاول مجدداً بعد لحظات.'
              : 'Could not reach SOQOTRA AI right now. Please try again shortly.',
          mode,
        },
      ]);
    } finally {
      setLoading(false);
    }
  };

  const handleCopy = async (id: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      toast.success(isAr ? 'تم نسخ النص بنجاح' : 'Copied to clipboard');
      window.setTimeout(() => setCopiedId((curr) => (curr === id ? null : curr)), 2000);
    } catch {
      toast.info(isAr ? 'انسخ النص يدوياً' : 'Copy manually');
    }
  };

  if (typeof document === 'undefined') return null;

  return createPortal(
    <>
      {/* FLOATING EMERALD-GOLD SOQOTRA AI LAUNCHER (All Pages, Mobile & Desktop!) */}
      {!open && (
        <motion.button
          type="button"
          initial={{ scale: 0.9, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          whileHover={{ scale: 1.05 }}
          whileTap={{ scale: 0.95 }}
          onClick={() => setOpen(true)}
          aria-label="SOQOTRA AI – مساعد سوق سقطرى الذكي"
          className="fixed right-3.5 bottom-[5.4rem] z-[78] inline-flex items-center gap-2 rounded-full border-2 border-[#FFE066]/90 bg-gradient-to-l from-[#094A22] via-[#0F6C33] to-[#1D9245] px-3.5 py-2.5 text-white shadow-[0_14px_34px_rgba(9,74,34,0.42)] transition hover:brightness-105 lg:right-5 lg:bottom-5"
        >
          <span className="relative flex h-7 w-7 items-center justify-center rounded-full bg-white/15">
            <Sparkles className="h-4 w-4 text-[#FFE066]" />
            <span className="absolute -top-0.5 -right-0.5 h-2.5 w-2.5 animate-pulse rounded-full bg-[#4ADE80] ring-2 ring-[#0D5B2B]" />
          </span>
          <span className="text-right leading-tight">
            <span className="block font-latin text-[11px] font-black tracking-wide text-[#FFE066]">
              SOQOTRA AI
            </span>
            <span className="hidden text-[10px] font-bold text-white/95 sm:block">
              مساعد سقطرى الذكي
            </span>
          </span>
        </motion.button>
      )}

      {/* LUXURY EMERALD-WHITE-GOLD CHAT WINDOW */}
      <AnimatePresence>
        {open && (
          <div
            dir={isAr ? 'rtl' : 'ltr'}
            className="fixed inset-0 z-[92] flex items-end justify-center p-2.5 sm:pointer-events-none sm:items-end sm:justify-end sm:p-5"
            role="dialog"
            aria-modal="true"
            aria-label="SOQOTRA AI – مساعد سوق سقطرى الذكي"
          >
            {/* Mobile Backdrop */}
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setOpen(false)}
              className="fixed inset-0 bg-[#072113]/55 backdrop-blur-sm sm:hidden"
            />

            <motion.div
              initial={{ opacity: 0, y: 26, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 20, scale: 0.96 }}
              transition={{ duration: 0.24, ease: MARKET_EASE }}
              className="pointer-events-auto relative z-10 flex h-[min(600px,calc(100dvh-2.5rem))] w-full max-w-[420px] flex-col overflow-hidden rounded-[28px] border-2 border-[#E5BD59]/70 bg-[#F7FAF8] shadow-[0_26px_70px_rgba(7,35,20,0.42)]"
            >
              {/* Signature Socotra Scenic Header */}
              <div className="relative shrink-0 overflow-hidden bg-gradient-to-l from-[#0A4E24] via-[#106B33] to-[#1D8C42] px-4 py-3.5 text-white">
                <img
                  src={SOCOTRA_SECTIONS_BANNER}
                  alt=""
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 h-full w-full object-cover opacity-18"
                />
                <div className="relative z-10 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl border border-[#FFE066]/70 bg-[#073619]/80 shadow-sm">
                      <Bot className="h-5 w-5 text-[#FFE066]" />
                    </span>
                    <div>
                      <div className="flex items-center gap-1.5">
                        <h2 className="font-latin text-sm font-black tracking-wide text-[#FFE066]">
                          SOQOTRA AI
                        </h2>
                        <span className="rounded-full bg-white/15 px-2 py-0.5 text-[9px] font-bold text-white">
                          {isAr ? 'مباشر • مجاني' : 'Live • Free'}
                        </span>
                      </div>
                      <p className="text-[11px] font-semibold text-[#DDFCE6]">
                        {isAr
                          ? 'مساعد سوق سقطرى الذكي للمشترين والبائعين'
                          : 'Socotra Market Smart Assistant'}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => setChatLang((l) => (l === 'ar' ? 'en' : 'ar'))}
                      className="rounded-full border border-white/30 bg-white/15 px-2.5 py-1 font-latin text-[10px] font-black text-white hover:bg-white/25"
                    >
                      {isAr ? 'EN' : 'عربي'}
                    </button>
                    {messages.length > 0 && (
                      <button
                        type="button"
                        onClick={() => setMessages([])}
                        title={isAr ? 'مسح المحادثة' : 'Clear chat'}
                        className="flex h-7 w-7 items-center justify-center rounded-full bg-white/15 text-white hover:bg-white/25"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => setOpen(false)}
                      aria-label="إغلاق"
                      className="flex h-7 w-7 items-center justify-center rounded-full bg-white/15 text-white hover:bg-white/25"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  </div>
                </div>

                {/* Buyer / Seller Mode Switcher */}
                <div className="relative z-10 mt-3 grid grid-cols-2 gap-1.5 rounded-2xl bg-black/20 p-1">
                  <button
                    type="button"
                    onClick={() => setMode('buyer')}
                    className={cn(
                      'inline-flex items-center justify-center gap-1.5 rounded-xl py-1.5 text-xs font-black transition',
                      mode === 'buyer'
                        ? 'bg-white text-[#0D5229] shadow-sm'
                        : 'text-white/85 hover:bg-white/10'
                    )}
                  >
                    <ShoppingBag className="h-3.5 w-3.5" />
                    <span>{isAr ? 'مساعد المشتري' : 'Buyer Mode'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setMode('seller')}
                    className={cn(
                      'inline-flex items-center justify-center gap-1.5 rounded-xl py-1.5 text-xs font-black transition',
                      mode === 'seller'
                        ? 'bg-[#FFE066] text-[#0D3D20] shadow-sm'
                        : 'text-white/85 hover:bg-white/10'
                    )}
                  >
                    <StoreIcon className="h-3.5 w-3.5" />
                    <span>{isAr ? 'مساعد البائع' : 'Seller Mode'}</span>
                  </button>
                </div>
              </div>

              {/* Messages Feed */}
              <div className="flex-1 space-y-3 overflow-y-auto p-3.5">
                {messages.length === 0 ? (
                  <div className="space-y-3">
                    <div className="rounded-2xl border border-[#DCECE0] bg-white p-3.5 shadow-2xs">
                      <p className="text-xs font-black text-[#0D5229]">
                        {mode === 'seller'
                          ? isAr
                            ? '🏪 مرحباً بك في وضع مساعد البائع!'
                            : '🏪 Welcome to Seller Assistant Mode!'
                          : isAr
                          ? '👋 أهلاً بك في SOQOTRA AI!'
                          : '👋 Welcome to SOQOTRA AI!'}
                      </p>
                      <p className="mt-1 text-[11px] leading-relaxed text-[#5B7065]">
                        {mode === 'seller'
                          ? isAr
                            ? 'اسألني لأكتب لك وصف منتج احترافي، عناوين إعلانية جذابة، تحسين وصف متجرك، أو نصائح ترتيب الرفوف الـ 3D.'
                            : 'Ask me to write product descriptions, ad headlines, store bios, or 3D shelf tips.'
                          : isAr
                          ? 'أبحث لك في قاعدة بيانات سوق سقطرى الحقيقية عن المنتجات والمتاجر والعقارات بالأسعار الفعلية — دون أي معلومات وهمية.'
                          : 'I search live verified Socotra Market products, stores, and listings with real prices — never fabricated data.'}
                      </p>
                    </div>

                    <div className="space-y-1.5">
                      <p className="text-[11px] font-extrabold text-[#4A6155]">
                        {isAr ? 'اقتراحات سريعة للبدء:' : 'Quick suggestions:'}
                      </p>
                      <div className="flex flex-wrap gap-1.5">
                        {suggestions.map((q) => (
                          <button
                            key={q}
                            type="button"
                            onClick={() => handleSend(q)}
                            className="rounded-2xl border border-[#CBE6D2] bg-white px-3 py-1.5 text-right text-[11px] font-bold text-[#0D5229] shadow-2xs transition hover:border-[#0E6431] hover:bg-[#EEFAEF]"
                          >
                            ✨ {q}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>
                ) : (
                  messages.map((msg) => {
                    const isUser = msg.role === 'user';
                    return (
                      <div
                        key={msg.id}
                        className={cn(
                          'flex flex-col gap-1.5',
                          isUser ? 'items-start' : 'items-end'
                        )}
                      >
                        <div
                          className={cn(
                            'max-w-[90%] rounded-2xl px-3.5 py-2.5 text-xs leading-relaxed shadow-xs',
                            isUser
                              ? 'rounded-tr-sm bg-[#0E6431] text-white'
                              : 'rounded-tl-sm border border-[#DCECE0] bg-white text-[#14261E]'
                          )}
                        >
                          <p className="whitespace-pre-wrap font-semibold">
                            {msg.content}
                          </p>

                          {/* Seller Copy Action + Honest Engine Tag */}
                          {!isUser && (
                            <div className="mt-2 flex items-center justify-between gap-2 border-t border-[#EDF3EE] pt-1.5 text-[10px]">
                              <span className="font-bold text-[#6B7E74]">
                                {msg.providerUsed === 'cloudflare_workers_ai'
                                  ? '⚡ Cloudflare Workers AI'
                                  : '🗄️ بحث قاعدة البيانات المباشر'}
                              </span>
                              <button
                                type="button"
                                onClick={() => handleCopy(msg.id, msg.content)}
                                className="inline-flex items-center gap-1 font-extrabold text-[#0E6431] hover:underline"
                              >
                                {copiedId === msg.id ? (
                                  <>
                                    <Check className="h-3 w-3" />
                                    {isAr ? 'تم النسخ' : 'Copied'}
                                  </>
                                ) : (
                                  <>
                                    <Copy className="h-3 w-3" />
                                    {isAr ? 'نسخ' : 'Copy'}
                                  </>
                                )}
                              </button>
                            </div>
                          )}
                        </div>

                        {/* Live Verified Database Result Cards with Direct Links */}
                        {msg.cards && msg.cards.length > 0 && (
                          <div className="w-[92%] space-y-1.5">
                            {msg.cards.map((card) => (
                              <button
                                key={`${card.kind}-${card.id}`}
                                type="button"
                                onClick={() => {
                                  navigate(card.url);
                                  if (window.innerWidth < 640) setOpen(false);
                                }}
                                className="flex w-full items-center gap-2.5 rounded-2xl border border-[#CBE6D2] bg-white p-2 text-right shadow-2xs transition hover:border-[#0E6431] hover:bg-[#F3FBF5]"
                              >
                                <div className="h-12 w-12 shrink-0 overflow-hidden rounded-xl bg-[#EDF5EE]">
                                  {card.imageUrl ? (
                                    <img
                                      src={card.imageUrl}
                                      alt={card.title}
                                      className="h-full w-full object-cover"
                                    />
                                  ) : (
                                    <div className="flex h-full items-center justify-center text-xs font-black text-[#0E6431]">
                                      {card.kind === 'store' ? '🏪' : '📦'}
                                    </div>
                                  )}
                                </div>
                                <div className="min-w-0 flex-1">
                                  <p className="truncate text-xs font-black text-[#0D5229]">
                                    {card.title}
                                  </p>
                                  <p className="truncate text-[10px] font-semibold text-[#5E7068]">
                                    {card.subtitle}
                                  </p>
                                  <div className="mt-0.5 flex items-center gap-2">
                                    {card.priceText && (
                                      <span className="font-latin text-[11px] font-black text-[#14813B]">
                                        {card.priceText}
                                      </span>
                                    )}
                                    {card.available === false && (
                                      <span className="rounded-full bg-red-50 px-1.5 py-0.5 text-[9px] font-black text-red-600">
                                        {isAr ? 'نفد' : 'Out of stock'}
                                      </span>
                                    )}
                                  </div>
                                </div>
                                <ExternalLink className="h-3.5 w-3.5 shrink-0 text-[#208568]" />
                              </button>
                            ))}
                          </div>
                        )}
                      </div>
                    );
                  })
                )}

                {loading && (
                  <div className="flex items-center gap-2 rounded-2xl border border-[#DCECE0] bg-white px-3.5 py-2.5 text-xs font-bold text-[#0D5229] shadow-2xs">
                    <span className="h-2 w-2 animate-bounce rounded-full bg-[#0E6431]" />
                    <span className="h-2 w-2 animate-bounce rounded-full bg-[#2EA93F] [animation-delay:120ms]" />
                    <span className="h-2 w-2 animate-bounce rounded-full bg-[#E9A83A] [animation-delay:240ms]" />
                    <span>
                      {isAr
                        ? 'جاري البحث والتحليل من بيانات سوق سقطرى...'
                        : 'Searching live Socotra Market data...'}
                    </span>
                  </div>
                )}
                <div ref={endRef} />
              </div>

              {/* Input Footer */}
              <div className="shrink-0 border-t border-[#E4EFE7] bg-white p-3">
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    handleSend();
                  }}
                  className="flex items-center gap-2"
                >
                  <input
                    type="text"
                    value={draft}
                    onChange={(e) => setDraft(e.target.value)}
                    placeholder={
                      mode === 'seller'
                        ? isAr
                          ? 'اطلب كتابة وصف منتج أو عنوان إعلان...'
                          : 'Ask for a product description or ad title...'
                        : isAr
                        ? 'اسأل عن منتج، سعر، متجر أو عقار في سقطرى...'
                        : 'Ask about products, prices, stores or lands...'
                    }
                    className="flex-1 rounded-full border border-[#D4E6D9] bg-[#F6FAF7] px-4 py-2 text-xs font-semibold text-[#14261E] focus:border-[#0E6431] focus:bg-white focus:outline-none"
                  />
                  <button
                    type="submit"
                    disabled={!draft.trim() || loading}
                    aria-label={isAr ? 'إرسال' : 'Send'}
                    className="socotra-pill-green flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-white shadow-sm disabled:opacity-45"
                  >
                    <Send className="h-4 w-4" />
                  </button>
                </form>
                <div className="mt-1.5 flex items-center justify-between px-1 text-[10px] font-semibold text-[#71857B]">
                  <span>
                    {isAr
                      ? 'البيانات والأسعار مباشرة من قاعدة بيانات سوق سقطرى'
                      : 'Grounded live in Socotra Market database'}
                  </span>
                  {remainingToday !== null && (
                    <span className="font-latin font-bold text-[#0E6431]">
                      {isAr
                        ? `المتبقي اليوم: ${remainingToday}`
                        : `Left today: ${remainingToday}`}
                    </span>
                  )}
                </div>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </>,
    document.body
  );
};
