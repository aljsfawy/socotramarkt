import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { CloudSun, Sparkles, TrendingUp, Wind } from 'lucide-react';
import {
  DEFAULT_YEMEN_MARKET_RATES,
  fetchLiveMarketsSnapshot,
  TROY_OUNCE_GRAMS,
} from '../../services/marketRatesService';
import { useLanguage } from '../../contexts/LanguageContext';

interface PulseSnapshot {
  tempC: number | null;
  windKmh: number | null;
  usdAden: number;
  sarAden: number;
  gold21Usd: number | null;
  gold21Yer: number | null;
}

let cachedPulse: PulseSnapshot | null = null;
let cachedAt = 0;

export const SocotraPulseBar: React.FC = () => {
  const { isEn } = useLanguage();
  const [pulse, setPulse] = useState<PulseSnapshot>(
    cachedPulse || {
      tempC: null,
      windKmh: null,
      usdAden: DEFAULT_YEMEN_MARKET_RATES.aden_socotra.usd_sell,
      sarAden: DEFAULT_YEMEN_MARKET_RATES.aden_socotra.sar_sell,
      gold21Usd: null,
      gold21Yer: null,
    }
  );

  useEffect(() => {
    let active = true;
    // Reuse fresh memory cache for 3 minutes across route navigations
    if (cachedPulse && Date.now() - cachedAt < 180_000) {
      setPulse(cachedPulse);
      return;
    }

    const loadPulse = async () => {
      const [weatherRes, marketsRes] = await Promise.allSettled([
        fetch(
          'https://api.open-meteo.com/v1/forecast?latitude=12.65&longitude=54.02&current=temperature_2m,wind_speed_10m'
        ).then((r) => (r.ok ? r.json() : null)),
        fetchLiveMarketsSnapshot(),
      ]);

      if (!active) return;

      const next: PulseSnapshot = {
        tempC:
          weatherRes.status === 'fulfilled' &&
          typeof weatherRes.value?.current?.temperature_2m === 'number'
            ? Math.round(weatherRes.value.current.temperature_2m)
            : null,
        windKmh:
          weatherRes.status === 'fulfilled' &&
          typeof weatherRes.value?.current?.wind_speed_10m === 'number'
            ? Math.round(weatherRes.value.current.wind_speed_10m)
            : null,
        usdAden:
          marketsRes.status === 'fulfilled'
            ? marketsRes.value.yemenMarket.aden_socotra.usd_sell
            : DEFAULT_YEMEN_MARKET_RATES.aden_socotra.usd_sell,
        sarAden:
          marketsRes.status === 'fulfilled'
            ? marketsRes.value.yemenMarket.aden_socotra.sar_sell
            : DEFAULT_YEMEN_MARKET_RATES.aden_socotra.sar_sell,
        gold21Usd:
          marketsRes.status === 'fulfilled'
            ? Number(
                (
                  (marketsRes.value.goldUsdPerOz / TROY_OUNCE_GRAMS) *
                  (21 / 24)
                ).toFixed(1)
              )
            : null,
        gold21Yer:
          marketsRes.status === 'fulfilled'
            ? Math.round(
                (marketsRes.value.goldUsdPerOz / TROY_OUNCE_GRAMS) *
                  (21 / 24) *
                  marketsRes.value.yemenMarket.aden_socotra.usd_sell
              )
            : null,
      };

      cachedPulse = next;
      cachedAt = Date.now();
      setPulse(next);
    };

    loadPulse();
    return () => {
      active = false;
    };
  }, []);

  return (
    <div className="border-b border-[#1E8E3E]/40 bg-gradient-to-l from-[#094722] via-[#0E5E2F] to-[#147838] text-white">
      <div className="container-market">
        <div className="no-scrollbar flex flex-nowrap items-center justify-between gap-4 overflow-x-auto py-1.5 text-[11px] font-bold">
          {/* Live Indicator */}
          <div className="inline-flex shrink-0 items-center gap-1.5 text-[#E9A83A]">
            <span className="h-2 w-2 animate-pulse rounded-full bg-emerald-400" />
            <span>{isEn ? 'Socotra Live' : 'نبض سقطرى الآن'}</span>
          </div>

          {/* Socotra Weather */}
          <Link
            to="/map"
            className="inline-flex shrink-0 items-center gap-1.5 text-white/90 transition hover:text-[#E9A83A]"
          >
            <CloudSun className="h-3.5 w-3.5 text-[#E9A83A]" />
            <span>{isEn ? 'Hadibo:' : 'حديبو:'}</span>
            <span className="font-latin font-black text-white">
              {pulse.tempC !== null ? `${pulse.tempC}°C` : '29°C'}
            </span>
            {pulse.windKmh !== null && (
              <span className="hidden items-center gap-0.5 text-white/70 sm:inline-flex">
                <Wind className="h-3 w-3" />
                <span className="font-latin">{pulse.windKmh} km/h</span>
              </span>
            )}
          </Link>

          {/* Yemen FX Live */}
          <Link
            to="/markets"
            className="inline-flex shrink-0 items-center gap-1.5 text-white/90 transition hover:text-[#E9A83A]"
          >
            <TrendingUp className="h-3.5 w-3.5 text-emerald-400" />
            <span>{isEn ? 'Aden/Socotra FX:' : 'صرف عدن وسقطرى:'}</span>
            <span className="font-latin font-black text-[#E9A83A]">
              1$ = {pulse.usdAden.toLocaleString('en-US')}
            </span>
            <span className="text-white/50">|</span>
            <span className="font-latin font-black text-emerald-300">
              1 SAR = {pulse.sarAden}
            </span>
          </Link>

          {/* Gold 21K Global Live */}
          <Link
            to="/markets"
            className="inline-flex shrink-0 items-center gap-1.5 text-white/90 transition hover:text-[#E9A83A]"
          >
            <Sparkles className="h-3.5 w-3.5 text-[#E9A83A]" />
            <span>{isEn ? 'Gold 21K:' : 'ذهب 21:'}</span>
            <span className="font-latin font-black text-[#E9A83A]">
              {pulse.gold21Usd !== null ? `$${pulse.gold21Usd}/g` : 'مباشر'}
            </span>
            {pulse.gold21Yer !== null && (
              <span className="hidden font-latin text-white/75 md:inline">
                ({pulse.gold21Yer.toLocaleString('en-US')} ر.ي)
              </span>
            )}
          </Link>
        </div>
      </div>
    </div>
  );
};
