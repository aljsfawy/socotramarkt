// =============================================================================
// SOQOTRA AI – مساعد سوق سقطرى الذكي (Secure Backend Edge Function)
// - Powered by Cloudflare Workers AI Free Tier (pluggable provider architecture)
// - API Keys live ONLY in Supabase Edge Function Secrets (CF_ACCOUNT_ID, CF_API_TOKEN)
// - Grounded strictly in LIVE approved Supabase data (Zero fabricated prices/products)
// - Enforces per-minute rate limit, per-user daily limit, and global daily quota
// - Read-only access to public catalog (cannot run admin mutations or leak private data)
// =============================================================================

// @ts-ignore Deno runtime import
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers':
    'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

interface AiRequestBody {
  message?: string;
  mode?: 'buyer' | 'seller';
  language?: 'ar' | 'en';
  sessionKey?: string;
  history?: Array<{ role: 'user' | 'assistant'; content: string }>;
  sellerContext?: {
    storeName?: string;
    businessType?: string;
    productTitle?: string;
    price?: string;
  };
}

interface AiSettings {
  enabled: boolean;
  provider: string;
  model: string;
  max_messages_per_user_daily: number;
  max_global_daily_requests: number;
  max_requests_per_minute: number;
  allow_guests: boolean;
  system_instructions: string;
  faqs: Array<{ q: string; a: string }>;
}

interface ResultCard {
  kind: 'store_product' | 'store' | 'listing';
  id: string;
  title: string;
  subtitle: string;
  priceText?: string;
  url: string;
  available?: boolean;
  imageUrl?: string | null;
}

const DEFAULT_SETTINGS: AiSettings = {
  enabled: true,
  provider: 'cloudflare_workers_ai',
  model: '@cf/meta/llama-3.1-8b-instruct',
  max_messages_per_user_daily: 20,
  max_global_daily_requests: 500,
  max_requests_per_minute: 5,
  allow_guests: true,
  system_instructions:
    'أنت SOQOTRA AI – مساعد سوق سقطرى الذكي. أجب بوضوح واختصار بنفس لغة المستخدم. اعتمد فقط على البيانات الحقيقية المزودة لك ولا تخترع أي أسعار أو منتجات غير موجودة.',
  faqs: [],
};

const STOP_WORDS = new Set([
  'في', 'من', 'على', 'الى', 'إلى', 'عن', 'مع', 'هذا', 'هذه', 'هل', 'كم', 'سعر',
  'اريد', 'أريد', 'ابحث', 'أبحث', 'عن', 'لي', 'عندكم', 'موجود', 'متوفر', 'ما', 'هو',
  'هي', 'في', 'سقطرى', 'سوق', 'متجر', 'المنتج', 'منتج', 'بكم', 'كيف', 'وش', 'ايش',
  'the', 'for', 'and', 'with', 'find', 'search', 'price', 'how', 'much', 'want',
  'buy', 'store', 'shop', 'in', 'of', 'to', 'a', 'an', 'is', 'are', 'me', 'show',
]);

function extractSearchTerms(text: string): string[] {
  const cleaned = text
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .trim()
    .toLowerCase();
  const words = cleaned
    .split(/\s+/)
    .filter((w) => w.length >= 2 && !STOP_WORDS.has(w));
  return Array.from(new Set(words)).slice(0, 4);
}

function formatPriceSimple(price: number, currency: string): string {
  const formatted = new Intl.NumberFormat('en-US').format(Number(price || 0));
  const map: Record<string, string> = {
    YER: 'ر.ي',
    SAR: 'ر.س',
    AED: 'د.إ',
    USD: '$',
  };
  return `${formatted} ${map[currency] || currency}`;
}

function jsonResponse(payload: unknown, status = 200) {
  return new Response(JSON.stringify(payload), {
    status,
    headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' },
  });
}

// @ts-ignore Deno global
Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: CORS_HEADERS });
  }

  const startedAt = Date.now();

  try {
    // @ts-ignore Deno env
    const supabaseUrl = Deno.env.get('SUPABASE_URL') ?? '';
    // @ts-ignore Deno env
    const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '';
    // @ts-ignore Deno env
    const cfAccountId = Deno.env.get('CF_ACCOUNT_ID') ?? '';
    // @ts-ignore Deno env
    const cfApiToken = Deno.env.get('CF_API_TOKEN') ?? '';

    if (!supabaseUrl || !serviceRoleKey) {
      return jsonResponse(
        { ok: false, code: 'SERVER_CONFIG_ERROR', error: 'إعدادات السيرفر غير مكتملة.' },
        500
      );
    }

    const sb = createClient(supabaseUrl, serviceRoleKey);
    const body = (await req.json()) as AiRequestBody;
    const rawMsg = (body.message || '').trim();
    const mode: 'buyer' | 'seller' = body.mode === 'seller' ? 'seller' : 'buyer';
    const lang: 'ar' | 'en' = body.language === 'en' ? 'en' : 'ar';

    if (!rawMsg || rawMsg.length < 2) {
      return jsonResponse(
        {
          ok: false,
          code: 'EMPTY_MESSAGE',
          error: lang === 'en' ? 'Please enter a message.' : 'يرجى كتابة سؤالك أو طلبك أولاً.',
        },
        400
      );
    }

    if (rawMsg.length > 900) {
      return jsonResponse(
        {
          ok: false,
          code: 'MESSAGE_TOO_LONG',
          error:
            lang === 'en'
              ? 'Message is too long (max 900 chars).'
              : 'الرسالة طويلة جداً (الحد الأقصى 900 حرف).',
        },
        400
      );
    }

    // 1. Load live Admin AI Settings
    const { data: settingRow } = await sb
      .from('platform_settings')
      .select('value')
      .eq('key', 'soqotra_ai_settings')
      .maybeSingle();

    const settings: AiSettings = {
      ...DEFAULT_SETTINGS,
      ...((settingRow?.value as Partial<AiSettings>) || {}),
    };

    // Resolve optional authenticated user (read-only verification)
    let userId: string | null = null;
    const authHeader = req.headers.get('Authorization') || '';
    if (authHeader.toLowerCase().startsWith('bearer ')) {
      const token = authHeader.slice(7).trim();
      if (token) {
        const { data: uData } = await sb.auth.getUser(token);
        if (uData?.user?.id) userId = uData.user.id;
      }
    }

    const ip =
      req.headers.get('cf-connecting-ip') ||
      req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ||
      'unknown';
    const sessionKey = userId
      ? `u:${userId}`
      : `g:${(body.sessionKey || ip).slice(0, 48)}`;

    if (!settings.enabled) {
      await sb.from('ai_usage_logs').insert({
        user_id: userId,
        session_key: sessionKey,
        mode,
        provider: settings.provider,
        model_name: settings.model,
        user_message: rawMsg,
        status: 'disabled',
        error_message: 'Assistant disabled by admin',
        latency_ms: Date.now() - startedAt,
      });
      return jsonResponse({
        ok: false,
        code: 'DISABLED',
        error:
          lang === 'en'
            ? 'SOQOTRA AI is currently paused by platform administration.'
            : 'مساعد SOQOTRA AI متوقف مؤقتاً من قبل إدارة المنصة.',
      });
    }

    if (!userId && !settings.allow_guests) {
      return jsonResponse({
        ok: false,
        code: 'LOGIN_REQUIRED',
        error:
          lang === 'en'
            ? 'Please sign in to chat with SOQOTRA AI.'
            : 'يرجى تسجيل الدخول أولاً للتحدث مع مساعد سوق سقطرى الذكي.',
      });
    }

    // 2. Enforce Strict Rate Limiting & Daily Quotas (Protect Free Tier!)
    const now = Date.now();
    const oneMinAgo = new Date(now - 60_000).toISOString();
    const dayStart = new Date();
    dayStart.setUTCHours(0, 0, 0, 0);
    const dayStartIso = dayStart.toISOString();

    const [minRes, userDayRes, globalDayRes] = await Promise.all([
      sb
        .from('ai_usage_logs')
        .select('id', { count: 'exact', head: true })
        .eq('session_key', sessionKey)
        .gte('created_at', oneMinAgo),
      sb
        .from('ai_usage_logs')
        .select('id', { count: 'exact', head: true })
        .eq('session_key', sessionKey)
        .eq('status', 'success')
        .gte('created_at', dayStartIso),
      sb
        .from('ai_usage_logs')
        .select('id', { count: 'exact', head: true })
        .eq('status', 'success')
        .gte('created_at', dayStartIso),
    ]);

    const perMinCount = minRes.count ?? 0;
    const userDayCount = userDayRes.count ?? 0;
    const globalDayCount = globalDayRes.count ?? 0;

    if (perMinCount >= settings.max_requests_per_minute) {
      await sb.from('ai_usage_logs').insert({
        user_id: userId,
        session_key: sessionKey,
        mode,
        provider: settings.provider,
        user_message: rawMsg,
        status: 'rate_limited',
        error_message: 'Per-minute rate limit reached',
        latency_ms: Date.now() - startedAt,
      });
      return jsonResponse(
        {
          ok: false,
          code: 'RATE_LIMITED',
          error:
            lang === 'en'
              ? 'Too many messages. Please wait a minute and try again.'
              : 'أرسلت عدة رسائل بسرعة؛ يرجى الانتظار دقيقة واحدة ثم المحاولة مجدداً.',
        },
        429
      );
    }

    if (userDayCount >= settings.max_messages_per_user_daily) {
      await sb.from('ai_usage_logs').insert({
        user_id: userId,
        session_key: sessionKey,
        mode,
        provider: settings.provider,
        user_message: rawMsg,
        status: 'quota_exceeded',
        error_message: 'Per-user daily quota reached',
        latency_ms: Date.now() - startedAt,
      });
      return jsonResponse(
        {
          ok: false,
          code: 'USER_DAILY_LIMIT',
          error:
            lang === 'en'
              ? `You reached today's limit (${settings.max_messages_per_user_daily} messages). Please come back tomorrow!`
              : `وصلت إلى الحد اليومي المسموح (${settings.max_messages_per_user_daily} رسالة في اليوم). نراك غداً بإذن الله!`,
        },
        429
      );
    }

    if (globalDayCount >= settings.max_global_daily_requests) {
      await sb.from('ai_usage_logs').insert({
        user_id: userId,
        session_key: sessionKey,
        mode,
        provider: settings.provider,
        user_message: rawMsg,
        status: 'quota_exceeded',
        error_message: 'Global daily quota reached',
        latency_ms: Date.now() - startedAt,
      });
      return jsonResponse(
        {
          ok: false,
          code: 'GLOBAL_DAILY_LIMIT',
          error:
            lang === 'en'
              ? 'Daily free AI quota has been reached. You can still browse all stores & listings directly!'
              : 'انتهت الحصة اليومية المجانية للذكاء الاصطناعي لهذا اليوم. يمكنك متابعة التصفح والبحث المباشر في المتاجر والإعلانات!',
        },
        429
      );
    }

    // 3. LIVE SUPABASE DATABASE GROUNDING (ONLY public approved catalog!)
    const terms = extractSearchTerms(rawMsg);
    const cards: ResultCard[] = [];

    const orFilterProducts =
      terms.length > 0
        ? terms.map((t) => `title.ilike.%${t}%,description.ilike.%${t}%`).join(',')
        : null;
    const orFilterStores =
      terms.length > 0
        ? terms.map((t) => `name.ilike.%${t}%,description.ilike.%${t}%`).join(',')
        : null;

    let prodQ = sb
      .from('store_products')
      .select(
        'id, title, description, price, currency, quantity, availability_status, store:stores!inner(id, name, slug, status), images:store_images(image_url, is_cover)'
      )
      .eq('status', 'approved')
      .eq('store.status', 'approved')
      .order('is_featured', { ascending: false })
      .order('created_at', { ascending: false })
      .limit(6);
    if (orFilterProducts) prodQ = prodQ.or(orFilterProducts);

    let storeQ = sb
      .from('stores')
      .select('id, name, slug, business_type, description, logo_url, is_verified, region:regions(name_ar)')
      .eq('status', 'approved')
      .order('is_featured', { ascending: false })
      .order('created_at', { ascending: false })
      .limit(4);
    if (orFilterStores) storeQ = storeQ.or(orFilterStores);

    let listQ = sb
      .from('listings')
      .select(
        'id, title, price, currency, section_type, region:regions(name_ar), images:listing_images(image_url, is_primary)'
      )
      .eq('status', 'approved')
      .order('is_featured', { ascending: false })
      .order('created_at', { ascending: false })
      .limit(5);
    if (orFilterProducts) listQ = listQ.or(orFilterProducts);

    const [prodRes, storeRes, listRes, catRes] = await Promise.all([
      prodQ,
      storeQ,
      listQ,
      sb
        .from('categories')
        .select('name_ar, name_en, section_type')
        .eq('is_active', true)
        .is('parent_id', null)
        .limit(20),
    ]);

    const matchedProducts = prodRes.data ?? [];
    const matchedStores = storeRes.data ?? [];
    const matchedListings = listRes.data ?? [];
    const activeCategories = catRes.data ?? [];

    for (const p of matchedProducts) {
      const st = Array.isArray(p.store) ? p.store[0] : p.store;
      const imgs = Array.isArray(p.images) ? p.images : [];
      const cover =
        imgs.find((i: { is_cover?: boolean }) => i.is_cover)?.image_url ||
        imgs[0]?.image_url ||
        null;
      cards.push({
        kind: 'store_product',
        id: p.id,
        title: p.title,
        subtitle: st?.name ? `متجر: ${st.name}` : 'منتج متجر',
        priceText: formatPriceSimple(p.price, p.currency),
        url: st?.slug ? `/store/${st.slug}` : '/stores',
        available: p.quantity > 0 && p.availability_status !== 'out_of_stock',
        imageUrl: cover,
      });
    }

    for (const s of matchedStores) {
      const reg = Array.isArray(s.region) ? s.region[0] : s.region;
      cards.push({
        kind: 'store',
        id: s.id,
        title: s.name,
        subtitle: `${reg?.name_ar || 'سقطرى'}${s.is_verified ? ' • موثق ✓' : ''}`,
        url: `/store/${s.slug}`,
        available: true,
        imageUrl: s.logo_url || null,
      });
    }

    for (const l of matchedListings) {
      const reg = Array.isArray(l.region) ? l.region[0] : l.region;
      const imgs = Array.isArray(l.images) ? l.images : [];
      const primary =
        imgs.find((i: { is_primary?: boolean }) => i.is_primary)?.image_url ||
        imgs[0]?.image_url ||
        null;
      cards.push({
        kind: 'listing',
        id: l.id,
        title: l.title,
        subtitle: reg?.name_ar || 'سقطرى',
        priceText: formatPriceSimple(l.price, l.currency),
        url: `/listings/${l.id}`,
        available: true,
        imageUrl: primary,
      });
    }

    const dbContextBlock = [
      '=== LIVE SOCOTRA MARKET DATABASE RESULTS (ONLY USE THESE FACTS) ===',
      matchedProducts.length > 0
        ? `STORE PRODUCTS:\n${matchedProducts
            .map((p) => {
              const st = Array.isArray(p.store) ? p.store[0] : p.store;
              return `- ${p.title} | Price: ${formatPriceSimple(p.price, p.currency)} | Qty: ${p.quantity} (${p.availability_status}) | Store: ${st?.name || ''} (/store/${st?.slug || ''})`;
            })
            .join('\n')}`
        : 'STORE PRODUCTS: None matched this exact query.',
      matchedStores.length > 0
        ? `STORES:\n${matchedStores
            .map((s) => `- ${s.name} (/store/${s.slug}) | Type: ${s.business_type}`)
            .join('\n')}`
        : 'STORES: None matched.',
      matchedListings.length > 0
        ? `LISTINGS/SERVICES:\n${matchedListings
            .map((l) => `- ${l.title} | Price: ${formatPriceSimple(l.price, l.currency)} | Link: /listings/${l.id}`)
            .join('\n')}`
        : 'LISTINGS/SERVICES: None matched.',
      activeCategories.length > 0
        ? `ACTIVE SECTIONS: ${activeCategories.map((c) => c.name_ar).join('، ')}`
        : '',
      settings.faqs.length > 0
        ? `PLATFORM FAQS:\n${settings.faqs.map((f) => `Q: ${f.q}\nA: ${f.a}`).join('\n')}`
        : '',
    ]
      .filter(Boolean)
      .join('\n\n');

    const modeInstruction =
      mode === 'seller'
        ? `MODE: SELLER ASSISTANT (مساعد البائع). Help the merchant write persuasive product descriptions, suggest catchy titles, recommend suitable categories from ACTIVE SECTIONS, polish store bios, and suggest 3D shelf placement (واجهة المحل، طاولة الوسط، الرف الأيمن، الرف الأيسر). ${
            body.sellerContext?.storeName
              ? `Merchant Store: ${body.sellerContext.storeName}.`
              : ''
          }`
        : `MODE: BUYER ASSISTANT (مساعد المشتري). Understand buyer needs, recommend ONLY matching real items from LIVE SOCOTRA MARKET DATABASE RESULTS with their real prices & stock, compare options if multiple exist, and guide them to click the cards or order safely. NEVER invent products, stores, or prices not listed in the database context!`;

    let replyText = '';
    let providerUsed = 'db_grounded_fallback';

    // 4. Call Cloudflare Workers AI Free Tier if secrets are configured
    if (cfAccountId && cfApiToken) {
      const modelPath = settings.model || '@cf/meta/llama-3.1-8b-instruct';
      const cfEndpoint = `https://api.cloudflare.com/client/v4/accounts/${cfAccountId}/ai/run/${modelPath}`;

      const safeHistory = (body.history || [])
        .slice(-4)
        .map((m) => ({
          role: m.role === 'assistant' ? 'assistant' : 'user',
          content: String(m.content || '').slice(0, 400),
        }));

      const cfRes = await fetch(cfEndpoint, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${cfApiToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          messages: [
            {
              role: 'system',
              content: `${settings.system_instructions}\n\n${modeInstruction}\n\nSTRICT SECURITY RULES:\n1. Never invent prices, stock, stores, or products outside the provided database context.\n2. Never claim to perform admin actions, edit database rows, or reveal private user info.\n3. Keep answers clear, friendly, and concise.\n\n${dbContextBlock}`,
            },
            ...safeHistory,
            { role: 'user', content: rawMsg },
          ],
          max_tokens: 420,
          temperature: 0.35,
        }),
      });

      if (cfRes.status === 429) {
        await sb.from('ai_usage_logs').insert({
          user_id: userId,
          session_key: sessionKey,
          mode,
          provider: 'cloudflare_workers_ai',
          model_name: modelPath,
          user_message: rawMsg,
          matched_items_count: cards.length,
          status: 'quota_exceeded',
          error_message: 'Cloudflare Workers AI HTTP 429 Free Quota Exhausted',
          latency_ms: Date.now() - startedAt,
        });
      } else if (cfRes.ok) {
        const cfJson = await cfRes.json();
        const text =
          cfJson?.result?.response ||
          cfJson?.result?.choices?.[0]?.message?.content ||
          '';
        if (typeof text === 'string' && text.trim()) {
          replyText = text.trim();
          providerUsed = 'cloudflare_workers_ai';
        }
      } else {
        const errBody = await cfRes.text();
        await sb.from('ai_usage_logs').insert({
          user_id: userId,
          session_key: sessionKey,
          mode,
          provider: 'cloudflare_workers_ai',
          model_name: modelPath,
          user_message: rawMsg,
          matched_items_count: cards.length,
          status: 'error',
          error_message: `CF HTTP ${cfRes.status}: ${errBody.slice(0, 220)}`,
          latency_ms: Date.now() - startedAt,
        });
      }
    }

    // 5. Honest Real-Database Grounded Fallback if CF secrets aren't set yet or hit free quota
    if (!replyText) {
      if (mode === 'seller') {
        const itemLabel = body.sellerContext?.productTitle || rawMsg;
        replyText =
          lang === 'en'
            ? `Here is a ready-to-use listing draft for "${itemLabel}":\n\n• Title: ${itemLabel} – Premium Quality in Socotra\n• Description: Available now at Socotra Market with fast delivery across Hadibo and Socotra Island. Contact us directly inside our 3D store for details.\n• Recommended 3D Shelf: Center Island VIP or Eye-Level Right Shelf.`
            : `إليك صياغة جاهزة واحترافية لمنتجك «${itemLabel}»:\n\n• العنوان المقترح: ${itemLabel} – جودة عالية متوفرة الآن في سقطرى\n• الوصف الإعلاني: منتج أصلي ومميز متوفر حالياً في سوق سقطرى مع إمكانية المعاينة والتوصيل السريع في حديبو وجميع مناطق الجزيرة. تواصل معنا مباشرة داخل المتجر للطلب والاستفسار.\n• الرف الـ 3D المقترح: طاولة العرض الوسطى VIP أو الرف الأيمن السفلي بمستوى نظر الزبون.`;
      } else if (cards.length > 0) {
        replyText =
          lang === 'en'
            ? `I found ${cards.length} real verified results in Socotra Market matching your request. Tap any card below to open it directly:`
            : `وجدت لك ${cards.length} نتائج حقيقية ومعتمدة في قاعدة بيانات سوق سقطرى مطابقة لطلبك. اضغط على أي بطاقة بالأسفل لفتحها مباشرة:`;
      } else {
        replyText =
          lang === 'en'
            ? 'No exact approved products or listings matched that search right now. Try shorter keywords (like honey, land, phone, clothing) or browse all 20 sections!'
            : 'لم أجد منتجات أو إعلانات معتمدة مطابقة تماماً لهذه الكلمة حالياً في قاعدة البيانات. جرّب كلمة أقصر (مثل: عسل، أرض، ملابس، شقة، جوال) أو تصفّح جميع الأقسام والمتاجر!';
      }
    }

    // Log successful grounded interaction
    await sb.from('ai_usage_logs').insert({
      user_id: userId,
      session_key: sessionKey,
      mode,
      provider: providerUsed,
      model_name: providerUsed === 'cloudflare_workers_ai' ? settings.model : 'db_search',
      user_message: rawMsg,
      assistant_reply: replyText.slice(0, 1200),
      matched_items_count: cards.length,
      status: 'success',
      latency_ms: Date.now() - startedAt,
    });

    return jsonResponse({
      ok: true,
      reply: replyText,
      cards: cards.slice(0, 6),
      mode,
      providerUsed,
      remainingToday: Math.max(0, settings.max_messages_per_user_daily - (userDayCount + 1)),
    });
  } catch (err) {
    return jsonResponse(
      {
        ok: false,
        code: 'INTERNAL_ERROR',
        error:
          err instanceof Error
            ? err.message
            : 'حدث خطأ غير متوقع في مساعد سوق سقطرى الذكي.',
      },
      500
    );
  }
});
