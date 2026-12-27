-- ============================================================================
-- SOCOTRA MARKET – SHOWCASE CONTENT SEED (020)
-- Populates authentic Socotra Island listings across key marketplace sections,
-- real store products for your 4 approved stores, glowing Store Stories,
-- and active Daily Deals & Coupons so the platform looks rich, vibrant & ready
-- for Google Play Store review and local Socotra visitors!
-- Safe & Idempotent: skips any item that already exists by title.
-- ============================================================================

DO $$
DECLARE
  v_admin_id UUID;
  v_hadibo UUID;
  v_qalansiyah UUID;
  v_diksam UUID;
  v_shoab UUID;
  v_noged UUID;
  v_mori UUID;
  v_hawlef UUID;

  v_cat_used UUID;
  v_cat_lands UUID;
  v_cat_sale UUID;
  v_cat_rent UUID;
  v_cat_electronics UUID;
  v_cat_agriculture UUID;
  v_cat_tourism UUID;
  v_cat_fishing UUID;
  v_cat_spare_parts UUID;
  v_cat_fashion UUID;
  v_cat_jobs UUID;
  v_cat_services UUID;
  v_cat_restaurants UUID;

  v_listing_id UUID;
  v_prod_id UUID;

  v_store_honey UUID;
  v_store_frankincense UUID;
  v_store_design UUID;
  v_store_market UUID;
BEGIN
  -- 1. Resolve platform admin / owner profile
  SELECT id INTO v_admin_id
  FROM public.profiles
  WHERE role IN ('super_admin', 'admin')
  ORDER BY created_at ASC
  LIMIT 1;

  IF v_admin_id IS NULL THEN
    SELECT id INTO v_admin_id FROM public.profiles ORDER BY created_at ASC LIMIT 1;
  END IF;

  IF v_admin_id IS NULL THEN
    RAISE EXCEPTION 'لا يوجد أي حساب مستخدم في جدول profiles بعد.';
  END IF;

  -- 2. Resolve Socotra regions
  SELECT id INTO v_hadibo     FROM public.regions WHERE slug = 'hadibo'     LIMIT 1;
  SELECT id INTO v_qalansiyah FROM public.regions WHERE slug = 'qalansiyah' LIMIT 1;
  SELECT id INTO v_diksam     FROM public.regions WHERE slug = 'diksam'     LIMIT 1;
  SELECT id INTO v_shoab      FROM public.regions WHERE slug = 'shoab'      LIMIT 1;
  SELECT id INTO v_noged      FROM public.regions WHERE slug = 'noged'      LIMIT 1;
  SELECT id INTO v_mori       FROM public.regions WHERE slug = 'mori'       LIMIT 1;
  SELECT id INTO v_hawlef     FROM public.regions WHERE slug = 'hawlef'     LIMIT 1;

  v_qalansiyah := COALESCE(v_qalansiyah, v_hadibo);
  v_diksam     := COALESCE(v_diksam, v_hadibo);
  v_shoab      := COALESCE(v_shoab, v_hadibo);
  v_noged      := COALESCE(v_noged, v_hadibo);
  v_mori       := COALESCE(v_mori, v_hadibo);
  v_hawlef     := COALESCE(v_hawlef, v_hadibo);

  -- 3. Resolve root categories
  SELECT id INTO v_cat_used        FROM public.categories WHERE section_type = 'used'             AND parent_id IS NULL LIMIT 1;
  SELECT id INTO v_cat_lands       FROM public.categories WHERE section_type = 'lands'            AND parent_id IS NULL LIMIT 1;
  SELECT id INTO v_cat_sale        FROM public.categories WHERE section_type = 'real_estate_sale' AND parent_id IS NULL LIMIT 1;
  SELECT id INTO v_cat_rent        FROM public.categories WHERE section_type = 'real_estate_rent' AND parent_id IS NULL LIMIT 1;
  SELECT id INTO v_cat_electronics FROM public.categories WHERE section_type = 'electronics'      AND parent_id IS NULL LIMIT 1;
  SELECT id INTO v_cat_agriculture FROM public.categories WHERE section_type = 'agriculture'      AND parent_id IS NULL LIMIT 1;
  SELECT id INTO v_cat_tourism     FROM public.categories WHERE section_type = 'tourism'          AND parent_id IS NULL LIMIT 1;
  SELECT id INTO v_cat_fishing     FROM public.categories WHERE section_type = 'fishing'          AND parent_id IS NULL LIMIT 1;
  SELECT id INTO v_cat_spare_parts FROM public.categories WHERE section_type = 'spare_parts'      AND parent_id IS NULL LIMIT 1;
  SELECT id INTO v_cat_fashion     FROM public.categories WHERE section_type = 'fashion'          AND parent_id IS NULL LIMIT 1;
  SELECT id INTO v_cat_jobs        FROM public.categories WHERE section_type = 'jobs'             AND parent_id IS NULL LIMIT 1;
  SELECT id INTO v_cat_services    FROM public.categories WHERE section_type = 'services'         AND parent_id IS NULL LIMIT 1;
  SELECT id INTO v_cat_restaurants FROM public.categories WHERE section_type = 'restaurants'      AND parent_id IS NULL LIMIT 1;

  -- ==========================================================================
  -- PART A: 14 AUTHENTIC SOCOTRA MARKETPLACE LISTINGS (APPROVED & FEATURED)
  -- ==========================================================================

  -- 1. Land in Hadibo (Featured)
  IF v_cat_lands IS NOT NULL AND NOT EXISTS (SELECT 1 FROM public.listings WHERE title = 'أرض سكنية مميزة في حديبو قريبة من الشارع العام') THEN
    INSERT INTO public.listings (
      user_id, category_id, region_id, section_type, listing_type, title, description,
      price, currency, is_negotiable, contact_phone, contact_whatsapp, address_text,
      latitude, longitude, status, is_featured, featured_until, views_count, approved_by, approved_at
    ) VALUES (
      v_admin_id, v_cat_lands, v_hadibo, 'lands', 'sale',
      'أرض سكنية مميزة في حديبو قريبة من الشارع العام',
      'أرض سكنية مسوّرة بمساحة 400 متر مربع في موقع هادئ ومميز بمدينة حديبو، قريبة من الخدمات والماء والكهرباء مع بصيرة ملكية رسمية جاهزة للتسليم الفوري.',
      35000, 'SAR', true, '+967776379200', '+967776379200', 'حديبو – قرب حي السلام',
      12.6488, 54.0195, 'approved', true, now() + interval '30 days', 148, v_admin_id, now()
    ) RETURNING id INTO v_listing_id;

    INSERT INTO public.listing_images (listing_id, image_url, is_primary, sort_order)
    VALUES (v_listing_id, '/sections/lands.jpg', true, 0);

    INSERT INTO public.property_details (
      listing_id, property_type, area_sqm, usage_type, ownership_doc_status, street_width_m, has_water, has_electricity
    ) VALUES (
      v_listing_id, 'residential_land', 400, 'residential', 'official_deed', 12, true, true
    );
  END IF;

  -- 2. Coastal Land in Qalansiyah
  IF v_cat_lands IS NOT NULL AND NOT EXISTS (SELECT 1 FROM public.listings WHERE title = 'أرض استثمارية مطلة على بحر قلنسية وشوعب') THEN
    INSERT INTO public.listings (
      user_id, category_id, region_id, section_type, listing_type, title, description,
      price, currency, is_negotiable, contact_phone, contact_whatsapp, address_text,
      latitude, longitude, status, is_featured, featured_until, views_count, approved_by, approved_at
    ) VALUES (
      v_admin_id, v_cat_lands, v_qalansiyah, 'lands', 'sale',
      'أرض استثمارية مطلة على بحر قلنسية وشوعب',
      'أرض تجارية وسياحية بمساحة 650 متر مربع بإطلالة بحرية رائعة في مديرية قلنسية، مناسبة لمشروع شاليهات أو استراحة سياحية مع وثائق سليمة.',
      18500, 'USD', true, '+967776379200', '+967776379200', 'قلنسية – الشريط الساحلي',
      12.6894, 53.4875, 'approved', true, now() + interval '30 days', 112, v_admin_id, now()
    ) RETURNING id INTO v_listing_id;

    INSERT INTO public.listing_images (listing_id, image_url, is_primary, sort_order)
    VALUES (v_listing_id, '/sections/socotra-banner.jpg', true, 0);

    INSERT INTO public.property_details (
      listing_id, property_type, area_sqm, usage_type, ownership_doc_status, street_width_m, has_water, has_electricity
    ) VALUES (
      v_listing_id, 'commercial_land', 650, 'commercial', 'official_deed', 14, true, true
    );
  END IF;

  -- 3. Villa for Sale in Hadibo (Featured)
  IF v_cat_sale IS NOT NULL AND NOT EXISTS (SELECT 1 FROM public.listings WHERE title = 'منزل حديث دورين للبيع في قلب حديبو') THEN
    INSERT INTO public.listings (
      user_id, category_id, region_id, section_type, listing_type, title, description,
      price, currency, is_negotiable, contact_phone, contact_whatsapp, address_text,
      latitude, longitude, status, is_featured, featured_until, views_count, approved_by, approved_at
    ) VALUES (
      v_admin_id, v_cat_sale, v_hadibo, 'real_estate_sale', 'sale',
      'منزل حديث دورين للبيع في قلب حديبو',
      'منزل عائلي مبني بتشطيب ممتاز مكون من 5 غرف نوم ومجلس واسع و3 حمامات وحوش مستقل، متصل بالماء والكهرباء وقريب من السوق الرئيسي بحديبو.',
      125000, 'SAR', true, '+967776379200', '+967776379200', 'حديبو – وسط المدينة',
      12.6512, 54.0221, 'approved', true, now() + interval '30 days', 205, v_admin_id, now()
    ) RETURNING id INTO v_listing_id;

    INSERT INTO public.listing_images (listing_id, image_url, is_primary, sort_order)
    VALUES (v_listing_id, '/sections/real_estate_sale.jpg', true, 0);

    INSERT INTO public.property_details (
      listing_id, property_type, area_sqm, rooms, bathrooms, furnishing_status, usage_type, ownership_doc_status, has_water, has_electricity
    ) VALUES (
      v_listing_id, 'villa', 280, 5, 3, 'semi_furnished', 'residential', 'official_deed', true, true
    );
  END IF;

  -- 4. Furnished Apartment for Rent in Hadibo (Featured)
  IF v_cat_rent IS NOT NULL AND NOT EXISTS (SELECT 1 FROM public.listings WHERE title = 'شقة مفروشة ومكيفة للإيجار الشهري في حديبو') THEN
    INSERT INTO public.listings (
      user_id, category_id, region_id, section_type, listing_type, title, description,
      price, currency, is_negotiable, contact_phone, contact_whatsapp, address_text,
      latitude, longitude, status, is_featured, featured_until, views_count, approved_by, approved_at
    ) VALUES (
      v_admin_id, v_cat_rent, v_hadibo, 'real_estate_rent', 'rent',
      'شقة مفروشة ومكيفة للإيجار الشهري في حديبو',
      'شقة نظيفة جداً ومفروشة بالكامل (غرفتان وصالة ومطبخ مجهز وحمامين) مع تكييف وإنترنت وكهرباء مستقرة، مناسبة للعائلات والزوار والموظفين.',
      950, 'SAR', false, '+967776379200', '+967776379200', 'حديبو – الشارع العام',
      12.6501, 54.0168, 'approved', true, now() + interval '30 days', 173, v_admin_id, now()
    ) RETURNING id INTO v_listing_id;

    INSERT INTO public.listing_images (listing_id, image_url, is_primary, sort_order)
    VALUES (v_listing_id, '/sections/real_estate_rent.jpg', true, 0);

    INSERT INTO public.property_details (
      listing_id, property_type, area_sqm, rooms, bathrooms, furnishing_status, usage_type, rent_period, has_water, has_electricity
    ) VALUES (
      v_listing_id, 'apartment', 115, 2, 2, 'furnished', 'residential', 'monthly', true, true
    );
  END IF;

  -- 5. Daily Tourist Chalet Rent in Mori/Airport road
  IF v_cat_rent IS NOT NULL AND NOT EXISTS (SELECT 1 FROM public.listings WHERE title = 'استراحة سياحية هادئة للإيجار اليومي قرب مطار موري') THEN
    INSERT INTO public.listings (
      user_id, category_id, region_id, section_type, listing_type, title, description,
      price, currency, is_negotiable, contact_phone, contact_whatsapp, address_text,
      latitude, longitude, status, is_featured, views_count, approved_by, approved_at
    ) VALUES (
      v_admin_id, v_cat_rent, v_mori, 'real_estate_rent', 'rent',
      'استراحة سياحية هادئة للإيجار اليومي قرب مطار موري',
      'استراحة مفروشة بإطلالة طبيعية جميلة قرب شاطئ موري والمطار، تشمل غرفتين مكيفين وجلسة خارجية مع خدمة استقبال وتوصيل.',
      65, 'USD', true, '+967776379200', '+967776379200', 'موري – قرب الشاطئ',
      12.6305, 53.9061, 'approved', false, 89, v_admin_id, now()
    ) RETURNING id INTO v_listing_id;

    INSERT INTO public.listing_images (listing_id, image_url, is_primary, sort_order)
    VALUES (v_listing_id, '/sections/tourism.jpg', true, 0);

    INSERT INTO public.property_details (
      listing_id, property_type, area_sqm, rooms, bathrooms, furnishing_status, usage_type, rent_period, has_water, has_electricity
    ) VALUES (
      v_listing_id, 'house', 140, 2, 2, 'furnished', 'residential', 'daily', true, true
    );
  END IF;

  -- 6. Used iPhone 14 Pro Max in Hadibo
  IF v_cat_used IS NOT NULL AND NOT EXISTS (SELECT 1 FROM public.listings WHERE title = 'آيفون 14 برو ماكس 256 جيجا نظيف جداً مثل الجديد') THEN
    INSERT INTO public.listings (
      user_id, category_id, region_id, section_type, listing_type, title, description,
      price, currency, is_negotiable, condition, contact_phone, contact_whatsapp, address_text,
      latitude, longitude, status, is_featured, featured_until, views_count, approved_by, approved_at
    ) VALUES (
      v_admin_id, v_cat_used, v_hadibo, 'used', 'sale',
      'آيفون 14 برو ماكس 256 جيجا نظيف جداً مثل الجديد',
      'جهاز iPhone 14 Pro Max سعة 256GB لون بنفسجي داكن، نسبة البطارية 92%، خالي من أي خدوش أو صيانة ومعه الكرتون والشاحن الأصلي. المعاينة في حديبو.',
      2650, 'SAR', true, 'like_new', '+967776379200', '+967776379200', 'حديبو – سوق الهواتف',
      12.6495, 54.0185, 'approved', true, now() + interval '30 days', 194, v_admin_id, now()
    ) RETURNING id INTO v_listing_id;

    INSERT INTO public.listing_images (listing_id, image_url, is_primary, sort_order)
    VALUES (v_listing_id, '/sections/electronics.jpg', true, 0);
  END IF;

  -- 7. Used Solar Power Kit in Hadibo
  IF v_cat_used IS NOT NULL AND NOT EXISTS (SELECT 1 FROM public.listings WHERE title = 'منظومة طاقة شمسية متكاملة (4 ألواح + بطارية ليثيوم + محول)') THEN
    INSERT INTO public.listings (
      user_id, category_id, region_id, section_type, listing_type, title, description,
      price, currency, is_negotiable, condition, contact_phone, contact_whatsapp, address_text,
      latitude, longitude, status, is_featured, views_count, approved_by, approved_at
    ) VALUES (
      v_admin_id, v_cat_used, v_hadibo, 'used', 'sale',
      'منظومة طاقة شمسية متكاملة (4 ألواح + بطارية ليثيوم + محول)',
      'منظومة طاقة شمسية استخدام 6 أشهر فقط بحالة ممتازة جداً: 4 ألواح 550 واط + بطارية ليثيوم 200 أمبير + إنفرتر 3 كيلو مع التركيب والتجربة في سقطرى.',
      4200, 'SAR', true, 'good', '+967776379200', '+967776379200', 'حديبو',
      12.6471, 54.0211, 'approved', false, 134, v_admin_id, now()
    ) RETURNING id INTO v_listing_id;

    INSERT INTO public.listing_images (listing_id, image_url, is_primary, sort_order)
    VALUES (v_listing_id, '/sections/used.jpg', true, 0);
  END IF;

  -- 8. Socotra Sidr Honey (Agriculture)
  IF v_cat_agriculture IS NOT NULL AND NOT EXISTS (SELECT 1 FROM public.listings WHERE title = 'عسل سدر سقطري جبلي أصلي ومضمون 100% (حصاد دكسم)') THEN
    INSERT INTO public.listings (
      user_id, category_id, region_id, section_type, listing_type, title, description,
      price, currency, is_negotiable, contact_phone, contact_whatsapp, address_text,
      latitude, longitude, status, is_featured, featured_until, views_count, approved_by, approved_at
    ) VALUES (
      v_admin_id, v_cat_agriculture, v_diksam, 'agriculture', 'sale',
      'عسل سدر سقطري جبلي أصلي ومضمون 100% (حصاد دكسم)',
      'عسل سدر سقطري صافي من مناحل هضبة دكسم وجبال حجهر، مقطوف حديثاً بدون أي إضافات مع إمكانية التوصيل داخل حديبو والشحن لدول الخليج.',
      320, 'SAR', false, '+967776379200', '+967776379200', 'هضبة دكسم – سقطرى',
      12.5172, 53.9498, 'approved', true, now() + interval '30 days', 260, v_admin_id, now()
    ) RETURNING id INTO v_listing_id;

    INSERT INTO public.listing_images (listing_id, image_url, is_primary, sort_order)
    VALUES (v_listing_id, '/sections/agriculture.jpg', true, 0);
  END IF;

  -- 9. Socotra 4x4 Guided Eco-Tour (Tourism)
  IF v_cat_tourism IS NOT NULL AND NOT EXISTS (SELECT 1 FROM public.listings WHERE title = 'رحلة سياحية شاملة في جزيرة سقطرى (دكسم، شوعب، عرعر) مع سيارة 4x4') THEN
    INSERT INTO public.listings (
      user_id, category_id, region_id, section_type, listing_type, title, description,
      price, currency, is_negotiable, contact_phone, contact_whatsapp, address_text,
      latitude, longitude, status, is_featured, views_count, approved_by, approved_at
    ) VALUES (
      v_admin_id, v_cat_tourism, v_shoab, 'tourism', 'service',
      'رحلة سياحية شاملة في جزيرة سقطرى (دكسم، شوعب، عرعر) مع سيارة 4x4',
      'برنامج سياحي متكامل لمدة 5 أيام يشمل سيارة دفع رباعي لاندكروزر حديثة، مرشد سياحي محترف (عربي/إنجليزي)، معدات تخييم فاخرة ووجبات بحرية طازجة.',
      550, 'USD', true, '+967776379200', '+967776379200', 'حديبو – شوعب – دكسم',
      12.5920, 53.3910, 'approved', false, 185, v_admin_id, now()
    ) RETURNING id INTO v_listing_id;

    INSERT INTO public.listing_images (listing_id, image_url, is_primary, sort_order)
    VALUES (v_listing_id, '/sections/tourism.jpg', true, 0);
  END IF;

  -- 10. Marine Boat Engine & Fishing Gear (Fishing)
  IF v_cat_fishing IS NOT NULL AND NOT EXISTS (SELECT 1 FROM public.listings WHERE title = 'ماكينة قارب بحري ياماها 40 حصان بحالة الوكالة') THEN
    INSERT INTO public.listings (
      user_id, category_id, region_id, section_type, listing_type, title, description,
      price, currency, is_negotiable, condition, contact_phone, contact_whatsapp, address_text,
      latitude, longitude, status, is_featured, views_count, approved_by, approved_at
    ) VALUES (
      v_admin_id, v_cat_fishing, v_hawlef, 'fishing', 'sale',
      'ماكينة قارب بحري ياماها 40 حصان بحالة الوكالة',
      'محرك بحري Yamaha 40HP أصلي استخدام نظيف جداً مع شباك صيد ومستلزمات بحرية كاملة، جاهز للتجربة في ميناء حولاف أو قلنسية.',
      6800, 'SAR', true, 'like_new', '+967776379200', '+967776379200', 'ميناء حولاف – سقطرى',
      12.6710, 54.0882, 'approved', false, 96, v_admin_id, now()
    ) RETURNING id INTO v_listing_id;

    INSERT INTO public.listing_images (listing_id, image_url, is_primary, sort_order)
    VALUES (v_listing_id, '/sections/fishing.jpg', true, 0);
  END IF;

  -- 11. Toyota Land Cruiser Spare Parts & Tires (Spare Parts)
  IF v_cat_spare_parts IS NOT NULL AND NOT EXISTS (SELECT 1 FROM public.listings WHERE title = 'طقم إطارات حجرية أصلية لسيارات اللاندكروزر والهايلوكس') THEN
    INSERT INTO public.listings (
      user_id, category_id, region_id, section_type, listing_type, title, description,
      price, currency, is_negotiable, condition, contact_phone, contact_whatsapp, address_text,
      latitude, longitude, status, is_featured, views_count, approved_by, approved_at
    ) VALUES (
      v_admin_id, v_cat_spare_parts, v_hadibo, 'spare_parts', 'sale',
      'طقم إطارات حجرية أصلية لسيارات اللاندكروزر والهايلوكس',
      'إطارات دفع رباعي جديدة مقاومة للطرق الجبلية والوعرة في سقطرى مع بطاريات أصلية وزيوت محركات بأسعار الجملة والتركيب الفوري.',
      1650, 'SAR', true, 'new', '+967776379200', '+967776379200', 'حديبو – الشارع الصناعي',
      12.6460, 54.0150, 'approved', false, 78, v_admin_id, now()
    ) RETURNING id INTO v_listing_id;

    INSERT INTO public.listing_images (listing_id, image_url, is_primary, sort_order)
    VALUES (v_listing_id, '/sections/spare_parts.jpg', true, 0);
  END IF;

  -- 12. Laptop & Electronics Store Offer
  IF v_cat_electronics IS NOT NULL AND NOT EXISTS (SELECT 1 FROM public.listings WHERE title = 'لابتوب HP Core i7 جيل حديث للطلاب والتصميم مع ضمان') THEN
    INSERT INTO public.listings (
      user_id, category_id, region_id, section_type, listing_type, title, description,
      price, currency, is_negotiable, condition, contact_phone, contact_whatsapp, address_text,
      latitude, longitude, status, is_featured, views_count, approved_by, approved_at
    ) VALUES (
      v_admin_id, v_cat_electronics, v_hadibo, 'electronics', 'sale',
      'لابتوب HP Core i7 جيل حديث للطلاب والتصميم مع ضمان',
      'لابتوب جديد بالكرتون معالج Intel Core i7، رام 16GB، هارد SSD 512GB سريع جداً، مثالي للدراسة الجامعية وأعمال التصميم والبرمجة مع حقيبة مجانية.',
      2150, 'SAR', true, 'new', '+967776379200', '+967776379200', 'حديبو – مركز الإلكترونيات',
      12.6499, 54.0191, 'approved', false, 118, v_admin_id, now()
    ) RETURNING id INTO v_listing_id;

    INSERT INTO public.listing_images (listing_id, image_url, is_primary, sort_order)
    VALUES (v_listing_id, '/sections/electronics.jpg', true, 0);
  END IF;

  -- 13. Job Opportunity in Socotra (Jobs)
  IF v_cat_jobs IS NOT NULL AND NOT EXISTS (SELECT 1 FROM public.listings WHERE title = 'مطلوب موظف مبيعات ومحاسبة لمتجر تجاري في حديبو') THEN
    INSERT INTO public.listings (
      user_id, category_id, region_id, section_type, listing_type, title, description,
      price, currency, is_negotiable, contact_phone, contact_whatsapp, address_text,
      latitude, longitude, status, is_featured, views_count, approved_by, approved_at
    ) VALUES (
      v_admin_id, v_cat_jobs, v_hadibo, 'jobs', 'job',
      'مطلوب موظف مبيعات ومحاسبة لمتجر تجاري في حديبو',
      'فرصة عمل بدوام كامل في متجر معروف وسط حديبو: يُشترط الأمانة وحسن التعامل مع الزبائن وإجادة استخدام الهاتف والحاسوب، براتب شهري مجزٍ وحوافز.',
      1200, 'SAR', false, '+967776379200', '+967776379200', 'حديبو',
      12.6505, 54.0199, 'approved', false, 142, v_admin_id, now()
    ) RETURNING id INTO v_listing_id;

    INSERT INTO public.listing_images (listing_id, image_url, is_primary, sort_order)
    VALUES (v_listing_id, '/sections/jobs.jpg', true, 0);
  END IF;

  -- 14. AC & Electrical Maintenance Service (Services)
  IF v_cat_services IS NOT NULL AND NOT EXISTS (SELECT 1 FROM public.listings WHERE title = 'فني صيانة مكيفات وكهرباء منازل وطاقة شمسية في سقطرى') THEN
    INSERT INTO public.listings (
      user_id, category_id, region_id, section_type, listing_type, title, description,
      price, currency, is_negotiable, contact_phone, contact_whatsapp, address_text,
      latitude, longitude, status, is_featured, views_count, approved_by, approved_at
    ) VALUES (
      v_admin_id, v_cat_services, v_hadibo, 'services', 'service',
      'فني صيانة مكيفات وكهرباء منازل وطاقة شمسية في سقطرى',
      'تركيب وصيانة وتعبئة فريون جميع أنواع المكيفات، وتمديد كهرباء المنازل ومنظومات الطاقة الشمسية بسرعة ودقة في حديبو والمناطق المجاورة.',
      50, 'SAR', true, '+967776379200', '+967776379200', 'حديبو وضواحيها',
      12.6480, 54.0170, 'approved', false, 88, v_admin_id, now()
    ) RETURNING id INTO v_listing_id;

    INSERT INTO public.listing_images (listing_id, image_url, is_primary, sort_order)
    VALUES (v_listing_id, '/sections/services.jpg', true, 0);
  END IF;

  -- ==========================================================================
  -- PART B: REAL PRODUCTS ON 3D SHOP SHELVES FOR EXISTING 4 STORES
  -- ==========================================================================
  SELECT id INTO v_store_honey        FROM public.stores WHERE slug = 'socotra-honey'        LIMIT 1;
  SELECT id INTO v_store_frankincense FROM public.stores WHERE slug = 'socotra-frankincense' LIMIT 1;
  SELECT id INTO v_store_design       FROM public.stores WHERE slug = 'socotra-store-qc7z7'  LIMIT 1;
  SELECT id INTO v_store_market       FROM public.stores WHERE slug = 'socotra-store-yrfsg'  LIMIT 1;

  -- Products for Socotra Honey Store
  IF v_store_honey IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM public.store_products WHERE store_id = v_store_honey AND title = 'عسل سدر سقطري فاخر (1 كيلو)') THEN
      INSERT INTO public.store_products (store_id, title, description, price, currency, quantity, availability_status, status, is_featured)
      VALUES (v_store_honey, 'عسل سدر سقطري فاخر (1 كيلو)', 'عسل سدر جبلي سقطري نقي 100% من جبال دكسم معبأ بعبوة زجاجية فاخرة.', 320, 'SAR', 25, 'in_stock', 'approved', true)
      RETURNING id INTO v_prod_id;
      INSERT INTO public.store_images (product_id, image_url, is_cover, sort_order) VALUES (v_prod_id, '/sections/agriculture.jpg', true, 0);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM public.store_products WHERE store_id = v_store_honey AND title = 'عسل المراعي السقطري النادر (نصف كيلو)') THEN
      INSERT INTO public.store_products (store_id, title, description, price, currency, quantity, availability_status, status, is_featured)
      VALUES (v_store_honey, 'عسل المراعي السقطري النادر (نصف كيلو)', 'عسل طبيعي من رحيق أزهار جزيرة سقطرى الفريدة بطعم غني وجودة عالية.', 180, 'SAR', 18, 'in_stock', 'approved', true)
      RETURNING id INTO v_prod_id;
      INSERT INTO public.store_images (product_id, image_url, is_cover, sort_order) VALUES (v_prod_id, '/sections/agriculture.jpg', true, 0);
    END IF;
  END IF;

  -- Products for Socotra Frankincense Store
  IF v_store_frankincense IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM public.store_products WHERE store_id = v_store_frankincense AND title = 'لبان سقطري حوجري ملكي فاخر (500 جرام)') THEN
      INSERT INTO public.store_products (store_id, title, description, price, currency, quantity, availability_status, status, is_featured)
      VALUES (v_store_frankincense, 'لبان سقطري حوجري ملكي فاخر (500 جرام)', 'أجود أنواع اللبان السقطري الطبيعي للبخور والاستخدام الصحي، فرز أول نقي.', 140, 'SAR', 40, 'in_stock', 'approved', true)
      RETURNING id INTO v_prod_id;
      INSERT INTO public.store_images (product_id, image_url, is_cover, sort_order) VALUES (v_prod_id, '/sections/health_beauty.jpg', true, 0);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM public.store_products WHERE store_id = v_store_frankincense AND title = 'دم الأخوين السقطري الأصلي النقي (100 جرام)') THEN
      INSERT INTO public.store_products (store_id, title, description, price, currency, quantity, availability_status, status, is_featured)
      VALUES (v_store_frankincense, 'دم الأخوين السقطري الأصلي النقي (100 جرام)', 'راتنج شجرة دم الأخوين النادر من قلب جزيرة سقطرى – جودة أصلية مضمونة.', 110, 'SAR', 30, 'in_stock', 'approved', true)
      RETURNING id INTO v_prod_id;
      INSERT INTO public.store_images (product_id, image_url, is_cover, sort_order) VALUES (v_prod_id, '/sections/socotra-banner.jpg', true, 0);
    END IF;
  END IF;

  -- Products for Clothing / Socotra Market Store
  IF v_store_market IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM public.store_products WHERE store_id = v_store_market AND title = 'ثوب رجالي فاخر قماش كوري أصلي') THEN
      INSERT INTO public.store_products (store_id, title, description, price, currency, quantity, availability_status, status, is_featured)
      VALUES (v_store_market, 'ثوب رجالي فاخر قماش كوري أصلي', 'تفصيل أنيق وخامة باردة مناسبة لأجواء سقطرى متوفر بجميع المقاسات والألوان.', 120, 'SAR', 35, 'in_stock', 'approved', true)
      RETURNING id INTO v_prod_id;
      INSERT INTO public.store_images (product_id, image_url, is_cover, sort_order) VALUES (v_prod_id, '/sections/fashion.jpg', true, 0);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM public.store_products WHERE store_id = v_store_market AND title = 'مئزر سقطري تقليدي مطرز فاخر') THEN
      INSERT INTO public.store_products (store_id, title, description, price, currency, quantity, availability_status, status, is_featured)
      VALUES (v_store_market, 'مئزر سقطري تقليدي مطرز فاخر', 'أجود المآزر القطنية بتطريز راقٍ وثبات ألوان ممتاز، توصيل داخل حديبو.', 95, 'SAR', 20, 'in_stock', 'approved', true)
      RETURNING id INTO v_prod_id;
      INSERT INTO public.store_images (product_id, image_url, is_cover, sort_order) VALUES (v_prod_id, '/sections/fashion.jpg', true, 0);
    END IF;
  END IF;

  -- Products for Design & Programming Store
  IF v_store_design IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM public.store_products WHERE store_id = v_store_design AND title = 'تصميم هوية تجارية وشعار احترافي لمتجرك') THEN
      INSERT INTO public.store_products (store_id, title, description, price, currency, quantity, availability_status, status, is_featured)
      VALUES (v_store_design, 'تصميم هوية تجارية وشعار احترافي لمتجرك', 'تصميم شعار احترافي + بطاقة أعمال + بوسترات إعلانية خلال 48 ساعة فقط.', 150, 'SAR', 99, 'in_stock', 'approved', true)
      RETURNING id INTO v_prod_id;
      INSERT INTO public.store_images (product_id, image_url, is_cover, sort_order) VALUES (v_prod_id, '/sections/electronics.jpg', true, 0);
    END IF;
  END IF;

  -- ==========================================================================
  -- PART C: LIVE GLOWING STORE STORIES & DAILY DEALS ON HOME PAGE
  -- ==========================================================================
  IF v_store_honey IS NOT NULL AND NOT EXISTS (SELECT 1 FROM public.store_stories WHERE store_id = v_store_honey AND title = 'وصل حصاد عسل السدر السقطري الجديد!') THEN
    INSERT INTO public.store_stories (
      store_id, created_by, title, caption, media_url, price, currency, cta_label, link_url,
      duration_hours, status, reviewed_by, reviewed_at, expires_at, views_count
    ) VALUES (
      v_store_honey, v_admin_id,
      'وصل حصاد عسل السدر السقطري الجديد!',
      'عسل سدر جبلي أصلي 100% من هضبة دكسم — اطلبه الآن مع توصيل فوري في حديبو.',
      '/sections/agriculture.jpg', 320, 'SAR', 'اطلب من المتجر', '/store/socotra-honey',
      168, 'approved', v_admin_id, now(), now() + interval '30 days', 64
    );
  END IF;

  IF v_store_frankincense IS NOT NULL AND NOT EXISTS (SELECT 1 FROM public.store_stories WHERE store_id = v_store_frankincense AND title = 'عرض خاص على اللبان الحوجري ودم الأخوين') THEN
    INSERT INTO public.store_stories (
      store_id, created_by, title, caption, media_url, price, currency, cta_label, link_url,
      duration_hours, status, reviewed_by, reviewed_at, expires_at, views_count
    ) VALUES (
      v_store_frankincense, v_admin_id,
      'عرض خاص على اللبان الحوجري ودم الأخوين',
      'لبان سقطري فرز أول نقي وراتنج دم الأخوين الأصلي بأسعار مميزة لفترة محدودة.',
      '/sections/socotra-banner.jpg', 140, 'SAR', 'تصفح المحل', '/store/socotra-frankincense',
      168, 'approved', v_admin_id, now(), now() + interval '30 days', 51
    );
  END IF;

  IF v_store_market IS NOT NULL AND NOT EXISTS (SELECT 1 FROM public.store_stories WHERE store_id = v_store_market AND title = 'تشكيلة الملابس والأزياء الجديدة في سوق سقطرى') THEN
    INSERT INTO public.store_stories (
      store_id, created_by, title, caption, media_url, price, currency, cta_label, link_url,
      duration_hours, status, reviewed_by, reviewed_at, expires_at, views_count
    ) VALUES (
      v_store_market, v_admin_id,
      'تشكيلة الملابس والأزياء الجديدة في سوق سقطرى',
      'ادخل المحل وشاهد الرفوف المضيئة بأحدث الأثواب والمآزر السقطرية الفاخرة.',
      '/sections/fashion.jpg', 120, 'SAR', 'دخول المحل', '/store/socotra-store-yrfsg',
      168, 'approved', v_admin_id, now(), now() + interval '30 days', 43
    );
  END IF;

  -- Daily Deals with Working Coupon Codes!
  IF v_store_honey IS NOT NULL AND NOT EXISTS (SELECT 1 FROM public.store_deals WHERE store_id = v_store_honey AND coupon_code = 'SOCOTRA15') THEN
    INSERT INTO public.store_deals (
      store_id, title, description, original_price, deal_price, currency, coupon_code, image_url, ends_at, is_active
    ) VALUES (
      v_store_honey,
      'خصم 15% على عسل السدر السقطري الأصلي',
      'استخدم كود الخصم في سلة المشتريات للحصول على خصم فوري على جميع عبوات العسل.',
      380, 320, 'SAR', 'SOCOTRA15', '/sections/agriculture.jpg', now() + interval '30 days', true
    );
  END IF;

  IF v_store_frankincense IS NOT NULL AND NOT EXISTS (SELECT 1 FROM public.store_deals WHERE store_id = v_store_frankincense AND coupon_code = 'DRAGON20') THEN
    INSERT INTO public.store_deals (
      store_id, title, description, original_price, deal_price, currency, coupon_code, image_url, ends_at, is_active
    ) VALUES (
      v_store_frankincense,
      'عرض باقة اللبان السقطري ودم الأخوين',
      'خصم 20% بمناسبة إطلاق تطبيق سوق سقطرى الرسمي.',
      175, 140, 'SAR', 'DRAGON20', '/sections/socotra-banner.jpg', now() + interval '30 days', true
    );
  END IF;
END $$;
