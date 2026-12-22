import React from 'react';
import { Link } from 'react-router-dom';
import {
  BadgeCheck,
  Building2,
  Camera,
  Compass,
  Eye,
  FileCheck2,
  MapPin,
  MessageCircle,
  Quote,
  Satellite,
  ShieldCheck,
  Sparkles,
  Store,
  Target,
  User as UserIcon,
} from 'lucide-react';
import { usePlatformSettings } from '../contexts/PlatformSettingsContext';
import { useAuth } from '../contexts/AuthContext';
import { useSeo } from '../hooks/useSeo';
import {
  PageTransition,
  RevealOnScroll,
} from '../components/motion/MotionPrimitives';
import { Button } from '../components/ui/Button';

export const AboutPage: React.FC = () => {
  const { identity, aboutPage } = usePlatformSettings();
  const { isSuperAdmin } = useAuth();

  useSeo({
    title: `من نحن وعن المنصة | ${identity.name_ar} – ${identity.name_en}`,
    description: aboutPage.story_body,
  });

  const officialLogo = identity.logo_url || '/socotra-logo.jpg';

  const pillars = [
    {
      icon: Store,
      title: 'سوق متكامل ومتاجر موثقة',
      desc: 'سوق المستعمل، الأراضي، العقارات للبيع والإيجار، وصفحات مستقلة للمتاجر والمكاتب العقارية في سقطرى.',
    },
    {
      icon: Satellite,
      title: 'خريطة القمر الصناعي المباشر',
      desc: 'معاينة حقيقية للأراضي والعقارات والمتاجر فوق التصوير الفضائي لجزيرة سقطرى مع الرادار والطقس المباشر.',
    },
    {
      icon: FileCheck2,
      title: 'فواتير رسمية معتمدة (PDF)',
      desc: 'توثيق عمليات البيع وإصدار فواتير رسمية بشعار المنصة وختم الإدارة مع دعم الحوالات المحلية (الكريمي والعمقي).',
    },
    {
      icon: ShieldCheck,
      title: 'أمان عالٍ ومراجعة إدارية',
      desc: 'مراجعة كل إعلان ومتجر قبل النشر، وحماية سيبرانية متقدمة لبيانات المستخدمين وحساباتهم.',
    },
  ];

  return (
    <PageTransition className="pb-16">
      {/* Signature Scenic Socotra About Hero */}
      <section className="relative overflow-hidden bg-[#0B5D28] py-14 text-white sm:py-20">
        <img
          src="/sections/socotra-banner.jpg"
          alt="جزيرة سقطرى"
          className="pointer-events-none absolute inset-0 h-full w-full object-cover object-[20%_35%] opacity-35"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0"
          style={{
            background:
              'linear-gradient(125deg, rgba(11,93,40,0.92) 0%, rgba(21,127,55,0.82) 55%, rgba(46,169,63,0.72) 100%)',
          }}
        />
        <svg
          viewBox="0 0 1440 48"
          preserveAspectRatio="none"
          className="pointer-events-none absolute -bottom-[1px] left-0 h-7 w-full sm:h-10"
          aria-hidden="true"
        >
          <path d="M0,48 L0,24 Q720,-18 1440,24 L1440,48 Z" fill="var(--color-bg)" />
        </svg>
        <div className="container-market relative z-10">
          <div className="flex flex-col items-center gap-8 text-center lg:flex-row lg:items-center lg:justify-between lg:text-right">
            <div className="max-w-2xl space-y-4">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-[#E9A83A]/35 bg-white/10 px-4 py-1.5 text-xs font-extrabold text-[#E9A83A]">
                <MapPin className="h-3.5 w-3.5" />
                {identity.location_label}
              </span>
              <h1 className="text-3xl font-black leading-tight sm:text-5xl">
                {aboutPage.story_title}
              </h1>
              <p className="text-sm leading-8 text-white/85 sm:text-base">
                {aboutPage.story_body}
              </p>
              <div className="flex flex-wrap justify-center gap-3 pt-2 lg:justify-start">
                <Link to="/map">
                  <Button
                    variant="accent"
                    icon={<Satellite className="h-4 w-4" />}
                  >
                    استكشف خريطة سقطرى المباشرة
                  </Button>
                </Link>
                <Link to="/contact">
                  <Button
                    variant="ghost"
                    className="border border-white/25 bg-white/10 text-white hover:bg-white/20 hover:text-white"
                    icon={<MessageCircle className="h-4 w-4" />}
                  >
                    تواصل مع الإدارة
                  </Button>
                </Link>
              </div>
            </div>

            {/* Official Logo Showcase Card */}
            <div className="shrink-0">
              <div className="relative overflow-hidden rounded-3xl border-2 border-[#E9A83A]/55 bg-[#06120E] p-4 shadow-2xl">
                <img
                  src={officialLogo}
                  alt={`شعار ${identity.name_ar} الرسمي`}
                  className="h-48 w-64 object-contain sm:h-56 sm:w-80"
                />
                <div className="mt-3 flex items-center justify-between border-t border-white/10 pt-2.5 text-xs">
                  <span className="font-extrabold text-[#E9A83A]">
                    الشعار الرسمي المعتمد
                  </span>
                  <span className="font-latin font-bold text-white/75">
                    {identity.name_en}
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Platform Owner / Founder Section */}
      <section className="container-market py-12 sm:py-16">
        <RevealOnScroll>
          <div className="surface-card overflow-hidden p-6 sm:p-10">
            <div className="mb-6 flex flex-wrap items-center justify-between gap-3 border-b border-[#EDF2EE] pb-4">
              <div>
                <span className="inline-flex items-center gap-1.5 text-xs font-extrabold text-[#208568]">
                  <Sparkles className="h-4 w-4 text-[#E9A83A]" />
                  قيادة وإدارة المنصة
                </span>
                <h2 className="section-heading mt-1">مؤسس ومالك المنصة</h2>
              </div>

              {isSuperAdmin && (
                <Link to="/admin?tab=settings">
                  <Button
                    variant="outline"
                    size="sm"
                    icon={<Camera className="h-4 w-4 text-[#208568]" />}
                  >
                    رفع / تعديل صورة وبيانات مالك المنصة
                  </Button>
                </Link>
              )}
            </div>

            <div className="grid grid-cols-1 items-center gap-8 md:grid-cols-12">
              {/* Owner Portrait */}
              <div className="flex flex-col items-center md:col-span-4">
                <div className="relative h-64 w-64 overflow-hidden rounded-3xl border-4 border-[#123D32]/15 bg-gradient-to-br from-[#123D32] to-[#208568] shadow-card">
                  {aboutPage.owner_photo_url ? (
                    <img
                      src={aboutPage.owner_photo_url}
                      alt={aboutPage.owner_name}
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <div className="flex h-full w-full flex-col items-center justify-center gap-2 p-6 text-center text-white">
                      <div className="flex h-20 w-20 items-center justify-center rounded-full bg-white/15 text-[#E9A83A]">
                        <UserIcon className="h-10 w-10" />
                      </div>
                      <p className="text-sm font-extrabold">صورة مالك المنصة</p>
                      <p className="text-[11px] text-white/75">
                        يمكن لمدير المنصة رفع صورته الرسمية من إعدادات المنصة
                      </p>
                    </div>
                  )}
                </div>

                <div className="mt-4 text-center">
                  <div className="inline-flex items-center gap-1.5 text-lg font-black text-[#123D32]">
                    <span>{aboutPage.owner_name}</span>
                    <BadgeCheck className="h-5 w-5 text-[#208568]" />
                  </div>
                  <p className="text-xs font-bold text-[#616E6A]">
                    {aboutPage.owner_title}
                  </p>
                </div>
              </div>

              {/* Owner Message & Vision/Mission */}
              <div className="space-y-5 md:col-span-8">
                <div className="relative rounded-2xl border border-[#DCE4DF] bg-[#F6F7F5] p-6">
                  <Quote className="mb-2 h-7 w-7 text-[#E9A83A]" />
                  <p className="text-sm leading-8 font-medium text-[#252B29] sm:text-base">
                    {aboutPage.owner_bio}
                  </p>
                </div>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div className="rounded-2xl border border-[#DCE4DF] bg-white p-5">
                    <div className="mb-2 flex items-center gap-2 text-sm font-extrabold text-[#123D32]">
                      <Eye className="h-5 w-5 text-[#208568]" />
                      رؤيتنا
                    </div>
                    <p className="text-xs leading-7 text-[#616E6A]">
                      {aboutPage.vision}
                    </p>
                  </div>

                  <div className="rounded-2xl border border-[#DCE4DF] bg-white p-5">
                    <div className="mb-2 flex items-center gap-2 text-sm font-extrabold text-[#123D32]">
                      <Target className="h-5 w-5 text-[#E9A83A]" />
                      رسالتنا
                    </div>
                    <p className="text-xs leading-7 text-[#616E6A]">
                      {aboutPage.mission}
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </RevealOnScroll>
      </section>

      {/* Core Pillars */}
      <section className="container-market pb-10">
        <div className="mb-6 text-center">
          <h2 className="section-heading">لماذا {identity.name_ar}؟</h2>
          <p className="mt-1 text-xs text-[#616E6A]">
            منظومة تقنية متكاملة صُممت خصيصاً لجزيرة سقطرى
          </p>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {pillars.map((item) => {
            const Icon = item.icon;
            return (
              <div key={item.title} className="surface-card space-y-3 p-5">
                <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[#E9F5F0] text-[#123D32]">
                  <Icon className="h-5 w-5" />
                </div>
                <h3 className="text-sm font-extrabold text-[#123D32]">
                  {item.title}
                </h3>
                <p className="text-xs leading-6 text-[#616E6A]">{item.desc}</p>
              </div>
            );
          })}
        </div>
      </section>

      {/* Bottom CTA */}
      <section className="container-market">
        <div className="surface-card flex flex-col items-center justify-between gap-4 bg-[#E9F5F0]/60 p-6 text-center sm:flex-row sm:text-right">
          <div className="space-y-1">
            <h3 className="text-lg font-black text-[#123D32]">
              انضم إلى مجتمع {identity.name_ar} اليوم
            </h3>
            <p className="text-xs text-[#616E6A]">
              أضف إعلانك الأول أو افتح متجرك ومكتبك العقاري الموثق في جزيرة سقطرى.
            </p>
          </div>
          <div className="flex flex-wrap justify-center gap-2">
            <Link to="/listings/new">
              <Button variant="primary" size="sm" icon={<Compass className="h-4 w-4" />}>
                أضف إعلانك
              </Button>
            </Link>
            <Link to="/stores/new">
              <Button variant="accent" size="sm" icon={<Building2 className="h-4 w-4" />}>
                افتح متجرك الآن
              </Button>
            </Link>
          </div>
        </div>
      </section>
    </PageTransition>
  );
};
