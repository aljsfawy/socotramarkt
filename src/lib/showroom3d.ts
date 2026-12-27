import type {
  ShowroomDecorTheme,
  ShowroomSize,
  Store,
  StoreShowroom3DConfig,
} from '../types/database';

export type ResolvedDecorTheme = Exclude<ShowroomDecorTheme, 'auto'>;

export interface DecorThemeSpec {
  id: ResolvedDecorTheme;
  labelAr: string;
  emoji: string;
  descriptionAr: string;
  wallColor: string;
  backWallColor: string;
  wainscotColor: string;
  shelfColor: string;
  accentColor: string;
  ledColor: string;
  carpetColor: string;
  skyColor: string;
  floorPrimary: string;
  floorSecondary: string;
  floorStyle: 'marble' | 'parquet' | 'tech_tile' | 'market_tile';
  awningPrimary: string;
  awningAccent: string;
  signGradStart: string;
  signGradMid: string;
  signGradEnd: string;
}

export const SHOWROOM_SIZE_OPTIONS: Array<{
  value: ShowroomSize;
  labelAr: string;
  badge: string;
  descAr: string;
  halfW: number;
  depthHalf: number;
  ceilingH: number;
  maxProducts: number;
}> = [
  {
    value: 'compact',
    labelAr: 'محل قياسي',
    badge: '1x',
    descAr: 'حجم بوتيك مدمج ومريح للعرض السريع',
    halfW: 5.5,
    depthHalf: 4.6,
    ceilingH: 4.5,
    maxProducts: 18,
  },
  {
    value: 'large',
    labelAr: 'معرض كبير',
    badge: '1.3x',
    descAr: 'مساحة واسعة بأرفف إضافية وممرات فاخرة',
    halfW: 7.0,
    depthHalf: 6.0,
    ceilingH: 5.05,
    maxProducts: 32,
  },
  {
    value: 'mega',
    labelAr: 'سوبر ماركت / مول ضخم',
    badge: '1.6x',
    descAr: 'قاعة عرض عملاقة بأعمدة رخامية وأقصى سعة بضائع',
    halfW: 8.6,
    depthHalf: 7.5,
    ceilingH: 5.55,
    maxProducts: 50,
  },
];

export const DECOR_THEME_SPECS: Record<ResolvedDecorTheme, DecorThemeSpec> = {
  clothing_boutique: {
    id: 'clothing_boutique',
    labelAr: 'بوتيك ملابس وأزياء فاخر',
    emoji: '👗',
    descriptionAr: 'جدران عاجية دافئة، شماعات ذهبية معلّقة، مانيكانات، ومرآة قياس مضيئة',
    wallColor: '#FBF8F3',
    backWallColor: '#173A2B',
    wainscotColor: '#234B3A',
    shelfColor: '#D6B380',
    accentColor: '#E5B248',
    ledColor: '#FFF3C4',
    carpetColor: '#7C2233',
    skyColor: '#E3F2FA',
    floorPrimary: '#FAF8F4',
    floorSecondary: '#F2ECE2',
    floorStyle: 'parquet',
    awningPrimary: '#1A4B35',
    awningAccent: '#E5B248',
    signGradStart: '#102C20',
    signGradMid: '#1C4B36',
    signGradEnd: '#2B684C',
  },
  electronics_tech: {
    id: 'electronics_tech',
    labelAr: 'معرض إلكترونيات وهواتف عصري',
    emoji: '📱',
    descriptionAr: 'طراز تقني عصري بإضاءة نيون سماوية، فاتارين زجاجية، وشاشة عرض ذكية',
    wallColor: '#EEF3F8',
    backWallColor: '#0F1C2E',
    wainscotColor: '#162842',
    shelfColor: '#E5EDF5',
    accentColor: '#38BDF8',
    ledColor: '#7DD3FC',
    carpetColor: '#0E4C75',
    skyColor: '#CFE8FA',
    floorPrimary: '#F3F7FB',
    floorSecondary: '#E3ECF5',
    floorStyle: 'tech_tile',
    awningPrimary: '#0F2544',
    awningAccent: '#38BDF8',
    signGradStart: '#0A192F',
    signGradMid: '#12325C',
    signGradEnd: '#0284C7',
  },
  grocery_market: {
    id: 'grocery_market',
    labelAr: 'سوبر ماركت ومواد غذائية',
    emoji: '🛒',
    descriptionAr: 'أرفف تجارية كثيفة متعددة الطبقات وإضاءة بيضاء ساطعة مع طاولات عرض مركزية',
    wallColor: '#F7FBF6',
    backWallColor: '#157A36',
    wainscotColor: '#1E8E3E',
    shelfColor: '#E3B46F',
    accentColor: '#F5B82E',
    ledColor: '#FFFDE7',
    carpetColor: '#167E36',
    skyColor: '#DDF3FC',
    floorPrimary: '#FAFDF9',
    floorSecondary: '#ECF6EE',
    floorStyle: 'market_tile',
    awningPrimary: '#15803D',
    awningAccent: '#FACC15',
    signGradStart: '#0D5E29',
    signGradMid: '#16863B',
    signGradEnd: '#22A84D',
  },
  socotra_luxury: {
    id: 'socotra_luxury',
    labelAr: 'ديكور سقطرى التراثي الفاخر',
    emoji: '🌴',
    descriptionAr: 'أخضر زمردي ملكي مع خشب طبيعي ولمسات ذهبية وأشجار دم الأخوين',
    wallColor: '#FAFBF8',
    backWallColor: '#0C582A',
    wainscotColor: '#0C582A',
    shelfColor: '#BA874F',
    accentColor: '#E9A83A',
    ledColor: '#FFF4C2',
    carpetColor: '#0E6630',
    skyColor: '#D7EEF9',
    floorPrimary: '#FAFBF9',
    floorSecondary: '#EFF5F0',
    floorStyle: 'marble',
    awningPrimary: '#0D622F',
    awningAccent: '#E9A83A',
    signGradStart: '#073D1D',
    signGradMid: '#0F6B33',
    signGradEnd: '#1A893F',
  },
  furniture_showroom: {
    id: 'furniture_showroom',
    labelAr: 'صالة أثاث ومنزل وديكور',
    emoji: '🛋️',
    descriptionAr: 'أرضية باركيه دافئة وجدران بيج فخمة وإضاءة معرض ناعمة',
    wallColor: '#FBF7F0',
    backWallColor: '#4A3728',
    wainscotColor: '#634935',
    shelfColor: '#A87849',
    accentColor: '#D9A14A',
    ledColor: '#FFEFC7',
    carpetColor: '#8B5E3C',
    skyColor: '#E8F3FA',
    floorPrimary: '#EFE5D6',
    floorSecondary: '#E4D5BF',
    floorStyle: 'parquet',
    awningPrimary: '#5A3E2B',
    awningAccent: '#D9A14A',
    signGradStart: '#3D2A1D',
    signGradMid: '#5C402C',
    signGradEnd: '#855E42',
  },
  real_estate_office: {
    id: 'real_estate_office',
    labelAr: 'مكتب عقارات واستشارات فاخر',
    emoji: '🏢',
    descriptionAr: 'رخام تنفيذي راقٍ، مكتب استقبال فاخر، ولوحات مشاريع وخرائط مضيئة',
    wallColor: '#F7F9FC',
    backWallColor: '#12293D',
    wainscotColor: '#1A3852',
    shelfColor: '#C59A5B',
    accentColor: '#E0B253',
    ledColor: '#FFF6D6',
    carpetColor: '#163854',
    skyColor: '#D6ECFA',
    floorPrimary: '#F9FAFC',
    floorSecondary: '#EAEFF5',
    floorStyle: 'marble',
    awningPrimary: '#12293D',
    awningAccent: '#E0B253',
    signGradStart: '#0B1D2C',
    signGradMid: '#15344E',
    signGradEnd: '#1F4B6E',
  },
};

export const DECOR_THEME_OPTIONS: Array<{
  value: ShowroomDecorTheme;
  labelAr: string;
  emoji: string;
  descAr: string;
}> = [
  {
    value: 'auto',
    labelAr: 'تلقائي حسب نشاط المتجر',
    emoji: '✨',
    descAr: 'يختار الديكور الأنسب تلقائياً (ملابس، إلكترونيات، سوبر ماركت، عقارات...)',
  },
  ...Object.values(DECOR_THEME_SPECS).map((spec) => ({
    value: spec.id as ShowroomDecorTheme,
    labelAr: spec.labelAr,
    emoji: spec.emoji,
    descAr: spec.descriptionAr,
  })),
];

export const DEFAULT_SHOWROOM_3D_CONFIG: StoreShowroom3DConfig = {
  shop_size: 'compact',
  shelf_tiers: 2,
  shelves_per_wall: 3,
  decor_theme: 'auto',
  show_owner_avatar: true,
  owner_avatar_url: null,
  owner_display_name: null,
  owner_greeting: null,
};

export function extractRawShowroom3DConfig(
  store: Pick<Store, 'extra_info'>
): StoreShowroom3DConfig {
  const raw =
    store.extra_info &&
    typeof store.extra_info === 'object' &&
    'showroom_3d' in store.extra_info &&
    store.extra_info.showroom_3d &&
    typeof store.extra_info.showroom_3d === 'object'
      ? (store.extra_info.showroom_3d as Partial<StoreShowroom3DConfig>)
      : {};

  const size: ShowroomSize =
    raw.shop_size === 'large' || raw.shop_size === 'mega' ? raw.shop_size : 'compact';

  const tiersNum = Number(raw.shelf_tiers);
  const shelf_tiers: 2 | 3 | 4 =
    tiersNum === 3 ? 3 : tiersNum === 4 ? 4 : 2;

  const baysNum = Number(raw.shelves_per_wall);
  const shelves_per_wall: 3 | 4 | 5 | 6 =
    baysNum === 4 ? 4 : baysNum === 5 ? 5 : baysNum === 6 ? 6 : 3;

  const validThemes: ShowroomDecorTheme[] = [
    'auto',
    'clothing_boutique',
    'electronics_tech',
    'grocery_market',
    'socotra_luxury',
    'furniture_showroom',
    'real_estate_office',
  ];
  const decor_theme: ShowroomDecorTheme = validThemes.includes(
    raw.decor_theme as ShowroomDecorTheme
  )
    ? (raw.decor_theme as ShowroomDecorTheme)
    : 'auto';

  return {
    shop_size: size,
    shelf_tiers,
    shelves_per_wall,
    decor_theme,
    show_owner_avatar: raw.show_owner_avatar !== false,
    owner_avatar_url:
      typeof raw.owner_avatar_url === 'string' && raw.owner_avatar_url.trim()
        ? raw.owner_avatar_url.trim()
        : null,
    owner_display_name:
      typeof raw.owner_display_name === 'string' && raw.owner_display_name.trim()
        ? raw.owner_display_name.trim()
        : null,
    owner_greeting:
      typeof raw.owner_greeting === 'string' && raw.owner_greeting.trim()
        ? raw.owner_greeting.trim()
        : null,
  };
}

export function resolveDecorThemeForStore(
  store: Pick<Store, 'store_kind' | 'business_type'>,
  preferred: ShowroomDecorTheme
): DecorThemeSpec {
  if (preferred !== 'auto' && DECOR_THEME_SPECS[preferred]) {
    return DECOR_THEME_SPECS[preferred];
  }
  if (
    store.store_kind === 'real_estate_office' ||
    store.business_type === 'real_estate'
  ) {
    return DECOR_THEME_SPECS.real_estate_office;
  }
  if (store.business_type === 'clothing') {
    return DECOR_THEME_SPECS.clothing_boutique;
  }
  if (
    store.business_type === 'electronics' ||
    store.business_type === 'home_appliances'
  ) {
    return DECOR_THEME_SPECS.electronics_tech;
  }
  if (store.business_type === 'groceries') {
    return DECOR_THEME_SPECS.grocery_market;
  }
  if (store.business_type === 'furniture') {
    return DECOR_THEME_SPECS.furniture_showroom;
  }
  return DECOR_THEME_SPECS.socotra_luxury;
}

export function resolveStoreShowroom3D(store: Store) {
  const config = extractRawShowroom3DConfig(store);
  const sizeSpec =
    SHOWROOM_SIZE_OPTIONS.find((s) => s.value === config.shop_size) ??
    SHOWROOM_SIZE_OPTIONS[0];
  const decor = resolveDecorThemeForStore(store, config.decor_theme);

  const ownerAvatarUrl =
    config.owner_avatar_url || store.owner?.avatar_url || store.logo_url || null;
  const ownerDisplayName =
    config.owner_display_name || store.owner?.full_name || store.name;
  const ownerGreeting =
    config.owner_greeting || 'أهلاً بك! اضغط عليّ للدردشة المباشرة داخل المحل 💬';

  const totalShelfCapacity =
    2 + 3 + 2 * config.shelf_tiers * config.shelves_per_wall;

  return {
    config,
    sizeSpec,
    decor,
    ownerAvatarUrl,
    ownerDisplayName,
    ownerGreeting,
    totalShelfCapacity,
  };
}
