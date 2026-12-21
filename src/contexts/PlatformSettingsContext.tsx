import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { fetchPlatformSettings } from '../services/metaService';

export interface SiteIdentitySettings {
  name_ar: string;
  name_en: string;
  tagline: string;
  logo_url: string;
  support_phone: string;
  support_whatsapp: string;
  support_email: string;
  location_label: string;
  safety_title: string;
  safety_text: string;
  copyright_note: string;
}

export interface HomeContentSettings {
  announcement_banner: string;
  hero_badge: string;
  hero_title_main: string;
  hero_title_accent: string;
  hero_subtitle: string;
  hero_search_placeholder: string;
  hero_cta_add: string;
  hero_cta_browse: string;
  cta_title: string;
  cta_subtitle: string;
  about_title: string;
  about_body: string;
}

export interface InvoiceTemplateSettings {
  header_title: string;
  subtitle: string;
  logo_url: string;
  stamp_text: string;
  company_address: string;
  company_phone: string;
  company_email: string;
  registration_no: string;
  agreement_title: string;
  agreement_terms: string;
  footer_note: string;
  show_stamp: boolean;
  show_signatures: boolean;
}

export interface AboutPageSettings {
  story_title: string;
  story_body: string;
  vision: string;
  mission: string;
  owner_name: string;
  owner_title: string;
  owner_photo_url: string;
  owner_bio: string;
}

export const DEFAULT_IDENTITY: SiteIdentitySettings = {
  name_ar: 'سوق سقطرى',
  name_en: 'Socotra Market',
  tagline:
    'المنصة الإلكترونية المحلية الأولى للبيع والشراء وتداول الأراضي والعقارات في جزيرة سقطرى – اليمن. نجمع بين السهولة والموثوقية والمراجعة الإدارية لكل إعلان.',
  logo_url: '/socotra-logo.jpg',
  support_phone: '',
  support_whatsapp: '',
  support_email: '',
  location_label: 'أرخبيل سقطرى – الجمهورية اليمنية',
  safety_title: 'مراجعة إدارية قبل النشر',
  safety_text:
    'تخضع جميع الإعلانات للمراجعة والتحقق قبل ظهورها للزوار لضمان جودة المحتوى وحماية البائعين والمشترين في سقطرى.',
  copyright_note: 'Socotra Island, Yemen • Built for local trusted commerce',
};

export const DEFAULT_HOME_CONTENT: HomeContentSettings = {
  announcement_banner: '',
  hero_badge: 'المنصة المحلية الموثوقة في جزيرة سقطرى – اليمن',
  hero_title_main: 'سوق سقطرى الإلكتروني',
  hero_title_accent: 'للمستعمل والأراضي والعقارات',
  hero_subtitle:
    'بيع واشترِ بسهولة وأمان في حديبو وقلنسية وجميع مناطق سقطرى. تصفّح أحدث الإعلانات المعتمدة مع تفاصيل المساحة، الموقع على الخريطة، والتواصل المباشر.',
  hero_search_placeholder: 'عمّ تبحث؟ (مثال: أرض في حديبو، آيفون، شقة للإيجار...)',
  hero_cta_add: 'أضف إعلانك الآن',
  hero_cta_browse: 'تصفح جميع الإعلانات',
  cta_title: 'ابدأ البيع أو افتح متجرك ومكتبك العقاري في سقطرى',
  cta_subtitle:
    'انشر إعلاناتك الفردية، أو افتح متجراً تجارياً أو مكتباً عقارياً متكاملاً مع صفحة عامة مستقلة وإدارة منتجات وعقارات وتقييمات العملاء.',
  about_title: 'عن جزيرة سقطرى اليمنية وسوق سقطرى الإلكتروني (Socotra Market)',
  about_body:
    'تجمع منصة سوق سقطرى كل ما يهم سكان وزوار جزيرة سقطرى في اليمن من بيع وشراء في سوق المستعمل، أراضي وعقارات سقطرى في حديبو وقلنسية ودكسم ونوجد وعرعر، والمتاجر والمكاتب العقارية الموثقة، إلى جانب دليل تعريفي حول معالم وصور سقطرى وشجرة دم الأخوين الفريدة.',
};

export const DEFAULT_INVOICE_TEMPLATE: InvoiceTemplateSettings = {
  header_title: 'فاتورة بيع رسمية معتمدة',
  subtitle: 'منصة سوق سقطرى الإلكتروني – أرخبيل سقطرى، الجمهورية اليمنية',
  logo_url: '',
  stamp_text: 'معتمدة ومصروفة رسمياً من إدارة سوق سقطرى',
  company_address: 'حديبو – محافظة أرخبيل سقطرى – الجمهورية اليمنية',
  company_phone: '+967 770 000 000',
  company_email: 'support@socotra-markting.com',
  registration_no: 'SOCOTRA-MKT-2026',
  agreement_title: 'اتفاقية البيع والشروط الرسمية',
  agreement_terms:
    '1. تُعد هذه الفاتورة وثيقة رسمية معتمدة تثبت إتمام عملية البيع عبر منصة سوق سقطرى (Socotra Market) وتأكيد البائع والمشتري للبيانات والأسعار الموضحة أعلاه.\n2. يتحمل البائع/المتجر كامل المسؤولية عن مطابقة المنتج أو العقار للمواصفات المتفق عليها وتسليمه للمشتري بحالة سليمة.\n3. يلتزم المشتري بمعاينة السلعة عند الاستلام، وتكون المنصة جهة وسيطة وموثِّقة للعملية وفق سياسات سوق سقطرى.\n4. أي نزاع يُحل ودياً عبر إدارة سوق سقطرى أو وفق الأنظمة المعمول بها في الجمهورية اليمنية.',
  footer_note:
    'تم إصدار هذه الفاتورة إلكترونياً عبر منصة سوق سقطرى وهي صالحة ومعتمدة بعد توثيق الصرف من مدير المنصة.',
  show_stamp: true,
  show_signatures: true,
};

export const DEFAULT_ABOUT_PAGE: AboutPageSettings = {
  story_title: 'من نحن – قصة منصة سوق سقطرى (Socotra Market)',
  story_body:
    'انطلقت منصة سوق سقطرى (Socotra Market) لتكون الجسر الرقمي الأول والأكثر موثوقية لأهالي وزوار أرخبيل سقطرى في الجمهورية اليمنية. نجمع في مكان واحد سوق المستعمل، الأراضي السكنية والتجارية والزراعية، العقارات للبيع والإيجار، والمتاجر والمكاتب العقارية المعتمدة، مدعومة بخريطة القمر الصناعي المباشر ونظام الفواتير الرسمية المعتمدة.',
  vision:
    'أن نكون المنصة الاقتصادية والعقارية الأولى في جزيرة سقطرى واليمن التي تجمع بين سهولة التجارة الرقمية، الشفافية، وحماية البائع والمشتري بأعلى معايير الأمان.',
  mission:
    'تمكين الأفراد والتجار وأصحاب المكاتب العقارية في حديبو وقلنسية وكافة مناطق سقطرى من عرض منتجاتهم وعقاراتهم بأسلوب عصري موثوق، مع مراجعة إدارية لكل إعلان وفواتير رسمية معتمدة.',
  owner_name: 'مؤسس ومالك منصة سوق سقطرى',
  owner_title: 'المؤسس والمدير العام – Socotra Market',
  owner_photo_url: '',
  owner_bio:
    'أهلاً بكم في سوق سقطرى. أنشأنا هذه المنصة لخدمة أبناء جزيرة سقطرى وتسهيل البيع والشراء وتنظيم سوق العقارات والمتاجر المحلية بأمان وموثوقية عالية تليق بمكانة جزيرتنا الحبيبة.',
};

interface PlatformSettingsContextValue {
  identity: SiteIdentitySettings;
  homeContent: HomeContentSettings;
  invoiceTemplate: InvoiceTemplateSettings;
  aboutPage: AboutPageSettings;
  refreshSettings: () => Promise<void>;
}

const PlatformSettingsContext = createContext<PlatformSettingsContextValue>({
  identity: DEFAULT_IDENTITY,
  homeContent: DEFAULT_HOME_CONTENT,
  invoiceTemplate: DEFAULT_INVOICE_TEMPLATE,
  aboutPage: DEFAULT_ABOUT_PAGE,
  refreshSettings: async () => {},
});

export const PlatformSettingsProvider: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => {
  const [identity, setIdentity] = useState<SiteIdentitySettings>(DEFAULT_IDENTITY);
  const [homeContent, setHomeContent] =
    useState<HomeContentSettings>(DEFAULT_HOME_CONTENT);
  const [invoiceTemplate, setInvoiceTemplate] =
    useState<InvoiceTemplateSettings>(DEFAULT_INVOICE_TEMPLATE);
  const [aboutPage, setAboutPage] = useState<AboutPageSettings>(DEFAULT_ABOUT_PAGE);

  const refreshSettings = useCallback(async () => {
    try {
      const rows = await fetchPlatformSettings();
      const idRow = rows.find((r) => r.key === 'site_identity');
      if (idRow && idRow.value) {
        const v = idRow.value as Record<string, unknown>;
        setIdentity({
          name_ar: String(v.name_ar || DEFAULT_IDENTITY.name_ar),
          name_en: String(v.name_en || DEFAULT_IDENTITY.name_en),
          tagline: String(v.tagline || DEFAULT_IDENTITY.tagline),
          logo_url: String(v.logo_url || DEFAULT_IDENTITY.logo_url),
          support_phone: String(v.support_phone || ''),
          support_whatsapp: String(v.support_whatsapp || ''),
          support_email: String(v.support_email || ''),
          location_label: String(v.location_label || DEFAULT_IDENTITY.location_label),
          safety_title: String(v.safety_title || DEFAULT_IDENTITY.safety_title),
          safety_text: String(v.safety_text || DEFAULT_IDENTITY.safety_text),
          copyright_note: String(v.copyright_note || DEFAULT_IDENTITY.copyright_note),
        });
      }

      const homeRow = rows.find((r) => r.key === 'home_content');
      if (homeRow && homeRow.value) {
        const h = homeRow.value as Record<string, unknown>;
        setHomeContent({
          announcement_banner: String(h.announcement_banner || ''),
          hero_badge: String(h.hero_badge || DEFAULT_HOME_CONTENT.hero_badge),
          hero_title_main: String(
            h.hero_title_main || DEFAULT_HOME_CONTENT.hero_title_main
          ),
          hero_title_accent: String(
            h.hero_title_accent || DEFAULT_HOME_CONTENT.hero_title_accent
          ),
          hero_subtitle: String(
            h.hero_subtitle || DEFAULT_HOME_CONTENT.hero_subtitle
          ),
          hero_search_placeholder: String(
            h.hero_search_placeholder ||
              DEFAULT_HOME_CONTENT.hero_search_placeholder
          ),
          hero_cta_add: String(h.hero_cta_add || DEFAULT_HOME_CONTENT.hero_cta_add),
          hero_cta_browse: String(
            h.hero_cta_browse || DEFAULT_HOME_CONTENT.hero_cta_browse
          ),
          cta_title: String(h.cta_title || DEFAULT_HOME_CONTENT.cta_title),
          cta_subtitle: String(h.cta_subtitle || DEFAULT_HOME_CONTENT.cta_subtitle),
          about_title: String(h.about_title || DEFAULT_HOME_CONTENT.about_title),
          about_body: String(h.about_body || DEFAULT_HOME_CONTENT.about_body),
        });
      }

      const invRow = rows.find((r) => r.key === 'invoice_template');
      if (invRow && invRow.value) {
        const iv = invRow.value as Record<string, unknown>;
        setInvoiceTemplate({
          header_title: String(iv.header_title || DEFAULT_INVOICE_TEMPLATE.header_title),
          subtitle: String(iv.subtitle || DEFAULT_INVOICE_TEMPLATE.subtitle),
          logo_url: String(iv.logo_url || ''),
          stamp_text: String(iv.stamp_text || DEFAULT_INVOICE_TEMPLATE.stamp_text),
          company_address: String(iv.company_address || DEFAULT_INVOICE_TEMPLATE.company_address),
          company_phone: String(iv.company_phone || DEFAULT_INVOICE_TEMPLATE.company_phone),
          company_email: String(iv.company_email || DEFAULT_INVOICE_TEMPLATE.company_email),
          registration_no: String(iv.registration_no || DEFAULT_INVOICE_TEMPLATE.registration_no),
          agreement_title: String(iv.agreement_title || DEFAULT_INVOICE_TEMPLATE.agreement_title),
          agreement_terms: String(iv.agreement_terms || DEFAULT_INVOICE_TEMPLATE.agreement_terms),
          footer_note: String(iv.footer_note || DEFAULT_INVOICE_TEMPLATE.footer_note),
          show_stamp: iv.show_stamp !== false,
          show_signatures: iv.show_signatures !== false,
        });
      }

      const aboutRow = rows.find((r) => r.key === 'about_page');
      if (aboutRow && aboutRow.value) {
        const ab = aboutRow.value as Record<string, unknown>;
        setAboutPage({
          story_title: String(ab.story_title || DEFAULT_ABOUT_PAGE.story_title),
          story_body: String(ab.story_body || DEFAULT_ABOUT_PAGE.story_body),
          vision: String(ab.vision || DEFAULT_ABOUT_PAGE.vision),
          mission: String(ab.mission || DEFAULT_ABOUT_PAGE.mission),
          owner_name: String(ab.owner_name || DEFAULT_ABOUT_PAGE.owner_name),
          owner_title: String(ab.owner_title || DEFAULT_ABOUT_PAGE.owner_title),
          owner_photo_url: String(ab.owner_photo_url || ''),
          owner_bio: String(ab.owner_bio || DEFAULT_ABOUT_PAGE.owner_bio),
        });
      }
    } catch {
      // Keep defaults safely
    }
  }, []);

  useEffect(() => {
    refreshSettings();
  }, [refreshSettings]);

  return (
    <PlatformSettingsContext.Provider
      value={{ identity, homeContent, invoiceTemplate, aboutPage, refreshSettings }}
    >
      {children}
    </PlatformSettingsContext.Provider>
  );
};

export function usePlatformSettings() {
  return useContext(PlatformSettingsContext);
}
