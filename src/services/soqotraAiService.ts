import { isSupabaseConfigured, supabase } from '../lib/supabase';
import { formatPrice } from '../lib/utils';
import type {
  AiAssistantMode,
  AiResultCard,
  AiUsageLog,
  SoqotraAiSettings,
} from '../types/database';

export const DEFAULT_SOQOTRA_AI_SETTINGS: SoqotraAiSettings = {
  enabled: true,
  provider: 'cloudflare_workers_ai',
  model: '@cf/meta/llama-3.1-8b-instruct',
  max_messages_per_user_daily: 20,
  max_global_daily_requests: 500,
  max_requests_per_minute: 5,
  allow_guests: true,
  system_instructions:
    'أنت SOQOTRA AI – مساعد سوق سقطرى الذكي. أجب بدقة واختصار واحترافية بنفس لغة المستخدم (العربية أو الإنجليزية). اعتمد فقط على المنتجات والمتاجر والإعلانات والأسعار الفعلية الموجودة في قاعدة بيانات سوق سقطرى ولا تخترع أي منتج أو سعر غير موجود.',
  faqs: [
    {
      q: 'كيف أشتري منتجاً من متجر في سوق سقطرى؟',
      a: 'ادخل لأي متجر ثلاثي الأبعاد، اضغط على الرف أو المنتج لمعاينته 360°، ثم اضغط شراء الآن أو إضافة إلى السلة وأكمل بيانات التوصيل.',
    },
    {
      q: 'كيف أفتح متجراً خاصاً بي في سوق سقطرى؟',
      a: 'سجّل دخولك ثم انتقل إلى صفحة المتاجر واضغط "افتح متجرك الآن"، ارفع الشعار والغلاف، وأضف منتجاتك ليتم اعتمادها.',
    },
    {
      q: 'ما طرق الدفع المتوفرة في سوق سقطرى؟',
      a: 'الدفع عند الاستلام، بنك الكريمي، العمقي للصرافة، النجم، والتحويل البنكي المباشر.',
    },
  ],
};

const CLIENT_SESSION_KEY = 'socotra_ai_session_id_v1';
const CLIENT_RATE_KEY = 'socotra_ai_rate_v1';

function getClientSessionKey(): string {
  if (typeof window === 'undefined') return 'ssr';
  try {
    let key = window.localStorage.getItem(CLIENT_SESSION_KEY);
    if (!key) {
      key = `sess-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
      window.localStorage.setItem(CLIENT_SESSION_KEY, key);
    }
    return key;
  } catch {
    return `sess-${Date.now()}`;
  }
}

export async function fetchSoqotraAiSettings(): Promise<SoqotraAiSettings> {
  if (!isSupabaseConfigured) return DEFAULT_SOQOTRA_AI_SETTINGS;
  try {
    const { data, error } = await supabase
      .from('platform_settings')
      .select('value')
      .eq('key', 'soqotra_ai_settings')
      .maybeSingle();

    if (error || !data?.value || typeof data.value !== 'object') {
      return DEFAULT_SOQOTRA_AI_SETTINGS;
    }

    const raw = data.value as Partial<SoqotraAiSettings>;
    return {
      enabled: raw.enabled !== false,
      provider:
        raw.provider === 'custom_backend'
          ? 'custom_backend'
          : 'cloudflare_workers_ai',
      model:
        typeof raw.model === 'string' && raw.model.trim()
          ? raw.model.trim()
          : DEFAULT_SOQOTRA_AI_SETTINGS.model,
      max_messages_per_user_daily: Math.max(
        1,
        Math.min(200, Number(raw.max_messages_per_user_daily) || 20)
      ),
      max_global_daily_requests: Math.max(
        10,
        Math.min(10000, Number(raw.max_global_daily_requests) || 500)
      ),
      max_requests_per_minute: Math.max(
        1,
        Math.min(30, Number(raw.max_requests_per_minute) || 5)
      ),
      allow_guests: raw.allow_guests !== false,
      system_instructions:
        typeof raw.system_instructions === 'string' &&
        raw.system_instructions.trim()
          ? raw.system_instructions
          : DEFAULT_SOQOTRA_AI_SETTINGS.system_instructions,
      faqs: Array.isArray(raw.faqs)
        ? raw.faqs.filter((f) => f && typeof f.q === 'string' && typeof f.a === 'string')
        : DEFAULT_SOQOTRA_AI_SETTINGS.faqs,
    };
  } catch {
    return DEFAULT_SOQOTRA_AI_SETTINGS;
  }
}

const STOP_WORDS = new Set([
  'في', 'من', 'على', 'الى', 'إلى', 'عن', 'مع', 'هذا', 'هذه', 'هل', 'كم', 'سعر',
  'اريد', 'أريد', 'ابحث', 'أبحث', 'لي', 'عندكم', 'موجود', 'متوفر', 'ما', 'هو',
  'هي', 'سقطرى', 'سوق', 'متجر', 'المنتج', 'منتج', 'بكم', 'كيف', 'وش', 'ايش',
  'قارن', 'مقارنة', 'افضل', 'أفضل', 'ارخص', 'أرخص',
  'the', 'for', 'and', 'with', 'find', 'search', 'price', 'how', 'much', 'want',
  'buy', 'store', 'shop', 'in', 'of', 'to', 'a', 'an', 'is', 'are', 'me', 'show',
  'compare', 'best', 'cheap',
]);

function extractTerms(text: string): string[] {
  return Array.from(
    new Set(
      text
        .replace(/[^\p{L}\p{N}\s]/gu, ' ')
        .toLowerCase()
        .split(/\s+/)
        .filter((w) => w.length >= 2 && !STOP_WORDS.has(w))
    )
  ).slice(0, 4);
}

export interface AskSoqotraAiResponse {
  ok: boolean;
  reply: string;
  cards: AiResultCard[];
  providerUsed: 'cloudflare_workers_ai' | 'db_grounded_fallback';
  remainingToday?: number;
  errorCode?: string;
}

/**
 * Primary Entrypoint for SOQOTRA AI:
 * 1. Invokes the secure backend Edge Function (`soqotra-ai-assistant` -> Cloudflare Workers AI + live DB grounding).
 * 2. If the Edge Function is not deployed yet, performs a strictly read-only LIVE Supabase catalog search
 *    (never invents fake prices/products) and enforces local rate-limits & admin settings honestly!
 */
export async function askSoqotraAi(params: {
  message: string;
  mode: AiAssistantMode;
  language: 'ar' | 'en';
  history?: Array<{ role: 'user' | 'assistant'; content: string }>;
  sellerContext?: {
    storeName?: string;
    businessType?: string;
    productTitle?: string;
    price?: string;
  };
  userId?: string | null;
}): Promise<AskSoqotraAiResponse> {
  const cleanMsg = params.message.trim();
  const sessionKey = getClientSessionKey();

  // 1. Try Secure Backend Edge Function first (Cloudflare Workers AI + Server Rate Limiting)
  if (isSupabaseConfigured) {
    try {
      const { data, error } = await supabase.functions.invoke(
        'soqotra-ai-assistant',
        {
          body: {
            message: cleanMsg,
            mode: params.mode,
            language: params.language,
            sessionKey,
            history: params.history?.slice(-4),
            sellerContext: params.sellerContext,
          },
        }
      );

      if (!error && data && typeof data === 'object') {
        const res = data as {
          ok?: boolean;
          reply?: string;
          cards?: AiResultCard[];
          providerUsed?: 'cloudflare_workers_ai' | 'db_grounded_fallback';
          remainingToday?: number;
          code?: string;
          error?: string;
        };
        if (res.ok && res.reply) {
          return {
            ok: true,
            reply: res.reply,
            cards: Array.isArray(res.cards) ? res.cards : [],
            providerUsed: res.providerUsed || 'cloudflare_workers_ai',
            remainingToday: res.remainingToday,
          };
        }
        if (res.error) {
          return {
            ok: false,
            reply: res.error,
            cards: [],
            providerUsed: 'db_grounded_fallback',
            errorCode: res.code,
          };
        }
      }
    } catch {
      // Edge function not yet deployed -> fall through cleanly to read-only DB grounded engine
    }
  }

  // 2. Fallback: Enforce Admin settings + local rate limits + LIVE Read-Only Supabase Search
  const settings = await fetchSoqotraAiSettings();
  if (!settings.enabled) {
    return {
      ok: false,
      reply:
        params.language === 'en'
          ? 'SOQOTRA AI is currently paused by platform administration.'
          : 'مساعد SOQOTRA AI متوقف مؤقتاً من قبل إدارة المنصة.',
      cards: [],
      providerUsed: 'db_grounded_fallback',
      errorCode: 'DISABLED',
    };
  }

  if (!params.userId && !settings.allow_guests) {
    return {
      ok: false,
      reply:
        params.language === 'en'
          ? 'Please sign in first to use SOQOTRA AI.'
          : 'يرجى تسجيل الدخول أولاً لاستخدام مساعد سوق سقطرى الذكي.',
      cards: [],
      providerUsed: 'db_grounded_fallback',
      errorCode: 'LOGIN_REQUIRED',
    };
  }

  // Local rate limit guard
  const now = Date.now();
  const todayStr = new Date().toISOString().slice(0, 10);
  let remainingToday = settings.max_messages_per_user_daily;
  try {
    const rawRate = window.localStorage.getItem(CLIENT_RATE_KEY);
    const parsed = rawRate
      ? (JSON.parse(rawRate) as { date: string; dayCount: number; recent: number[] })
      : { date: todayStr, dayCount: 0, recent: [] };
    const dayCount = parsed.date === todayStr ? parsed.dayCount : 0;
    const recent = (parsed.recent || []).filter((ts) => now - ts < 60_000);

    if (recent.length >= settings.max_requests_per_minute) {
      return {
        ok: false,
        reply:
          params.language === 'en'
            ? 'Please wait a minute before sending more requests.'
            : 'أرسلت عدة رسائل متتالية بسرعة؛ يرجى الانتظار دقيقة واحدة ثم المحاولة مجدداً.',
        cards: [],
        providerUsed: 'db_grounded_fallback',
        errorCode: 'RATE_LIMITED',
      };
    }
    if (dayCount >= settings.max_messages_per_user_daily) {
      return {
        ok: false,
        reply:
          params.language === 'en'
            ? `Daily limit (${settings.max_messages_per_user_daily} messages) reached.`
            : `وصلت للحد اليومي (${settings.max_messages_per_user_daily} رسالة). نراك غداً!`,
        cards: [],
        providerUsed: 'db_grounded_fallback',
        errorCode: 'USER_DAILY_LIMIT',
      };
    }
    remainingToday = Math.max(0, settings.max_messages_per_user_daily - (dayCount + 1));
    window.localStorage.setItem(
      CLIENT_RATE_KEY,
      JSON.stringify({
        date: todayStr,
        dayCount: dayCount + 1,
        recent: [...recent, now],
      })
    );
  } catch {
    // ignore storage limits
  }

  // Check Admin FAQs first for instant accurate platform answers
  const lowerMsg = cleanMsg.toLowerCase();
  const faqMatch = settings.faqs.find((f) => {
    const qTerms = extractTerms(f.q);
    return qTerms.some((t) => lowerMsg.includes(t)) && qTerms.length > 0;
  });

  // Seller Copy & Organization Mode (grounded in active categories)
  if (params.mode === 'seller') {
    const { data: cats } = await supabase
      .from('categories')
      .select('name_ar')
      .eq('is_active', true)
      .is('parent_id', null)
      .limit(12);
    const catList = (cats ?? []).map((c) => c.name_ar).join(' • ');
    const subject = params.sellerContext?.productTitle || cleanMsg;
    const reply =
      params.language === 'en'
        ? `Ready-to-use seller copy for "${subject}":\n\n• Suggested Title: ${subject} – Genuine Quality in Socotra\n• Product Description: Carefully selected and available now in Socotra Market with fast delivery across Hadibo & Socotra Island. Inspect it inside our 3D store or order directly.\n• Suggested 3D Shelf: Center Island VIP (for featured items) or Eye-Level Right Shelf.`
        : `إليك مساعدة البائع الجاهزة لـ «${subject}»:\n\n• اسم/عنوان إعلاني مقترح:\n${subject} – جودة أصلية ومضمونة في سقطرى\n\n• وصف احترافي جاهز للنسخ:\nمتوفر الآن في سوق سقطرى بأفضل جودة وسعر مناسب، مع إمكانية المعاينة المباشرة داخل متجرنا ثلاثي الأبعاد والتوصيل السريع في حديبو ومناطق الجزيرة. اطلب الآن أو تواصل معنا مباشرة داخل المحل.\n\n• ترتيب الرف الـ 3D المقترح:\nضع القطع المميزة في «طاولة العرض الوسطى VIP» والأكثر طلباً في «الرف الأيمن/الأيسر السفلي».\n${catList ? `\n• الأقسام النشطة في المنصة: ${catList}` : ''}`;

    return {
      ok: true,
      reply,
      cards: [],
      providerUsed: 'db_grounded_fallback',
      remainingToday,
    };
  }

  // Buyer Mode: Query ONLY real approved products, stores & listings from Supabase!
  const terms = extractTerms(cleanMsg);
  const cards: AiResultCard[] = [];

  if (isSupabaseConfigured) {
    const orProd =
      terms.length > 0
        ? terms.map((t) => `title.ilike.%${t}%,description.ilike.%${t}%`).join(',')
        : null;
    const orStore =
      terms.length > 0
        ? terms.map((t) => `name.ilike.%${t}%,description.ilike.%${t}%`).join(',')
        : null;

    let prodQ = supabase
      .from('store_products')
      .select(
        'id, title, price, currency, quantity, availability_status, store:stores!inner(id, name, slug, status), images:store_images(image_url, is_cover)'
      )
      .eq('status', 'approved')
      .eq('store.status', 'approved')
      .order('is_featured', { ascending: false })
      .order('price', { ascending: true })
      .limit(5);
    if (orProd) prodQ = prodQ.or(orProd);

    let storeQ = supabase
      .from('stores')
      .select('id, name, slug, logo_url, is_verified, region:regions(name_ar)')
      .eq('status', 'approved')
      .order('is_featured', { ascending: false })
      .limit(4);
    if (orStore) storeQ = storeQ.or(orStore);

    let listQ = supabase
      .from('listings')
      .select(
        'id, title, price, currency, region:regions(name_ar), images:listing_images(image_url, is_primary)'
      )
      .eq('status', 'approved')
      .order('is_featured', { ascending: false })
      .order('price', { ascending: true })
      .limit(5);
    if (orProd) listQ = listQ.or(orProd);

    const [pRes, sRes, lRes] = await Promise.all([prodQ, storeQ, listQ]);

    for (const p of (pRes.data ?? []) as Array<Record<string, unknown>>) {
      const st = (Array.isArray(p.store) ? p.store[0] : p.store) as
        | { name?: string; slug?: string }
        | undefined;
      const imgs = Array.isArray(p.images)
        ? (p.images as Array<{ image_url: string; is_cover?: boolean }>)
        : [];
      const cover =
        imgs.find((i) => i.is_cover)?.image_url || imgs[0]?.image_url || null;
      cards.push({
        kind: 'store_product',
        id: String(p.id),
        title: String(p.title),
        subtitle: st?.name ? `متجر: ${st.name}` : 'منتج متجر',
        priceText: formatPrice(Number(p.price || 0), String(p.currency || 'YER') as 'YER' | 'SAR' | 'AED' | 'USD'),
        url: st?.slug ? `/store/${st.slug}` : '/stores',
        available:
          Number(p.quantity || 0) > 0 && p.availability_status !== 'out_of_stock',
        imageUrl: cover,
      });
    }

    for (const s of (sRes.data ?? []) as Array<Record<string, unknown>>) {
      const reg = (Array.isArray(s.region) ? s.region[0] : s.region) as
        | { name_ar?: string }
        | undefined;
      cards.push({
        kind: 'store',
        id: String(s.id),
        title: String(s.name),
        subtitle: `${reg?.name_ar || 'سقطرى'}${s.is_verified ? ' • موثق ✓' : ''}`,
        url: `/store/${String(s.slug)}`,
        available: true,
        imageUrl: (s.logo_url as string) || null,
      });
    }

    for (const l of (lRes.data ?? []) as Array<Record<string, unknown>>) {
      const reg = (Array.isArray(l.region) ? l.region[0] : l.region) as
        | { name_ar?: string }
        | undefined;
      const imgs = Array.isArray(l.images)
        ? (l.images as Array<{ image_url: string; is_primary?: boolean }>)
        : [];
      const cover =
        imgs.find((i) => i.is_primary)?.image_url || imgs[0]?.image_url || null;
      cards.push({
        kind: 'listing',
        id: String(l.id),
        title: String(l.title),
        subtitle: reg?.name_ar || 'سقطرى',
        priceText: formatPrice(Number(l.price || 0), String(l.currency || 'YER') as 'YER' | 'SAR' | 'AED' | 'USD'),
        url: `/listings/${String(l.id)}`,
        available: true,
        imageUrl: cover,
      });
    }
  }

  let reply = '';
  if (faqMatch && cards.length === 0) {
    reply = `${faqMatch.a}`;
  } else if (cards.length > 0) {
    const compareHint =
      /قارن|مقارنة|ارخص|أرخص|compare|cheap/i.test(cleanMsg) && cards.length >= 2
        ? params.language === 'en'
          ? '\nResults are sorted from lowest price so you can compare easily.'
          : '\nرتّبت لك النتائج من الأقل سعراً لتسهيل المقارنة بين الخيارات المتوفرة.'
        : '';
    reply =
      params.language === 'en'
        ? `Found ${cards.length} verified live results in Socotra Market matching your query.${compareHint}\nTap any card below to view details or buy:`
        : `وجدت لك ${cards.length} نتائج حقيقية ومعتمدة في سوق سقطرى بالأسعار الفعلية.${compareHint}\nاضغط على أي بطاقة أدناه للانتقال المباشر:`;
  } else {
    reply =
      params.language === 'en'
        ? 'No approved items currently match that exact search in our database. Try another keyword (e.g. honey, land, clothing, car) or explore our 20 sections!'
        : 'لا توجد حالياً منتجات أو إعلانات معتمدة مطابقة لهذه الكلمة في قاعدة البيانات (لا أقترح أسعاراً غير حقيقية). جرّب كلمة أخرى مثل: عسل، أرض، ملابس، شقة، سيارات، أو تصفّح المتاجر المعتمدة!';
  }

  // Record own log softly if logged in (non-blocking)
  if (params.userId && isSupabaseConfigured) {
    supabase
      .from('ai_usage_logs')
      .insert({
        user_id: params.userId,
        session_key: `u:${params.userId}`,
        mode: params.mode,
        provider: 'db_grounded_fallback',
        model_name: 'live_supabase_search',
        user_message: cleanMsg,
        assistant_reply: reply.slice(0, 800),
        matched_items_count: cards.length,
        status: 'success',
      })
      .then(() => {}, () => {});
  }

  return {
    ok: true,
    reply,
    cards: cards.slice(0, 6),
    providerUsed: 'db_grounded_fallback',
    remainingToday,
  };
}

/* ============================================================================
 * Admin AI Usage Analytics & Logs
 * ============================================================================ */
export interface AdminAiAnalytics {
  totalRequests: number;
  todayRequests: number;
  successCount: number;
  errorCount: number;
  rateLimitedCount: number;
  quotaExceededCount: number;
  buyerRequests: number;
  sellerRequests: number;
  cloudflareCalls: number;
  recentLogs: AiUsageLog[];
  recentErrors: AiUsageLog[];
}

export async function fetchAiUsageAnalyticsAdmin(): Promise<AdminAiAnalytics> {
  const empty: AdminAiAnalytics = {
    totalRequests: 0,
    todayRequests: 0,
    successCount: 0,
    errorCount: 0,
    rateLimitedCount: 0,
    quotaExceededCount: 0,
    buyerRequests: 0,
    sellerRequests: 0,
    cloudflareCalls: 0,
    recentLogs: [],
    recentErrors: [],
  };
  if (!isSupabaseConfigured) return empty;

  const { data, error } = await supabase
    .from('ai_usage_logs')
    .select('*')
    .order('created_at', { ascending: false })
    .limit(200);

  if (error || !data) return empty;
  const rows = data as AiUsageLog[];
  const todayPrefix = new Date().toISOString().slice(0, 10);

  let todayRequests = 0;
  let successCount = 0;
  let errorCount = 0;
  let rateLimitedCount = 0;
  let quotaExceededCount = 0;
  let buyerRequests = 0;
  let sellerRequests = 0;
  let cloudflareCalls = 0;

  for (const r of rows) {
    if (String(r.created_at).startsWith(todayPrefix)) todayRequests++;
    if (r.status === 'success') successCount++;
    else if (r.status === 'error') errorCount++;
    else if (r.status === 'rate_limited') rateLimitedCount++;
    else if (r.status === 'quota_exceeded') quotaExceededCount++;
    if (r.mode === 'seller') sellerRequests++;
    else buyerRequests++;
    if (r.provider === 'cloudflare_workers_ai') cloudflareCalls++;
  }

  return {
    totalRequests: rows.length,
    todayRequests,
    successCount,
    errorCount,
    rateLimitedCount,
    quotaExceededCount,
    buyerRequests,
    sellerRequests,
    cloudflareCalls,
    recentLogs: rows.slice(0, 30),
    recentErrors: rows
      .filter((r) => r.status !== 'success')
      .slice(0, 20),
  };
}
