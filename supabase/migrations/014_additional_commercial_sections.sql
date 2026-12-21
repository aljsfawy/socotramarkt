-- =============================================================================
-- SOCOTRA MARKET - Migration 014
-- 16 Additional Commercial & Service Sections (Sections 5..20) + 87 Subcategories
-- Preserves all 4 original sections, tables, listings, and data intact.
-- Idempotent & safe to re-run without duplicating rows.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- 1. Expand section_type & listing_type CHECK constraints dynamically
-- -----------------------------------------------------------------------------
DO $$
DECLARE
  v_con RECORD;
BEGIN
  -- Drop existing section_type CHECK constraints on public.categories
  FOR v_con IN
    SELECT conname
    FROM pg_constraint
    WHERE conrelid = 'public.categories'::regclass
      AND contype = 'c'
      AND pg_get_constraintdef(oid) ILIKE '%section_type%'
  LOOP
    EXECUTE format('ALTER TABLE public.categories DROP CONSTRAINT IF EXISTS %I', v_con.conname);
  END LOOP;

  ALTER TABLE public.categories
    ADD CONSTRAINT categories_section_type_check
    CHECK (section_type IN (
      'used', 'lands', 'real_estate_sale', 'real_estate_rent',
      'fashion', 'electronics', 'groceries', 'spare_parts',
      'services', 'jobs', 'tourism', 'fishing',
      'agriculture', 'restaurants', 'home_decor', 'health_beauty',
      'education', 'events', 'transport', 'community'
    ));

  -- Drop existing section_type CHECK constraints on public.listings
  FOR v_con IN
    SELECT conname
    FROM pg_constraint
    WHERE conrelid = 'public.listings'::regclass
      AND contype = 'c'
      AND pg_get_constraintdef(oid) ILIKE '%section_type%'
  LOOP
    EXECUTE format('ALTER TABLE public.listings DROP CONSTRAINT IF EXISTS %I', v_con.conname);
  END LOOP;

  ALTER TABLE public.listings
    ADD CONSTRAINT listings_section_type_check
    CHECK (section_type IN (
      'used', 'lands', 'real_estate_sale', 'real_estate_rent',
      'fashion', 'electronics', 'groceries', 'spare_parts',
      'services', 'jobs', 'tourism', 'fishing',
      'agriculture', 'restaurants', 'home_decor', 'health_beauty',
      'education', 'events', 'transport', 'community'
    ));

  -- Expand listing_type CHECK constraint on public.listings to include service/job/announcement
  FOR v_con IN
    SELECT conname
    FROM pg_constraint
    WHERE conrelid = 'public.listings'::regclass
      AND contype = 'c'
      AND pg_get_constraintdef(oid) ILIKE '%listing_type%'
  LOOP
    EXECUTE format('ALTER TABLE public.listings DROP CONSTRAINT IF EXISTS %I', v_con.conname);
  END LOOP;

  ALTER TABLE public.listings
    ADD CONSTRAINT listings_listing_type_check
    CHECK (listing_type IN ('sale', 'rent', 'service', 'job', 'announcement'));
END $$;

-- -----------------------------------------------------------------------------
-- 2. Seed 16 New Main Sections (parent_id IS NULL, sort_order 5..20)
--    Admin can toggle is_active on any root section to enable/disable it live!
-- -----------------------------------------------------------------------------
INSERT INTO public.categories (parent_id, section_type, name_ar, name_en, slug, icon, description, sort_order, is_active)
VALUES
  (NULL, 'fashion', 'الملابس والأزياء', 'Fashion & Apparel', 'fashion-main', 'Shirt', 'ملابس رجالية ونسائية وأطفال وأحذية وحقائب وعطور وإكسسوارات', 5, TRUE),
  (NULL, 'electronics', 'الإلكترونيات والأجهزة الجديدة', 'New Electronics & Appliances', 'electronics-main', 'Smartphone', 'هواتف ذكية، حواسيب ولابتوبات، تلفزيونات، أجهزة منزلية وإكسسوارات', 6, TRUE),
  (NULL, 'groceries', 'المواد الغذائية والتموينات', 'Groceries & Food Supplies', 'groceries-main', 'ShoppingBasket', 'بقالات وسوبر ماركت، مواد غذائية، خضروات وفواكه، لحوم وأسماك ومخبوزات', 7, TRUE),
  (NULL, 'spare_parts', 'قطع الغيار والمعدات', 'Spare Parts & Equipment', 'spare-parts-main', 'Wrench', 'قطع غيار السيارات، إطارات وبطاريات، زيوت ومحركات، ومعدات بناء وأدوات', 8, TRUE),
  (NULL, 'services', 'الخدمات المهنية والصيانة', 'Professional Services & Maintenance', 'services-main', 'Hammer', 'صيانة هواتف وحواسيب، كهرباء وسباكة، تكييف، بناء ودهان، تصميم وبرمجة وتصوير', 9, TRUE),
  (NULL, 'jobs', 'الوظائف وفرص العمل', 'Jobs & Careers', 'jobs-main', 'Briefcase', 'وظائف شاغرة، طلب موظفين، فرص تدريب، أعمال حرة ونشر السير الذاتية', 10, TRUE),
  (NULL, 'tourism', 'السياحة والسفر', 'Tourism & Travel', 'tourism-main', 'Compass', 'رحلات سقطرى السياحية، مرشدون، فنادق وإقامة، تأجير سيارات ومعدات تخييم', 11, TRUE),
  (NULL, 'fishing', 'الصيد والمنتجات البحرية', 'Fishing & Marine Products', 'fishing-main', 'Anchor', 'أسماك ومنتجات بحرية طازجة، معدات وشباك صيد، قوارب ومحركات بحرية', 12, TRUE),
  (NULL, 'agriculture', 'الزراعة والثروة الحيوانية', 'Agriculture & Livestock', 'agriculture-main', 'Sprout', 'منتجات زراعية، مواشي وأغنام وماعز، أعلاف وبذور، معدات زراعية وعسل سقطرى', 13, TRUE),
  (NULL, 'restaurants', 'المطاعم والمأكولات', 'Restaurants & Food', 'restaurants-main', 'Utensils', 'مطاعم، مقاهي، وجبات منزلية، حلويات ومخبوزات وطلبات الطعام', 14, TRUE),
  (NULL, 'home_decor', 'المنزل والأثاث والديكور', 'Home, Furniture & Decor', 'home-decor-main', 'Sofa', 'أثاث جديد، مطابخ، ستائر وسجاد، إنارة، ديكورات وأدوات منزلية', 15, TRUE),
  (NULL, 'health_beauty', 'الصحة والجمال والعناية الشخصية', 'Health, Beauty & Personal Care', 'health-beauty-main', 'Sparkles', 'مستحضرات تجميل، عناية بالبشرة والشعر، صالونات حلاقة وتجميل ومستلزمات شخصية', 16, TRUE),
  (NULL, 'education', 'التعليم والطلاب', 'Education & Students', 'education-main', 'GraduationCap', 'كتب ومراجع، أدوات مدرسية، دروس خصوصية، دورات تدريبية ومنح تعليمية', 17, TRUE),
  (NULL, 'events', 'المناسبات والفعاليات', 'Events & Celebrations', 'events-main', 'PartyPopper', 'قاعات مناسبات، تنظيم حفلات، تصوير، تأجير مستلزمات حفلات وخدمات ضيافة', 18, TRUE),
  (NULL, 'transport', 'النقل والتوصيل', 'Transport & Delivery', 'transport-main', 'Truck', 'نقل أفراد، توصيل طلبات، نقل بضائع، تأجير وسائل نقل وخدمات السائقين', 19, TRUE),
  (NULL, 'community', 'الإعلانات العامة والمجتمعية', 'General & Community', 'community-main', 'Megaphone', 'مفقودات وموجودات، إعلانات محلية، مبادرات تطوعية وفعاليات مجتمعية', 20, TRUE)
ON CONFLICT (slug) DO UPDATE SET
  name_ar = EXCLUDED.name_ar,
  name_en = EXCLUDED.name_en,
  icon = EXCLUDED.icon,
  description = EXCLUDED.description,
  sort_order = EXCLUDED.sort_order;

-- -----------------------------------------------------------------------------
-- 3. Seed All 87 Subcategories linked to their parent main section
-- -----------------------------------------------------------------------------
DO $$
DECLARE
  v_parent_id UUID;
BEGIN
  -- 5. الملابس والأزياء (fashion)
  SELECT id INTO v_parent_id FROM public.categories WHERE slug = 'fashion-main';
  INSERT INTO public.categories (parent_id, section_type, name_ar, name_en, slug, icon, sort_order) VALUES
    (v_parent_id, 'fashion', 'ملابس رجالية', 'Men Clothing', 'fashion-men', 'Shirt', 1),
    (v_parent_id, 'fashion', 'ملابس نسائية', 'Women Clothing', 'fashion-women', 'Shirt', 2),
    (v_parent_id, 'fashion', 'ملابس أطفال', 'Kids Clothing', 'fashion-kids', 'Shirt', 3),
    (v_parent_id, 'fashion', 'أحذية وحقائب', 'Shoes & Bags', 'fashion-shoes-bags', 'ShoppingBag', 4),
    (v_parent_id, 'fashion', 'عطور وإكسسوارات', 'Perfumes & Accessories', 'fashion-perfumes-accessories', 'Sparkles', 5)
  ON CONFLICT (slug) DO UPDATE SET parent_id = EXCLUDED.parent_id, name_ar = EXCLUDED.name_ar, name_en = EXCLUDED.name_en, sort_order = EXCLUDED.sort_order;

  -- 6. الإلكترونيات والأجهزة الجديدة (electronics)
  SELECT id INTO v_parent_id FROM public.categories WHERE slug = 'electronics-main';
  INSERT INTO public.categories (parent_id, section_type, name_ar, name_en, slug, icon, sort_order) VALUES
    (v_parent_id, 'electronics', 'الهواتف الذكية', 'Smartphones', 'electronics-smartphones', 'Smartphone', 1),
    (v_parent_id, 'electronics', 'الحواسيب واللابتوبات', 'Computers & Laptops', 'electronics-computers', 'Laptop', 2),
    (v_parent_id, 'electronics', 'التلفزيونات', 'TVs & Screens', 'electronics-tvs', 'Tv', 3),
    (v_parent_id, 'electronics', 'الأجهزة المنزلية', 'Home Appliances', 'electronics-home-appliances', 'Refrigerator', 4),
    (v_parent_id, 'electronics', 'إكسسوارات الهواتف والحواسيب', 'Phone & PC Accessories', 'electronics-accessories', 'Headphones', 5)
  ON CONFLICT (slug) DO UPDATE SET parent_id = EXCLUDED.parent_id, name_ar = EXCLUDED.name_ar, name_en = EXCLUDED.name_en, sort_order = EXCLUDED.sort_order;

  -- 7. المواد الغذائية والتموينات (groceries)
  SELECT id INTO v_parent_id FROM public.categories WHERE slug = 'groceries-main';
  INSERT INTO public.categories (parent_id, section_type, name_ar, name_en, slug, icon, sort_order) VALUES
    (v_parent_id, 'groceries', 'البقالات والسوبر ماركت', 'Grocery Stores & Supermarkets', 'groceries-supermarkets', 'Store', 1),
    (v_parent_id, 'groceries', 'المواد الغذائية', 'Foodstuff & Staples', 'groceries-foodstuff', 'ShoppingBasket', 2),
    (v_parent_id, 'groceries', 'الخضروات والفواكه', 'Vegetables & Fruits', 'groceries-produce', 'Apple', 3),
    (v_parent_id, 'groceries', 'اللحوم والأسماك', 'Meat & Fish', 'groceries-meat-fish', 'Fish', 4),
    (v_parent_id, 'groceries', 'المشروبات والمخبوزات', 'Drinks & Bakery', 'groceries-drinks-bakery', 'Coffee', 5)
  ON CONFLICT (slug) DO UPDATE SET parent_id = EXCLUDED.parent_id, name_ar = EXCLUDED.name_ar, name_en = EXCLUDED.name_en, sort_order = EXCLUDED.sort_order;

  -- 8. قطع الغيار والمعدات (spare_parts)
  SELECT id INTO v_parent_id FROM public.categories WHERE slug = 'spare-parts-main';
  INSERT INTO public.categories (parent_id, section_type, name_ar, name_en, slug, icon, sort_order) VALUES
    (v_parent_id, 'spare_parts', 'قطع غيار السيارات', 'Car Spare Parts', 'spare-car-parts', 'Car', 1),
    (v_parent_id, 'spare_parts', 'إطارات وبطاريات', 'Tires & Batteries', 'spare-tires-batteries', 'BatteryCharging', 2),
    (v_parent_id, 'spare_parts', 'زيوت ومحركات', 'Oils & Engines', 'spare-oils-engines', 'Cog', 3),
    (v_parent_id, 'spare_parts', 'معدات البناء', 'Construction Equipment', 'spare-construction', 'HardHat', 4),
    (v_parent_id, 'spare_parts', 'الأدوات الكهربائية واليدوية', 'Power & Hand Tools', 'spare-power-hand-tools', 'Wrench', 5)
  ON CONFLICT (slug) DO UPDATE SET parent_id = EXCLUDED.parent_id, name_ar = EXCLUDED.name_ar, name_en = EXCLUDED.name_en, sort_order = EXCLUDED.sort_order;

  -- 9. الخدمات المهنية والصيانة (services)
  SELECT id INTO v_parent_id FROM public.categories WHERE slug = 'services-main';
  INSERT INTO public.categories (parent_id, section_type, name_ar, name_en, slug, icon, sort_order) VALUES
    (v_parent_id, 'services', 'صيانة الهواتف والحواسيب', 'Phone & PC Repair', 'services-tech-repair', 'Laptop', 1),
    (v_parent_id, 'services', 'الكهرباء والسباكة', 'Electrical & Plumbing', 'services-electric-plumbing', 'Zap', 2),
    (v_parent_id, 'services', 'صيانة المكيفات', 'AC Maintenance', 'services-ac-repair', 'Wind', 3),
    (v_parent_id, 'services', 'خدمات البناء والدهان', 'Building & Painting', 'services-building-painting', 'Hammer', 4),
    (v_parent_id, 'services', 'التصميم والبرمجة والمونتاج', 'Design, Coding & Editing', 'services-design-dev-video', 'Code', 5),
    (v_parent_id, 'services', 'التصوير والخدمات المنزلية', 'Photography & Home Services', 'services-photo-home', 'Camera', 6)
  ON CONFLICT (slug) DO UPDATE SET parent_id = EXCLUDED.parent_id, name_ar = EXCLUDED.name_ar, name_en = EXCLUDED.name_en, sort_order = EXCLUDED.sort_order;

  -- 10. الوظائف وفرص العمل (jobs)
  SELECT id INTO v_parent_id FROM public.categories WHERE slug = 'jobs-main';
  INSERT INTO public.categories (parent_id, section_type, name_ar, name_en, slug, icon, sort_order) VALUES
    (v_parent_id, 'jobs', 'وظائف شاغرة', 'Job Vacancies', 'jobs-vacancies', 'Briefcase', 1),
    (v_parent_id, 'jobs', 'طلب موظفين', 'Hiring Staff', 'jobs-hiring', 'Users', 2),
    (v_parent_id, 'jobs', 'فرص تدريب', 'Internships & Training', 'jobs-internships', 'GraduationCap', 3),
    (v_parent_id, 'jobs', 'أعمال حرة', 'Freelance Work', 'jobs-freelance', 'Laptop', 4),
    (v_parent_id, 'jobs', 'فرص عمل مؤقتة', 'Part-Time & Temporary Jobs', 'jobs-part-time', 'Clock', 5),
    (v_parent_id, 'jobs', 'نشر السير الذاتية', 'CVs & Job Seekers', 'jobs-resumes', 'FileText', 6)
  ON CONFLICT (slug) DO UPDATE SET parent_id = EXCLUDED.parent_id, name_ar = EXCLUDED.name_ar, name_en = EXCLUDED.name_en, sort_order = EXCLUDED.sort_order;

  -- 11. السياحة والسفر (tourism)
  SELECT id INTO v_parent_id FROM public.categories WHERE slug = 'tourism-main';
  INSERT INTO public.categories (parent_id, section_type, name_ar, name_en, slug, icon, sort_order) VALUES
    (v_parent_id, 'tourism', 'الرحلات السياحية', 'Guided Tours', 'tourism-tours', 'Compass', 1),
    (v_parent_id, 'tourism', 'المرشدون السياحيون', 'Tour Guides', 'tourism-guides', 'UserCheck', 2),
    (v_parent_id, 'tourism', 'الفنادق وأماكن الإقامة', 'Hotels & Eco-Lodges', 'tourism-hotels', 'Building2', 3),
    (v_parent_id, 'tourism', 'تأجير السيارات', 'Car Rentals', 'tourism-car-rental', 'Car', 4),
    (v_parent_id, 'tourism', 'خدمات النقل السياحي', 'Tourist Transfers', 'tourism-transfers', 'Navigation', 5),
    (v_parent_id, 'tourism', 'معدات التخييم والرحلات', 'Camping & Safari Gear', 'tourism-camping', 'Tent', 6)
  ON CONFLICT (slug) DO UPDATE SET parent_id = EXCLUDED.parent_id, name_ar = EXCLUDED.name_ar, name_en = EXCLUDED.name_en, sort_order = EXCLUDED.sort_order;

  -- 12. الصيد والمنتجات البحرية (fishing)
  SELECT id INTO v_parent_id FROM public.categories WHERE slug = 'fishing-main';
  INSERT INTO public.categories (parent_id, section_type, name_ar, name_en, slug, icon, sort_order) VALUES
    (v_parent_id, 'fishing', 'الأسماك والمنتجات البحرية', 'Fresh Fish & Seafood', 'fishing-seafood', 'Fish', 1),
    (v_parent_id, 'fishing', 'معدات الصيد', 'Fishing Gear', 'fishing-gear', 'Anchor', 2),
    (v_parent_id, 'fishing', 'شباك الصيد', 'Fishing Nets', 'fishing-nets', 'Grid', 3),
    (v_parent_id, 'fishing', 'القوارب والمحركات البحرية', 'Boats & Marine Engines', 'fishing-boats-engines', 'Ship', 4),
    (v_parent_id, 'fishing', 'خدمات الصيادين', 'Fishermen Services', 'fishing-services', 'Waves', 5)
  ON CONFLICT (slug) DO UPDATE SET parent_id = EXCLUDED.parent_id, name_ar = EXCLUDED.name_ar, name_en = EXCLUDED.name_en, sort_order = EXCLUDED.sort_order;

  -- 13. الزراعة والثروة الحيوانية (agriculture)
  SELECT id INTO v_parent_id FROM public.categories WHERE slug = 'agriculture-main';
  INSERT INTO public.categories (parent_id, section_type, name_ar, name_en, slug, icon, sort_order) VALUES
    (v_parent_id, 'agriculture', 'المنتجات الزراعية', 'Agricultural Produce', 'agriculture-crops', 'Sprout', 1),
    (v_parent_id, 'agriculture', 'المواشي والأغنام والماعز', 'Livestock, Sheep & Goats', 'agriculture-livestock', 'Heart', 2),
    (v_parent_id, 'agriculture', 'الأعلاف', 'Animal Feed', 'agriculture-feed', 'Package', 3),
    (v_parent_id, 'agriculture', 'البذور والشتلات', 'Seeds & Seedlings', 'agriculture-seeds', 'Trees', 4),
    (v_parent_id, 'agriculture', 'المعدات الزراعية', 'Farming Equipment', 'agriculture-equipment', 'Wrench', 5),
    (v_parent_id, 'agriculture', 'العسل والمنتجات المحلية', 'Socotra Honey & Local Goods', 'agriculture-honey-local', 'Sparkles', 6)
  ON CONFLICT (slug) DO UPDATE SET parent_id = EXCLUDED.parent_id, name_ar = EXCLUDED.name_ar, name_en = EXCLUDED.name_en, sort_order = EXCLUDED.sort_order;

  -- 14. المطاعم والمأكولات (restaurants)
  SELECT id INTO v_parent_id FROM public.categories WHERE slug = 'restaurants-main';
  INSERT INTO public.categories (parent_id, section_type, name_ar, name_en, slug, icon, sort_order) VALUES
    (v_parent_id, 'restaurants', 'المطاعم', 'Restaurants', 'restaurants-dining', 'Utensils', 1),
    (v_parent_id, 'restaurants', 'المقاهي', 'Cafes & Coffee Shops', 'restaurants-cafes', 'Coffee', 2),
    (v_parent_id, 'restaurants', 'الوجبات المنزلية', 'Home-Cooked Meals', 'restaurants-home-meals', 'ChefHat', 3),
    (v_parent_id, 'restaurants', 'الحلويات والمخبوزات', 'Sweets & Pastries', 'restaurants-sweets-bakery', 'Cake', 4),
    (v_parent_id, 'restaurants', 'طلبات الطعام', 'Food Orders & Catering', 'restaurants-food-orders', 'ShoppingBag', 5)
  ON CONFLICT (slug) DO UPDATE SET parent_id = EXCLUDED.parent_id, name_ar = EXCLUDED.name_ar, name_en = EXCLUDED.name_en, sort_order = EXCLUDED.sort_order;

  -- 15. المنزل والأثاث والديكور (home_decor)
  SELECT id INTO v_parent_id FROM public.categories WHERE slug = 'home-decor-main';
  INSERT INTO public.categories (parent_id, section_type, name_ar, name_en, slug, icon, sort_order) VALUES
    (v_parent_id, 'home_decor', 'الأثاث الجديد', 'New Furniture', 'home-new-furniture', 'Sofa', 1),
    (v_parent_id, 'home_decor', 'المطابخ', 'Kitchens', 'home-kitchens', 'Utensils', 2),
    (v_parent_id, 'home_decor', 'الستائر والسجاد', 'Curtains & Carpets', 'home-curtains-carpets', 'Layers', 3),
    (v_parent_id, 'home_decor', 'الإنارة', 'Lighting', 'home-lighting', 'Lamp', 4),
    (v_parent_id, 'home_decor', 'الديكورات', 'Decor & Interior', 'home-decor-items', 'Sparkles', 5),
    (v_parent_id, 'home_decor', 'الأدوات المنزلية', 'Household Tools', 'home-utensils', 'Home', 6)
  ON CONFLICT (slug) DO UPDATE SET parent_id = EXCLUDED.parent_id, name_ar = EXCLUDED.name_ar, name_en = EXCLUDED.name_en, sort_order = EXCLUDED.sort_order;

  -- 16. الصحة والجمال والعناية الشخصية (health_beauty)
  SELECT id INTO v_parent_id FROM public.categories WHERE slug = 'health-beauty-main';
  INSERT INTO public.categories (parent_id, section_type, name_ar, name_en, slug, icon, sort_order) VALUES
    (v_parent_id, 'health_beauty', 'مستحضرات التجميل', 'Cosmetics', 'beauty-cosmetics', 'Sparkles', 1),
    (v_parent_id, 'health_beauty', 'العناية بالبشرة والشعر', 'Skin & Hair Care', 'beauty-skin-hair', 'Heart', 2),
    (v_parent_id, 'health_beauty', 'صالونات الحلاقة', 'Barbershops', 'beauty-barbershops', 'Scissors', 3),
    (v_parent_id, 'health_beauty', 'صالونات التجميل', 'Beauty Salons', 'beauty-salons', 'Star', 4),
    (v_parent_id, 'health_beauty', 'المستلزمات الشخصية', 'Personal Essentials', 'beauty-personal-care', 'ShoppingBag', 5)
  ON CONFLICT (slug) DO UPDATE SET parent_id = EXCLUDED.parent_id, name_ar = EXCLUDED.name_ar, name_en = EXCLUDED.name_en, sort_order = EXCLUDED.sort_order;

  -- 17. التعليم والطلاب (education)
  SELECT id INTO v_parent_id FROM public.categories WHERE slug = 'education-main';
  INSERT INTO public.categories (parent_id, section_type, name_ar, name_en, slug, icon, sort_order) VALUES
    (v_parent_id, 'education', 'الكتب والمراجع', 'Books & References', 'edu-books', 'BookOpen', 1),
    (v_parent_id, 'education', 'الأدوات المدرسية', 'School Supplies', 'edu-stationery', 'Pencil', 2),
    (v_parent_id, 'education', 'الدروس الخصوصية', 'Private Tutoring', 'edu-tutoring', 'UserCheck', 3),
    (v_parent_id, 'education', 'الدورات التدريبية', 'Training Courses', 'edu-courses', 'GraduationCap', 4),
    (v_parent_id, 'education', 'المنح والفرص التعليمية', 'Scholarships & Opportunities', 'edu-scholarships', 'Award', 5)
  ON CONFLICT (slug) DO UPDATE SET parent_id = EXCLUDED.parent_id, name_ar = EXCLUDED.name_ar, name_en = EXCLUDED.name_en, sort_order = EXCLUDED.sort_order;

  -- 18. المناسبات والفعاليات (events)
  SELECT id INTO v_parent_id FROM public.categories WHERE slug = 'events-main';
  INSERT INTO public.categories (parent_id, section_type, name_ar, name_en, slug, icon, sort_order) VALUES
    (v_parent_id, 'events', 'قاعات المناسبات', 'Event Halls', 'events-halls', 'Building2', 1),
    (v_parent_id, 'events', 'تنظيم الحفلات', 'Event Planning', 'events-planning', 'PartyPopper', 2),
    (v_parent_id, 'events', 'التصوير والمناسبات', 'Event Photography', 'events-photography', 'Camera', 3),
    (v_parent_id, 'events', 'تأجير مستلزمات الحفلات', 'Party Equipment Rentals', 'events-rentals', 'Sparkles', 4),
    (v_parent_id, 'events', 'خدمات الضيافة', 'Hospitality & Catering', 'events-hospitality', 'Coffee', 5)
  ON CONFLICT (slug) DO UPDATE SET parent_id = EXCLUDED.parent_id, name_ar = EXCLUDED.name_ar, name_en = EXCLUDED.name_en, sort_order = EXCLUDED.sort_order;

  -- 19. النقل والتوصيل (transport)
  SELECT id INTO v_parent_id FROM public.categories WHERE slug = 'transport-main';
  INSERT INTO public.categories (parent_id, section_type, name_ar, name_en, slug, icon, sort_order) VALUES
    (v_parent_id, 'transport', 'نقل الأفراد', 'Passenger Transport', 'transport-passengers', 'Car', 1),
    (v_parent_id, 'transport', 'توصيل الطلبات', 'Order Delivery', 'transport-delivery', 'Bike', 2),
    (v_parent_id, 'transport', 'نقل البضائع', 'Cargo & Freight', 'transport-cargo', 'Truck', 3),
    (v_parent_id, 'transport', 'تأجير وسائل النقل', 'Vehicle Rentals', 'transport-rentals', 'KeyRound', 4),
    (v_parent_id, 'transport', 'خدمات السائقين', 'Driver Services', 'transport-drivers', 'UserCheck', 5)
  ON CONFLICT (slug) DO UPDATE SET parent_id = EXCLUDED.parent_id, name_ar = EXCLUDED.name_ar, name_en = EXCLUDED.name_en, sort_order = EXCLUDED.sort_order;

  -- 20. الإعلانات العامة والمجتمعية (community)
  SELECT id INTO v_parent_id FROM public.categories WHERE slug = 'community-main';
  INSERT INTO public.categories (parent_id, section_type, name_ar, name_en, slug, icon, sort_order) VALUES
    (v_parent_id, 'community', 'المفقودات والموجودات', 'Lost & Found', 'community-lost-found', 'Search', 1),
    (v_parent_id, 'community', 'الإعلانات المحلية', 'Local Notices', 'community-local-notices', 'Megaphone', 2),
    (v_parent_id, 'community', 'المبادرات التطوعية', 'Volunteering Initiatives', 'community-volunteering', 'Heart', 3),
    (v_parent_id, 'community', 'الفعاليات المجتمعية', 'Community Events', 'community-events', 'Users', 4),
    (v_parent_id, 'community', 'الإعلانات العامة', 'General Announcements', 'community-general', 'Bell', 5)
  ON CONFLICT (slug) DO UPDATE SET parent_id = EXCLUDED.parent_id, name_ar = EXCLUDED.name_ar, name_en = EXCLUDED.name_en, sort_order = EXCLUDED.sort_order;
END $$;
