-- =============================================================================
-- Socotra Market (سوق سقطرى) - Reference Seed Data
-- Regions of Socotra Island, 4 Main Sections + Subcategories, Platform Settings
-- =============================================================================

-- 1. Socotra Island Regions (مناطق سقطرى)
INSERT INTO public.regions (name_ar, name_en, slug, latitude, longitude, sort_order)
VALUES
  ('حديبو', 'Hadibo', 'hadibo', 12.6488, 54.0189, 1),
  ('قلنسية', 'Qalansiyah', 'qalansiyah', 12.6894, 53.4871, 2),
  ('قاضب', 'Qadub', 'qadub', 12.6336, 53.9495, 3),
  ('موري', 'Mori', 'mori', 12.6305, 53.9056, 4),
  ('حولاف', 'Hawlef', 'hawlef', 12.6710, 54.0750, 5),
  ('دكسم', 'Diksam', 'diksam', 12.5175, 53.9522, 6),
  ('نوجد', 'Noged', 'noged', 12.3333, 53.9167, 7),
  ('عرعر', 'Arher', 'arher', 12.5517, 54.4550, 8),
  ('ديحمري', 'Dihamri', 'dihamri', 12.6728, 54.1983, 9),
  ('شوعب', 'Shoab', 'shoab', 12.5960, 53.4000, 10),
  ('حجهر', 'Haghir', 'haghir', 12.5764, 54.0355, 11),
  ('ستيروه', 'Steroh', 'steroh', 12.3450, 53.9600, 12)
ON CONFLICT (slug) DO NOTHING;

-- 2. Main Sections (الأقسام الرئيسية الأربعة)
INSERT INTO public.categories (parent_id, section_type, name_ar, name_en, slug, icon, description, sort_order)
VALUES
  (NULL, 'used', 'سوق المستعمل', 'Used Market', 'used-market', 'ShoppingBag', 'أثاث، إلكترونيات، سيارات، معدات، وملابس في سقطرى', 1),
  (NULL, 'lands', 'الأراضي', 'Lands', 'lands', 'Map', 'أراضٍ سكنية وتجارية وزراعية بوثائق واضحة في جميع مناطق سقطرى', 2),
  (NULL, 'real_estate_sale', 'العقارات للبيع', 'Real Estate for Sale', 'real-estate-sale', 'Building2', 'منازل، فلل، شقق، ومحلات ومبانٍ تجارية للبيع', 3),
  (NULL, 'real_estate_rent', 'العقارات للإيجار', 'Real Estate for Rent', 'real-estate-rent', 'KeyRound', 'منازل، شقق، محلات، مكاتب ومخازن بإيجار يومي وشهري وسنوي', 4)
ON CONFLICT (slug) DO NOTHING;

-- 3. Subcategories (التصنيفات الفرعية لكل قسم)
-- Used Market subcategories
INSERT INTO public.categories (parent_id, section_type, name_ar, name_en, slug, icon, sort_order)
SELECT id, 'used', sub.name_ar, sub.name_en, sub.slug, sub.icon, sub.sort_order
FROM public.categories parent,
(VALUES
  ('أثاث وأجهزة منزلية', 'Furniture & Home Appliances', 'used-furniture', 'Sofa', 1),
  ('هواتف وحواسيب', 'Phones & Computers', 'used-electronics', 'Smartphone', 2),
  ('سيارات ودراجات نارية', 'Cars & Motorcycles', 'used-vehicles', 'Car', 3),
  ('أدوات ومعدات', 'Tools & Equipment', 'used-tools', 'Wrench', 4),
  ('ملابس وأغراض شخصية', 'Clothing & Personal Items', 'used-fashion', 'Shirt', 5)
) AS sub(name_ar, name_en, slug, icon, sort_order)
WHERE parent.slug = 'used-market'
ON CONFLICT (slug) DO NOTHING;

-- Lands subcategories
INSERT INTO public.categories (parent_id, section_type, name_ar, name_en, slug, icon, sort_order)
SELECT id, 'lands', sub.name_ar, sub.name_en, sub.slug, sub.icon, sub.sort_order
FROM public.categories parent,
(VALUES
  ('أراضٍ سكنية', 'Residential Lands', 'lands-residential', 'Home', 1),
  ('أراضٍ تجارية', 'Commercial Lands', 'lands-commercial', 'Store', 2),
  ('أراضٍ زراعية', 'Agricultural Lands', 'lands-agricultural', 'Trees', 3)
) AS sub(name_ar, name_en, slug, icon, sort_order)
WHERE parent.slug = 'lands'
ON CONFLICT (slug) DO NOTHING;

-- Real Estate for Sale subcategories
INSERT INTO public.categories (parent_id, section_type, name_ar, name_en, slug, icon, sort_order)
SELECT id, 'real_estate_sale', sub.name_ar, sub.name_en, sub.slug, sub.icon, sub.sort_order
FROM public.categories parent,
(VALUES
  ('منازل وفلل', 'Houses & Villas', 'sale-houses-villas', 'Home', 1),
  ('شقق', 'Apartments', 'sale-apartments', 'Building', 2),
  ('محلات ومبانٍ تجارية', 'Shops & Commercial Buildings', 'sale-commercial', 'Store', 3)
) AS sub(name_ar, name_en, slug, icon, sort_order)
WHERE parent.slug = 'real-estate-sale'
ON CONFLICT (slug) DO NOTHING;

-- Real Estate for Rent subcategories
INSERT INTO public.categories (parent_id, section_type, name_ar, name_en, slug, icon, sort_order)
SELECT id, 'real_estate_rent', sub.name_ar, sub.name_en, sub.slug, sub.icon, sub.sort_order
FROM public.categories parent,
(VALUES
  ('منازل وشقق للإيجار', 'Houses & Apartments for Rent', 'rent-houses-apartments', 'Home', 1),
  ('محلات ومكاتب للإيجار', 'Shops & Offices for Rent', 'rent-shops-offices', 'Briefcase', 2),
  ('مخازن ومستودعات', 'Warehouses & Storage', 'rent-warehouses', 'Warehouse', 3)
) AS sub(name_ar, name_en, slug, icon, sort_order)
WHERE parent.slug = 'real-estate-rent'
ON CONFLICT (slug) DO NOTHING;

-- 4. Default Platform Settings (إعدادات المنصة)
INSERT INTO public.platform_settings (key, value, description)
VALUES
  ('site_identity', '{"name_ar": "سوق سقطرى", "name_en": "Socotra Market", "tagline": "منصة السوق الإلكتروني الأولى في جزيرة سقطرى – اليمن", "support_phone": "+967770000000", "support_whatsapp": "+967770000000", "support_email": "support@socotramarket.ye"}'::jsonb, 'الهوية ومعلومات التواصل الرسمية للمنصة'),
  ('moderation_policy', '{"require_approval": true, "max_images_per_listing": 8, "featured_default_days": 7, "allow_guest_inquiries": false}'::jsonb, 'سياسات المراجعة والنشر والصور'),
  ('currency_rates', '{"default_currency": "YER", "supported": ["YER", "USD"]}'::jsonb, 'إعدادات العملات المعتمدة في المنصة')
ON CONFLICT (key) DO NOTHING;
