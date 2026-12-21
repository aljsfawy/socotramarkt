import React, { createContext, useContext, useEffect, useState } from 'react';

export type AppLang = 'ar' | 'en';

const STORAGE_KEY = 'socotra_market_lang';

const TRANSLATIONS: Record<string, { ar: string; en: string }> = {
  // Header & Navigation
  allSections: { ar: 'جميع الأقسام', en: 'All Categories' },
  sectionsShort: { ar: 'الأقسام', en: 'Categories' },
  stores: { ar: 'المتاجر والمكاتب', en: 'Stores & Offices' },
  storesShort: { ar: 'المتاجر', en: 'Stores' },
  socotraMap: { ar: 'خريطة سقطرى', en: 'Socotra Map' },
  marketsTab: { ar: 'الصرف والذهب', en: 'FX & Gold' },
  downloadAppTab: { ar: 'حمّل التطبيق', en: 'Get App' },
  aboutUs: { ar: 'من نحن', en: 'About Us' },
  home: { ar: 'الرئيسية', en: 'Home' },
  addListing: { ar: 'أضف إعلانك', en: 'Post Ad' },
  addListingShort: { ar: 'أضف إعلان', en: 'Post' },
  loginSignup: { ar: 'دخول / تسجيل', en: 'Sign In' },
  loginShort: { ar: 'دخول', en: 'Sign In' },
  myAccount: { ar: 'حسابي', en: 'Account' },
  searchPlaceholder: { ar: 'ابحث في سوق سقطرى...', en: 'Search Socotra Market...' },
  // Hero & Home
  heroBadge: { ar: 'جزيرة سقطرى – اليمن • السوق المحلي الأول', en: 'Socotra Island, Yemen • #1 Local Marketplace' },
  heroTitleMain: { ar: 'سوق سقطرى الإلكتروني', en: 'Socotra Market' },
  heroTitleAccent: { ar: 'بيع، شراء، عقارات وسياحة', en: 'Buy, Sell, Real Estate & Tourism' },
  heroSubtitle: {
    ar: 'منصتك الموثوقة في أرخبيل سقطرى لشراء وبيع المستعمل، الأراضي، العقارات، حجز الرحلات، والتسوّق من المتاجر المحلية.',
    en: 'Your trusted marketplace in Socotra Island for real estate, lands, tourism & guides, local stores, cars, and everyday deals.',
  },
  heroSearchBtn: { ar: 'بحث', en: 'Search' },
  allRegions: { ar: 'كل المناطق', en: 'All Regions' },
  browseAll: { ar: 'تصفح الإعلانات', en: 'Browse Ads' },
  liveSatelliteMap: { ar: 'خريطة سقطرى المباشرة', en: 'Live Satellite Map' },
  allSectionsTitle: { ar: 'جميع أقسام سوق سقطرى', en: 'All Socotra Market Categories' },
  allSectionsSub: {
    ar: 'جميع أقسام السوق والعقارات والخدمات مجمّعة في مكان واحد — مرّر أفقياً أو افتح القائمة الجانبية',
    en: 'All 20 marketplace, real estate, tourism & service categories in one place',
  },
  openSideMenu: { ar: 'القائمة الجانبية للأقسام', en: 'Open Categories Menu' },
  advancedSearch: { ar: 'البحث المتقدم', en: 'Advanced Search' },
  featuredListings: { ar: 'الإعلانات المميزة', en: 'Featured Listings' },
  latestUsed: { ar: 'أحدث إعلانات المستعمل', en: 'Latest Used Goods' },
  latestRealEstate: { ar: 'أحدث الأراضي والعقارات للبيع', en: 'Latest Lands & Properties for Sale' },
  latestRentals: { ar: 'أحدث عروض الإيجار', en: 'Latest Rentals in Socotra' },
  storesShowcase: { ar: 'المتاجر الإلكترونية والمكاتب العقارية', en: 'Verified Stores & Real Estate Offices' },
  dailyDeals: { ar: 'عروض وتخفيضات اليوم في سقطرى', en: "Today's Deals & Coupons in Socotra" },
  seeMore: { ar: 'مشاهدة المزيد', en: 'See More' },
  nearbyMe: { ar: 'الأقرب إليّ', en: 'Near Me' },
  // Drawer
  drawerTitle: { ar: 'أقسام سوق سقطرى', en: 'Socotra Categories' },
  drawerSearch: { ar: 'ابحث عن قسم أو تصنيف فرعي...', en: 'Search category or subcategory...' },
  subcategories: { ar: 'تصنيفات', en: 'subcategories' },
  browseSection: { ar: 'تصفح القسم', en: 'Browse' },
  featuredBadge: { ar: 'مميز', en: 'Featured' },
  noImage: { ar: 'لا توجد صورة', en: 'No photo' },
  // Currency
  originalCurrency: { ar: 'عملة الإعلان الأصلية', en: 'Original Currency' },
  approxLabel: { ar: 'تقريباً', en: 'approx.' },
};

interface LanguageContextValue {
  lang: AppLang;
  isEn: boolean;
  isRtl: boolean;
  setLang: (lang: AppLang) => void;
  toggleLang: () => void;
  t: (key: keyof typeof TRANSLATIONS) => string;
}

const LanguageContext = createContext<LanguageContextValue>({
  lang: 'ar',
  isEn: false,
  isRtl: true,
  setLang: () => {},
  toggleLang: () => {},
  t: (key) => TRANSLATIONS[key]?.ar || String(key),
});

export const useLanguage = () => useContext(LanguageContext);

export const LanguageProvider: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => {
  const [lang, setLangState] = useState<AppLang>(() => {
    if (typeof window === 'undefined') return 'ar';
    try {
      const saved = window.localStorage.getItem(STORAGE_KEY);
      if (saved === 'en' || saved === 'ar') return saved;
    } catch {
      // ignore
    }
    return 'ar';
  });

  useEffect(() => {
    const root = document.documentElement;
    root.lang = lang;
    root.dir = lang === 'en' ? 'ltr' : 'rtl';
    try {
      window.localStorage.setItem(STORAGE_KEY, lang);
    } catch {
      // ignore
    }
  }, [lang]);

  const setLang = (next: AppLang) => setLangState(next);
  const toggleLang = () => setLangState((prev) => (prev === 'ar' ? 'en' : 'ar'));
  const t = (key: keyof typeof TRANSLATIONS) =>
    TRANSLATIONS[key]?.[lang] ?? TRANSLATIONS[key]?.ar ?? String(key);

  return (
    <LanguageContext.Provider
      value={{
        lang,
        isEn: lang === 'en',
        isRtl: lang === 'ar',
        setLang,
        toggleLang,
        t,
      }}
    >
      {children}
    </LanguageContext.Provider>
  );
};
