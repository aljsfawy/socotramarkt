import React, { createContext, useContext, useEffect, useState } from 'react';
import { isSupabaseConfigured, supabase } from '../lib/supabase';
import type { CurrencyType } from '../types/database';
import { formatPrice } from '../lib/utils';

export type DisplayCurrencyMode = 'original' | CurrencyType;

/**
 * Exchange rates expressed as YER per 1 unit of each currency
 * (Editable live by Super Admin from Admin Dashboard → Settings!)
 */
export interface ExchangeRates {
  YER: number; // always 1
  USD: number; // YER per 1 USD
  SAR: number; // YER per 1 SAR
  AED: number; // YER per 1 AED
  updated_label?: string;
}

export const DEFAULT_EXCHANGE_RATES: ExchangeRates = {
  YER: 1,
  USD: 1575,
  SAR: 414,
  AED: 429,
  updated_label: 'سعر الصرف في عدن وسقطرى (المصدر: الأمناء نت)',
};

const STORAGE_KEY = 'socotra_market_display_currency';

interface CurrencyContextValue {
  displayCurrency: DisplayCurrencyMode;
  setDisplayCurrency: (mode: DisplayCurrencyMode) => void;
  rates: ExchangeRates;
  refreshRates: () => Promise<void>;
  convertPrice: (
    amount: number,
    from: CurrencyType,
    to: CurrencyType
  ) => number;
  formatWithEquivalent: (
    amount: number,
    originalCurrency: CurrencyType
  ) => {
    primary: string;
    secondary: string | null;
  };
}

const CurrencyContext = createContext<CurrencyContextValue>({
  displayCurrency: 'original',
  setDisplayCurrency: () => {},
  rates: DEFAULT_EXCHANGE_RATES,
  refreshRates: async () => {},
  convertPrice: (amount) => amount,
  formatWithEquivalent: (amount, cur) => ({
    primary: formatPrice(amount, cur),
    secondary: null,
  }),
});

export const useCurrency = () => useContext(CurrencyContext);

export const CurrencyProvider: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => {
  const [displayCurrency, setDisplayCurrencyState] =
    useState<DisplayCurrencyMode>(() => {
      if (typeof window === 'undefined') return 'original';
      try {
        const saved = window.localStorage.getItem(STORAGE_KEY);
        if (
          saved === 'original' ||
          saved === 'YER' ||
          saved === 'SAR' ||
          saved === 'AED' ||
          saved === 'USD'
        ) {
          return saved;
        }
      } catch {
        // ignore
      }
      return 'original';
    });

  const [rates, setRates] = useState<ExchangeRates>(DEFAULT_EXCHANGE_RATES);

  const refreshRates = async () => {
    if (!isSupabaseConfigured) return;
    try {
      const { data } = await supabase
        .from('platform_settings')
        .select('value')
        .eq('key', 'exchange_rates')
        .maybeSingle();

      if (data?.value && typeof data.value === 'object') {
        const v = data.value as Partial<ExchangeRates>;
        setRates({
          YER: 1,
          USD: Number(v.USD) > 0 ? Number(v.USD) : DEFAULT_EXCHANGE_RATES.USD,
          SAR: Number(v.SAR) > 0 ? Number(v.SAR) : DEFAULT_EXCHANGE_RATES.SAR,
          AED: Number(v.AED) > 0 ? Number(v.AED) : DEFAULT_EXCHANGE_RATES.AED,
          updated_label:
            v.updated_label || DEFAULT_EXCHANGE_RATES.updated_label,
        });
      }
    } catch {
      // keep sensible defaults
    }
  };

  useEffect(() => {
    refreshRates();
  }, []);

  const setDisplayCurrency = (mode: DisplayCurrencyMode) => {
    setDisplayCurrencyState(mode);
    try {
      window.localStorage.setItem(STORAGE_KEY, mode);
    } catch {
      // ignore
    }
  };

  const convertPrice = (
    amount: number,
    from: CurrencyType,
    to: CurrencyType
  ): number => {
    if (!Number.isFinite(amount) || from === to) return amount;
    const fromRate = rates[from] || 1;
    const toRate = rates[to] || 1;
    const inYer = amount * fromRate;
    const result = inYer / toRate;
    if (to === 'YER') return Math.round(result / 100) * 100 || Math.round(result);
    return result >= 100 ? Math.round(result) : Number(result.toFixed(1));
  };

  const formatWithEquivalent = (
    amount: number,
    originalCurrency: CurrencyType
  ): { primary: string; secondary: string | null } => {
    if (!Number.isFinite(amount) || amount <= 0) {
      return { primary: formatPrice(amount, originalCurrency), secondary: null };
    }

    // If user selected a preferred target currency (e.g., USD / SAR / AED / YER)
    if (displayCurrency !== 'original' && displayCurrency !== originalCurrency) {
      const converted = convertPrice(amount, originalCurrency, displayCurrency);
      return {
        primary: formatPrice(converted, displayCurrency),
        secondary: formatPrice(amount, originalCurrency),
      };
    }

    // Original currency mode: show smart automatic approximate equivalent!
    const autoTarget: CurrencyType =
      originalCurrency === 'YER'
        ? 'SAR'
        : originalCurrency === 'USD'
        ? 'YER'
        : 'USD';
    const equiv = convertPrice(amount, originalCurrency, autoTarget);
    return {
      primary: formatPrice(amount, originalCurrency),
      secondary: `≈ ${formatPrice(equiv, autoTarget)}`,
    };
  };

  return (
    <CurrencyContext.Provider
      value={{
        displayCurrency,
        setDisplayCurrency,
        rates,
        refreshRates,
        convertPrice,
        formatWithEquivalent,
      }}
    >
      {children}
    </CurrencyContext.Provider>
  );
};
