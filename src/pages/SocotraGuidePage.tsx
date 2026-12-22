import React from 'react';
import { Link } from 'react-router-dom';
import {
  Building2,
  Compass,
  Map,
  MapPin,
  ShoppingBag,
  Sparkles,
  Store,
  Trees,
} from 'lucide-react';
import { useSeo } from '../hooks/useSeo';
import { SocotraMap } from '../components/listings/SocotraMap';
import { Button } from '../components/ui/Button';
import {
  PageTransition,
  RevealOnScroll,
} from '../components/motion/MotionPrimitives';

const LANDMARKS = [
  {
    name: 'شجرة دم الأخوين في هضبة دكسم (Dragon’s Blood Tree)',
    region: 'دكسم – جزيرة سقطرى، اليمن',
    desc: 'أشهر رموز جزيرة سقطرى اليمنية وموقع التراث العالمي لليونسكو؛ شجرة نادرة لا تنمو طبيعياً إلا في أرخبيل سقطرى وتشتهر بمظلتها الفريدة وراتنجها الأحمر النادر.',
    tags: ['شجرة دم الأخوين', 'صور سقطرى', 'دكسم', 'Dragon Blood Tree'],
  },
  {
    name: 'شاطئ وبحيرة قلنسية وديطوح (Qalansiyah & Detwah)',
    region: 'قلنسية – غرب جزيرة سقطرى',
    desc: 'من أجمل شواطئ اليمن والعالم بمياهها الفيروزية ورمالها البيضاء النقية، وتُعد قلنسية ثاني أكبر مدن جزيرة سقطرى ومركزاً حيوياً للتجارة والسياحة.',
    tags: ['قلنسية', 'صورة سقطرى', 'شواطئ سقطرى', 'سياحة اليمن'],
  },
  {
    name: 'مدينة حديبو العاصمة الاقتصادية لسقطرى (Hadibo)',
    region: 'حديبو – شمال جزيرة سقطرى',
    desc: 'المركز الإداري والتجاري الرئيسي في جزيرة سقطرى، حيث تتركز المتاجر الإلكترونية، الأسواق المحلية، المكاتب العقارية، وخدمات الإيجار والمستعمل.',
    tags: ['حديبو', 'سوق سقطرى', 'متاجر سقطرى', 'عقارات حديبو'],
  },
  {
    name: 'كثبان عرعر وسهل نوجد وشاطئ شوعب',
    region: 'عرعر ونوجد وشوعب – سقطرى',
    desc: 'لوحات طبيعية استثنائية تجمع بين الكثبان الرملية البيضاء العملاقة، الينابيع العذبة، والجبال الشاهقة مثل جبال حجهر.',
    tags: ['عرعر', 'نوجد', 'شوعب', 'طبيعة سقطرى'],
  },
];

const FAQS = [
  {
    q: 'ما هو سوق سقطرى (Socotra Market)؟',
    a: 'سوق سقطرى هو المنصة الإلكترونية المحلية الأولى في جزيرة سقطرى – اليمن لبيع وشراء المنتجات المستعملة، الأراضي، العقارات للبيع والإيجار، وفتح المتاجر الإلكترونية والمكاتب العقارية الموثقة.',
  },
  {
    q: 'أين تقع شجرة دم الأخوين في جزيرة سقطرى؟',
    a: 'تنتشر شجرة دم الأخوين النادرة في المرتفعات الوسطى لجزيرة سقطرى اليمنية، وخاصة في هضبة دكسم وغابة فرمهين وجبال حجهر.',
  },
  {
    q: 'كيف أشتري أرضاً أو أستأجر شقة في جزيرة سقطرى؟',
    a: 'يمكنك تصفح قسم الأراضي أو العقارات للبيع أو العقارات للإيجار في سوق سقطرى، وتصفية النتائج حسب المنطقة (حديبو، قلنسية، قاضب، موري، نوجد، دكسم) مع معاينة المساحة ووثائق الملكية والموقع على خريطة سقطرى والتواصل المباشر مع المعلن أو المكتب العقاري.',
  },
  {
    q: 'هل يمكنني فتح متجر إلكتروني أو مكتب عقاري في سوق سقطرى؟',
    a: 'نعم، يتيح سوق سقطرى لكل تاجر أو مكتب عقاري في سقطرى فتح متجره المستقل مجاناً مع لوحة تحكم لإدارة المنتجات والعقارات وتوثيق المتجر.',
  },
];

export const SocotraGuidePage: React.FC = () => {
  useSeo({
    title: 'جزيرة سقطرى اليمن – شجرة دم الأخوين، صور ومعالم سقطرى ودليل سوق سقطرى',
    description:
      'اكتشف جزيرة سقطرى في اليمن: شجرة دم الأخوين، صور ومعالم دكسم وقلنسية وحديبو وعرعر، وتسوّق عبر سوق سقطرى (Socotra Market) للأراضي والعقارات والمستعمل والمتاجر.',
    keywords:
      'سقطرى, جزيرة سقطرى, صورة سقطرى, صور سقطرى, شجرة دم الأخوين, اليمن, سوق سقطرى, سوق, حديبو, قلنسية, دكسم, عقارات سقطرى, أراضي سقطرى, Socotra Island, Dragon Blood Tree, Socotra Market',
  });

  const faqJsonLd = {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: FAQS.map((item) => ({
      '@type': 'Question',
      name: item.q,
      acceptedAnswer: {
        '@type': 'Answer',
        text: item.a,
      },
    })),
  };

  return (
    <PageTransition className="pb-14">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(faqJsonLd) }}
      />

      {/* Signature Scenic Socotra Guide Hero */}
      <section className="relative overflow-hidden bg-[#0B5D28] py-14 text-white sm:py-20">
        <img
          src="/sections/socotra-banner.jpg"
          alt="دليل جزيرة سقطرى وشجرة دم الأخوين"
          className="pointer-events-none absolute inset-0 h-full w-full object-cover object-[20%_35%] opacity-40"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0"
          style={{
            background:
              'linear-gradient(125deg, rgba(11,93,40,0.88) 0%, rgba(21,127,55,0.78) 55%, rgba(46,169,63,0.68) 100%)',
          }}
        />
        <div className="container-market relative z-10 max-w-5xl text-center">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-4 py-1.5 text-xs font-extrabold text-[#E9A83A]">
            <Trees className="h-4 w-4" />
            دليل جزيرة سقطرى – الجمهورية اليمنية (Socotra Island, Yemen)
          </span>
          <h1 className="mt-4 text-3xl font-black leading-tight sm:text-5xl">
            جزيرة سقطرى اليمنية:{' '}
            <span className="text-[#E9A83A]">شجرة دم الأخوين</span>، الطبيعة،
            وسوق سقطرى الإلكتروني
          </h1>
          <p className="mx-auto mt-4 max-w-3xl text-sm leading-8 text-white/85 sm:text-base">
            تُعد جزيرة سقطرى درّة المحيط الهندي وأحد أهم مواقع التراث الطبيعي
            العالمي في اليمن، تشتهر بشجرة دم الأخوين الفريدة وشواطئ قلنسية
            وشوعب وهضبة دكسم. ومن قلب حديبو نقدم لكم منصة{' '}
            <strong>سوق سقطرى (Socotra Market)</strong> لخدمة أهالي وزوار
            الجزيرة في التجارة والعقارات والأراضي والمتاجر المحلية.
          </p>

          <div className="mt-7 flex flex-wrap justify-center gap-3">
            <Link to="/section/used">
              <Button variant="accent" icon={<ShoppingBag className="h-4 w-4" />}>
                تصفح سوق المستعمل
              </Button>
            </Link>
            <Link to="/section/lands">
              <Button
                variant="ghost"
                className="border border-white/25 bg-white/10 text-white hover:bg-white/20 hover:text-white"
                icon={<Map className="h-4 w-4" />}
              >
                أراضي سقطرى
              </Button>
            </Link>
            <Link to="/stores">
              <Button
                variant="ghost"
                className="border border-white/25 bg-white/10 text-white hover:bg-white/20 hover:text-white"
                icon={<Store className="h-4 w-4" />}
              >
                متاجر ومكاتب سقطرى
              </Button>
            </Link>
          </div>
        </div>
      </section>

      {/* Landmarks & Dragon's Blood Tree */}
      <section className="container-market py-12">
        <RevealOnScroll>
          <h2 className="section-heading mb-2">
            أشهر معالم وصور جزيرة سقطرى – اليمن
          </h2>
          <p className="mb-7 text-sm text-[#616E6A]">
            تعرف على أبرز المناطق والمعالم الطبيعية والتجارية في أرخبيل سقطرى
          </p>
        </RevealOnScroll>

        <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
          {LANDMARKS.map((item) => (
            <article key={item.name} className="surface-card space-y-3 p-6">
              <div className="flex items-center gap-2 text-xs font-bold text-[#208568]">
                <MapPin className="h-4 w-4" />
                <span>{item.region}</span>
              </div>
              <h3 className="text-lg font-extrabold text-[#123D32]">
                {item.name}
              </h3>
              <p className="text-sm leading-7 text-[#252B29]">{item.desc}</p>
              <div className="flex flex-wrap gap-1.5 pt-1">
                {item.tags.map((tag) => (
                  <span
                    key={tag}
                    className="rounded-full bg-[#E9F5F0] px-2.5 py-1 text-[11px] font-bold text-[#123D32]"
                  >
                    #{tag}
                  </span>
                ))}
              </div>
            </article>
          ))}
        </div>
      </section>

      {/* Interactive Map of Socotra Island */}
      <section className="container-market py-6">
        <div className="surface-card p-6">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="flex items-center gap-2 text-xl font-extrabold text-[#123D32]">
                <Compass className="h-5 w-5 text-[#208568]" />
                خريطة جزيرة سقطرى بالقمر الصناعي الحقيقي المباشر – اليمن
              </h2>
              <p className="text-xs text-[#616E6A]">
                تصوير قمر صناعي HD + بث NASA المباشر + رادار الطقس اللحظي لمناطق:
                حديبو، قلنسية، قاضب، موري، حولاف، دكسم، نوجد، عرعر، ديحمري، شوعب،
                حجهر، ستيروه
              </p>
            </div>
            <Link to="/section/real_estate_sale">
              <Button
                variant="outline"
                size="sm"
                icon={<Building2 className="h-4 w-4" />}
              >
                استكشف عقارات سقطرى
              </Button>
            </Link>
          </div>
          <SocotraMap heightClass="h-[440px]" />
        </div>
      </section>

      {/* FAQ Section (Indexed by Google Rich Results) */}
      <section className="container-market py-10">
        <h2 className="section-heading mb-6 flex items-center gap-2">
          <Sparkles className="h-6 w-6 text-[#E9A83A]" />
          أسئلة شائعة عن جزيرة سقطرى وسوق سقطرى
        </h2>
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {FAQS.map((item) => (
            <div key={item.q} className="surface-card p-5">
              <h3 className="text-base font-extrabold text-[#123D32]">
                {item.q}
              </h3>
              <p className="mt-2 text-sm leading-7 text-[#616E6A]">{item.a}</p>
            </div>
          ))}
        </div>
      </section>
    </PageTransition>
  );
};
