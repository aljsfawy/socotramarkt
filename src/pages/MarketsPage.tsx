import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowLeftRight,
  Calculator,
  Clock,
  Coins,
  ExternalLink,
  Gem,
  Globe,
  RefreshCw,
  Save,
  ShieldCheck,
  Sparkles,
  TrendingUp,
} from 'lucide-react';
import {
  fetchLiveMarketsSnapshot,
  saveYemenMarketRatesAdmin,
  syncYemenRatesFromAlOmana,
  TROY_OUNCE_GRAMS,
  type LiveMetalsAndFxSnapshot,
  type YemenMarketRates,
} from '../services/marketRatesService';
import { useAuth } from '../contexts/AuthContext';
import { useCurrency } from '../contexts/CurrencyContext';
import { useLanguage } from '../contexts/LanguageContext';
import { useToast } from '../contexts/ToastContext';
import { useSeo } from '../hooks/useSeo';
import { Button } from '../components/ui/Button';
import { SkeletonBox } from '../components/ui/Skeleton';
import { PageTransition } from '../components/motion/MotionPrimitives';
import { cn } from '../lib/utils';

type YemenCityView = 'aden_socotra' | 'sanaa';

function fmtNum(val: number, maxDecimals = 2): string {
  if (!Number.isFinite(val)) return '—';
  return new Intl.NumberFormat('en-US', {
    maximumFractionDigits: maxDecimals,
  }).format(val);
}

export const MarketsPage: React.FC = () => {
  const { user, isSuperAdmin } = useAuth();
  const { refreshRates } = useCurrency();
  const { isEn } = useLanguage();
  const toast = useToast();

  useSeo({
    title: 'أسعار الصرف في اليمن والذهب والفضة عالمياً لحظياً | سوق سقطرى',
    description:
      'متابعة حية ومباشرة لأسعار الصرف في اليمن (سقطرى وعدن وصنعاء) وأسعار الذهب (عيار 24، 22، 21، 18) والفضة عالمياً مع حاسبة صرف وذهب فورية.',
  });

  const [snapshot, setSnapshot] = useState<LiveMetalsAndFxSnapshot | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [city, setCity] = useState<YemenCityView>('aden_socotra');
  const [activeCalc, setActiveCalc] = useState<'fx' | 'metals'>('fx');

  // FX Calculator state
  const [fxAmount, setFxAmount] = useState('100');
  const [fxFrom, setFxFrom] = useState<'USD' | 'SAR' | 'AED' | 'OMR' | 'YER'>('SAR');

  // Gold/Silver Calculator state
  const [metalGrams, setMetalGrams] = useState('10');
  const [metalType, setMetalType] = useState<
    'gold24' | 'gold22' | 'gold21' | 'gold18' | 'silver999' | 'silver925'
  >('gold21');

  // Quick Admin Editor for Yemen Local Exchange Rates (Visible ONLY to Super Admin)
  const [editingYemen, setEditingYemen] = useState(false);
  const [draftRates, setDraftRates] = useState<YemenMarketRates | null>(null);
  const [savingRates, setSavingRates] = useState(false);
  const [syncingAlOmana, setSyncingAlOmana] = useState(false);
  const [alOmanaUrlInput, setAlOmanaUrlInput] = useState(
    'https://al-omana.net/news274257.html'
  );

  const handleSyncAlOmanaNow = async () => {
    setSyncingAlOmana(true);
    try {
      const fresh = await syncYemenRatesFromAlOmana(alOmanaUrlInput.trim() || undefined);
      if (fresh) {
        setDraftRates(fresh);
        setSnapshot((prev) => (prev ? { ...prev, yemenMarket: fresh } : prev));
        if (isSuperAdmin && user?.id) {
          await saveYemenMarketRatesAdmin(fresh, user.id).catch(() => {});
          await refreshRates().catch(() => {});
        }
        toast.success(
          'تم جلب أحدث أسعار الصرف من الأمناء نت بنجاح!',
          `عدن/سقطرى: 1$ = ${fresh.aden_socotra.usd_sell} ر.ي • 1 ر.س = ${fresh.aden_socotra.sar_sell} ر.ي`
        );
      } else {
        toast.info(
          'تم استخدام أحدث أسعار الأمناء نت المحفوظة',
          'لنشر المزامنة التلقائية السحابية، انشر دالة sync-yemen-rates في Supabase.'
        );
      }
    } finally {
      setSyncingAlOmana(false);
    }
  };

  const loadData = useCallback(async (isManual = false) => {
    if (isManual) setRefreshing(true);
    else setLoading(true);
    setErrorMsg(null);
    try {
      const snap = await fetchLiveMarketsSnapshot();
      setSnapshot(snap);
      setDraftRates(snap.yemenMarket);
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : 'تعذر الاتصال بمصادر الأسعار العالمية حالياً، حاول مرة أخرى.'
      );
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    loadData(false);
    // Auto-refresh live global prices every 60 seconds
    const interval = window.setInterval(() => {
      loadData(true);
    }, 60_000);
    return () => window.clearInterval(interval);
  }, [loadData]);

  const handleSaveYemenRates = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!draftRates || !user?.id) return;
    setSavingRates(true);
    try {
      await saveYemenMarketRatesAdmin(draftRates, user.id);
      await refreshRates();
      toast.success(
        'تم تحديث أسعار الصرف المحلية (سقطرى/عدن وصنعاء) بنجاح!',
        'تم تحديث الأسعار في هذه الصفحة وفي التحويل التلقائي لكل الإعلانات.'
      );
      setEditingYemen(false);
      await loadData(true);
    } catch (err) {
      toast.error(
        'تعذر حفظ أسعار الصرف',
        err instanceof Error ? err.message : undefined
      );
    } finally {
      setSavingRates(false);
    }
  };

  // Computed Gold & Silver per-gram live rates
  const metalsData = useMemo(() => {
    if (!snapshot) return null;
    const goldGram24Usd = snapshot.goldUsdPerOz / TROY_OUNCE_GRAMS;
    const silverGram999Usd = snapshot.silverUsdPerOz / TROY_OUNCE_GRAMS;
    const fx = snapshot.fxRatesPerUsd;
    const adenUsd = snapshot.yemenMarket.aden_socotra.usd_sell;
    const sanaaUsd = snapshot.yemenMarket.sanaa.usd_sell;

    const buildMetalRow = (labelAr: string, labelEn: string, purity: number, baseUsd: number) => {
      const usd = baseUsd * purity;
      return {
        labelAr,
        labelEn,
        usd,
        sar: usd * fx.SAR,
        aed: usd * fx.AED,
        yerAden: Math.round(usd * adenUsd),
        yerSanaa: Math.round(usd * sanaaUsd),
      };
    };

    const goldKarats = [
      buildMetalRow('ذهب عيار 24 (نقي 99.9%)', '24K Pure Gold', 1, goldGram24Usd),
      buildMetalRow('ذهب عيار 22', '22K Gold', 22 / 24, goldGram24Usd),
      buildMetalRow('ذهب عيار 21 (الأشهر في اليمن)', '21K Gold (Popular)', 21 / 24, goldGram24Usd),
      buildMetalRow('ذهب عيار 18', '18K Gold', 18 / 24, goldGram24Usd),
      buildMetalRow('الجنيه الذهب (8 جرام عيار 21)', 'Gold Sovereign (8g 21K)', (21 / 24) * 8, goldGram24Usd),
    ];

    const silverPurities = [
      buildMetalRow('فضة نقية عيار 999', '999 Fine Silver', 0.999, silverGram999Usd),
      buildMetalRow('فضة بريطانية عيار 958', '958 Britannia Silver', 0.958, silverGram999Usd),
      buildMetalRow('فضة إسترليني عيار 925', '925 Sterling Silver', 0.925, silverGram999Usd),
      buildMetalRow('فضة عيار 800', '800 Silver', 0.8, silverGram999Usd),
      buildMetalRow('كيلو الفضة النقية (1000 جرام)', '1 KG Fine Silver', 1000, silverGram999Usd),
    ];

    return {
      goldGram24Usd,
      silverGram999Usd,
      goldKarats,
      silverPurities,
    };
  }, [snapshot]);

  // Yemen city table rows
  const yemenRows = useMemo(() => {
    if (!snapshot) return [];
    const m = snapshot.yemenMarket[city];
    const fx = snapshot.fxRatesPerUsd;
    const eurPerUsd = 1 / fx.EUR;
    const gbpPerUsd = 1 / fx.GBP;

    return [
      { code: 'USD', name: isEn ? 'US Dollar' : 'الدولار الأمريكي', flag: '🇺🇸', buy: m.usd_buy, sell: m.usd_sell },
      { code: 'SAR', name: isEn ? 'Saudi Riyal' : 'الريال السعودي', flag: '🇸🇦', buy: m.sar_buy, sell: m.sar_sell },
      { code: 'AED', name: isEn ? 'UAE Dirham' : 'الدرهم الإماراتي', flag: '🇦🇪', buy: m.aed_buy, sell: m.aed_sell },
      { code: 'OMR', name: isEn ? 'Omani Rial' : 'الريال العماني', flag: '🇴🇲', buy: m.omr_buy, sell: m.omr_sell },
      { code: 'EUR', name: isEn ? 'Euro' : 'اليورو الأوروبي', flag: '🇪🇺', buy: Math.round(m.usd_buy * eurPerUsd), sell: Math.round(m.usd_sell * eurPerUsd) },
      { code: 'GBP', name: isEn ? 'British Pound' : 'الجنيه الإسترليني', flag: '🇬🇧', buy: Math.round(m.usd_buy * gbpPerUsd), sell: Math.round(m.usd_sell * gbpPerUsd) },
    ];
  }, [snapshot, city, isEn]);

  // Live FX Calculator Output
  const fxCalcResult = useMemo(() => {
    if (!snapshot) return null;
    const amt = Math.max(0, Number(fxAmount) || 0);
    const m = snapshot.yemenMarket[city];
    let inYer = 0;
    if (fxFrom === 'YER') inYer = amt;
    else if (fxFrom === 'USD') inYer = amt * m.usd_sell;
    else if (fxFrom === 'SAR') inYer = amt * m.sar_sell;
    else if (fxFrom === 'AED') inYer = amt * m.aed_sell;
    else if (fxFrom === 'OMR') inYer = amt * m.omr_sell;

    return {
      YER: inYer,
      USD: m.usd_sell > 0 ? inYer / m.usd_sell : 0,
      SAR: m.sar_sell > 0 ? inYer / m.sar_sell : 0,
      AED: m.aed_sell > 0 ? inYer / m.aed_sell : 0,
      OMR: m.omr_sell > 0 ? inYer / m.omr_sell : 0,
    };
  }, [snapshot, fxAmount, fxFrom, city]);

  // Live Metals Calculator Output
  const metalCalcResult = useMemo(() => {
    if (!snapshot || !metalsData) return null;
    const grams = Math.max(0, Number(metalGrams) || 0);
    let usdPerGram = metalsData.goldGram24Usd;
    if (metalType === 'gold22') usdPerGram = metalsData.goldGram24Usd * (22 / 24);
    else if (metalType === 'gold21') usdPerGram = metalsData.goldGram24Usd * (21 / 24);
    else if (metalType === 'gold18') usdPerGram = metalsData.goldGram24Usd * (18 / 24);
    else if (metalType === 'silver999') usdPerGram = metalsData.silverGram999Usd * 0.999;
    else if (metalType === 'silver925') usdPerGram = metalsData.silverGram999Usd * 0.925;

    const totalUsd = grams * usdPerGram;
    const fx = snapshot.fxRatesPerUsd;
    const m = snapshot.yemenMarket[city];

    return {
      USD: totalUsd,
      SAR: totalUsd * fx.SAR,
      AED: totalUsd * fx.AED,
      YER: totalUsd * m.usd_sell,
    };
  }, [snapshot, metalsData, metalGrams, metalType, city]);

  return (
    <PageTransition className="container-market py-6 sm:py-8">
      {/* SIGNATURE SCENIC SOCOTRA MARKETS HERO HEADER */}
      <div className="relative mb-6 overflow-hidden rounded-[28px] bg-[#0B5D28] p-6 text-white shadow-[0_14px_34px_rgba(16,115,53,0.22)] sm:p-8">
        <img
          src="/sections/socotra-banner.jpg"
          alt="أسواق سقطرى والصرف والذهب"
          className="pointer-events-none absolute inset-0 h-full w-full object-cover object-[20%_35%] opacity-30"
        />
        <div
          className="pointer-events-none absolute inset-0"
          style={{
            background:
              'linear-gradient(125deg, rgba(11,93,40,0.92) 0%, rgba(21,127,55,0.82) 55%, rgba(46,169,63,0.72) 100%)',
          }}
        />
        <div className="relative z-10 flex flex-col justify-between gap-5 lg:flex-row lg:items-center">
          <div className="max-w-2xl">
            <div className="inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/10 px-3.5 py-1 text-xs font-extrabold text-[#E9A83A]">
              <span className="h-2 w-2 animate-pulse rounded-full bg-emerald-400" />
              <span>
                {isEn
                  ? 'Live Global Spot Feed • Auto-updates every 60s'
                  : 'بث مباشر وحقيقي من البورصة العالمية • يتحدث تلقائياً كل 60 ثانية'}
              </span>
            </div>
            <h1 className="mt-3 text-2xl font-black sm:text-4xl">
              {isEn
                ? 'Yemen Exchange Rates & Live Gold & Silver Prices'
                : 'مراقبة أسعار الصرف في اليمن والذهب والفضة عالمياً'}
            </h1>
            <p className="mt-2 text-xs leading-relaxed text-white/85 sm:text-sm">
              {isEn
                ? 'Real-time global Gold (XAU) & Silver (XAG) spot prices + Yemen local exchange rates (Socotra, Aden & Sanaa) with an instant converter.'
                : 'تابع لحظة بلحظة أسعار صرف العملات في اليمن (سقطرى وعدن وصنعاء) وأسعار أونصة وجرام الذهب (24، 22، 21، 18) والفضة مباشرة من الأسواق العالمية.'}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <Button
              variant="accent"
              size="md"
              loading={refreshing}
              onClick={() => loadData(true)}
              icon={<RefreshCw className="h-4 w-4" />}
            >
              {isEn ? 'Refresh Live' : 'تحديث لحظي الآن'}
            </Button>
            {isSuperAdmin && (
              <Button
                variant="ghost"
                size="md"
                onClick={() => setEditingYemen((v) => !v)}
                className="border border-white/25 bg-white/10 text-white hover:bg-white/20 hover:text-white"
                icon={<ShieldCheck className="h-4 w-4 text-[#E9A83A]" />}
              >
                {editingYemen ? 'إغلاق تعديل الصرف' : 'تحديث صرف اليمن (المدير)'}
              </Button>
            )}
          </div>
        </div>

        {snapshot && (
          <div className="mt-5 flex flex-wrap items-center gap-4 border-t border-white/15 pt-4 text-[11px] font-semibold text-white/80">
            <span className="inline-flex items-center gap-1.5">
              <Clock className="h-3.5 w-3.5 text-[#E9A83A]" />
              آخر تحديث:{' '}
              <span className="font-latin">
                {new Date(snapshot.fetchedAt).toLocaleTimeString('ar-YE', {
                  hour: '2-digit',
                  minute: '2-digit',
                  second: '2-digit',
                })}
              </span>
            </span>
            <span className="inline-flex items-center gap-1.5">
              <Globe className="h-3.5 w-3.5 text-[#E9A83A]" />
              مصدر الذهب والفضة: {snapshot.metalsSource}
            </span>
            <a
              href={snapshot.yemenMarket.source_url || 'https://al-omana.net/news274257.html'}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 rounded-full bg-white/10 px-2.5 py-0.5 text-[#E9A83A] transition hover:bg-white/20"
            >
              <ExternalLink className="h-3 w-3" />
              مصدر صرف اليمن: {snapshot.yemenMarket.source_name || 'الأمناء نت (al-omana.net)'}
            </a>
          </div>
        )}
      </div>

      {/* SUPER ADMIN QUICK EDITOR FOR YEMEN LOCAL RATES (ADEN/SOCOTRA & SANAA) */}
      {isSuperAdmin && editingYemen && draftRates && (
        <form
          onSubmit={handleSaveYemenRates}
          className="surface-card mb-6 space-y-5 border-2 border-[#E9A83A] p-5"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-black text-[#123D32]">
                تحديث أسعار الصرف المحلية في اليمن (مزامنة من الأمناء نت أو تعديل يدوي)
              </h2>
              <p className="text-xs text-[#616E6A]">
                اسحب أحدث أسعار عدن وسقطرى وصنعاء تلقائياً من موقع الأمناء نت (al-omana.net) أو عدّلها يدوياً.
              </p>
            </div>
            <Button
              type="submit"
              variant="accent"
              size="sm"
              loading={savingRates}
              icon={<Save className="h-4 w-4" />}
            >
              حفظ ونشر الأسعار فوراً
            </Button>
          </div>

          <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-[#DCE4DF] bg-[#E9F5F0]/60 p-3">
            <input
              type="url"
              dir="ltr"
              value={alOmanaUrlInput}
              onChange={(e) => setAlOmanaUrlInput(e.target.value)}
              placeholder="https://al-omana.net/news274257.html (أو اتركه فارغاً للجلب التلقائي لآخر خبر)"
              className="input-field min-w-[240px] flex-1 bg-white font-latin text-xs"
            />
            <Button
              type="button"
              variant="primary"
              size="sm"
              loading={syncingAlOmana}
              onClick={handleSyncAlOmanaNow}
              icon={<RefreshCw className="h-3.5 w-3.5" />}
            >
              جلب تلقائي من الأمناء نت
            </Button>
          </div>

          <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
            {/* Aden & Socotra */}
            <div className="rounded-2xl border border-[#DCE4DF] bg-[#F8FAF8] p-4 space-y-3">
              <h3 className="text-sm font-black text-[#123D32]">
                📍 أسعار سقطرى وعدن وحضرموت (بالريال اليمني)
              </h3>
              <div className="grid grid-cols-2 gap-3 text-xs">
                {(
                  [
                    ['usd_buy', 'شراء الدولار (USD)'],
                    ['usd_sell', 'بيع الدولار (USD)'],
                    ['sar_buy', 'شراء السعودي (SAR)'],
                    ['sar_sell', 'بيع السعودي (SAR)'],
                    ['aed_buy', 'شراء الدرهم (AED)'],
                    ['aed_sell', 'بيع الدرهم (AED)'],
                    ['omr_buy', 'شراء العماني (OMR)'],
                    ['omr_sell', 'بيع العماني (OMR)'],
                  ] as const
                ).map(([field, label]) => (
                  <div key={field}>
                    <label className="label-field">{label}</label>
                    <input
                      type="number"
                      step="any"
                      value={draftRates.aden_socotra[field]}
                      onChange={(e) =>
                        setDraftRates({
                          ...draftRates,
                          aden_socotra: {
                            ...draftRates.aden_socotra,
                            [field]: Number(e.target.value),
                          },
                        })
                      }
                      className="input-field font-latin"
                    />
                  </div>
                ))}
              </div>
            </div>

            {/* Sanaa */}
            <div className="rounded-2xl border border-[#DCE4DF] bg-[#F8FAF8] p-4 space-y-3">
              <h3 className="text-sm font-black text-[#123D32]">
                📍 أسعار صنعاء (بالريال اليمني)
              </h3>
              <div className="grid grid-cols-2 gap-3 text-xs">
                {(
                  [
                    ['usd_buy', 'شراء الدولار (USD)'],
                    ['usd_sell', 'بيع الدولار (USD)'],
                    ['sar_buy', 'شراء السعودي (SAR)'],
                    ['sar_sell', 'بيع السعودي (SAR)'],
                    ['aed_buy', 'شراء الدرهم (AED)'],
                    ['aed_sell', 'بيع الدرهم (AED)'],
                    ['omr_buy', 'شراء العماني (OMR)'],
                    ['omr_sell', 'بيع العماني (OMR)'],
                  ] as const
                ).map(([field, label]) => (
                  <div key={field}>
                    <label className="label-field">{label}</label>
                    <input
                      type="number"
                      step="any"
                      value={draftRates.sanaa[field]}
                      onChange={(e) =>
                        setDraftRates({
                          ...draftRates,
                          sanaa: {
                            ...draftRates.sanaa,
                            [field]: Number(e.target.value),
                          },
                        })
                      }
                      className="input-field font-latin"
                    />
                  </div>
                ))}
              </div>
            </div>
          </div>
        </form>
      )}

      {loading ? (
        <div className="space-y-5">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {[1, 2, 3, 4].map((i) => (
              <SkeletonBox key={i} className="h-32 rounded-2xl" />
            ))}
          </div>
          <SkeletonBox className="h-72 rounded-3xl" />
        </div>
      ) : errorMsg || !snapshot || !metalsData ? (
        <div className="surface-card p-10 text-center space-y-3">
          <p className="text-base font-extrabold text-red-600">
            {errorMsg || 'تعذر تحميل الأسعار الحية حالياً'}
          </p>
          <Button variant="primary" onClick={() => loadData(true)}>
            إعادة المحاولة
          </Button>
        </div>
      ) : (
        <div className="space-y-6">
          {/* TOP 4 LIVE SPOT KPI CARDS */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {/* Gold Ounce Live */}
            <div className="rounded-3xl border border-[#E9A83A]/50 bg-gradient-to-br from-[#FDF5E6] to-white p-5 shadow-soft">
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-[#E9A83A]/20 px-2.5 py-0.5 text-[11px] font-black text-[#8A5A08]">
                  <Sparkles className="h-3.5 w-3.5" />
                  أونصة الذهب (XAU)
                </span>
                <span className="h-2 w-2 animate-pulse rounded-full bg-emerald-500" />
              </div>
              <p className="mt-3 font-latin text-3xl font-black text-[#123D32]">
                ${fmtNum(snapshot.goldUsdPerOz, 2)}
              </p>
              <p className="mt-1 font-latin text-xs font-bold text-[#208568]">
                عيار 24: ${fmtNum(metalsData.goldGram24Usd, 2)} / جرام
              </p>
            </div>

            {/* Gold 21K Live (Most popular in Yemen!) */}
            <div className="rounded-3xl border border-[#E9A83A]/40 bg-white p-5 shadow-soft">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-[#E9F5F0] px-2.5 py-0.5 text-[11px] font-black text-[#123D32]">
                <Gem className="h-3.5 w-3.5 text-[#E9A83A]" />
                جرام الذهب عيار 21 (اليمن)
              </span>
              <p className="mt-3 font-latin text-2xl font-black text-[#123D32]">
                {fmtNum(
                  city === 'aden_socotra'
                    ? metalsData.goldKarats[2].yerAden
                    : metalsData.goldKarats[2].yerSanaa,
                  0
                )}{' '}
                <span className="font-sans text-sm">ر.ي</span>
              </p>
              <p className="mt-1 font-latin text-xs font-bold text-[#616E6A]">
                ${fmtNum(metalsData.goldKarats[2].usd, 2)} •{' '}
                {fmtNum(metalsData.goldKarats[2].sar, 1)} ر.س
              </p>
            </div>

            {/* Silver Ounce Live */}
            <div className="rounded-3xl border border-[#DCE4DF] bg-gradient-to-br from-[#F4F7F6] to-white p-5 shadow-soft">
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-[#E8EEEC] px-2.5 py-0.5 text-[11px] font-black text-[#374B45]">
                  <Coins className="h-3.5 w-3.5" />
                  أونصة الفضة (XAG)
                </span>
                <span className="h-2 w-2 animate-pulse rounded-full bg-emerald-500" />
              </div>
              <p className="mt-3 font-latin text-3xl font-black text-[#123D32]">
                ${fmtNum(snapshot.silverUsdPerOz, 2)}
              </p>
              <p className="mt-1 font-latin text-xs font-bold text-[#208568]">
                فضة 999: ${fmtNum(metalsData.silverGram999Usd, 2)} / جرام
              </p>
            </div>

            {/* USD & SAR in Selected Yemen City */}
            <div className="rounded-3xl border border-[#208568]/30 bg-gradient-to-br from-[#E9F5F0] to-white p-5 shadow-soft">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-[#123D32] px-2.5 py-0.5 text-[11px] font-extrabold text-[#E9A83A]">
                <TrendingUp className="h-3.5 w-3.5" />
                {city === 'aden_socotra' ? 'صرف سقطرى وعدن' : 'صرف صنعاء'}
              </span>
              <p className="mt-3 font-latin text-2xl font-black text-[#123D32]">
                1$ = {fmtNum(snapshot.yemenMarket[city].usd_sell, 0)}{' '}
                <span className="font-sans text-sm">ر.ي</span>
              </p>
              <p className="mt-1 font-latin text-xs font-bold text-[#208568]">
                1 ر.س = {fmtNum(snapshot.yemenMarket[city].sar_sell, 1)} ر.ي • 1 د.إ ={' '}
                {fmtNum(snapshot.yemenMarket[city].aed_sell, 1)} ر.ي
              </p>
            </div>
          </div>

          {/* SECTION 1: YEMEN EXCHANGE RATES + INSTANT CALCULATOR */}
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            {/* Yemen Exchange Table */}
            <div className="surface-card p-5 lg:col-span-7">
              <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-lg font-black text-[#123D32]">
                    أسعار الصرف في اليمن (شراء وبيع)
                  </h2>
                  <p className="text-xs text-[#616E6A]">
                    بدّل بين مناطق سقطرى وعدن وحضرموت أو صنعاء للمقارنة الفورية
                  </p>
                </div>
                <div className="inline-flex rounded-xl border border-[#DCE4DF] bg-[#F6F7F5] p-1">
                  <button
                    type="button"
                    onClick={() => setCity('aden_socotra')}
                    className={cn(
                      'rounded-lg px-3 py-1.5 text-xs font-extrabold transition',
                      city === 'aden_socotra'
                        ? 'bg-[#123D32] text-white shadow-sm'
                        : 'text-[#616E6A] hover:text-[#123D32]'
                    )}
                  >
                    سقطرى وعدن
                  </button>
                  <button
                    type="button"
                    onClick={() => setCity('sanaa')}
                    className={cn(
                      'rounded-lg px-3 py-1.5 text-xs font-extrabold transition',
                      city === 'sanaa'
                        ? 'bg-[#123D32] text-white shadow-sm'
                        : 'text-[#616E6A] hover:text-[#123D32]'
                    )}
                  >
                    صنعاء
                  </button>
                </div>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-right text-xs sm:text-sm">
                  <thead>
                    <tr className="border-b border-[#DCE4DF] bg-[#F8FAF8] text-[#123D32]">
                      <th className="rounded-tr-xl px-3 py-2.5 font-extrabold">العملة</th>
                      <th className="px-3 py-2.5 font-extrabold text-emerald-700">الشراء (ر.ي)</th>
                      <th className="rounded-tl-xl px-3 py-2.5 font-extrabold text-[#123D32]">البيع (ر.ي)</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#EDF2EE]">
                    {yemenRows.map((row) => (
                      <tr key={row.code} className="hover:bg-[#F8FAF8]">
                        <td className="px-3 py-3 font-bold text-[#123D32]">
                          <span className="ml-2">{row.flag}</span>
                          {row.name}{' '}
                          <span className="font-latin text-[11px] font-extrabold text-[#208568]">
                            ({row.code})
                          </span>
                        </td>
                        <td className="px-3 py-3 font-latin font-extrabold text-emerald-700">
                          {fmtNum(row.buy, 1)}
                        </td>
                        <td className="px-3 py-3 font-latin font-black text-[#123D32]">
                          {fmtNum(row.sell, 1)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Global FX Cross Rates Strip */}
              <div className="mt-4 rounded-2xl border border-[#EDF2EE] bg-[#F8FAF8] p-3">
                <p className="mb-2 text-[11px] font-extrabold text-[#123D32]">
                  أسعار الصرف العالمية الحية مقابل 1 دولار أمريكي (USD) — {snapshot.fxSource}:
                </p>
                <div className="flex flex-wrap gap-2 font-latin text-[11px] font-bold">
                  <span className="rounded-lg bg-white px-2.5 py-1 text-[#123D32] shadow-sm">
                    🇸🇦 {fmtNum(snapshot.fxRatesPerUsd.SAR, 3)} SAR
                  </span>
                  <span className="rounded-lg bg-white px-2.5 py-1 text-[#123D32] shadow-sm">
                    🇦🇪 {fmtNum(snapshot.fxRatesPerUsd.AED, 3)} AED
                  </span>
                  <span className="rounded-lg bg-white px-2.5 py-1 text-[#123D32] shadow-sm">
                    🇴🇲 {fmtNum(snapshot.fxRatesPerUsd.OMR, 3)} OMR
                  </span>
                  <span className="rounded-lg bg-white px-2.5 py-1 text-[#123D32] shadow-sm">
                    🇪🇺 {fmtNum(snapshot.fxRatesPerUsd.EUR, 3)} EUR
                  </span>
                  <span className="rounded-lg bg-white px-2.5 py-1 text-[#123D32] shadow-sm">
                    🇬🇧 {fmtNum(snapshot.fxRatesPerUsd.GBP, 3)} GBP
                  </span>
                  <span className="rounded-lg bg-white px-2.5 py-1 text-[#123D32] shadow-sm">
                    🇰🇼 {fmtNum(snapshot.fxRatesPerUsd.KWD, 3)} KWD
                  </span>
                </div>
              </div>
            </div>

            {/* Live Interactive Calculator (FX + Gold & Silver) */}
            <div className="surface-card p-5 lg:col-span-5">
              <div className="mb-4 flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Calculator className="h-5 w-5 text-[#E9A83A]" />
                  <h2 className="text-base font-black text-[#123D32]">
                    الحاسبة الفورية
                  </h2>
                </div>
                <div className="inline-flex rounded-xl border border-[#DCE4DF] bg-[#F6F7F5] p-0.5 text-xs">
                  <button
                    type="button"
                    onClick={() => setActiveCalc('fx')}
                    className={cn(
                      'rounded-lg px-2.5 py-1 font-extrabold transition',
                      activeCalc === 'fx'
                        ? 'bg-[#123D32] text-white'
                        : 'text-[#616E6A]'
                    )}
                  >
                    صرف العملات
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveCalc('metals')}
                    className={cn(
                      'rounded-lg px-2.5 py-1 font-extrabold transition',
                      activeCalc === 'metals'
                        ? 'bg-[#123D32] text-white'
                        : 'text-[#616E6A]'
                    )}
                  >
                    الذهب والفضة
                  </button>
                </div>
              </div>

              {activeCalc === 'fx' && fxCalcResult ? (
                <div className="space-y-4">
                  <div className="grid grid-cols-2 gap-2.5">
                    <div>
                      <label className="label-field">المبلغ</label>
                      <input
                        type="number"
                        min="0"
                        value={fxAmount}
                        onChange={(e) => setFxAmount(e.target.value)}
                        className="input-field font-latin text-base font-black"
                      />
                    </div>
                    <div>
                      <label className="label-field">العملة</label>
                      <select
                        value={fxFrom}
                        onChange={(e) =>
                          setFxFrom(e.target.value as typeof fxFrom)
                        }
                        className="input-field text-xs font-extrabold"
                      >
                        <option value="SAR">ريال سعودي (SAR)</option>
                        <option value="USD">دولار أمريكي (USD)</option>
                        <option value="AED">درهم إماراتي (AED)</option>
                        <option value="OMR">ريال عماني (OMR)</option>
                        <option value="YER">ريال يمني (YER)</option>
                      </select>
                    </div>
                  </div>

                  <div className="space-y-2 rounded-2xl border border-[#DCE4DF] bg-[#F8FAF8] p-3.5">
                    <p className="flex items-center gap-1.5 text-[11px] font-extrabold text-[#208568]">
                      <ArrowLeftRight className="h-3.5 w-3.5" />
                      المعادل الفوري ({city === 'aden_socotra' ? 'سقطرى وعدن' : 'صنعاء'}):
                    </p>
                    {(
                      [
                        ['YER', 'ريال يمني', fmtNum(fxCalcResult.YER, 0)],
                        ['SAR', 'ريال سعودي', fmtNum(fxCalcResult.SAR, 2)],
                        ['USD', 'دولار أمريكي', `$${fmtNum(fxCalcResult.USD, 2)}`],
                        ['AED', 'درهم إماراتي', fmtNum(fxCalcResult.AED, 2)],
                        ['OMR', 'ريال عماني', fmtNum(fxCalcResult.OMR, 2)],
                      ] as const
                    ).map(([code, label, val]) => (
                      <div
                        key={code}
                        className="flex items-center justify-between rounded-xl bg-white px-3 py-2 text-xs shadow-sm"
                      >
                        <span className="font-bold text-[#616E6A]">{label}</span>
                        <span className="font-latin text-sm font-black text-[#123D32]">
                          {val} {code === 'USD' ? '' : code}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              ) : metalCalcResult ? (
                <div className="space-y-4">
                  <div className="grid grid-cols-2 gap-2.5">
                    <div>
                      <label className="label-field">الوزن (بالجرام)</label>
                      <input
                        type="number"
                        min="0"
                        step="any"
                        value={metalGrams}
                        onChange={(e) => setMetalGrams(e.target.value)}
                        className="input-field font-latin text-base font-black"
                      />
                    </div>
                    <div>
                      <label className="label-field">العيار / المعدن</label>
                      <select
                        value={metalType}
                        onChange={(e) =>
                          setMetalType(e.target.value as typeof metalType)
                        }
                        className="input-field text-xs font-extrabold"
                      >
                        <option value="gold21">ذهب عيار 21</option>
                        <option value="gold24">ذهب عيار 24</option>
                        <option value="gold22">ذهب عيار 22</option>
                        <option value="gold18">ذهب عيار 18</option>
                        <option value="silver999">فضة نقية 999</option>
                        <option value="silver925">فضة إسترليني 925</option>
                      </select>
                    </div>
                  </div>

                  <div className="space-y-2 rounded-2xl border border-[#E9A83A]/40 bg-[#FDF5E6]/50 p-3.5">
                    <p className="text-[11px] font-extrabold text-[#8A5A08]">
                      القيمة العالمية الحية بدون مصنعية ({city === 'aden_socotra' ? 'سقطرى/عدن' : 'صنعاء'}):
                    </p>
                    <div className="flex items-center justify-between rounded-xl bg-white px-3 py-2 text-xs shadow-sm">
                      <span className="font-bold text-[#616E6A]">بالريال اليمني</span>
                      <span className="font-latin text-sm font-black text-[#123D32]">
                        {fmtNum(metalCalcResult.YER, 0)} ر.ي
                      </span>
                    </div>
                    <div className="flex items-center justify-between rounded-xl bg-white px-3 py-2 text-xs shadow-sm">
                      <span className="font-bold text-[#616E6A]">بالدولار الأمريكي</span>
                      <span className="font-latin text-sm font-black text-[#123D32]">
                        ${fmtNum(metalCalcResult.USD, 2)}
                      </span>
                    </div>
                    <div className="flex items-center justify-between rounded-xl bg-white px-3 py-2 text-xs shadow-sm">
                      <span className="font-bold text-[#616E6A]">بالريال السعودي</span>
                      <span className="font-latin text-sm font-black text-[#123D32]">
                        {fmtNum(metalCalcResult.SAR, 2)} ر.س
                      </span>
                    </div>
                    <div className="flex items-center justify-between rounded-xl bg-white px-3 py-2 text-xs shadow-sm">
                      <span className="font-bold text-[#616E6A]">بالدرهم الإماراتي</span>
                      <span className="font-latin text-sm font-black text-[#123D32]">
                        {fmtNum(metalCalcResult.AED, 2)} د.إ
                      </span>
                    </div>
                  </div>
                </div>
              ) : null}
            </div>
          </div>

          {/* SECTION 2: LIVE GLOBAL GOLD PRICES TABLE */}
          <div className="surface-card p-5">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-gradient-to-br from-[#E9A83A] to-[#C98515] text-[#123D32] shadow-sm">
                  <Sparkles className="h-5 w-5" />
                </div>
                <div>
                  <h2 className="text-lg font-black text-[#123D32]">
                    أسعار الذهب العالمية الحية (بالجرام والجنيه)
                  </h2>
                  <p className="text-xs text-[#616E6A]">
                    محسوبة لحظياً من سعر أونصة الذهب الفوري (${fmtNum(snapshot.goldUsdPerOz, 2)} / أونصة)
                  </p>
                </div>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-right text-xs sm:text-sm">
                <thead>
                  <tr className="border-b border-[#DCE4DF] bg-[#FDF5E6]/70 text-[#123D32]">
                    <th className="rounded-tr-xl px-3 py-2.5 font-extrabold">العيار / الوحدة</th>
                    <th className="px-3 py-2.5 font-extrabold">الدولار (USD)</th>
                    <th className="px-3 py-2.5 font-extrabold">السعودي (SAR)</th>
                    <th className="px-3 py-2.5 font-extrabold">الدرهم (AED)</th>
                    <th className="px-3 py-2.5 font-extrabold">سقطرى وعدن (ر.ي)</th>
                    <th className="rounded-tl-xl px-3 py-2.5 font-extrabold">صنعاء (ر.ي)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EDF2EE]">
                  {metalsData.goldKarats.map((row) => (
                    <tr key={row.labelEn} className="hover:bg-[#FDF5E6]/35">
                      <td className="px-3 py-3 font-extrabold text-[#123D32]">
                        {isEn ? row.labelEn : row.labelAr}
                      </td>
                      <td className="px-3 py-3 font-latin font-black text-[#123D32]">
                        ${fmtNum(row.usd, 2)}
                      </td>
                      <td className="px-3 py-3 font-latin font-bold text-[#208568]">
                        {fmtNum(row.sar, 2)} ر.س
                      </td>
                      <td className="px-3 py-3 font-latin font-bold text-[#208568]">
                        {fmtNum(row.aed, 2)} د.إ
                      </td>
                      <td className="px-3 py-3 font-latin font-black text-[#123D32]">
                        {fmtNum(row.yerAden, 0)}
                      </td>
                      <td className="px-3 py-3 font-latin font-bold text-[#616E6A]">
                        {fmtNum(row.yerSanaa, 0)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* SECTION 3: LIVE GLOBAL SILVER PRICES TABLE */}
          <div className="surface-card p-5">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-gradient-to-br from-[#94A3B8] to-[#475569] text-white shadow-sm">
                  <Coins className="h-5 w-5" />
                </div>
                <div>
                  <h2 className="text-lg font-black text-[#123D32]">
                    أسعار الفضة العالمية الحية (بالجرام والكيلو)
                  </h2>
                  <p className="text-xs text-[#616E6A]">
                    محسوبة لحظياً من سعر أونصة الفضة الفوري (${fmtNum(snapshot.silverUsdPerOz, 2)} / أونصة)
                  </p>
                </div>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-right text-xs sm:text-sm">
                <thead>
                  <tr className="border-b border-[#DCE4DF] bg-[#F4F7F6] text-[#123D32]">
                    <th className="rounded-tr-xl px-3 py-2.5 font-extrabold">العيار / الوحدة</th>
                    <th className="px-3 py-2.5 font-extrabold">الدولار (USD)</th>
                    <th className="px-3 py-2.5 font-extrabold">السعودي (SAR)</th>
                    <th className="px-3 py-2.5 font-extrabold">الدرهم (AED)</th>
                    <th className="px-3 py-2.5 font-extrabold">سقطرى وعدن (ر.ي)</th>
                    <th className="rounded-tl-xl px-3 py-2.5 font-extrabold">صنعاء (ر.ي)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EDF2EE]">
                  {metalsData.silverPurities.map((row) => (
                    <tr key={row.labelEn} className="hover:bg-[#F8FAF8]">
                      <td className="px-3 py-3 font-extrabold text-[#123D32]">
                        {isEn ? row.labelEn : row.labelAr}
                      </td>
                      <td className="px-3 py-3 font-latin font-black text-[#123D32]">
                        ${fmtNum(row.usd, 2)}
                      </td>
                      <td className="px-3 py-3 font-latin font-bold text-[#208568]">
                        {fmtNum(row.sar, 2)} ر.س
                      </td>
                      <td className="px-3 py-3 font-latin font-bold text-[#208568]">
                        {fmtNum(row.aed, 2)} د.إ
                      </td>
                      <td className="px-3 py-3 font-latin font-black text-[#123D32]">
                        {fmtNum(row.yerAden, 0)}
                      </td>
                      <td className="px-3 py-3 font-latin font-bold text-[#616E6A]">
                        {fmtNum(row.yerSanaa, 0)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </PageTransition>
  );
};
