export type SectionType =
  | 'used'
  | 'lands'
  | 'real_estate_sale'
  | 'real_estate_rent'
  | 'fashion'
  | 'electronics'
  | 'groceries'
  | 'spare_parts'
  | 'services'
  | 'jobs'
  | 'tourism'
  | 'fishing'
  | 'agriculture'
  | 'restaurants'
  | 'home_decor'
  | 'health_beauty'
  | 'education'
  | 'events'
  | 'transport'
  | 'community';

export type ListingType = 'sale' | 'rent' | 'service' | 'job' | 'announcement';
export type CurrencyType = 'YER' | 'SAR' | 'AED' | 'USD';
export type ConditionType = 'new' | 'like_new' | 'good' | 'fair';
export type ListingStatus = 'pending' | 'approved' | 'rejected' | 'sold' | 'archived';
export type UserRole = 'user' | 'moderator' | 'admin' | 'super_admin';
export type AccountType =
  | 'personal'
  | 'business_store'
  | 'real_estate_office'
  | 'professional_seller';

export type StoreKind =
  | 'business_store'
  | 'real_estate_office'
  | 'professional_seller';

export type BusinessType =
  | 'electronics'
  | 'clothing'
  | 'furniture'
  | 'groceries'
  | 'building_materials'
  | 'home_appliances'
  | 'spare_parts'
  | 'cars'
  | 'equipment'
  | 'real_estate'
  | 'other';

export type StoreStatus = 'pending' | 'approved' | 'rejected' | 'suspended';
export type StoreMemberRole = 'owner' | 'manager' | 'editor' | 'staff';
export type ProductAvailability =
  | 'in_stock'
  | 'low_stock'
  | 'out_of_stock'
  | 'preorder';
export type StoreProductStatus = 'pending' | 'approved' | 'rejected' | 'archived';

export type PropertyType =
  | 'residential_land'
  | 'commercial_land'
  | 'agricultural_land'
  | 'house'
  | 'villa'
  | 'apartment'
  | 'shop'
  | 'commercial_building'
  | 'office'
  | 'warehouse';

export type FurnishingStatus = 'furnished' | 'semi_furnished' | 'unfurnished';
export type UsageType = 'residential' | 'commercial' | 'agricultural' | 'mixed';
export type RentPeriod = 'daily' | 'monthly' | 'yearly';
export type OwnershipDocStatus =
  | 'official_deed'
  | 'customary_deed'
  | 'court_document'
  | 'in_progress'
  | 'other';

export type ReportReason =
  | 'spam'
  | 'fraud'
  | 'inappropriate'
  | 'wrong_category'
  | 'duplicate'
  | 'sold'
  | 'other';

export type ReportStatus = 'open' | 'reviewing' | 'resolved' | 'dismissed';
export type FeaturedRequestStatus = 'pending' | 'approved' | 'rejected';

export interface Region {
  id: string;
  name_ar: string;
  name_en: string;
  slug: string;
  latitude: number | null;
  longitude: number | null;
  sort_order: number;
  is_active: boolean;
  created_at: string;
}

export interface Profile {
  id: string;
  full_name: string;
  email: string | null;
  phone: string | null;
  whatsapp: string | null;
  avatar_url: string | null;
  bio: string | null;
  region_id: string | null;
  role: UserRole;
  account_type?: AccountType;
  is_verified: boolean;
  is_banned: boolean;
  created_at: string;
  updated_at: string;
  region?: Region | null;
}

export interface Category {
  id: string;
  parent_id: string | null;
  section_type: SectionType;
  name_ar: string;
  name_en: string;
  slug: string;
  icon: string;
  description: string | null;
  sort_order: number;
  is_active: boolean;
  created_at: string;
}

export interface ListingImage {
  id: string;
  listing_id: string;
  image_url: string;
  storage_path: string | null;
  is_primary: boolean;
  sort_order: number;
  created_at: string;
}

export interface PropertyDetails {
  listing_id: string;
  property_type: PropertyType;
  area_sqm: number | null;
  rooms: number | null;
  bathrooms: number | null;
  furnishing_status: FurnishingStatus | null;
  usage_type: UsageType | null;
  rent_period: RentPeriod | null;
  ownership_doc_status: OwnershipDocStatus | null;
  floor_number: number | null;
  street_width_m: number | null;
  facade: string | null;
  has_water: boolean;
  has_electricity: boolean;
  created_at?: string;
  updated_at?: string;
}

export interface Listing {
  id: string;
  user_id: string;
  store_id?: string | null;
  category_id: string;
  subcategory_id: string | null;
  region_id: string;
  section_type: SectionType;
  listing_type: ListingType;
  title: string;
  description: string;
  price: number;
  currency: CurrencyType;
  is_negotiable: boolean;
  condition: ConditionType | null;
  contact_phone: string;
  contact_whatsapp: string | null;
  address_text: string | null;
  latitude: number | null;
  longitude: number | null;
  status: ListingStatus;
  rejection_reason: string | null;
  is_featured: boolean;
  featured_until: string | null;
  views_count: number;
  approved_by: string | null;
  approved_at: string | null;
  display_duration_days?: number | null;
  expires_at?: string | null;
  created_at: string;
  updated_at: string;
  // Joined relations
  category?: Category | null;
  subcategory?: Category | null;
  region?: Region | null;
  seller?: Profile | null;
  store?: Pick<Store, 'id' | 'name' | 'slug' | 'logo_url' | 'is_verified' | 'store_kind'> | null;
  images?: ListingImage[];
  property_details?: PropertyDetails | null;
}

export interface Store {
  id: string;
  owner_id: string;
  name: string;
  slug: string;
  description: string | null;
  logo_url: string | null;
  cover_url: string | null;
  store_kind: StoreKind;
  business_type: BusinessType;
  phone: string;
  whatsapp: string | null;
  region_id: string | null;
  address: string | null;
  latitude: number | null;
  longitude: number | null;
  opening_hours: string | null;
  shop_photos: string[];
  extra_info: Record<string, unknown>;
  status: StoreStatus;
  rejection_reason: string | null;
  is_verified: boolean;
  is_featured?: boolean;
  featured_until?: string | null;
  views_count: number;
  created_at: string;
  updated_at: string;
  // Joined
  region?: Region | null;
  owner?: Pick<Profile, 'id' | 'full_name' | 'email' | 'phone' | 'avatar_url'> | null;
  followers_count?: number;
  average_rating?: number;
  reviews_count?: number;
}

export interface StoreMember {
  id: string;
  store_id: string;
  user_id: string;
  member_role: StoreMemberRole;
  created_at: string;
  profile?: Pick<Profile, 'id' | 'full_name' | 'email' | 'phone' | 'avatar_url'> | null;
  store?: Store | null;
}

export interface StoreCategory {
  id: string;
  store_id: string;
  name: string;
  created_at: string;
}

export interface StoreImage {
  id: string;
  product_id: string;
  image_url: string;
  storage_path: string | null;
  sort_order: number;
  is_cover: boolean;
}

export type ShelfSlotType =
  | 'window_display'
  | 'center_island'
  | 'right_lower'
  | 'right_upper'
  | 'left_lower'
  | 'left_upper';

export type ProductDisplayStyle =
  | 'auto'
  | 'clothing_hanger'
  | 'mannequin_stand'
  | 'glass_case'
  | 'shelf_box';

export type ShowroomSize = 'compact' | 'large' | 'mega';

export type ShowroomDecorTheme =
  | 'auto'
  | 'clothing_boutique'
  | 'electronics_tech'
  | 'grocery_market'
  | 'socotra_luxury'
  | 'furniture_showroom'
  | 'real_estate_office';

export interface StoreShowroom3DConfig {
  shop_size: ShowroomSize;
  shelf_tiers: 2 | 3 | 4;
  shelves_per_wall: 3 | 4 | 5 | 6;
  decor_theme: ShowroomDecorTheme;
  show_owner_avatar: boolean;
  owner_avatar_url?: string | null;
  owner_display_name?: string | null;
  owner_greeting?: string | null;
}

export interface PlatformStore3DSettings {
  max_model_3d_size_mb: number;
  approved_templates: Exclude<ShowroomDecorTheme, 'auto'>[];
  ai_3d_enabled: boolean;
  ai_3d_provider: 'none' | 'meshy' | 'tripo';
  ai_3d_note: string;
}

export type AiAssistantMode = 'buyer' | 'seller';

export interface SoqotraAiFaq {
  q: string;
  a: string;
}

export interface SoqotraAiSettings {
  enabled: boolean;
  provider: 'cloudflare_workers_ai' | 'custom_backend';
  model: string;
  max_messages_per_user_daily: number;
  max_global_daily_requests: number;
  max_requests_per_minute: number;
  allow_guests: boolean;
  system_instructions: string;
  faqs: SoqotraAiFaq[];
}

export interface AiResultCard {
  kind: 'store_product' | 'store' | 'listing';
  id: string;
  title: string;
  subtitle: string;
  priceText?: string;
  url: string;
  available?: boolean;
  imageUrl?: string | null;
}

export interface AiUsageLog {
  id: string;
  user_id: string | null;
  session_key: string;
  mode: AiAssistantMode;
  provider: string;
  model_name: string | null;
  user_message: string;
  assistant_reply: string | null;
  matched_items_count: number;
  status: 'success' | 'rate_limited' | 'quota_exceeded' | 'error' | 'disabled';
  error_message: string | null;
  latency_ms: number | null;
  created_at: string;
}

export interface StoreProduct {
  id: string;
  store_id: string;
  category_id: string | null;
  title: string;
  description: string;
  price: number;
  currency: CurrencyType;
  quantity: number;
  availability_status: ProductAvailability;
  shelf_slot?: ShelfSlotType | null;
  display_style?: ProductDisplayStyle | null;
  model_3d_url?: string | null;
  model_storage_path?: string | null;
  model_scale?: number | null;
  model_rotation_y?: number | null;
  status: StoreProductStatus;
  rejection_reason: string | null;
  is_featured: boolean;
  views_count: number;
  created_at: string;
  updated_at: string;
  category?: StoreCategory | null;
  images?: StoreImage[];
  store?: Pick<Store, 'id' | 'name' | 'slug' | 'status' | 'is_verified'> | null;
}

export interface StoreReview {
  id: string;
  store_id: string;
  user_id: string;
  rating: number;
  comment: string | null;
  created_at: string;
  user?: Pick<Profile, 'id' | 'full_name' | 'avatar_url'> | null;
}

export interface StoreFollower {
  id: string;
  store_id: string;
  user_id: string;
  created_at: string;
}

export interface StoreInquiry {
  id: string;
  store_id: string;
  product_id: string | null;
  sender_id: string | null;
  sender_name: string;
  sender_phone: string | null;
  message: string;
  is_read: boolean;
  reply_text: string | null;
  replied_at: string | null;
  created_at: string;
  product?: Pick<StoreProduct, 'id' | 'title'> | null;
}

export type ChatConversationType = 'support' | 'store';
export type ChatSenderRole = 'customer' | 'store' | 'admin';

export interface ChatConversation {
  id: string;
  conversation_type: ChatConversationType;
  customer_id: string;
  store_id: string | null;
  subject: string | null;
  last_message_preview: string | null;
  last_message_at: string;
  customer_unread_count: number;
  staff_unread_count: number;
  status: 'open' | 'closed';
  created_at: string;
  customer?: Pick<Profile, 'id' | 'full_name' | 'email' | 'phone' | 'avatar_url'> | null;
  store?: Pick<Store, 'id' | 'name' | 'slug' | 'logo_url' | 'is_verified' | 'store_kind'> | null;
}

export interface ChatMessage {
  id: string;
  conversation_id: string;
  sender_id: string;
  sender_role: ChatSenderRole;
  body: string;
  is_read: boolean;
  created_at: string;
  sender?: Pick<Profile, 'id' | 'full_name' | 'avatar_url' | 'role'> | null;
}

export type SecurityEventType =
  | 'brute_force_login'
  | 'failed_login'
  | 'xss_attempt'
  | 'sqli_probe'
  | 'path_traversal'
  | 'unauthorized_admin_access'
  | 'honeypot_triggered'
  | 'rate_limit_exceeded'
  | 'blocked_actor_attempt'
  | 'suspicious_activity';

export type SecuritySeverity = 'low' | 'medium' | 'high' | 'critical';

export interface SecurityEvent {
  id: string;
  event_type: SecurityEventType;
  severity: SecuritySeverity;
  actor_fingerprint: string | null;
  user_id: string | null;
  attempted_email: string | null;
  ip_address: string | null;
  country: string | null;
  country_code: string | null;
  city: string | null;
  isp: string | null;
  device_type: string | null;
  os_name: string | null;
  browser_name: string | null;
  user_agent: string | null;
  screen_resolution: string | null;
  timezone: string | null;
  language: string | null;
  target_path: string | null;
  payload_sample: string | null;
  action_taken: 'logged' | 'blocked' | 'rate_limited' | 'auto_banned';
  is_reviewed: boolean;
  reviewed_by: string | null;
  reviewed_at: string | null;
  created_at: string;
}

export interface BlockedActor {
  id: string;
  ip_address: string | null;
  actor_fingerprint: string | null;
  country: string | null;
  device_info: string | null;
  reason: string;
  blocked_by: string | null;
  expires_at: string | null;
  is_active: boolean;
  created_at: string;
}

export type OrderStatus = 'pending' | 'confirmed_sold' | 'cancelled';
export type InvoiceStatus = 'none' | 'pending_admin_approval' | 'approved' | 'rejected';
export type PaymentMethod =
  | 'cash_on_delivery'
  | 'kuraimi'
  | 'omqi'
  | 'najm'
  | 'bank_transfer';

export interface OrderItem {
  id: string;
  order_id: string;
  item_type: 'store_product' | 'listing';
  product_id: string | null;
  listing_id: string | null;
  title: string;
  unit_price: number;
  currency: CurrencyType;
  quantity: number;
  image_url: string | null;
  created_at: string;
}

export interface Order {
  id: string;
  order_number: string;
  customer_id: string;
  store_id: string | null;
  seller_id: string;
  customer_name: string;
  customer_phone: string;
  delivery_address: string | null;
  notes: string | null;
  payment_method?: PaymentMethod;
  payment_reference?: string | null;
  payment_receipt_url?: string | null;
  total_amount: number;
  currency: CurrencyType;
  status: OrderStatus;
  confirmed_by: string | null;
  confirmed_at: string | null;
  invoice_number?: string | null;
  invoice_status?: InvoiceStatus;
  invoice_approved_by?: string | null;
  invoice_approved_at?: string | null;
  invoice_admin_notes?: string | null;
  created_at: string;
  updated_at: string;
  items?: OrderItem[];
  store?: Pick<Store, 'id' | 'name' | 'slug'> | null;
  seller?: Pick<Profile, 'id' | 'full_name' | 'phone'> | null;
}

export interface CartItem {
  key: string; // `${itemType}:${id}`
  itemType: 'store_product' | 'listing';
  productId?: string;
  listingId?: string;
  storeId: string | null;
  storeName: string;
  sellerId: string;
  title: string;
  unitPrice: number;
  currency: CurrencyType;
  quantity: number;
  maxQuantity: number;
  imageUrl: string | null;
}

export type NotificationType =
  | 'platform_update'
  | 'new_order'
  | 'order_confirmed'
  | 'order_cancelled'
  | 'store_approved'
  | 'store_rejected'
  | 'listing_approved'
  | 'chat_message'
  | 'invoice_pending_admin'
  | 'invoice_approved';

export interface AppNotification {
  id: string;
  user_id: string;
  type: NotificationType;
  title: string;
  body: string;
  link_url: string | null;
  is_read: boolean;
  created_at: string;
}

export interface NotificationOutboxRow {
  id: string;
  user_id: string | null;
  recipient_email: string;
  subject: string;
  body: string;
  event_type: string;
  status: 'queued' | 'sent' | 'failed';
  error_message: string | null;
  sent_at: string | null;
  created_at: string;
}

export interface Favorite {
  id: string;
  user_id: string;
  listing_id: string;
  created_at: string;
  listing?: Listing | null;
}

export interface Report {
  id: string;
  listing_id: string;
  reporter_id: string | null;
  reason: ReportReason;
  details: string | null;
  status: ReportStatus;
  admin_notes: string | null;
  resolved_by: string | null;
  resolved_at: string | null;
  created_at: string;
  listing?: Pick<Listing, 'id' | 'title' | 'status' | 'section_type'> | null;
  reporter?: Pick<Profile, 'id' | 'full_name' | 'email'> | null;
}

export interface Inquiry {
  id: string;
  listing_id: string;
  sender_id: string | null;
  receiver_id: string;
  sender_name: string;
  sender_phone: string | null;
  message: string;
  is_read: boolean;
  reply_text: string | null;
  replied_at: string | null;
  created_at: string;
  listing?: Pick<Listing, 'id' | 'title' | 'price' | 'currency'> | null;
  sender?: Pick<Profile, 'id' | 'full_name' | 'phone'> | null;
  receiver?: Pick<Profile, 'id' | 'full_name' | 'phone'> | null;
}

export interface FeaturedRequest {
  id: string;
  listing_id: string;
  user_id: string;
  duration_days: number;
  notes: string | null;
  status: FeaturedRequestStatus;
  admin_notes: string | null;
  reviewed_by: string | null;
  reviewed_at: string | null;
  created_at: string;
  listing?: Pick<Listing, 'id' | 'title' | 'status' | 'is_featured' | 'section_type'> | null;
  user?: Pick<Profile, 'id' | 'full_name' | 'phone' | 'email'> | null;
}

export interface AdminLog {
  id: string;
  admin_id: string | null;
  action: string;
  target_type: string;
  target_id: string | null;
  details: Record<string, unknown>;
  created_at: string;
  admin?: Pick<Profile, 'id' | 'full_name' | 'email'> | null;
}

export interface PlatformSetting {
  key: string;
  value: Record<string, unknown>;
  description: string | null;
  updated_by: string | null;
  updated_at: string;
}

export interface ListingFilters {
  query?: string;
  section_type?: SectionType | '';
  category_id?: string;
  subcategory_id?: string;
  region_id?: string;
  min_price?: number | '';
  max_price?: number | '';
  currency?: CurrencyType | '';
  listing_type?: ListingType | '';
  condition?: ConditionType | '';
  property_type?: PropertyType | '';
  rent_period?: RentPeriod | '';
  furnishing_status?: FurnishingStatus | '';
  min_area?: number | '';
  max_area?: number | '';
  rooms?: number | '';
  featured_only?: boolean;
  sort?: 'newest' | 'oldest' | 'price_asc' | 'price_desc' | 'views_desc';
}

export interface StoreDeal {
  id: string;
  store_id: string;
  product_id: string | null;
  title: string;
  description: string | null;
  original_price: number;
  deal_price: number;
  currency: CurrencyType;
  discount_percent: number;
  coupon_code: string | null;
  image_url: string | null;
  starts_at: string;
  ends_at: string;
  is_active: boolean;
  created_at: string;
  store?: Pick<Store, 'id' | 'name' | 'slug' | 'logo_url' | 'is_verified' | 'region_id'> | null;
}

export type PlanScope = 'store' | 'listing' | 'both';

export interface SubscriptionPlan {
  id: string;
  slug: string;
  name_ar: string;
  badge_label: string;
  plan_scope?: PlanScope;
  description_ar?: string | null;
  price_monthly: number;
  currency: CurrencyType;
  duration_days: number;
  max_products: number;
  featured_slots: number;
  grants_featured_store?: boolean;
  grants_verified_badge: boolean;
  features: string[];
  sort_order: number;
  is_active: boolean;
  created_at: string;
}

export interface SubscriptionBankAccount {
  id: string;
  bank_name: string;
  account_name: string;
  account_number: string;
  currency: CurrencyType;
  payment_method: PaymentMethod;
  notes?: string;
  is_active: boolean;
}

export type StoreSubscriptionStatus = 'pending' | 'active' | 'rejected' | 'expired';

export interface StoreSubscription {
  id: string;
  store_id: string | null;
  listing_id?: string | null;
  target_type?: 'store' | 'listing';
  plan_id: string;
  requested_by: string | null;
  status: StoreSubscriptionStatus;
  payment_method: PaymentMethod;
  bank_account_label?: string | null;
  payment_reference: string | null;
  payment_receipt_url?: string | null;
  amount_paid: number;
  currency: CurrencyType;
  invoice_number?: string | null;
  invoice_issued_at?: string | null;
  starts_at: string | null;
  ends_at: string | null;
  admin_note: string | null;
  reviewed_by: string | null;
  reviewed_at: string | null;
  created_at: string;
  plan?: SubscriptionPlan | null;
  store?: Pick<Store, 'id' | 'name' | 'slug' | 'store_kind' | 'is_verified' | 'is_featured'> | null;
  listing?: Pick<Listing, 'id' | 'title' | 'price' | 'currency' | 'is_featured' | 'section_type'> | null;
  requester?: Pick<Profile, 'id' | 'full_name' | 'email' | 'phone'> | null;
}

export interface PushSubscriptionRow {
  id: string;
  user_id: string;
  platform: 'web' | 'android' | 'ios';
  endpoint_or_token: string;
  p256dh: string | null;
  auth_key: string | null;
  device_label: string | null;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export type StoreStoryStatus = 'pending' | 'approved' | 'rejected';

export interface StoreStory {
  id: string;
  store_id: string;
  created_by: string | null;
  title: string;
  caption: string | null;
  media_url: string;
  price: number | null;
  currency: CurrencyType;
  cta_label: string;
  link_url: string | null;
  duration_hours: number;
  status: StoreStoryStatus;
  rejection_reason: string | null;
  reviewed_by: string | null;
  reviewed_at: string | null;
  expires_at: string | null;
  views_count: number;
  created_at: string;
  store?: Pick<
    Store,
    'id' | 'name' | 'slug' | 'logo_url' | 'is_verified' | 'is_featured' | 'phone' | 'whatsapp'
  > | null;
}
