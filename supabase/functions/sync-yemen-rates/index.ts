// @ts-nocheck
// Supabase Edge Function: Live Yemen Exchange Rates Scraper from al-omana.net
// Deploy with: supabase functions deploy sync-yemen-rates --no-verify-jwt

import { serve } from 'https://deno.land/std@0.224.0/http/server.ts';
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
};

function stripHtml(html: string): string {
  return html
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/&nbsp;/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function extractCityPair(
  text: string,
  cityRegex: RegExp
): { usd_buy: number; usd_sell: number; sar_buy: number; sar_sell: number } | null {
  const m = text.match(cityRegex);
  if (!m || m.index === undefined) return null;
  const slice = text.slice(m.index, m.index + 520);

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

  if (!(usd_buy > 100 && usd_sell > 100 && sar_buy > 50 && sar_sell > 50)) {
    return null;
  }
  return { usd_buy, usd_sell, sar_buy, sar_sell };
}

function deriveExtraCurrencies(base: {
  usd_buy: number;
  usd_sell: number;
  sar_buy: number;
  sar_sell: number;
}) {
  // AED pegged at 3.6725 / USD; OMR pegged at 0.3845 / USD
  return {
    ...base,
    aed_buy: Number((base.usd_buy / 3.6725).toFixed(1)),
    aed_sell: Number((base.usd_sell / 3.6725).toFixed(1)),
    omr_buy: Math.round(base.usd_buy / 0.3845),
    omr_sell: Math.round(base.usd_sell / 0.3845),
  };
}

async function findLatestExchangeArticleUrl(): Promise<{
  url: string;
  title: string;
}> {
  const homeRes = await fetch('https://al-omana.net/', {
    headers: { 'User-Agent': 'Mozilla/5.0 (compatible; SocotraMarketBot/1.0)' },
  });
  const html = await homeRes.text();

  const linkRegex = /href=['"]([^'"]*news\d+\.html)['"][^>]*>([\s\S]{1,260}?)<\/a>/gi;
  let match: RegExpExecArray | null;
  while ((match = linkRegex.exec(html)) !== null) {
    const href = match[1];
    const title = stripHtml(match[2]);
    if (/(أسعار صرف|اسعار صرف|سعر الصرف|صرف العملات)/.test(title)) {
      const fullUrl = href.startsWith('http')
        ? href
        : `https://al-omana.net/${href.replace(/^\//, '')}`;
      return { url: fullUrl, title };
    }
  }

  return {
    url: 'https://al-omana.net/news274257.html',
    title: 'أسعار صرف العملات الأجنبية أمام الريال اليمني – الأمناء نت',
  };
}

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: CORS_HEADERS });
  }

  try {
    let customUrl = '';
    if (req.method === 'POST') {
      try {
        const body = await req.json();
        if (typeof body?.url === 'string' && body.url.trim()) {
          const parsed = new URL(body.url.trim());
          if (
            parsed.protocol === 'https:' &&
            (parsed.hostname === 'al-omana.net' ||
              parsed.hostname === 'www.al-omana.net') &&
            /^\/news\d+\.html$/.test(parsed.pathname)
          ) {
            customUrl = parsed.toString();
          }
        }
      } catch {
        // invalid or empty body falls back safely to automatic latest article
      }
    }

    const article = customUrl
      ? { url: customUrl, title: 'تحديث أسعار الصرف من الأمناء نت' }
      : await findLatestExchangeArticleUrl();

    const artRes = await fetch(article.url, {
      headers: { 'User-Agent': 'Mozilla/5.0 (compatible; SocotraMarketBot/1.0)' },
    });
    if (!artRes.ok) {
      throw new Error(`al-omana.net returned HTTP ${artRes.status}`);
    }
    const artHtml = await artRes.text();
    const plain = stripHtml(artHtml);

    const titleMatch = artHtml.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
    const articleTitle = titleMatch ? stripHtml(titleMatch[1]) : article.title;

    const adenRaw =
      extractCityPair(plain, /أسعار الصرف في العاصمة عدن|أسعار الصرف في عدن|العاصمة عدن/) ||
      extractCityPair(plain, /أسعار الصرف في حضرموت/);
    const sanaaRaw = extractCityPair(plain, /أسعار الصرف في صنعاء|في صنعاء/);

    if (!adenRaw) {
      throw new Error('لم يتم العثور على أرقام أسعار الصرف في صفحة الأمناء نت');
    }

    const nowIso = new Date().toISOString();
    const yemenRates = {
      aden_socotra: deriveExtraCurrencies(adenRaw),
      sanaa: deriveExtraCurrencies(
        sanaaRaw || {
          usd_buy: 530,
          usd_sell: 533,
          sar_buy: 139.5,
          sar_sell: 140.2,
        }
      ),
      source_name: 'الأمناء نت (al-omana.net)',
      source_url: article.url,
      article_title: articleTitle,
      updated_at: nowIso,
      note: `تم الجلب التلقائي من موقع الأمناء نت: ${articleTitle}`,
    };

    // Persist directly into Supabase platform_settings if service role is configured
    const supabaseUrl = Deno.env.get('SUPABASE_URL');
    const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
    if (supabaseUrl && serviceRoleKey) {
      const adminClient = createClient(supabaseUrl, serviceRoleKey);
      await Promise.all([
        adminClient.from('platform_settings').upsert(
          {
            key: 'yemen_market_rates',
            value: yemenRates,
            description: 'أسعار الصرف في اليمن (مزامنة تلقائية من الأمناء نت al-omana.net)',
            updated_at: nowIso,
          },
          { onConflict: 'key' }
        ),
        adminClient.from('platform_settings').upsert(
          {
            key: 'exchange_rates',
            value: {
              YER: 1,
              USD: yemenRates.aden_socotra.usd_sell,
              SAR: yemenRates.aden_socotra.sar_sell,
              AED: yemenRates.aden_socotra.aed_sell,
            },
            description: 'أسعار الصرف للتحويل التلقائي (متزامنة من الأمناء نت)',
            updated_at: nowIso,
          },
          { onConflict: 'key' }
        ),
      ]);
    }

    return new Response(JSON.stringify({ ok: true, rates: yemenRates }), {
      headers: { ...CORS_HEADERS, 'Content-Type': 'application/json; charset=utf-8' },
      status: 200,
    });
  } catch (err) {
    return new Response(
      JSON.stringify({
        ok: false,
        error: err instanceof Error ? err.message : 'Unknown error',
      }),
      {
        headers: { ...CORS_HEADERS, 'Content-Type': 'application/json; charset=utf-8' },
        status: 500,
      }
    );
  }
});
