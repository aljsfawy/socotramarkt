import { isSupabaseConfigured, supabase } from '../lib/supabase';

export const TROY_OUNCE_GRAMS = 31.1034768;

export interface YemenCityRateRow {
  code: 'USD' | 'SAR' | 'AED' | 'OMR' | 'EUR' | 'GBP';
  nameAr: string;
  nameEn: string;
  flag: string;
  buy: number;
  sell: number;
}

export interface YemenMarketRates {
  aden_socotra: {
    usd_buy: number;
    usd_sell: number;
    sar_buy: number;
    sar_sell: number;
    aed_buy: number;
    aed_sell: number;
    omr_buy: number;
    omr_sell: number;
  };
  sanaa: {
    usd_buy: number;
    usd_sell: number;
    sar_buy: number;
    sar_sell: number;
    aed_buy: number;
    aed_sell: number;
    omr_buy: number;
    omr_sell: number;
  };
  updated_at?: string;
  source_name?: string;
  source_url?: string;
  article_title?: string;
  note?: string;
}

export const DEFAULT_YEMEN_MARKET_RATES: YemenMarketRates = {
  aden_socotra: {
    usd_buy: 1555,
    usd_sell: 1575,
    sar_buy: 410,
    sar_sell: 414,
    aed_buy: 423.4,
    aed_sell: 428.9,
    omr_buy: 4044,
    omr_sell: 4096,
  },
  sanaa: {
    usd_buy: 530,
    usd_sell: 533,
    sar_buy: 139.5,
    sar_sell: 140.2,
    aed_buy: 144.3,
    aed_sell: 145.1,
    omr_buy: 1378,
    omr_sell: 1386,
  },
  source_name: 'الأمناء نت (al-omana.net)',
  source_url: 'https://al-omana.net/news274257.html',
  article_title: 'أسعار صرف العملات الأجنبية أمام الريال اليمني – عدن وحضرموت وسقطرى وصنعاء',
  note: 'مصدر أسعار الصرف في اليمن: موقع الأمناء نت (al-omana.net).',
};

export interface LiveMetalsAndFxSnapshot {
  goldUsdPerOz: number;
  silverUsdPerOz: number;
  goldUpdatedAt: string;
  silverUpdatedAt: string;
  metalsSource: string;
  fxRatesPerUsd: {
    USD: number;
    SAR: number;
    AED: number;
    OMR: number;
    EUR: number;
    GBP: number;
    KWD: number;
    EGP: number;
    YER_OFFICIAL: number;
  };
  fxUpdatedAt: string;
  fxSource: string;
  yemenMarket: YemenMarketRates;
  fetchedAt: string;
}

async function fetchJsonWithTimeout<T>(url: string, timeoutMs = 8000): Promise<T> {
  const controller = new AbortController();
  const id = window.setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, { signal: controller.signal });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return (await res.json()) as T;
  } finally {
    window.clearTimeout(id);
  }
}

async function fetchLiveGoldAndSilver(): Promise<{
  goldUsdPerOz: number;
  silverUsdPerOz: number;
  goldUpdatedAt: string;
  silverUpdatedAt: string;
  source: string;
}> {
  // Primary: real-time spot prices from gold-api.com (CORS *)
  try {
    const [gold, silver] = await Promise.all([
      fetchJsonWithTimeout<{ price: number; updatedAt?: string }>(
        'https://api.gold-api.com/price/XAU',
        7500
      ),
      fetchJsonWithTimeout<{ price: number; updatedAt?: string }>(
        'https://api.gold-api.com/price/XAG',
        7500
      ),
    ]);
    if (Number(gold.price) > 500 && Number(silver.price) > 5) {
      return {
        goldUsdPerOz: Number(gold.price),
        silverUsdPerOz: Number(silver.price),
        goldUpdatedAt: gold.updatedAt || new Date().toISOString(),
        silverUpdatedAt: silver.updatedAt || new Date().toISOString(),
        source: 'البورصة العالمية الحية (Gold-API Spot)',
      };
    }
  } catch {
    // fallback to jsDelivr currency-api
  }

  // Backup: jsDelivr live global currency/metals CDN (CORS *)
  const [xau, xag] = await Promise.all([
    fetchJsonWithTimeout<{ date?: string; xau?: { usd?: number } }>(
      'https://cdn.jsdelivr.net/npm/@fawazahmed0/currency-api@latest/v1/currencies/xau.json',
      8000
    ),
    fetchJsonWithTimeout<{ date?: string; xag?: { usd?: number } }>(
      'https://cdn.jsdelivr.net/npm/@fawazahmed0/currency-api@latest/v1/currencies/xag.json',
      8000
    ),
  ]);

  const gPrice = Number(xau.xau?.usd);
  const sPrice = Number(xag.xag?.usd);
  if (!(gPrice > 500) || !(sPrice > 5)) {
    throw new Error('تعذر جلب أسعار الذهب والفضة العالمية حالياً');
  }

  return {
    goldUsdPerOz: gPrice,
    silverUsdPerOz: sPrice,
    goldUpdatedAt: xau.date || new Date().toISOString(),
    silverUpdatedAt: xag.date || new Date().toISOString(),
    source: 'الأسواق العالمية (Global Metals CDN)',
  };
}

async function fetchLiveGlobalFx(): Promise<{
  rates: LiveMetalsAndFxSnapshot['fxRatesPerUsd'];
  updatedAt: string;
  source: string;
}> {
  // Primary: open.er-api.com (CORS *)
  try {
    const data = await fetchJsonWithTimeout<{
      time_last_update_utc?: string;
      rates?: Record<string, number>;
    }>('https://open.er-api.com/v6/latest/USD', 7500);

    if (data.rates && Number(data.rates.SAR) > 0) {
      return {
        rates: {
          USD: 1,
          SAR: Number(data.rates.SAR) || 3.75,
          AED: Number(data.rates.AED) || 3.6725,
          OMR: Number(data.rates.OMR) || 0.385,
          EUR: Number(data.rates.EUR) || 0.92,
          GBP: Number(data.rates.GBP) || 0.79,
          KWD: Number(data.rates.KWD) || 0.307,
          EGP: Number(data.rates.EGP) || 49.5,
          YER_OFFICIAL: Number(data.rates.YER) || 250,
        },
        updatedAt: data.time_last_update_utc || new Date().toISOString(),
        source: 'أسعار الصرف العالمية (Open Exchange Rates)',
      };
    }
  } catch {
    // fallback to jsDelivr
  }

  // Backup: jsDelivr USD rates
  const backup = await fetchJsonWithTimeout<{
    date?: string;
    usd?: Record<string, number>;
  }>(
    'https://cdn.jsdelivr.net/npm/@fawazahmed0/currency-api@latest/v1/currencies/usd.json',
    8000
  );

  const r = backup.usd || {};
  return {
    rates: {
      USD: 1,
      SAR: Number(r.sar) || 3.75,
      AED: Number(r.aed) || 3.6725,
      OMR: Number(r.omr) || 0.385,
      EUR: Number(r.eur) || 0.92,
      GBP: Number(r.gbp) || 0.79,
      KWD: Number(r.kwd) || 0.307,
      EGP: Number(r.egp) || 49.5,
      YER_OFFICIAL: Number(r.yer) || 250,
    },
    updatedAt: backup.date || new Date().toISOString(),
    source: 'الأسواق العالمية (Currency API)',
  };
}

export async function fetchYemenMarketRatesFromDb(): Promise<YemenMarketRates> {
  if (!isSupabaseConfigured) return DEFAULT_YEMEN_MARKET_RATES;
  try {
    const { data } = await supabase
      .from('platform_settings')
      .select('key, value, updated_at')
      .in('key', ['yemen_market_rates', 'exchange_rates']);

    const yemenRow = data?.find((r) => r.key === 'yemen_market_rates');
    if (yemenRow?.value && typeof yemenRow.value === 'object') {
      const v = yemenRow.value as Partial<YemenMarketRates>;
      return {
        aden_socotra: {
          ...DEFAULT_YEMEN_MARKET_RATES.aden_socotra,
          ...(v.aden_socotra || {}),
        },
        sanaa: {
          ...DEFAULT_YEMEN_MARKET_RATES.sanaa,
          ...(v.sanaa || {}),
        },
        updated_at: v.updated_at || yemenRow.updated_at,
        note: v.note || DEFAULT_YEMEN_MARKET_RATES.note,
      };
    }

    // Fallback: sync Aden/Socotra rates from admin's exchange_rates if configured
    const exRow = data?.find((r) => r.key === 'exchange_rates');
    if (exRow?.value && typeof exRow.value === 'object') {
      const ex = exRow.value as { USD?: number; SAR?: number; AED?: number };
      const usd = Number(ex.USD) || DEFAULT_YEMEN_MARKET_RATES.aden_socotra.usd_sell;
      const sar = Number(ex.SAR) || DEFAULT_YEMEN_MARKET_RATES.aden_socotra.sar_sell;
      const aed = Number(ex.AED) || DEFAULT_YEMEN_MARKET_RATES.aden_socotra.aed_sell;
      return {
        ...DEFAULT_YEMEN_MARKET_RATES,
        aden_socotra: {
          ...DEFAULT_YEMEN_MARKET_RATES.aden_socotra,
          usd_buy: Math.max(1, usd - 15),
          usd_sell: usd,
          sar_buy: Math.max(1, sar - 4),
          sar_sell: sar,
          aed_buy: Math.max(1, aed - 4),
          aed_sell: aed,
        },
        updated_at: exRow.updated_at,
      };
    }
  } catch {
    // keep defaults
  }
  return DEFAULT_YEMEN_MARKET_RATES;
}

export async function saveYemenMarketRatesAdmin(
  rates: YemenMarketRates,
  adminId: string
): Promise<void> {
  const nowIso = new Date().toISOString();
  const payload: YemenMarketRates = { ...rates, updated_at: nowIso };
  const [res1, res2] = await Promise.all([
    supabase.from('platform_settings').upsert(
      {
        key: 'yemen_market_rates',
        value: payload,
        description: 'أسعار الصرف المحلية في اليمن (سقطرى وعدن وصنعاء – شراء وبيع)',
        updated_by: adminId,
        updated_at: nowIso,
      },
      { onConflict: 'key' }
    ),
    // Also keep exchange_rates in sync with Aden/Socotra sell rates automatically!
    supabase.from('platform_settings').upsert(
      {
        key: 'exchange_rates',
        value: {
          YER: 1,
          USD: rates.aden_socotra.usd_sell,
          SAR: rates.aden_socotra.sar_sell,
          AED: rates.aden_socotra.aed_sell,
        },
        description: 'أسعار الصرف للتحويل التلقائي في سوق سقطرى',
        updated_by: adminId,
        updated_at: nowIso,
      },
      { onConflict: 'key' }
    ),
  ]);
  if (res1.error) throw res1.error;
  if (res2.error) throw res2.error;
}

function stripHtmlSimple(html: string): string {
  return html
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/&nbsp;/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function parseAlOmanaCityPair(
  plain: string,
  cityRegex: RegExp
): { usd_buy: number; usd_sell: number; sar_buy: number; sar_sell: number } | null {
  const m = plain.match(cityRegex);
  if (!m || m.index === undefined) return null;
  const slice = plain.slice(m.index, m.index + 520);
  const usdMatch = slice.match(
    /الدولار[\s\S]{0,60}?شراء\s*[:：\-]?\s*([\d.]+)[\s\S]{0,50}?بيع\s*[:：\-]?\s*([\d.]+)/
  );
  const sarMatch = slice.match(
    /السعودي[\s\S]{0,60}?شراء\s*[:：\-]?\s*([\d.]+)[\s\S]{0,50}?بيع\s*[:：\-]?\s*([\d.]+)/
  );
  if (!usdMatch || !sarMatch) return null;
  const usd_buy = Number(usdMatch[1]);
  const usd_sell = Number(usdMatch[2]);
  const sar_buy = Number(sarMatch[1]);
  const sar_sell = Number(sarMatch[2]);
  if (!(usd_buy > 100 && usd_sell > 100 && sar_buy > 50 && sar_sell > 50)) return null;
  return { usd_buy, usd_sell, sar_buy, sar_sell };
}

function withDerivedGulfCurrencies(base: {
  usd_buy: number;
  usd_sell: number;
  sar_buy: number;
  sar_sell: number;
}) {
  return {
    ...base,
    aed_buy: Number((base.usd_buy / 3.6725).toFixed(1)),
    aed_sell: Number((base.usd_sell / 3.6725).toFixed(1)),
    omr_buy: Math.round(base.usd_buy / 0.3845),
    omr_sell: Math.round(base.usd_sell / 0.3845),
  };
}

/**
 * Fetch live Yemen exchange rates directly from al-omana.net
 * 1) Production / Mobile App: via Supabase Edge Function `sync-yemen-rates`
 * 2) Local Vite dev server: via `/api/al-omana` proxy directly to https://al-omana.net
 */
export async function syncYemenRatesFromAlOmana(
  customUrl?: string
): Promise<YemenMarketRates | null> {
  // 1) Try Supabase Edge Function first (works everywhere: Cloudflare Pages + Android + iOS)
  if (isSupabaseConfigured) {
    try {
      const { data, error } = await supabase.functions.invoke('sync-yemen-rates', {
        method: 'POST',
        body: customUrl ? { url: customUrl } : {},
      });
      if (!error && data?.ok && data?.rates?.aden_socotra) {
        return data.rates as YemenMarketRates;
      }
    } catch {
      // Edge function may not be deployed yet — fall through to local proxy
    }
  }

  // 2) Try local Vite dev proxy (/api/al-omana -> https://al-omana.net)
  try {
    let articlePath = '/news274257.html';
    let articleTitle = DEFAULT_YEMEN_MARKET_RATES.article_title || 'أسعار الصرف – الأمناء نت';

    if (customUrl && customUrl.trim()) {
      try {
        const parsed = new URL(customUrl.trim());
        if (
          parsed.protocol === 'https:' &&
          (parsed.hostname === 'al-omana.net' ||
            parsed.hostname === 'www.al-omana.net') &&
          /^\/news\d+\.html$/.test(parsed.pathname)
        ) {
          articlePath = parsed.pathname;
        }
      } catch {
        // ignore invalid URL
      }
    } else {
      const homeRes = await fetch('/api/al-omana/');
      if (homeRes.ok) {
        const homeHtml = await homeRes.text();
        const linkRegex = /href=['"]([^'"]*news\d+\.html)['"][^>]*>([\s\S]{1,260}?)<\/a>/gi;
        let match: RegExpExecArray | null;
        while ((match = linkRegex.exec(homeHtml)) !== null) {
          const title = stripHtmlSimple(match[2]);
          if (/(أسعار صرف|اسعار صرف|سعر الصرف|صرف العملات)/.test(title)) {
            articlePath = `/${match[1].replace(/^https?:\/\/[^/]+\//, '').replace(/^\//, '')}`;
            articleTitle = title;
            break;
          }
        }
      }
    }

    const artRes = await fetch(`/api/al-omana${articlePath}`);
    if (artRes.ok) {
      const artHtml = await artRes.text();
      const plain = stripHtmlSimple(artHtml);
      const adenRaw =
        parseAlOmanaCityPair(plain, /أسعار الصرف في العاصمة عدن|أسعار الصرف في عدن|العاصمة عدن/) ||
        parseAlOmanaCityPair(plain, /أسعار الصرف في حضرموت/);
      const sanaaRaw = parseAlOmanaCityPair(plain, /أسعار الصرف في صنعاء|في صنعاء/);
      if (adenRaw) {
        return {
          aden_socotra: withDerivedGulfCurrencies(adenRaw),
          sanaa: withDerivedGulfCurrencies(
            sanaaRaw || {
              usd_buy: 530,
              usd_sell: 533,
              sar_buy: 139.5,
              sar_sell: 140.2,
            }
          ),
          source_name: 'الأمناء نت (al-omana.net)',
          source_url: `https://al-omana.net${articlePath}`,
          article_title: articleTitle,
          updated_at: new Date().toISOString(),
          note: `جلب حي من الأمناء نت: ${articleTitle}`,
        };
      }
    }
  } catch {
    // ignore in production without dev proxy
  }

  return null;
}

const SNAPSHOT_CACHE_KEY = 'socotra_market_live_rates_cache_v2';

export async function fetchLiveMarketsSnapshot(): Promise<LiveMetalsAndFxSnapshot> {
  // Prefer live al-omana.net sync, falling back smoothly to DB settings / verified defaults
  const liveAlOmana = await syncYemenRatesFromAlOmana().catch(() => null);
  const yemenMarket = liveAlOmana || (await fetchYemenMarketRatesFromDb());

  try {
    const [metals, fx] = await Promise.all([
      fetchLiveGoldAndSilver(),
      fetchLiveGlobalFx(),
    ]);

    const snapshot: LiveMetalsAndFxSnapshot = {
      goldUsdPerOz: metals.goldUsdPerOz,
      silverUsdPerOz: metals.silverUsdPerOz,
      goldUpdatedAt: metals.goldUpdatedAt,
      silverUpdatedAt: metals.silverUpdatedAt,
      metalsSource: metals.source,
      fxRatesPerUsd: fx.rates,
      fxUpdatedAt: fx.updatedAt,
      fxSource: fx.source,
      yemenMarket,
      fetchedAt: new Date().toISOString(),
    };

    try {
      window.localStorage.setItem(SNAPSHOT_CACHE_KEY, JSON.stringify(snapshot));
    } catch {
      // ignore storage quota
    }
    return snapshot;
  } catch (err) {
    // Graceful offline cache fallback if network drops temporarily in Socotra
    try {
      const cached = window.localStorage.getItem(SNAPSHOT_CACHE_KEY);
      if (cached) {
        const parsed = JSON.parse(cached) as LiveMetalsAndFxSnapshot;
        return {
          ...parsed,
          yemenMarket,
          metalsSource: `${parsed.metalsSource} (آخر نسخة محفوظة)`,
        };
      }
    } catch {
      // ignore parse errors
    }
    throw err;
  }
}
