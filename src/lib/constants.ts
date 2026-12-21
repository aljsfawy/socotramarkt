import type {
  AccountType,
  BusinessType,
  ConditionType,
  FurnishingStatus,
  ListingStatus,
  ListingType,
  OwnershipDocStatus,
  PaymentMethod,
  ProductAvailability,
  PropertyType,
  RentPeriod,
  ReportReason,
  SectionType,
  StoreKind,
  StoreMemberRole,
  StoreProductStatus,
  StoreStatus,
  UsageType,
  UserRole,
} from '../types/database';

export const SOCOTRA_CENTER: [number, number] = [12.5094, 53.9234];
export const SOCOTRA_DEFAULT_ZOOM = 10;

export interface SectionMeta {
  key: SectionType;
  titleAr: string;
  titleEn: string;
  shortDesc: string;
  route: string;
  badgeBg: string;
  badgeText: string;
  isProperty: boolean;
  isCore: boolean;
  hasCondition: boolean;
  optionalPrice: boolean;
  priceLabelAr: string;
  defaultListingType: ListingType;
}

export const CORE_SECTION_KEYS: SectionType[] = [
  'used',
  'lands',
  'real_estate_sale',
  'real_estate_rent',
];

export const ADDITIONAL_SECTION_KEYS: SectionType[] = [
  'fashion',
  'electronics',
  'groceries',
  'spare_parts',
  'services',
  'jobs',
  'tourism',
  'fishing',
  'agriculture',
  'restaurants',
  'home_decor',
  'health_beauty',
  'education',
  'events',
  'transport',
  'community',
];

export const SECTIONS_META: Record<SectionType, SectionMeta> = {
  used: {
    key: 'used',
    titleAr: 'سوق المستعمل',
    titleEn: 'Used Market',
    shortDesc: 'أثاث وأجهزة، هواتف وحواسيب، سيارات، معدات وملابس',
    route: '/section/used',
    badgeBg: 'bg-[#E9F5F0]',
    badgeText: 'text-[#123D32]',
    isProperty: false,
    isCore: true,
    hasCondition: true,
    optionalPrice: false,
    priceLabelAr: 'السعر',
    defaultListingType: 'sale',
  },
  lands: {
    key: 'lands',
    titleAr: 'الأراضي',
    titleEn: 'Lands',
    shortDesc: 'أراضٍ سكنية، تجارية، وزراعية مع المساحة ووثائق الملكية',
    route: '/section/lands',
    badgeBg: 'bg-[#FDF5E6]',
    badgeText: 'text-[#9A6708]',
    isProperty: true,
    isCore: true,
    hasCondition: false,
    optionalPrice: false,
    priceLabelAr: 'السعر',
    defaultListingType: 'sale',
  },
  real_estate_sale: {
    key: 'real_estate_sale',
    titleAr: 'العقارات للبيع',
    titleEn: 'Real Estate for Sale',
    shortDesc: 'منازل، فلل، شقق، ومحلات ومبانٍ تجارية للبيع',
    route: '/section/real_estate_sale',
    badgeBg: 'bg-[#E8F1F8]',
    badgeText: 'text-[#1B4D7A]',
    isProperty: true,
    isCore: true,
    hasCondition: false,
    optionalPrice: false,
    priceLabelAr: 'سعر البيع',
    defaultListingType: 'sale',
  },
  real_estate_rent: {
    key: 'real_estate_rent',
    titleAr: 'العقارات للإيجار',
    titleEn: 'Real Estate for Rent',
    shortDesc: 'منازل وشقق، محلات ومكاتب، مخازن بإيجار يومي وشهري وسنوي',
    route: '/section/real_estate_rent',
    badgeBg: 'bg-[#F3EEFA]',
    badgeText: 'text-[#5C3294]',
    isProperty: true,
    isCore: true,
    hasCondition: false,
    optionalPrice: false,
    priceLabelAr: 'قيمة الإيجار',
    defaultListingType: 'rent',
  },
  fashion: {
    key: 'fashion',
    titleAr: 'الملابس والأزياء',
    titleEn: 'Fashion & Apparel',
    shortDesc: 'ملابس رجالية ونسائية وأطفال، أحذية وحقائب، عطور وإكسسوارات',
    route: '/section/fashion',
    badgeBg: 'bg-pink-50',
    badgeText: 'text-pink-800',
    isProperty: false,
    isCore: false,
    hasCondition: true,
    optionalPrice: false,
    priceLabelAr: 'السعر',
    defaultListingType: 'sale',
  },
  electronics: {
    key: 'electronics',
    titleAr: 'الإلكترونيات والأجهزة الجديدة',
    titleEn: 'Electronics & Appliances',
    shortDesc: 'هواتف ذكية، حواسيب ولابتوبات، تلفزيونات، أجهزة منزلية وإكسسوارات',
    route: '/section/electronics',
    badgeBg: 'bg-blue-50',
    badgeText: 'text-blue-800',
    isProperty: false,
    isCore: false,
    hasCondition: true,
    optionalPrice: false,
    priceLabelAr: 'السعر',
    defaultListingType: 'sale',
  },
  groceries: {
    key: 'groceries',
    titleAr: 'المواد الغذائية والتموينات',
    titleEn: 'Groceries & Food',
    shortDesc: 'بقالات وسوبر ماركت، مواد غذائية، خضروات وفواكه، لحوم وأسماك ومخبوزات',
    route: '/section/groceries',
    badgeBg: 'bg-green-50',
    badgeText: 'text-green-800',
    isProperty: false,
    isCore: false,
    hasCondition: false,
    optionalPrice: true,
    priceLabelAr: 'السعر (اختياري)',
    defaultListingType: 'sale',
  },
  spare_parts: {
    key: 'spare_parts',
    titleAr: 'قطع الغيار والمعدات',
    titleEn: 'Spare Parts & Equipment',
    shortDesc: 'قطع غيار السيارات، إطارات وبطاريات، زيوت ومحركات، معدات بناء وأدوات',
    route: '/section/spare_parts',
    badgeBg: 'bg-slate-100',
    badgeText: 'text-slate-800',
    isProperty: false,
    isCore: false,
    hasCondition: true,
    optionalPrice: false,
    priceLabelAr: 'السعر',
    defaultListingType: 'sale',
  },
  services: {
    key: 'services',
    titleAr: 'الخدمات المهنية والصيانة',
    titleEn: 'Services & Maintenance',
    shortDesc: 'صيانة هواتف وحواسيب، كهرباء وسباكة، تكييف، بناء ودهان، تصميم وبرمجة وتصوير',
    route: '/section/services',
    badgeBg: 'bg-emerald-50',
    badgeText: 'text-emerald-800',
    isProperty: false,
    isCore: false,
    hasCondition: false,
    optionalPrice: true,
    priceLabelAr: 'تكلفة الخدمة (أو 0 حسب الاتفاق)',
    defaultListingType: 'service',
  },
  jobs: {
    key: 'jobs',
    titleAr: 'الوظائف وفرص العمل',
    titleEn: 'Jobs & Careers',
    shortDesc: 'وظائف شاغرة، طلب موظفين، فرص تدريب، أعمال حرة ونشر السير الذاتية',
    route: '/section/jobs',
    badgeBg: 'bg-sky-50',
    badgeText: 'text-sky-800',
    isProperty: false,
    isCore: false,
    hasCondition: false,
    optionalPrice: true,
    priceLabelAr: 'الراتب الشهري (اختياري)',
    defaultListingType: 'job',
  },
  tourism: {
    key: 'tourism',
    titleAr: 'السياحة والسفر',
    titleEn: 'Tourism & Travel',
    shortDesc: 'رحلات سقطرى السياحية، مرشدون، فنادق وإقامة، تأجير سيارات ومعدات تخييم',
    route: '/section/tourism',
    badgeBg: 'bg-teal-50',
    badgeText: 'text-teal-800',
    isProperty: false,
    isCore: false,
    hasCondition: false,
    optionalPrice: true,
    priceLabelAr: 'السعر / تكلفة الرحلة',
    defaultListingType: 'service',
  },
  fishing: {
    key: 'fishing',
    titleAr: 'الصيد والمنتجات البحرية',
    titleEn: 'Fishing & Marine',
    shortDesc: 'أسماك ومنتجات بحرية، معدات وشباك صيد، قوارب ومحركات بحرية وخدمات صيادين',
    route: '/section/fishing',
    badgeBg: 'bg-cyan-50',
    badgeText: 'text-cyan-800',
    isProperty: false,
    isCore: false,
    hasCondition: true,
    optionalPrice: false,
    priceLabelAr: 'السعر',
    defaultListingType: 'sale',
  },
  agriculture: {
    key: 'agriculture',
    titleAr: 'الزراعة والثروة الحيوانية',
    titleEn: 'Agriculture & Livestock',
    shortDesc: 'منتجات زراعية، مواشي وأغنام وماعز، أعلاف، بذور وشتلات، عسل ومنتجات سقطرى',
    route: '/section/agriculture',
    badgeBg: 'bg-lime-50',
    badgeText: 'text-lime-800',
    isProperty: false,
    isCore: false,
    hasCondition: false,
    optionalPrice: false,
    priceLabelAr: 'السعر',
    defaultListingType: 'sale',
  },
  restaurants: {
    key: 'restaurants',
    titleAr: 'المطاعم والمأكولات',
    titleEn: 'Restaurants & Food',
    shortDesc: 'مطاعم، مقاهي، وجبات منزلية، حلويات ومخبوزات وطلبات الطعام',
    route: '/section/restaurants',
    badgeBg: 'bg-orange-50',
    badgeText: 'text-orange-800',
    isProperty: false,
    isCore: false,
    hasCondition: false,
    optionalPrice: true,
    priceLabelAr: 'سعر الوجبة / الطلب',
    defaultListingType: 'sale',
  },
  home_decor: {
    key: 'home_decor',
    titleAr: 'المنزل والأثاث والديكور',
    titleEn: 'Home, Furniture & Decor',
    shortDesc: 'أثاث جديد، مطابخ، ستائر وسجاد، إنارة، ديكورات وأدوات منزلية',
    route: '/section/home_decor',
    badgeBg: 'bg-amber-50',
    badgeText: 'text-amber-900',
    isProperty: false,
    isCore: false,
    hasCondition: true,
    optionalPrice: false,
    priceLabelAr: 'السعر',
    defaultListingType: 'sale',
  },
  health_beauty: {
    key: 'health_beauty',
    titleAr: 'الصحة والجمال والعناية الشخصية',
    titleEn: 'Health & Beauty',
    shortDesc: 'مستحضرات تجميل، عناية بالبشرة والشعر، صالونات حلاقة وتجميل ومستلزمات شخصية',
    route: '/section/health_beauty',
    badgeBg: 'bg-rose-50',
    badgeText: 'text-rose-800',
    isProperty: false,
    isCore: false,
    hasCondition: false,
    optionalPrice: true,
    priceLabelAr: 'السعر',
    defaultListingType: 'sale',
  },
  education: {
    key: 'education',
    titleAr: 'التعليم والطلاب',
    titleEn: 'Education & Students',
    shortDesc: 'كتب ومراجع، أدوات مدرسية، دروس خصوصية، دورات تدريبية ومنح تعليمية',
    route: '/section/education',
    badgeBg: 'bg-indigo-50',
    badgeText: 'text-indigo-800',
    isProperty: false,
    isCore: false,
    hasCondition: false,
    optionalPrice: true,
    priceLabelAr: 'الرسوم / السعر (أو 0 مجاني)',
    defaultListingType: 'service',
  },
  events: {
    key: 'events',
    titleAr: 'المناسبات والفعاليات',
    titleEn: 'Events & Celebrations',
    shortDesc: 'قاعات مناسبات، تنظيم حفلات، تصوير، تأجير مستلزمات حفلات وضيافة',
    route: '/section/events',
    badgeBg: 'bg-purple-50',
    badgeText: 'text-purple-800',
    isProperty: false,
    isCore: false,
    hasCondition: false,
    optionalPrice: true,
    priceLabelAr: 'السعر / الباقة',
    defaultListingType: 'service',
  },
  transport: {
    key: 'transport',
    titleAr: 'النقل والتوصيل',
    titleEn: 'Transport & Delivery',
    shortDesc: 'نقل أفراد، توصيل طلبات، نقل بضائع، تأجير وسائل نقل وخدمات السائقين',
    route: '/section/transport',
    badgeBg: 'bg-teal-50',
    badgeText: 'text-teal-900',
    isProperty: false,
    isCore: false,
    hasCondition: false,
    optionalPrice: true,
    priceLabelAr: 'أجرة النقل / التوصيل',
    defaultListingType: 'service',
  },
  community: {
    key: 'community',
    titleAr: 'الإعلانات العامة والمجتمعية',
    titleEn: 'General & Community',
    shortDesc: 'مفقودات وموجودات، إعلانات محلية، مبادرات تطوعية وفعاليات مجتمعية',
    route: '/section/community',
    badgeBg: 'bg-emerald-50',
    badgeText: 'text-[#123D32]',
    isProperty: false,
    isCore: false,
    hasCondition: false,
    optionalPrice: true,
    priceLabelAr: 'المبلغ (اتركه 0 للإعلانات المجانية)',
    defaultListingType: 'announcement',
  },
};

export const LISTING_TYPE_LABELS: Record<ListingType, string> = {
  sale: 'للبيع',
  rent: 'للإيجار',
  service: 'خدمة',
  job: 'وظيفة / عمل',
  announcement: 'إعلان عام',
};

export const LISTING_STATUS_META: Record<
  ListingStatus,
  { label: string; colorClass: string }
> = {
  pending: {
    label: 'قيد المراجعة',
    colorClass: 'bg-amber-50 text-amber-800 border-amber-200',
  },
  approved: {
    label: 'منشور ومعتمد',
    colorClass: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  },
  rejected: {
    label: 'مرفوض',
    colorClass: 'bg-red-50 text-red-700 border-red-200',
  },
  sold: {
    label: 'تم البيع / التأجير',
    colorClass: 'bg-slate-100 text-slate-700 border-slate-200',
  },
  archived: {
    label: 'مؤرشف',
    colorClass: 'bg-gray-100 text-gray-600 border-gray-200',
  },
};

export const CONDITION_LABELS: Record<ConditionType, string> = {
  new: 'جديد',
  like_new: 'شبه جديد',
  good: 'مستعمل - بحالة جيدة',
  fair: 'مستعمل - بحالة مقبولة',
};

export const PROPERTY_TYPE_LABELS: Record<PropertyType, string> = {
  residential_land: 'أرض سكنية',
  commercial_land: 'أرض تجارية',
  agricultural_land: 'أرض زراعية',
  house: 'منزل',
  villa: 'فيلا',
  apartment: 'شقة',
  shop: 'محل تجاري',
  commercial_building: 'مبنى تجاري',
  office: 'مكتب',
  warehouse: 'مخزن / مستودع',
};

export const PROPERTY_TYPES_BY_SECTION: Partial<Record<SectionType, PropertyType[]>> = {
  used: [],
  lands: ['residential_land', 'commercial_land', 'agricultural_land'],
  real_estate_sale: ['house', 'villa', 'apartment', 'shop', 'commercial_building'],
  real_estate_rent: ['house', 'apartment', 'shop', 'office', 'warehouse'],
};

export const FURNISHING_LABELS: Record<FurnishingStatus, string> = {
  furnished: 'مفروش بالكامل',
  semi_furnished: 'نصف مفروش',
  unfurnished: 'غير مفروش',
};

export const USAGE_TYPE_LABELS: Record<UsageType, string> = {
  residential: 'سكني',
  commercial: 'تجاري',
  agricultural: 'زراعي',
  mixed: 'متعدد الاستخدام',
};

export const RENT_PERIOD_LABELS: Record<RentPeriod, string> = {
  daily: 'إيجار يومي',
  monthly: 'إيجار شهري',
  yearly: 'إيجار سنوي',
};

export const OWNERSHIP_DOC_LABELS: Record<OwnershipDocStatus, string> = {
  official_deed: 'بصيرة / وثيقة ملكية رسمية معتمدة',
  customary_deed: 'وثيقة عرفية / مبايعة',
  court_document: 'وثيقة محكمة شرعية',
  in_progress: 'قيد استكمال التوثيق',
  other: 'وثائق أخرى',
};

export const REPORT_REASON_LABELS: Record<ReportReason, string> = {
  spam: 'إعلان مزعج أو مكرر',
  fraud: 'اشتباه احتيال أو تضليل',
  inappropriate: 'محتوى غير لائق',
  wrong_category: 'قسم أو تصنيف خاطئ',
  duplicate: 'إعلان مكرر',
  sold: 'المنتج مباع ولم يُحدّث',
  other: 'سبب آخر',
};

export const CURRENCY_OPTIONS: {
  code: 'YER' | 'SAR' | 'AED' | 'USD';
  label: string;
  shortLabel: string;
}[] = [
  { code: 'YER', label: 'ريال يمني (YER)', shortLabel: 'ر.ي' },
  { code: 'SAR', label: 'ريال سعودي (SAR)', shortLabel: 'ر.س' },
  { code: 'AED', label: 'درهم إماراتي (AED)', shortLabel: 'د.إ' },
  { code: 'USD', label: 'دولار أمريكي (USD)', shortLabel: 'USD' },
];

export const USER_ROLE_LABELS: Record<UserRole, string> = {
  user: 'مستخدم',
  moderator: 'مشرف (Moderator)',
  admin: 'مدير (Admin)',
  super_admin: 'مدير النظام (Super Admin)',
};

export const ACCOUNT_TYPE_LABELS: Record<AccountType, string> = {
  personal: 'حساب شخصي',
  business_store: 'متجر تجاري',
  real_estate_office: 'مكتب عقاري',
  professional_seller: 'تاجر محترف',
};

export const STORE_KIND_LABELS: Record<StoreKind, string> = {
  business_store: 'متجر تجاري',
  real_estate_office: 'مكتب عقاري',
  professional_seller: 'تاجر محترف',
};

export const BUSINESS_TYPE_LABELS: Record<BusinessType, string> = {
  electronics: 'إلكترونيات',
  clothing: 'ملابس',
  furniture: 'أثاث',
  groceries: 'مواد غذائية',
  building_materials: 'مواد بناء',
  home_appliances: 'أدوات منزلية',
  spare_parts: 'قطع غيار',
  cars: 'سيارات',
  equipment: 'معدات',
  real_estate: 'عقارات وأراضٍ',
  other: 'أخرى',
};

export const STORE_STATUS_META: Record<
  StoreStatus,
  { label: string; colorClass: string }
> = {
  pending: {
    label: 'قيد المراجعة',
    colorClass: 'bg-amber-50 text-amber-800 border-amber-200',
  },
  approved: {
    label: 'منشور ومعتمد',
    colorClass: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  },
  rejected: {
    label: 'مرفوض',
    colorClass: 'bg-red-50 text-red-700 border-red-200',
  },
  suspended: {
    label: 'موقوف مؤقتاً',
    colorClass: 'bg-slate-200 text-slate-800 border-slate-300',
  },
};

export const STORE_PRODUCT_STATUS_META: Record<
  StoreProductStatus,
  { label: string; colorClass: string }
> = {
  pending: {
    label: 'قيد المراجعة',
    colorClass: 'bg-amber-50 text-amber-800 border-amber-200',
  },
  approved: {
    label: 'منشور ومعتمد',
    colorClass: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  },
  rejected: {
    label: 'مرفوض',
    colorClass: 'bg-red-50 text-red-700 border-red-200',
  },
  archived: {
    label: 'مؤرشف',
    colorClass: 'bg-gray-100 text-gray-600 border-gray-200',
  },
};

export const PRODUCT_AVAILABILITY_META: Record<
  ProductAvailability,
  { label: string; colorClass: string }
> = {
  in_stock: {
    label: 'متوفر الآن',
    colorClass: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  },
  low_stock: {
    label: 'كمية محدودة',
    colorClass: 'bg-amber-50 text-amber-800 border-amber-200',
  },
  out_of_stock: {
    label: 'نفد المخزون',
    colorClass: 'bg-red-50 text-red-700 border-red-200',
  },
  preorder: {
    label: 'بالطلب المسبق',
    colorClass: 'bg-blue-50 text-blue-800 border-blue-200',
  },
};

export const STORE_MEMBER_ROLE_LABELS: Record<StoreMemberRole, string> = {
  owner: 'مالك المتجر',
  manager: 'مدير المتجر',
  editor: 'محرر منتجات',
  staff: 'موظف متابعة',
};

export const PAYMENT_METHOD_LABELS: Record<PaymentMethod, string> = {
  cash_on_delivery: 'الدفع نقداً عند الاستلام (كاش)',
  kuraimi: 'تحويل عبر بنك الكريمي الإسلامي',
  omqi: 'تحويل عبر العمقي للصرافة',
  najm: 'تحويل عبر شبكة النجم / الامتياز',
  bank_transfer: 'حوالة بنكية / صرافة محلية',
};
