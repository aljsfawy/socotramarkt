import React from 'react';
import { Link } from 'react-router-dom';
import { LayoutGrid, MapPin, ShieldCheck } from 'lucide-react';
import { BrandLogo } from '../ui/BrandLogo';
import { usePlatformSettings } from '../../contexts/PlatformSettingsContext';
import { useSectionsDrawer } from './SectionsDrawer';

export const Footer: React.FC = () => {
  const { identity } = usePlatformSettings();
  const { openDrawer: openSections } = useSectionsDrawer();

  return (
    <footer className="relative mt-16 overflow-hidden bg-gradient-to-b from-[#0C5A2B] via-[#094722] to-[#073319] pb-20 text-white lg:pb-0">
      {/* Signature Organic Curved Wave Top Divider */}
      <svg
        viewBox="0 0 1440 54"
        preserveAspectRatio="none"
        className="pointer-events-none block h-8 w-full sm:h-11"
        aria-hidden="true"
      >
        <path
          d="M0,0 L1440,0 L1440,18 Q720,66 0,18 Z"
          fill="var(--color-bg)"
        />
      </svg>
      <div className="container-market py-11">
        <div className="grid grid-cols-1 gap-10 md:grid-cols-2 lg:grid-cols-4">
          {/* Brand & About */}
          <div className="space-y-4">
            <BrandLogo inverted />
            <p className="text-sm leading-relaxed text-white/75">
              {identity.tagline}
            </p>
            {(identity.support_phone || identity.support_email) && (
              <div className="space-y-1 text-xs text-white/75">
                {identity.support_phone && (
                  <p className="font-latin">هاتف الدعم: {identity.support_phone}</p>
                )}
                {identity.support_email && (
                  <p className="font-latin">{identity.support_email}</p>
                )}
              </div>
            )}
            <div className="inline-flex items-center gap-2 rounded-xl bg-white/10 px-3 py-1.5 text-xs font-semibold text-[#E9A83A]">
              <MapPin className="h-4 w-4" />
              <span>{identity.location_label}</span>
            </div>
          </div>

          {/* All Sections Together */}
          <div>
            <h3 className="mb-4 text-base font-extrabold text-white">
              أقسام سوق سقطرى
            </h3>
            <ul className="space-y-2.5 text-sm text-white/75">
              <li>
                <button
                  type="button"
                  onClick={openSections}
                  className="inline-flex items-center gap-2 rounded-xl bg-white/10 px-3 py-2 text-xs font-extrabold text-[#E9A83A] transition hover:bg-white/20"
                >
                  <LayoutGrid className="h-4 w-4" />
                  عرض جميع الأقسام معاً (20 قسماً)
                </button>
              </li>
              <li>
                <Link to="/section/used" className="transition-colors hover:text-[#E9A83A]">
                  سوق المستعمل والأجهزة والسيارات
                </Link>
              </li>
              <li>
                <Link to="/section/lands" className="transition-colors hover:text-[#E9A83A]">
                  الأراضي والعقارات (بيع وإيجار)
                </Link>
              </li>
              <li>
                <Link to="/section/electronics" className="transition-colors hover:text-[#E9A83A]">
                  الإلكترونيات والملابس والتموينات
                </Link>
              </li>
              <li>
                <Link to="/section/services" className="transition-colors hover:text-[#E9A83A]">
                  الخدمات والوظائف والسياحة والصيد
                </Link>
              </li>
            </ul>
          </div>

          {/* Quick Actions */}
          <div>
            <h3 className="mb-4 text-base font-extrabold text-white">
              روابط سريعة
            </h3>
            <ul className="space-y-2.5 text-sm text-white/75">
              <li>
                <Link to="/about" className="transition-colors hover:text-[#E9A83A]">
                  عن المنصة ومن نحن
                </Link>
              </li>
              <li>
                <Link to="/app" className="font-bold text-[#E9A83A] transition-colors hover:underline">
                  تحميل تطبيق سوق سقطرى الرسمي (أندرويد APK وآيفون)
                </Link>
              </li>
              <li>
                <Link to="/markets" className="transition-colors hover:text-[#E9A83A]">
                  أسعار الصرف في اليمن والذهب والفضة عالمياً
                </Link>
              </li>
              <li>
                <Link to="/map" className="transition-colors hover:text-[#E9A83A]">
                  خريطة سقطرى بالقمر الصناعي المباشر
                </Link>
              </li>
              <li>
                <Link to="/stores" className="transition-colors hover:text-[#E9A83A]">
                  المتاجر والمكاتب العقارية
                </Link>
              </li>
              <li>
                <Link to="/stores/new?kind=business_store" className="transition-colors hover:text-[#E9A83A]">
                  افتح متجرك الآن
                </Link>
              </li>
              <li>
                <Link to="/stores/new?kind=real_estate_office" className="transition-colors hover:text-[#E9A83A]">
                  سجّل مكتبك العقاري
                </Link>
              </li>
              <li>
                <Link to="/socotra-guide" className="transition-colors hover:text-[#E9A83A]">
                  دليل جزيرة سقطرى وشجرة دم الأخوين
                </Link>
              </li>
              <li>
                <Link to="/dashboard" className="transition-colors hover:text-[#E9A83A]">
                  لوحة المستخدم وإعلاناتي
                </Link>
              </li>
            </ul>
          </div>

          {/* Safety & Trust */}
          <div>
            <h3 className="mb-4 text-base font-extrabold text-white">
              معايير الأمان والموثوقية
            </h3>
            <div className="space-y-3 rounded-2xl border border-white/15 bg-white/5 p-4 text-xs leading-relaxed text-white/80">
              <div className="flex items-center gap-2 font-bold text-[#E9A83A]">
                <ShieldCheck className="h-4 w-4 shrink-0" />
                <span>{identity.safety_title}</span>
              </div>
              <p>{identity.safety_text}</p>
            </div>
          </div>
        </div>

        <div className="mt-10 flex flex-col items-center justify-between gap-3 border-t border-white/15 pt-6 text-xs text-white/65 sm:flex-row">
          <p>
            © {new Date().getFullYear()} {identity.name_ar} (<span className="font-latin">{identity.name_en}</span>). جميع الحقوق محفوظة.
          </p>
          <div className="flex flex-wrap items-center gap-4 text-xs">
            <Link to="/?welcome=1" className="transition-colors hover:text-[#E9A83A]">
              الجولة الترحيبية
            </Link>
            <Link to="/about" className="transition-colors hover:text-[#E9A83A]">
              من نحن
            </Link>
            <Link to="/terms" className="transition-colors hover:text-[#E9A83A]">
              الشروط والأحكام
            </Link>
            <Link to="/privacy" className="transition-colors hover:text-[#E9A83A]">
              سياسة الخصوصية
            </Link>
            <Link to="/contact" className="transition-colors hover:text-[#E9A83A]">
              تواصل معنا
            </Link>
          </div>
          <p className="font-latin">{identity.copyright_note}</p>
        </div>
      </div>
    </footer>
  );
};
