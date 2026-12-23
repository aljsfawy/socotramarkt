import React from 'react';
import { Link } from 'react-router-dom';
import {
  FileText,
  Mail,
  MapPin,
  MessageCircle,
  Phone,
  ShieldCheck,
} from 'lucide-react';
import { usePlatformSettings } from '../contexts/PlatformSettingsContext';
import { useSeo } from '../hooks/useSeo';
import { PageTransition } from '../components/motion/MotionPrimitives';
import { Button } from '../components/ui/Button';

export const PrivacyPolicyPage: React.FC = () => {
  const { identity } = usePlatformSettings();
  useSeo({
    title: `سياسة الخصوصية | ${identity.name_ar}`,
    description: `تعرف على كيفية حماية بيانات المستخدمين، الإعلانات، المتاجر، والفواتير الرسمية في منصة ${identity.name_ar} – جزيرة سقطرى.`,
  });

  return (
    <PageTransition className="container-market max-w-4xl py-10">
      <div className="surface-card space-y-6 p-6 sm:p-10">
        <div className="flex items-center gap-3 border-b border-[#E6EFE8] pb-5">
          <div className="socotra-pill-green flex h-12 w-12 items-center justify-center rounded-2xl text-[#FFE066]">
            <ShieldCheck className="h-6 w-6" />
          </div>
          <div>
            <h1 className="text-2xl font-black text-[#0D5229]">
              سياسة الخصوصية وحماية البيانات
            </h1>
            <p className="text-xs text-[#616E6A]">
              منصة {identity.name_ar} ({identity.name_en}) – {identity.location_label}
            </p>
          </div>
        </div>

        <div className="space-y-5 text-sm leading-8 text-[#252B29]">
          <section className="space-y-2">
            <h2 className="text-base font-extrabold text-[#123D32]">
              1. البيانات التي نجمعها
            </h2>
            <p>
              نجمع فقط البيانات الضرورية لتشغيل المنصة بأمان وموثوقية: الاسم، البريد
              الإلكتروني، رقم الجوال/واتساب، المنطقة داخل جزيرة سقطرى، بيانات
              الإعلانات والمتاجر، وسجل الطلبات والفواتير الرسمية المعتمدة.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-base font-extrabold text-[#123D32]">
              2. حماية خصوصية المستخدمين وقواعد الأمان
            </h2>
            <p>
              تخضع جميع البيانات لحماية صارمة على مستوى قاعدة البيانات (Row Level
              Security)، ولا يظهر بريدك الإلكتروني أو صلاحياتك لأي زائر غير مصرح
              له. كما تُحمى المنصة بنظام رصد سيبراني ضد محاولات الاختراق والتلاعب.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-base font-extrabold text-[#123D32]">
              3. الموقع الجغرافي والخريطة الفضائية
            </h2>
            <p>
              يُستخدم تحديد الموقع (GPS) فقط عند طلبك الصريح لتحديد موقع عقارك أو
              أرضك أو متجرك على خريطة سقطرى، ولا يتم تتبع موقعك في الخلفية مطلقاً.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-base font-extrabold text-[#0D5229]">
              4. حقوقك في تعديل أو حذف حسابك وبياناتك نهائياً
            </h2>
            <p>
              يمكنك في أي وقت تعديل ملفك الشخصي أو حذف إعلاناتك أو إرسال{' '}
              <strong>طلب حذف الحساب وإزالة البيانات نهائياً</strong> مباشرة من داخل
              التطبيق عبر المسار:{' '}
              <Link to="/dashboard?tab=profile" className="font-extrabold text-[#127A37] underline">
                حسابي ← الملف الشخصي ← طلب حذف الحساب
              </Link>
              ، أو بالتواصل المباشر عبر البريد الرسمي{' '}
              <span className="font-latin font-bold" dir="ltr">
                {identity.support_email || 'mhmdaljsfawy@gmail.com'}
              </span>
              . تُعالج طلبات حذف الحساب خلال مدة أقصاها 7 أيام عمل وتُحذف جميع بيانات
              الملف الشخصي والإعلانات والصور المرتبطة بها نهائياً (باستثناء السجلات
              المالية المطلوبة قانونياً للفواتير المعتمدة).
            </p>
          </section>
        </div>

        <div className="flex flex-wrap gap-3 border-t border-[#EDF2EE] pt-5">
          <Link to="/terms">
            <Button variant="outline" size="sm">
              الشروط والأحكام
            </Button>
          </Link>
          <Link to="/contact">
            <Button variant="primary" size="sm">
              تواصل مع إدارة المنصة
            </Button>
          </Link>
        </div>
      </div>
    </PageTransition>
  );
};

export const TermsPage: React.FC = () => {
  const { identity, invoiceTemplate } = usePlatformSettings();
  useSeo({
    title: `الشروط والأحكام | ${identity.name_ar}`,
    description: `الشروط والأحكام الرسمية لاستخدام منصة ${identity.name_ar} للبيع والشراء والأراضي والعقارات والمتاجر والفواتير في جزيرة سقطرى.`,
  });

  return (
    <PageTransition className="container-market max-w-4xl py-10">
      <div className="surface-card space-y-6 p-6 sm:p-10">
        <div className="flex items-center gap-3 border-b border-[#E6EFE8] pb-5">
          <div className="socotra-pill-green flex h-12 w-12 items-center justify-center rounded-2xl text-[#FFE066]">
            <FileText className="h-6 w-6" />
          </div>
          <div>
            <h1 className="text-2xl font-black text-[#0D5229]">
              الشروط والأحكام الرسمية
            </h1>
            <p className="text-xs text-[#616E6A]">
              منصة {identity.name_ar} ({identity.name_en}) – الجمهورية اليمنية
            </p>
          </div>
        </div>

        <div className="space-y-5 text-sm leading-8 text-[#252B29]">
          <section className="space-y-2">
            <h2 className="text-base font-extrabold text-[#123D32]">
              1. سياسة نشر ومراجعة الإعلانات
            </h2>
            <p>
              تخضع جميع الإعلانات (سوق المستعمل، الأراضي، العقارات للبيع والإيجار)
              والمتاجر والمكاتب العقارية للمراجعة الإدارية قبل النشر. يحق لإدارة
              المنصة رفض أو حذف أي إعلان مخالف أو يحتوي على معلومات مضللة أو غير
              حقيقية.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-base font-extrabold text-[#123D32]">
              2. الأراضي والعقارات ووثائق الملكية
            </h2>
            <p>
              يتحمل المعلن أو المكتب العقاري كامل المسؤولية القانونية عن صحة
              المساحة، والموقع الجغرافي، وحالة وثائق الملكية (البصيرة/العقد). يُنصح
              المشتري دائماً بالمعاينة الميدانية والتحقق الرسمي قبل إتمام المبايعة.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-base font-extrabold text-[#123D32]">
              3. الطلبات، الحوالات المحلية، والفواتير الرسمية (PDF)
            </h2>
            <p className="whitespace-pre-line rounded-2xl border border-[#DCE4DF] bg-[#F6F7F5] p-4 text-xs leading-7">
              {invoiceTemplate.agreement_terms}
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-base font-extrabold text-[#123D32]">
              4. التزامات أصحاب المتاجر والمكاتب العقارية
            </h2>
            <p>
              يلتزم صاحب المتجر بتحديث الكميات والأسعار بدقة، والرد على طلبات
              العملاء بمهنية، وتأكيد البيع فور إتمام الصفقة ليتم خصم المخزون
              وإصدار الفاتورة الرسمية المعتمدة من الإدارة.
            </p>
          </section>
        </div>

        <div className="flex flex-wrap gap-3 border-t border-[#EDF2EE] pt-5">
          <Link to="/privacy">
            <Button variant="outline" size="sm">
              سياسة الخصوصية
            </Button>
          </Link>
          <Link to="/contact">
            <Button variant="primary" size="sm">
              تواصل معنا
            </Button>
          </Link>
        </div>
      </div>
    </PageTransition>
  );
};

export const ContactSupportPage: React.FC = () => {
  const { identity, invoiceTemplate } = usePlatformSettings();
  useSeo({
    title: `تواصل معنا ومركز الدعم | ${identity.name_ar}`,
    description: `تواصل مباشرة مع إدارة ${identity.name_ar} في جزيرة سقطرى للدعم الفني، توثيق المتاجر والمكاتب العقارية، واعتماد الإعلانات والفواتير.`,
  });

  const phone = identity.support_phone || invoiceTemplate.company_phone;
  const whatsapp = identity.support_whatsapp || phone;
  const email = identity.support_email || invoiceTemplate.company_email;
  const cleanWa = whatsapp.replace(/[^\d]/g, '');

  return (
    <PageTransition className="container-market max-w-4xl py-10">
      <div className="surface-card space-y-6 p-6 sm:p-10">
        <div className="border-b border-[#EDF2EE] pb-5">
          <h1 className="text-2xl font-black text-[#123D32]">
            تواصل معنا – إدارة {identity.name_ar}
          </h1>
          <p className="mt-1 text-sm text-[#616E6A]">
            فريق إدارة سوق سقطرى جاهز لمساعدتك في توثيق متجرك أو مكتبك العقاري،
            مراجعة إعلاناتك، واعتماد الفواتير الرسمية.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="rounded-2xl border border-[#DCE4DF] bg-[#F6F7F5] p-5 space-y-2">
            <div className="flex items-center gap-2 text-sm font-extrabold text-[#123D32]">
              <MessageCircle className="h-5 w-5 text-[#208568]" />
              الدردشة المباشرة داخل المنصة
            </div>
            <p className="text-xs leading-relaxed text-[#616E6A]">
              راسل مدير المنصة مباشرة من داخل حسابك مع إشعارات فورية.
            </p>
            <Link to="/messages" className="inline-block pt-1">
              <Button variant="primary" size="sm">
                فتح المحادثة المباشرة
              </Button>
            </Link>
          </div>

          <div className="rounded-2xl border border-[#DCE4DF] bg-[#F6F7F5] p-5 space-y-2">
            <div className="flex items-center gap-2 text-sm font-extrabold text-[#123D32]">
              <Phone className="h-5 w-5 text-[#208568]" />
              الاتصال الهاتفي وواتساب
            </div>
            <p className="font-latin text-sm font-bold text-[#123D32]" dir="ltr">
              {phone || 'حديبو – جزيرة سقطرى'}
            </p>
            <div className="flex flex-wrap gap-2 pt-1">
              {phone && (
                <a href={`tel:${phone}`}>
                  <Button variant="outline" size="sm">
                    اتصال مباشر
                  </Button>
                </a>
              )}
              {cleanWa && (
                <a
                  href={`https://wa.me/${cleanWa}`}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  <Button variant="secondary" size="sm">
                    مراسلة واتساب
                  </Button>
                </a>
              )}
            </div>
          </div>

          <div className="rounded-2xl border border-[#DCE4DF] bg-[#F6F7F5] p-5 space-y-2">
            <div className="flex items-center gap-2 text-sm font-extrabold text-[#123D32]">
              <Mail className="h-5 w-5 text-[#208568]" />
              البريد الإلكتروني الرسمي
            </div>
            <p className="font-latin text-sm font-bold text-[#123D32]" dir="ltr">
              {email}
            </p>
            <a href={`mailto:${email}`} className="inline-block pt-1">
              <Button variant="outline" size="sm">
                إرسال رسالة بريدية
              </Button>
            </a>
          </div>

          <div className="rounded-2xl border border-[#DCE4DF] bg-[#F6F7F5] p-5 space-y-2">
            <div className="flex items-center gap-2 text-sm font-extrabold text-[#123D32]">
              <MapPin className="h-5 w-5 text-[#208568]" />
              العنوان والمقر
            </div>
            <p className="text-xs font-bold leading-relaxed text-[#252B29]">
              {invoiceTemplate.company_address || identity.location_label}
            </p>
            <Link to="/map" className="inline-block pt-1">
              <Button variant="outline" size="sm">
                عرض خريطة سقطرى المباشرة
              </Button>
            </Link>
          </div>
        </div>
      </div>
    </PageTransition>
  );
};
