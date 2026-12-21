-- =============================================================================
-- Socotra Market (سوق سقطرى) - Multi-Currency (YER, SAR, AED, USD) & Page CMS
-- =============================================================================

-- 1. Expand currency check constraint on listings
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'listings_currency_check'
      AND conrelid = 'public.listings'::regclass
  ) THEN
    ALTER TABLE public.listings DROP CONSTRAINT listings_currency_check;
  END IF;
END $$;

ALTER TABLE public.listings
  ADD CONSTRAINT listings_currency_check
  CHECK (currency IN ('YER', 'SAR', 'AED', 'USD'));

-- 2. Expand currency check constraint on store_products
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'store_products_currency_check'
      AND conrelid = 'public.store_products'::regclass
  ) THEN
    ALTER TABLE public.store_products DROP CONSTRAINT store_products_currency_check;
  END IF;
END $$;

ALTER TABLE public.store_products
  ADD CONSTRAINT store_products_currency_check
  CHECK (currency IN ('YER', 'SAR', 'AED', 'USD'));

-- 3. Update supported currencies & seed full editable page CMS in platform_settings
INSERT INTO public.platform_settings (key, value, description)
VALUES
  (
    'currency_rates',
    '{"default_currency": "YER", "supported": ["YER", "SAR", "AED", "USD"]}'::jsonb,
    'العملات المعتمدة في المنصة (ريال يمني، ريال سعودي، درهم إماراتي، دولار أمريكي)'
  ),
  (
    'home_content',
    '{
      "announcement_banner": "",
      "hero_badge": "المنصة المحلية الموثوقة في جزيرة سقطرى – اليمن",
      "hero_title_main": "سوق سقطرى الإلكتروني",
      "hero_title_accent": "للمستعمل والأراضي والعقارات",
      "hero_subtitle": "بيع واشترِ بسهولة وأمان في حديبو وقلنسية وجميع مناطق سقطرى. تصفّح أحدث الإعلانات المعتمدة مع تفاصيل المساحة، الموقع على الخريطة، والتواصل المباشر.",
      "hero_search_placeholder": "عمّ تبحث؟ (مثال: أرض في حديبو، آيفون، شقة للإيجار...)",
      "hero_cta_add": "أضف إعلانك الآن",
      "hero_cta_browse": "تصفح جميع الإعلانات",
      "cta_title": "ابدأ البيع أو افتح متجرك ومكتبك العقاري في سقطرى",
      "cta_subtitle": "انشر إعلاناتك الفردية، أو افتح متجراً تجارياً أو مكتباً عقارياً متكاملاً مع صفحة عامة مستقلة وإدارة منتجات وعقارات وتقييمات العملاء.",
      "about_title": "عن جزيرة سقطرى اليمنية وسوق سقطرى الإلكتروني (Socotra Market)",
      "about_body": "تجمع منصة سوق سقطرى كل ما يهم سكان وزوار جزيرة سقطرى في اليمن من بيع وشراء في سوق المستعمل، أراضي وعقارات سقطرى في حديبو وقلنسية ودكسم ونوجد وعرعر، والمتاجر والمكاتب العقارية الموثقة، إلى جانب دليل تعريفي حول معالم وصور سقطرى وشجرة دم الأخوين الفريدة."
    }'::jsonb,
    'محتوى ونصوص الصفحة الرئيسية القابلة للتعديل من مدير المنصة'
  )
ON CONFLICT (key) DO UPDATE
SET value = EXCLUDED.value,
    description = EXCLUDED.description
WHERE public.platform_settings.key = 'currency_rates';
