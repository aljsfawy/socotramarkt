import React, { Suspense, lazy, useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  ArrowRight,
  BadgeCheck,
  Building2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Copy,
  Flame,
  Heart,
  MapPin,
  MessageCircle,
  MessageSquare,
  Phone,
  Play,
  Share2,
  ShoppingCart,
  Sparkles,
  Star,
  Store as StoreIcon,
  Tag,
  Truck,
  Users,
  X,
} from 'lucide-react';
import {
  checkIsFollowingStore,
  fetchStoreBySlug,
  fetchStoreListings,
  fetchStoreProducts,
  fetchStoreReviews,
  recordStoreView,
  sendStoreInquiry,
  submitStoreReview,
  toggleFollowStore,
} from '../services/storesService';
import {
  fetchActiveDealsForStore,
  fetchApprovedStoriesForStore,
  recordStoreStoryView,
} from '../services/growthService';
import { isSupabaseConfigured, supabase } from '../lib/supabase';
import { getOrCreateStoreConversation } from '../services/chatService';
import { trackVisitorEvent } from '../services/analyticsService';
import { useSeo } from '../hooks/useSeo';
import type {
  Listing,
  Store,
  StoreDeal,
  StoreProduct,
  StoreReview,
  StoreStory,
} from '../types/database';
import {
  BUSINESS_TYPE_LABELS,
  PRODUCT_AVAILABILITY_META,
  STORE_KIND_LABELS,
  STORE_STATUS_META,
} from '../lib/constants';
import {
  buildWhatsAppLink,
  cn,
  formatPrice,
  formatRelativeTime,
} from '../lib/utils';
import { useAuth } from '../contexts/AuthContext';
import { useCart } from '../contexts/CartContext';
import { useToast } from '../contexts/ToastContext';
import { PropertyCard } from '../components/listings/PropertyCard';
import { SocotraMap } from '../components/listings/SocotraMap';

// Lazy-load Three.js 3D WebGL Showroom so Home page initial load stays blazing fast
const LazyStoreVirtualShopfront = lazy(() =>
  import('../components/stores/StoreVirtualShopfront').then((m) => ({
    default: m.StoreVirtualShopfront,
  }))
);

class Shop3DErrorBoundary extends React.Component<
  { children: React.ReactNode },
  { hasError: boolean }
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false };
  }
  static getDerivedStateFromError() {
    return { hasError: true };
  }
  componentDidCatch(err: Error) {
    console.error('[Shop3DErrorBoundary]', err);
  }
  render() {
    if (this.state.hasError) {
      return (
        <div className="mt-6 rounded-[24px] border border-[#DCECE0] bg-[#F7FBF8] p-5 text-center">
          <p className="text-sm font-black text-[#0D5229]">
            تعذر تحميل صالة العرض ثلاثية الأبعاد (3D) مؤقتاً
          </p>
          <p className="mt-1 text-xs text-[#5E7068]">
            يمكنك تصفح جميع منتجات المتجر بالأسفل أو إعادة المحاولة.
          </p>
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="socotra-pill-green mt-3 inline-flex items-center justify-center rounded-full px-5 py-2 text-xs font-black text-white"
          >
            إعادة تحميل العرض 3D
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}
import { AnimatedTabs } from '../components/ui/AnimatedTabs';
import { Badge } from '../components/ui/Badge';
import { Button } from '../components/ui/Button';
import { Modal } from '../components/ui/Modal';
import { ShareModal, type SharePayload } from '../components/ui/ShareModal';
import { EmptyState } from '../components/ui/EmptyState';
import { SkeletonBox } from '../components/ui/Skeleton';
import { PageTransition } from '../components/motion/MotionPrimitives';

type StorePublicTab = 'properties' | 'reviews' | 'about';

export const StorePublicPage: React.FC = () => {
  const { slug } = useParams<{ slug: string }>();
  const navigate = useNavigate();
  const { user, profile } = useAuth();
  const { addToCart, totalCount: cartCount, openDrawer: openCart } = useCart();
  const toast = useToast();

  const [loading, setLoading] = useState(true);
  const [store, setStore] = useState<Store | null>(null);
  const [showStoreMap, setShowStoreMap] = useState(false);

  useSeo({
    title: store ? `${store.name} – ${store.region?.name_ar || 'سقطرى'}` : 'صفحة المتجر',
    description: store
      ? `${store.name} في ${store.region?.name_ar || 'جزيرة سقطرى'} اليمن – ${store.description || 'متجر ومكتب معتمد في سوق سقطرى'}`
      : 'تصفح المتاجر والمكاتب العقارية المعتمدة في جزيرة سقطرى – اليمن.',
  });
  const [products, setProducts] = useState<StoreProduct[]>([]);
  const [properties, setProperties] = useState<Listing[]>([]);
  const [reviews, setReviews] = useState<StoreReview[]>([]);
  const [storeDeals, setStoreDeals] = useState<StoreDeal[]>([]);
  const [storeStories, setStoreStories] = useState<StoreStory[]>([]);
  const [activeStoryIndex, setActiveStoryIndex] = useState<number | null>(null);

  const [activeTab, setActiveTab] = useState<StorePublicTab>('reviews');
  const [propertyFilter, setPropertyFilter] = useState<'all' | 'sale' | 'rent'>('all');

  // Follow state
  const [following, setFollowing] = useState(false);
  const [followersCount, setFollowersCount] = useState(0);
  const [togglingFollow, setTogglingFollow] = useState(false);

  // Selected Product Modal
  const [selectedProduct, setSelectedProduct] = useState<StoreProduct | null>(null);

  // Inquiry Modal
  const [inquiryOpen, setInquiryOpen] = useState(false);
  const [startingChat, setStartingChat] = useState(false);
  const [sharePayload, setSharePayload] = useState<SharePayload | null>(null);
  const [inquiryProduct, setInquiryProduct] = useState<StoreProduct | null>(null);
  const [inquiryName, setInquiryName] = useState('');
  const [inquiryPhone, setInquiryPhone] = useState('');
  const [inquiryMsg, setInquiryMsg] = useState('');
  const [sendingInquiry, setSendingInquiry] = useState(false);

  // Review Form
  const [reviewRating, setReviewRating] = useState(5);
  const [reviewComment, setReviewComment] = useState('');
  const [submittingReview, setSubmittingReview] = useState(false);

  useEffect(() => {
    if (profile) {
      setInquiryName(profile.full_name || '');
      setInquiryPhone(profile.phone || '');
    }
  }, [profile]);

  useEffect(() => {
    if (!slug) return;
    let active = true;
    setLoading(true);

    fetchStoreBySlug(slug)
      .then(async (st) => {
        if (!active) return;
        setStore(st);
        if (!st) return;

        setFollowersCount(st.followers_count ?? 0);
        setActiveTab(
          st.store_kind === 'real_estate_office' ? 'properties' : 'reviews'
        );

        if (st.status === 'approved') {
          recordStoreView(st.id).catch(() => {});
          trackVisitorEvent({
            eventType: 'store_view',
            sectionType: 'stores',
            targetId: st.id,
            targetLabel: st.name,
          });
        }

        const [prods, props, revs, isFol, deals, stories] = await Promise.all([
          fetchStoreProducts(st.id, true),
          fetchStoreListings(st.id, true),
          fetchStoreReviews(st.id),
          user?.id ? checkIsFollowingStore(st.id, user.id) : Promise.resolve(false),
          fetchActiveDealsForStore(st.id),
          fetchApprovedStoriesForStore(st.id),
        ]);

        if (!active) return;
        setProducts(prods);
        setProperties(props);
        setReviews(revs);
        setFollowing(isFol);
        setStoreDeals(deals);
        setStoreStories(stories);
        if (props.length > 0 && st.store_kind === 'real_estate_office') {
          setActiveTab('properties');
        }
      })
      .catch(() => {
        if (active) setStore(null);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [slug, user?.id]);

  // Real-Time Live Stock Sync: if any buyer reserves/purchases or cancels an order,
  // every visitor currently inside this 3D store sees live stock updates instantly!
  useEffect(() => {
    if (!store?.id || !isSupabaseConfigured) return;
    const suffix = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
    const channel = supabase
      .channel(`store-products-live-${store.id}-${suffix}`)
      .on(
        'postgres_changes',
        {
          event: 'UPDATE',
          schema: 'public',
          table: 'store_products',
          filter: `store_id=eq.${store.id}`,
        },
        (payload) => {
          const updated = payload.new as Partial<StoreProduct> & { id?: string };
          if (!updated?.id) return;
          setProducts((prev) =>
            prev.map((p) =>
              p.id === updated.id
                ? {
                    ...p,
                    quantity:
                      typeof updated.quantity === 'number'
                        ? updated.quantity
                        : p.quantity,
                    availability_status:
                      updated.availability_status ?? p.availability_status,
                    price:
                      typeof updated.price === 'number' ? updated.price : p.price,
                  }
                : p
            )
          );
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [store?.id]);

  // Record story view when customer opens a store story
  useEffect(() => {
    if (activeStoryIndex === null) return;
    const current = storeStories[activeStoryIndex];
    if (current?.id) {
      recordStoreStoryView(current.id);
    }
  }, [activeStoryIndex, storeStories]);

  const filteredProperties = useMemo(() => {
    if (propertyFilter === 'all') return properties;
    return properties.filter((p) => p.listing_type === propertyFilter);
  }, [properties, propertyFilter]);

  const userAlreadyReviewed = useMemo(
    () => Boolean(user?.id && reviews.some((r) => r.user_id === user.id)),
    [reviews, user?.id]
  );

  const avgRating = useMemo(() => {
    if (reviews.length === 0) return 0;
    const sum = reviews.reduce((acc, r) => acc + r.rating, 0);
    return Number((sum / reviews.length).toFixed(1));
  }, [reviews]);

  const handleToggleFollow = async () => {
    if (!store) return;
    if (!user?.id) {
      toast.info('سجّل دخولك أولاً لمتابعة المتجر');
      navigate('/auth', { state: { from: `/store/${store.slug}` } });
      return;
    }
    setTogglingFollow(true);
    try {
      const next = await toggleFollowStore(store.id, user.id, following);
      setFollowing(next);
      setFollowersCount((c) => Math.max(0, c + (next ? 1 : -1)));
      toast.success(next ? `أصبحت تتابع ${store.name}` : 'تم إلغاء المتابعة');
    } catch (err) {
      toast.error(
        'تعذر تحديث المتابعة',
        err instanceof Error ? err.message : undefined
      );
    } finally {
      setTogglingFollow(false);
    }
  };

  const handleSubmitReview = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!store || !user?.id) return;
    setSubmittingReview(true);
    try {
      const created = await submitStoreReview({
        storeId: store.id,
        userId: user.id,
        rating: reviewRating,
        comment: reviewComment,
      });
      setReviews((prev) => [created, ...prev]);
      setReviewComment('');
      toast.success('شكراً لك! تم نشر تقييمك بنجاح');
    } catch (err) {
      toast.error(
        'تعذر إرسال التقييم',
        err instanceof Error ? err.message : undefined
      );
    } finally {
      setSubmittingReview(false);
    }
  };

  const handleSendInquiry = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!store || !user?.id) return;
    setSendingInquiry(true);
    try {
      await sendStoreInquiry({
        storeId: store.id,
        productId: inquiryProduct?.id ?? null,
        senderId: user.id,
        senderName: inquiryName.trim() || profile?.full_name || 'عميل',
        senderPhone: inquiryPhone.trim(),
        message: inquiryMsg.trim(),
      });
      toast.success('تم إرسال استفسارك للمتجر بنجاح');
      setInquiryMsg('');
      setInquiryOpen(false);
      setInquiryProduct(null);
    } catch (err) {
      toast.error(
        'تعذر إرسال الاستفسار',
        err instanceof Error ? err.message : undefined
      );
    } finally {
      setSendingInquiry(false);
    }
  };

  const handleStartLiveStoreChat = async () => {
    if (!store) return;
    if (!user?.id) {
      toast.info('سجّل دخولك أولاً لبدء محادثة مباشرة مع المتجر');
      navigate('/auth', { state: { from: `/store/${store.slug}` } });
      return;
    }
    setStartingChat(true);
    try {
      const conv = await getOrCreateStoreConversation(
        user.id,
        store.id,
        `محادثة مع ${store.name}`
      );
      navigate(`/messages?conv=${conv.id}`);
    } catch (err) {
      toast.error(
        'تعذر فتح الدردشة مع المتجر',
        err instanceof Error ? err.message : undefined
      );
    } finally {
      setStartingChat(false);
    }
  };

  const handleShare = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      toast.success('تم نسخ رابط المتجر');
    } catch {
      toast.info('انسخ رابط الصفحة من المتصفح');
    }
  };

  if (loading) {
    return (
      <div className="container-market py-8 space-y-5">
        <SkeletonBox className="h-60 w-full rounded-3xl" />
        <SkeletonBox className="h-32 w-full" />
        <SkeletonBox className="h-72 w-full" />
      </div>
    );
  }

  if (!store) {
    return (
      <div className="container-market py-16">
        <EmptyState
          icon={<StoreIcon className="h-8 w-8" />}
          title="المتجر غير موجود أو لم يتم اعتماده بعد"
          description="تظهر المتاجر والمكاتب العقارية للعامة فقط بعد مراجعتها واعتمادها من إدارة سوق سقطرى."
          action={
            <Link to="/stores">
              <Button variant="primary">تصفح المتاجر المعتمدة</Button>
            </Link>
          }
        />
      </div>
    );
  }

  const isOwner = user?.id === store.owner_id;
  const whatsappNumber = store.whatsapp || store.phone;
  const isOffice = store.store_kind === 'real_estate_office';
  const shopLat = store.latitude ?? store.region?.latitude ?? null;
  const shopLng = store.longitude ?? store.region?.longitude ?? null;
  const googleMapsUrl =
    shopLat !== null && shopLng !== null
      ? `https://www.google.com/maps/dir/?api=1&destination=${shopLat},${shopLng}`
      : null;

  return (
    <PageTransition className="pb-12">
      {/* REAL PHYSICAL SHOPFRONT CANOPY AWNING & STORE SIGNBOARD */}
      <div className="relative h-64 w-full overflow-hidden bg-gradient-to-l from-[#0B5D28] via-[#157F37] to-[#2EA93F] sm:h-80">
        {store.cover_url ? (
          <img
            src={store.cover_url}
            alt={store.name}
            className="h-full w-full object-cover"
          />
        ) : (
          <img
            src="/sections/socotra-banner.jpg"
            alt={store.name}
            className="h-full w-full object-cover opacity-55"
          />
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-[#072B15]/80 via-[#072B15]/25 to-black/15" />

        {/* Classic Boutique Striped Storefront Awning (Real Shop Roof Feel) */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0 h-5 shadow-md sm:h-6"
          style={{
            backgroundImage:
              'repeating-linear-gradient(90deg, #0D622F 0px, #0D622F 24px, #FFFFFF 24px, #FFFFFF 48px)',
          }}
        >
          <div className="h-full w-full bg-gradient-to-b from-black/10 to-black/25" />
        </div>

        {/* Live Physical Shop Open Status Neon Pill & Back/Location Controls */}
        <div className="container-market relative z-10 flex flex-wrap items-center justify-between gap-2 pt-9 sm:pt-11">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => {
                if (window.history.length > 1) navigate(-1);
                else navigate('/stores');
              }}
              className="inline-flex items-center gap-1.5 rounded-full border border-white/45 bg-white/95 px-3.5 py-1.5 text-xs font-black text-[#0D5229] shadow-lg backdrop-blur-md transition hover:bg-[#E5FAD2]"
            >
              <ArrowRight className="h-3.5 w-3.5" />
              رجوع
            </button>
            <div className="inline-flex items-center gap-2 rounded-full border border-white/40 bg-[#072B15]/70 px-3.5 py-1.5 text-xs font-black text-white shadow-lg backdrop-blur-md">
              <span className="h-2.5 w-2.5 animate-pulse rounded-full bg-[#4ADE80] shadow-[0_0_10px_#4ADE80]" />
              <span>
                {store.status === 'approved'
                  ? isOffice
                    ? 'المكتب مفتوح لاستقبال العملاء الآن'
                    : 'المحل مفتوح الآن لاستقبال الزبائن'
                  : 'معاينة واجهة المحل الحقيقي'}
              </span>
            </div>
          </div>

          {googleMapsUrl && (
            <a
              href={googleMapsUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 rounded-full border border-white/40 bg-white/92 px-3.5 py-1.5 text-xs font-black text-[#0D5229] shadow-lg backdrop-blur-md transition hover:bg-[#E5FAD2]"
            >
              <MapPin className="h-3.5 w-3.5 text-[#14813B]" />
              <span>الاتجاهات لموقع المحل (GPS)</span>
            </a>
          )}
        </div>
      </div>

      <div className="container-market relative z-10 -mt-16">
        {/* Owner Live Real-Shop Preview Controls */}
        {isOwner && (
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl border-2 border-[#6BC644] bg-gradient-to-l from-[#DCF8C6] via-[#EEFEE0] to-white px-4 py-3 text-xs font-extrabold text-[#0D5229] shadow-sm">
            <div className="flex items-center gap-2">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[#0D622F] text-[#FFE066]">
                <StoreIcon className="h-4 w-4" />
              </span>
              <div>
                <p className="text-sm font-black text-[#0D5229]">
                  أنت تشاهد محلك الحقيقي الآن كما يراه زبائن سقطرى!
                </p>
                <p className="text-[11px] font-semibold text-[#3C5C49]">
                  يمكنك تعديل اللوحة والغلاف وإضافة البضائع والستوري في أي وقت من لوحة محلك.
                </p>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Link to="/store-dashboard">
                <Button variant="primary" size="sm">
                  إدارة محلي وإضافة بضاعة
                </Button>
              </Link>
              <Link to={`/stores/${store.id}/edit`}>
                <Button variant="outline" size="sm">
                  تعديل واجهة المحل
                </Button>
              </Link>
            </div>
          </div>
        )}

        {/* Status notice for owner/moderator if not approved */}
        {store.status !== 'approved' && (
          <div
            className={cn(
              'mb-4 rounded-2xl border p-4 text-sm font-bold shadow-sm',
              STORE_STATUS_META[store.status].colorClass
            )}
          >
            حالة المتجر: {STORE_STATUS_META[store.status].label} – هذه المعاينة
            مرئية لك وللإدارة فقط ولا تظهر للزوار إلا بعد الموافقة.
          </div>
        )}

        {/* Store Header Card */}
        <div className="surface-card p-6 sm:p-7">
          <div className="flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-end">
              {/* Floating Shop Signboard Logo with Interactive Story Ring */}
              <div className="relative -mt-16 shrink-0">
                <button
                  type="button"
                  disabled={storeStories.length === 0}
                  onClick={() => {
                    if (storeStories.length > 0) setActiveStoryIndex(0);
                  }}
                  title={
                    storeStories.length > 0
                      ? `مشاهدة ستوري ${store.name} (${storeStories.length})`
                      : store.name
                  }
                  className={cn(
                    'relative flex h-24 w-24 items-center justify-center rounded-3xl p-1 shadow-elevated transition sm:h-28 sm:w-28',
                    storeStories.length > 0
                      ? 'cursor-pointer bg-gradient-to-tr from-[#E9A83A] via-[#2EA93F] to-[#0D622F] hover:scale-[1.03]'
                      : 'cursor-default bg-white'
                  )}
                >
                  <div className="socotra-pill-green flex h-full w-full items-center justify-center overflow-hidden rounded-[20px] border-2 border-white text-3xl font-black text-white">
                    {store.logo_url ? (
                      <img
                        src={store.logo_url}
                        alt={store.name}
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      store.name[0]
                    )}
                  </div>
                </button>
                {storeStories.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setActiveStoryIndex(0)}
                    className="absolute -bottom-2 left-1/2 inline-flex -translate-x-1/2 items-center gap-1 whitespace-nowrap rounded-full border-2 border-white bg-gradient-to-l from-[#0B5D28] to-[#2EA93F] px-2.5 py-0.5 text-[10px] font-black text-white shadow-md"
                  >
                    <Play className="h-2.5 w-2.5 fill-[#FFE066] text-[#FFE066]" />
                    ستوري ({storeStories.length})
                  </button>
                )}
              </div>

              <div className="space-y-1.5">
                <div className="flex flex-wrap items-center gap-2">
                  <h1 className="text-2xl font-black text-[#0D5229] sm:text-3xl">
                    {store.name}
                  </h1>
                  {store.is_featured && (
                    <Badge variant="accent" className="gap-1 font-black">
                      <Sparkles className="h-3.5 w-3.5" />
                      {isOffice ? 'مكتب مميز' : 'متجر مميز'}
                    </Badge>
                  )}
                  {store.is_verified && (
                    <Badge variant="primary" className="gap-1 text-[#E9A83A]">
                      <BadgeCheck className="h-3.5 w-3.5" />
                      {isOffice ? 'مكتب عقاري موثق' : 'متجر موثق'}
                    </Badge>
                  )}
                  <Badge variant="secondary">
                    {STORE_KIND_LABELS[store.store_kind]} •{' '}
                    {BUSINESS_TYPE_LABELS[store.business_type]}
                  </Badge>
                </div>

                {store.description && (
                  <p className="max-w-2xl text-sm leading-relaxed text-[#616E6A]">
                    {store.description}
                  </p>
                )}

                <div className="flex flex-wrap items-center gap-4 pt-1 text-xs font-semibold text-[#616E6A]">
                  <span className="inline-flex items-center gap-1 text-[#123D32]">
                    <MapPin className="h-4 w-4 text-[#208568]" />
                    {store.region?.name_ar ?? 'سقطرى'}
                    {store.address ? ` - ${store.address}` : ''}
                  </span>
                  {store.opening_hours && (
                    <span className="inline-flex items-center gap-1">
                      <Clock className="h-4 w-4 text-[#208568]" />
                      {store.opening_hours}
                    </span>
                  )}
                  <span className="inline-flex items-center gap-1">
                    <Users className="h-4 w-4 text-[#208568]" />
                    <strong className="font-latin text-[#123D32]">
                      {followersCount}
                    </strong>{' '}
                    متابع
                  </span>
                  {reviews.length > 0 && (
                    <span className="inline-flex items-center gap-1">
                      <Star className="h-4 w-4 fill-[#E9A83A] text-[#E9A83A]" />
                      <strong className="font-latin text-[#123D32]">
                        {avgRating}
                      </strong>{' '}
                      ({reviews.length} تقييم)
                    </span>
                  )}
                </div>
              </div>
            </div>

            {/* Action Buttons */}
            <div className="flex flex-wrap items-center gap-2">
              {!isOwner && (
                <Button
                  variant={following ? 'outline' : 'accent'}
                  loading={togglingFollow}
                  onClick={handleToggleFollow}
                  icon={
                    <Heart
                      className={cn(
                        'h-4 w-4',
                        following && 'fill-red-500 text-red-500'
                      )}
                    />
                  }
                >
                  {following ? 'متابَع' : 'متابعة المتجر'}
                </Button>
              )}
              <Button
                variant="outline"
                onClick={() =>
                  setSharePayload({
                    title: store.name,
                    description:
                      store.description ||
                      `تصفح منتجات وعروض ${store.name} عبر سوق سقطرى`,
                    path: `/store/${store.slug}`,
                    kind: 'store',
                  })
                }
                icon={<Share2 className="h-4 w-4 text-[#208568]" />}
              >
                مشاركة {isOffice ? 'المكتب' : 'المتجر'}
              </Button>
              <Button
                variant="outline"
                onClick={openCart}
                icon={<ShoppingCart className="h-4 w-4 text-[#208568]" />}
              >
                السلة ({cartCount})
              </Button>
              {!isOwner && (
                <Button
                  variant="primary"
                  loading={startingChat}
                  onClick={handleStartLiveStoreChat}
                  icon={<MessageSquare className="h-4 w-4" />}
                >
                  دردشة فورية مع المتجر
                </Button>
              )}
              <a href={`tel:${store.phone}`}>
                <Button variant="outline" icon={<Phone className="h-4 w-4" />}>
                  اتصال
                </Button>
              </a>
              <a
                href={buildWhatsAppLink(
                  whatsappNumber,
                  store.name,
                  window.location.href
                )}
                target="_blank"
                rel="noopener noreferrer"
              >
                <Button
                  variant="secondary"
                  icon={<MessageCircle className="h-4 w-4" />}
                >
                  واتساب
                </Button>
              </a>
              {!isOwner && (
                <Button
                  variant="outline"
                  onClick={() => {
                    if (!user) {
                      toast.info('سجّل دخولك أولاً لإرسال استفسار');
                      navigate('/auth');
                      return;
                    }
                    setInquiryProduct(null);
                    setInquiryOpen(true);
                  }}
                  icon={<MessageSquare className="h-4 w-4" />}
                >
                  استفسار
                </Button>
              )}
              <Button
                variant="ghost"
                onClick={handleShare}
                aria-label="مشاركة"
                icon={<Share2 className="h-4 w-4" />}
              />
            </div>
          </div>

          {/* On-Demand Store Live Satellite Location Bar (Only opens when user clicks!) */}
          {(store.latitude || store.region?.latitude) && (
            <div className="mt-5 border-t border-[#EDF2EE] pt-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="flex items-center gap-1.5 text-xs font-extrabold text-[#123D32]">
                  <MapPin className="h-4 w-4 text-[#208568]" />
                  موقع {isOffice ? 'المكتب' : 'المتجر'}:{' '}
                  {store.region?.name_ar ?? 'سقطرى'}
                  {store.address ? ` - ${store.address}` : ''}
                </p>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setShowStoreMap((v) => !v)}
                    className={cn(
                      'inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-xs font-extrabold transition',
                      showStoreMap
                        ? 'border-[#0C5A2B] bg-[#0C5A2B] text-white'
                        : 'border-[#CBE6D2] bg-[#F2FBF4] text-[#0D5229] hover:bg-[#E4F7E9]'
                    )}
                  >
                    <MapPin className="h-3.5 w-3.5" />
                    {showStoreMap ? 'إخفاء الخريطة' : 'إظهار موقع المحل على الخريطة'}
                  </button>
                  <a
                    href={`https://www.google.com/maps/search/?api=1&query=${
                      store.latitude ?? store.region?.latitude
                    },${store.longitude ?? store.region?.longitude}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-xs font-extrabold text-[#208568] hover:underline"
                  >
                    Google Maps ↗
                  </a>
                </div>
              </div>
              {showStoreMap && (
                <div className="mt-3">
                  <SocotraMap
                    latitude={store.latitude ?? store.region?.latitude}
                    longitude={store.longitude ?? store.region?.longitude}
                    heightClass="h-56 sm:h-64"
                  />
                </div>
              )}
            </div>
          )}
        </div>

        {/* ACTIVE STORE DEALS & COUPONS STRIP */}
        {storeDeals.length > 0 && (
          <div className="mt-5 rounded-[24px] border border-[#F2D58B] bg-gradient-to-l from-[#FFFBF0] via-white to-[#F2FBF4] p-4 shadow-sm">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#FEF3C7] text-[#B45309]">
                  <Flame className="h-4 w-4" />
                </span>
                <div>
                  <h2 className="text-sm font-black text-[#0D5229]">
                    عروض وكوبونات خصم حصرية من {store.name}
                  </h2>
                  <p className="text-[11px] font-semibold text-[#5E7068]">
                    انسخ كود الخصم واستخدمه مباشرة في سلة المشتريات
                  </p>
                </div>
              </div>
              <Badge variant="accent">
                {storeDeals.length} عرض نشط
              </Badge>
            </div>

            <div className="no-scrollbar flex gap-3 overflow-x-auto pb-1">
              {storeDeals.map((deal) => (
                <div
                  key={deal.id}
                  className="flex w-72 shrink-0 flex-col justify-between rounded-2xl border border-[#E5EFE8] bg-white p-3.5 shadow-xs"
                >
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <p className="line-clamp-2 text-xs font-black text-[#123D32]">
                        {deal.title}
                      </p>
                      {deal.discount_percent > 0 && (
                        <span className="shrink-0 rounded-full bg-red-600 px-2 py-0.5 font-latin text-[10px] font-black text-white">
                          -{deal.discount_percent}%
                        </span>
                      )}
                    </div>
                    <div className="mt-2 flex items-baseline gap-2">
                      <span className="font-latin text-sm font-black text-[#0D622F]">
                        {formatPrice(deal.deal_price, deal.currency)}
                      </span>
                      {deal.original_price > deal.deal_price && (
                        <span className="font-latin text-[11px] text-[#8A9A92] line-through">
                          {formatPrice(deal.original_price, deal.currency)}
                        </span>
                      )}
                    </div>
                  </div>

                  {deal.coupon_code && (
                    <button
                      type="button"
                      onClick={async () => {
                        try {
                          await navigator.clipboard.writeText(deal.coupon_code!);
                          toast.success(
                            `تم نسخ كود الخصم: ${deal.coupon_code}`,
                            'الصقه في السلة للحصول على الخصم فوراً.'
                          );
                        } catch {
                          toast.info(`كود الخصم: ${deal.coupon_code}`);
                        }
                      }}
                      className="mt-3 flex items-center justify-between gap-2 rounded-xl border border-dashed border-[#0C5A2B]/40 bg-[#EFFAF2] px-3 py-1.5 text-xs font-black text-[#0D5229] transition hover:bg-[#E1F6E7]"
                    >
                      <span className="inline-flex items-center gap-1.5 font-latin">
                        <Tag className="h-3.5 w-3.5 text-[#14813B]" />
                        {deal.coupon_code}
                      </span>
                      <span className="inline-flex items-center gap-1 text-[10px] font-extrabold text-[#14813B]">
                        <Copy className="h-3 w-3" />
                        نسخ الكود
                      </span>
                    </button>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}

        {/* GENUINE INTERACTIVE THREE.JS WEBGL 3D STORE SHOWROOM (EXCLUSIVE HOME FOR ALL STORE PRODUCTS!) */}
        <Shop3DErrorBoundary>
          <Suspense
            fallback={
              <div className="mt-6 h-[420px] w-full animate-pulse rounded-[28px] border border-[#DCECE0] bg-[#EAF5EC]" />
            }
          >
            <LazyStoreVirtualShopfront
              store={store}
              products={products}
              onAddToCart={(prod) => {
                addToCart({
                  itemType: 'store_product',
                  productId: prod.id,
                  storeId: store.id,
                  storeName: store.name,
                  sellerId: store.owner_id,
                  title: prod.title,
                  unitPrice: prod.price,
                  currency: prod.currency,
                  quantity: 1,
                  maxQuantity: Math.max(1, prod.quantity),
                  imageUrl:
                    prod.images?.find((x) => x.is_cover)?.image_url ||
                    prod.images?.[0]?.image_url ||
                    store.cover_url ||
                    null,
                });
              }}
              onInspectProduct={(prod) => setSelectedProduct(prod)}
              onInquireProduct={(prod) => {
                if (!user) {
                  toast.info('سجّل دخولك أولاً للاستفسار عن المنتج');
                  navigate('/auth');
                  return;
                }
                setInquiryProduct(prod);
                setInquiryOpen(true);
              }}
              onOpenLiveChat={handleStartLiveStoreChat}
            />
          </Suspense>
        </Shop3DErrorBoundary>

        {/* Navigation Tabs (Products stay exclusively inside the 3D Store above!) */}
        <div className="my-6 flex flex-wrap items-center justify-between gap-3">
          <AnimatedTabs
            layoutId="store-public-tabs"
            activeTab={activeTab}
            onChange={setActiveTab}
            tabs={[
              ...(isOffice || properties.length > 0
                ? [
                    {
                      id: 'properties' as const,
                      label: 'العقارات والأراضي',
                      count: properties.length,
                      icon: <Building2 className="h-4 w-4" />,
                    },
                  ]
                : []),
              {
                id: 'reviews',
                label: 'التقييمات',
                count: reviews.length,
                icon: <Star className="h-4 w-4" />,
              },
              {
                id: 'about',
                label: 'عن المتجر والموقع',
                icon: <MapPin className="h-4 w-4" />,
              },
            ]}
          />

          {isOwner && (
            <Link to="/store-dashboard">
              <Button variant="primary" size="sm">
                إدارة المتجر من لوحة التحكم
              </Button>
            </Link>
          )}
        </div>

        {/* TAB 2: REAL ESTATE OFFICE PROPERTIES */}
        {activeTab === 'properties' && (
          <div className="space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="text-lg font-extrabold text-[#123D32]">
                عروض العقارات والأراضي ({filteredProperties.length})
              </h2>
              <div className="inline-flex rounded-xl border border-[#DCE4DF] bg-white p-1">
                {(
                  [
                    { id: 'all', label: 'الكل' },
                    { id: 'sale', label: 'للبيع' },
                    { id: 'rent', label: 'للإيجار' },
                  ] as const
                ).map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => setPropertyFilter(f.id)}
                    className={cn(
                      'rounded-lg px-3 py-1.5 text-xs font-bold transition-colors',
                      propertyFilter === f.id
                        ? 'bg-[#123D32] text-white'
                        : 'text-[#616E6A] hover:text-[#123D32]'
                    )}
                  >
                    {f.label}
                  </button>
                ))}
              </div>
            </div>

            {filteredProperties.length === 0 ? (
              <EmptyState
                icon={<Building2 className="h-8 w-8" />}
                title="لا توجد عقارات أو أراضٍ منشورة حالياً"
                description="سيظهر هنا جميع الأراضي والعقارات المعتمدة التابعة لهذا المكتب العقاري."
              />
            ) : (
              <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
                {filteredProperties.map((item) => (
                  <PropertyCard key={item.id} listing={item} />
                ))}
              </div>
            )}
          </div>
        )}

        {/* TAB 3: CUSTOMER REVIEWS */}
        {activeTab === 'reviews' && (
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            {/* Write a Review */}
            <div className="lg:col-span-5">
              <div className="surface-card p-6">
                <h2 className="text-base font-extrabold text-[#123D32]">
                  أضف تقييمك للمتجر
                </h2>
                {!user ? (
                  <div className="mt-4 space-y-3 text-xs text-[#616E6A]">
                    <p>سجّل دخولك لتتمكن من تقييم المتجر ومشاركة تجربتك.</p>
                    <Link to="/auth">
                      <Button variant="primary" size="sm">
                        تسجيل الدخول
                      </Button>
                    </Link>
                  </div>
                ) : isOwner ? (
                  <p className="mt-3 text-xs text-[#616E6A]">
                    لا يمكن لصاحب المتجر تقييم متجره الخاص.
                  </p>
                ) : userAlreadyReviewed ? (
                  <p className="mt-3 rounded-xl bg-[#E9F5F0] p-3 text-xs font-bold text-[#123D32]">
                    ✓ لقد قمت بتقييم هذا المتجر مسبقاً (يُسمح بتقييم واحد لكل
                    مستخدم).
                  </p>
                ) : (
                  <form onSubmit={handleSubmitReview} className="mt-4 space-y-4">
                    <div>
                      <p className="mb-2 text-xs font-bold text-[#123D32]">
                        التقييم بالنجوم *
                      </p>
                      <div className="flex items-center gap-1.5">
                        {[1, 2, 3, 4, 5].map((star) => (
                          <button
                            key={star}
                            type="button"
                            onClick={() => setReviewRating(star)}
                            className="p-1 transition-transform hover:scale-110"
                            aria-label={`${star} نجوم`}
                          >
                            <Star
                              className={cn(
                                'h-7 w-7',
                                star <= reviewRating
                                  ? 'fill-[#E9A83A] text-[#E9A83A]'
                                  : 'text-[#DCE4DF]'
                              )}
                            />
                          </button>
                        ))}
                      </div>
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-bold text-[#123D32]">
                        تعليقك عن التجربة
                      </label>
                      <textarea
                        rows={4}
                        value={reviewComment}
                        onChange={(e) => setReviewComment(e.target.value)}
                        placeholder="شارك رأيك في جودة المنتجات وسرعة التعامل..."
                        className="input-field"
                      />
                    </div>
                    <Button
                      type="submit"
                      variant="primary"
                      loading={submittingReview}
                      className="w-full"
                    >
                      نشر التقييم
                    </Button>
                  </form>
                )}
              </div>
            </div>

            {/* Reviews List */}
            <div className="space-y-4 lg:col-span-7">
              {reviews.length === 0 ? (
                <EmptyState
                  icon={<Star className="h-7 w-7" />}
                  title="لا توجد تقييمات بعد"
                  description="كن أول من يقيّم تجربته مع هذا المتجر في سوق سقطرى."
                />
              ) : (
                reviews.map((rev) => (
                  <div key={rev.id} className="surface-card p-5">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2.5">
                        <div className="flex h-9 w-9 items-center justify-center rounded-full bg-[#123D32] text-xs font-bold text-white">
                          {(rev.user?.full_name?.[0] || 'ع').toUpperCase()}
                        </div>
                        <div>
                          <p className="text-sm font-extrabold text-[#123D32]">
                            {rev.user?.full_name || 'عميل سوق سقطرى'}
                          </p>
                          <p className="text-[11px] text-[#616E6A]">
                            {formatRelativeTime(rev.created_at)}
                          </p>
                        </div>
                      </div>
                      <div className="flex items-center gap-0.5">
                        {[1, 2, 3, 4, 5].map((s) => (
                          <Star
                            key={s}
                            className={cn(
                              'h-4 w-4',
                              s <= rev.rating
                                ? 'fill-[#E9A83A] text-[#E9A83A]'
                                : 'text-[#DCE4DF]'
                            )}
                          />
                        ))}
                      </div>
                    </div>
                    {rev.comment && (
                      <p className="mt-3 text-sm leading-relaxed text-[#252B29]">
                        {rev.comment}
                      </p>
                    )}
                  </div>
                ))
              )}
            </div>
          </div>
        )}

        {/* TAB 4: ABOUT, SHOP PHOTOS & MAP */}
        {activeTab === 'about' && (
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            <div className="space-y-5 lg:col-span-6">
              <div className="surface-card space-y-4 p-6">
                <h2 className="text-base font-extrabold text-[#123D32]">
                  معلومات المتجر وساعات العمل
                </h2>
                {store.opening_hours && (
                  <div className="flex items-start gap-2.5 text-sm">
                    <Clock className="mt-0.5 h-4 w-4 shrink-0 text-[#208568]" />
                    <span>{store.opening_hours}</span>
                  </div>
                )}
                {Boolean(store.extra_info?.delivery_available) && (
                  <div className="inline-flex items-center gap-2 rounded-xl bg-[#E9F5F0] px-3 py-2 text-xs font-bold text-[#123D32]">
                    <Truck className="h-4 w-4 text-[#208568]" />
                    تتوفر خدمة التوصيل داخل سقطرى
                  </div>
                )}
                {Boolean(store.extra_info?.notes) && (
                  <p className="text-sm leading-relaxed text-[#616E6A]">
                    {String(store.extra_info.notes)}
                  </p>
                )}
              </div>

              {store.shop_photos && store.shop_photos.length > 0 && (
                <div className="surface-card p-6">
                  <h2 className="mb-3 text-base font-extrabold text-[#123D32]">
                    صور المحل / المكتب
                  </h2>
                  <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                    {store.shop_photos.map((url, idx) => (
                      <a
                        key={url}
                        href={url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="aspect-[4/3] overflow-hidden rounded-xl border border-[#DCE4DF]"
                      >
                        <img
                          src={url}
                          alt={`صورة المحل ${idx + 1}`}
                          loading="lazy"
                          className="h-full w-full object-cover transition-transform hover:scale-105"
                        />
                      </a>
                    ))}
                  </div>
                </div>
              )}
            </div>

            <div className="lg:col-span-6">
              <div className="surface-card p-6">
                <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                  <h2 className="text-base font-extrabold text-[#123D32]">
                    موقع المتجر على خريطة سقطرى
                  </h2>
                  <button
                    type="button"
                    onClick={() => setShowStoreMap((v) => !v)}
                    className={cn(
                      'inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-xs font-extrabold transition',
                      showStoreMap
                        ? 'border-[#0C5A2B] bg-[#0C5A2B] text-white'
                        : 'border-[#CBE6D2] bg-[#F2FBF4] text-[#0D5229] hover:bg-[#E4F7E9]'
                    )}
                  >
                    <MapPin className="h-3.5 w-3.5" />
                    {showStoreMap ? 'إخفاء الخريطة' : 'إظهار الخريطة الآن'}
                  </button>
                </div>
                {showStoreMap ? (
                  <SocotraMap
                    latitude={store.latitude ?? store.region?.latitude ?? null}
                    longitude={store.longitude ?? store.region?.longitude ?? null}
                    heightClass="h-80"
                  />
                ) : (
                  <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-[#CBE6D2] bg-[#F7FBF8] px-4 py-10 text-center">
                    <MapPin className="mb-2 h-8 w-8 text-[#208568]" />
                    <p className="text-xs font-bold text-[#123D32]">
                      الخريطة مخفية لتسريع التصفح — اضغط لإظهار موقع المتجر عند الحاجة
                    </p>
                    <button
                      type="button"
                      onClick={() => setShowStoreMap(true)}
                      className="socotra-pill-green mt-3 inline-flex items-center gap-1.5 rounded-full px-5 py-2 text-xs font-black text-white"
                    >
                      <MapPin className="h-3.5 w-3.5" />
                      عرض الخريطة المباشرة
                    </button>
                  </div>
                )}
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Product Detail Quick Modal */}
      <Modal
        isOpen={Boolean(selectedProduct)}
        onClose={() => setSelectedProduct(null)}
        title={selectedProduct?.title}
        subtitle={store.name}
        size="lg"
      >
        {selectedProduct && (
          <div className="space-y-5">
            {selectedProduct.images && selectedProduct.images.length > 0 && (
              <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
                {selectedProduct.images.map((img) => (
                  <img
                    key={img.id}
                    src={img.image_url}
                    alt={selectedProduct.title}
                    className="aspect-[4/3] w-full rounded-xl border border-[#DCE4DF] object-cover"
                  />
                ))}
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="font-latin text-2xl font-black text-[#123D32]">
                {formatPrice(selectedProduct.price, selectedProduct.currency)}
              </p>
              <div className="flex items-center gap-2">
                <span
                  className={cn(
                    'rounded-full border px-3 py-1 text-xs font-bold',
                    PRODUCT_AVAILABILITY_META[selectedProduct.availability_status]
                      .colorClass
                  )}
                >
                  {
                    PRODUCT_AVAILABILITY_META[selectedProduct.availability_status]
                      .label
                  }
                </span>
                <Badge>الكمية المتاحة: {selectedProduct.quantity}</Badge>
              </div>
            </div>

            {selectedProduct.description && (
              <p className="whitespace-pre-line text-sm leading-7 text-[#252B29]">
                {selectedProduct.description}
              </p>
            )}

            <div className="flex flex-wrap gap-2 border-t border-[#EDF2EE] pt-4">
              {selectedProduct.quantity > 0 &&
              selectedProduct.availability_status !== 'out_of_stock' ? (
                <Button
                  variant="accent"
                  className="flex-1"
                  onClick={() => {
                    addToCart({
                      itemType: 'store_product',
                      productId: selectedProduct.id,
                      storeId: store.id,
                      storeName: store.name,
                      sellerId: store.owner_id,
                      title: selectedProduct.title,
                      unitPrice: selectedProduct.price,
                      currency: selectedProduct.currency,
                      quantity: 1,
                      maxQuantity: selectedProduct.quantity,
                      imageUrl:
                        selectedProduct.images?.find((i) => i.is_cover)
                          ?.image_url ||
                        selectedProduct.images?.[0]?.image_url ||
                        null,
                    });
                    setSelectedProduct(null);
                    openCart();
                  }}
                  icon={<ShoppingCart className="h-4 w-4" />}
                >
                  إضافة للسلة وإتمام الطلب
                </Button>
              ) : (
                <div className="w-full rounded-xl border border-red-200 bg-red-50 py-2.5 text-center text-xs font-black text-red-700">
                  ✓ تم البيع / نفد المخزون
                </div>
              )}
              <a
                href={buildWhatsAppLink(
                  whatsappNumber,
                  `${selectedProduct.title} (${store.name})`,
                  window.location.href
                )}
                target="_blank"
                rel="noopener noreferrer"
                className="flex-1"
              >
                <Button
                  variant="secondary"
                  className="w-full"
                  icon={<MessageCircle className="h-4 w-4" />}
                >
                  اطلب عبر واتساب
                </Button>
              </a>
              <Button
                variant="primary"
                className="flex-1"
                onClick={() => {
                  const target = selectedProduct;
                  setSelectedProduct(null);
                  if (!user) {
                    toast.info('سجّل دخولك أولاً لإرسال استفسار');
                    navigate('/auth');
                    return;
                  }
                  setInquiryProduct(target);
                  setInquiryOpen(true);
                }}
                icon={<MessageSquare className="h-4 w-4" />}
              >
                استفسار داخل المنصة
              </Button>
            </div>
          </div>
        )}
      </Modal>

      {/* Store Inquiry Modal */}
      <Modal
        isOpen={inquiryOpen}
        onClose={() => setInquiryOpen(false)}
        title="إرسال استفسار للمتجر"
        subtitle={
          inquiryProduct
            ? `${store.name} • بخصوص: ${inquiryProduct.title}`
            : store.name
        }
      >
        <form onSubmit={handleSendInquiry} className="space-y-4">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-bold text-[#123D32]">
                اسمك *
              </label>
              <input
                type="text"
                required
                value={inquiryName}
                onChange={(e) => setInquiryName(e.target.value)}
                className="input-field"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-bold text-[#123D32]">
                رقم هاتفك
              </label>
              <input
                type="tel"
                value={inquiryPhone}
                onChange={(e) => setInquiryPhone(e.target.value)}
                dir="ltr"
                className="input-field font-latin text-right"
              />
            </div>
          </div>
          <div>
            <label className="mb-1 block text-xs font-bold text-[#123D32]">
              رسالتك *
            </label>
            <textarea
              required
              rows={4}
              value={inquiryMsg}
              onChange={(e) => setInquiryMsg(e.target.value)}
              placeholder="اكتب استفسارك حول التوفر أو التوصيل أو السعر..."
              className="input-field"
            />
          </div>
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setInquiryOpen(false)}>
              إلغاء
            </Button>
            <Button type="submit" variant="primary" loading={sendingInquiry}>
              إرسال
            </Button>
          </div>
        </form>
      </Modal>

      {/* Social Media Share Modal */}
      <ShareModal
        payload={sharePayload}
        onClose={() => setSharePayload(null)}
      />

      {/* Full-Screen Store Story Viewer Overlay */}
      {activeStoryIndex !== null && storeStories[activeStoryIndex] && (
        <div
          dir="rtl"
          className="fixed inset-0 z-[105] flex items-center justify-center bg-black/88 p-3 backdrop-blur-md"
          onClick={() => setActiveStoryIndex(null)}
        >
          <div
            className="relative flex max-h-[90dvh] w-full max-w-sm flex-col overflow-hidden rounded-[28px] border border-white/20 bg-[#0A2116] text-white shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Story Progress Bars */}
            <div className="flex gap-1.5 px-3 pt-3">
              {storeStories.map((stItem, idx) => (
                <div
                  key={stItem.id}
                  className="h-1 flex-1 overflow-hidden rounded-full bg-white/25"
                >
                  <div
                    className={cn(
                      'h-full rounded-full bg-[#FFE066] transition-all',
                      idx <= activeStoryIndex ? 'w-full' : 'w-0'
                    )}
                  />
                </div>
              ))}
            </div>

            {/* Header */}
            <div className="flex items-center justify-between gap-2 px-4 py-3">
              <div className="flex items-center gap-2.5">
                {store.logo_url ? (
                  <img
                    src={store.logo_url}
                    alt={store.name}
                    className="h-9 w-9 rounded-full border border-[#FFE066] object-cover"
                  />
                ) : (
                  <div className="flex h-9 w-9 items-center justify-center rounded-full bg-[#0D622F] text-sm font-black">
                    {store.name[0]}
                  </div>
                )}
                <div>
                  <p className="text-xs font-black text-white">{store.name}</p>
                  <p className="text-[10px] text-white/70">
                    {formatRelativeTime(storeStories[activeStoryIndex].created_at)}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setActiveStoryIndex(null)}
                aria-label="إغلاق الستوري"
                className="flex h-8 w-8 items-center justify-center rounded-full bg-white/15 text-white hover:bg-white/25"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Media */}
            <div className="relative flex-1 overflow-hidden bg-black">
              <img
                src={storeStories[activeStoryIndex].media_url}
                alt={storeStories[activeStoryIndex].title}
                className="max-h-[58dvh] w-full object-contain"
              />
              {activeStoryIndex > 0 && (
                <button
                  type="button"
                  onClick={() => setActiveStoryIndex((i) => (i !== null ? i - 1 : 0))}
                  aria-label="السابق"
                  className="absolute right-2 top-1/2 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full bg-black/50 text-white hover:bg-black/75"
                >
                  <ChevronRight className="h-5 w-5" />
                </button>
              )}
              {activeStoryIndex < storeStories.length - 1 && (
                <button
                  type="button"
                  onClick={() =>
                    setActiveStoryIndex((i) =>
                      i !== null && i < storeStories.length - 1 ? i + 1 : null
                    )
                  }
                  aria-label="التالي"
                  className="absolute left-2 top-1/2 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full bg-black/50 text-white hover:bg-black/75"
                >
                  <ChevronLeft className="h-5 w-5" />
                </button>
              )}
            </div>

            {/* Caption & Price Footer */}
            <div className="space-y-2 bg-gradient-to-t from-[#071D12] to-[#0B2D1B] p-4">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-sm font-black text-white">
                  {storeStories[activeStoryIndex].title}
                </h3>
                {storeStories[activeStoryIndex].price && (
                  <span className="rounded-full bg-[#FFE066] px-2.5 py-0.5 font-latin text-xs font-black text-[#072B15]">
                    {formatPrice(
                      storeStories[activeStoryIndex].price!,
                      storeStories[activeStoryIndex].currency
                    )}
                  </span>
                )}
              </div>
              {storeStories[activeStoryIndex].caption && (
                <p className="text-xs leading-relaxed text-white/85">
                  {storeStories[activeStoryIndex].caption}
                </p>
              )}
              <div className="flex items-center gap-2 pt-1">
                <Button
                  variant="accent"
                  size="sm"
                  className="flex-1"
                  onClick={() => {
                    setActiveStoryIndex(null);
                    handleStartLiveStoreChat();
                  }}
                  icon={<MessageSquare className="h-3.5 w-3.5" />}
                >
                  تواصل مع المتجر حول العرض
                </Button>
              </div>
            </div>
          </div>
        </div>
      )}
    </PageTransition>
  );
};
