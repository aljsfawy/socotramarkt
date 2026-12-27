import React, { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowRight,
  Bath,
  BedDouble,
  Building,
  CheckCircle2,
  Clock,
  Compass,
  Droplets,
  Edit3,
  Eye,
  FileCheck2,
  Flag,
  Heart,
  MapPin,
  Maximize2,
  MessageCircle,
  MessageSquare,
  Phone,
  Share2,
  ShoppingCart,
  Sofa,
  Sparkles,
  UserCheck,
  Zap,
} from 'lucide-react';
import {
  fetchListingById,
  fetchSimilarListings,
  recordListingView,
} from '../services/listingsService';
import {
  sendInquiry,
  submitListingReport,
} from '../services/interactionsService';
import { getOrCreateStoreConversation } from '../services/chatService';
import { trackVisitorEvent } from '../services/analyticsService';
import { useSeo } from '../hooks/useSeo';
import type { Listing, ReportReason } from '../types/database';
import {
  CONDITION_LABELS,
  FURNISHING_LABELS,
  LISTING_STATUS_META,
  LISTING_TYPE_LABELS,
  OWNERSHIP_DOC_LABELS,
  PROPERTY_TYPE_LABELS,
  RENT_PERIOD_LABELS,
  REPORT_REASON_LABELS,
  SECTIONS_META,
  USAGE_TYPE_LABELS,
} from '../lib/constants';
import {
  buildWhatsAppLink,
  cn,
  formatFullDate,
  formatPrice,
  isPropertySection,
} from '../lib/utils';
import { useAuth } from '../contexts/AuthContext';
import { useFavorites } from '../contexts/FavoritesContext';
import { useCart } from '../contexts/CartContext';
import { useCurrency } from '../contexts/CurrencyContext';
import { useToast } from '../contexts/ToastContext';
import { ImageGallery } from '../components/listings/ImageGallery';
import { SocotraMap } from '../components/listings/SocotraMap';
import { ListingCard } from '../components/listings/ListingCard';
import { PropertyCard } from '../components/listings/PropertyCard';
import { Button } from '../components/ui/Button';
import { Badge } from '../components/ui/Badge';
import { Modal } from '../components/ui/Modal';
import { ShareModal, type SharePayload } from '../components/ui/ShareModal';
import { SkeletonBox } from '../components/ui/Skeleton';
import { EmptyState } from '../components/ui/EmptyState';
import { PageTransition } from '../components/motion/MotionPrimitives';

export const ListingDetailsPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { user, profile, isAdmin } = useAuth();
  const { isFavorite, toggleFavorite } = useFavorites();
  const { addToCart, openDrawer: openCart } = useCart();
  const { convertPrice, formatWithEquivalent } = useCurrency();
  const toast = useToast();

  const [listing, setListing] = useState<Listing | null>(null);
  const [similar, setSimilar] = useState<Listing[]>([]);
  const [loading, setLoading] = useState(true);

  useSeo({
    title: listing ? `${listing.title} – ${listing.region?.name_ar || 'سقطرى'}` : 'تفاصيل الإعلان',
    description: listing
      ? `${listing.title} في ${listing.region?.name_ar || 'جزيرة سقطرى'} اليمن – ${listing.description.slice(0, 140)}`
      : 'تفاصيل الإعلان في سوق سقطرى – جزيرة سقطرى اليمن.',
  });

  // Inquiry Modal
  const [inquiryOpen, setInquiryOpen] = useState(false);
  const [inquiryName, setInquiryName] = useState('');
  const [inquiryPhone, setInquiryPhone] = useState('');
  const [inquiryMessage, setInquiryMessage] = useState('');
  const [sendingInquiry, setSendingInquiry] = useState(false);

  // Report Modal
  const [reportOpen, setReportOpen] = useState(false);
  const [reportReason, setReportReason] = useState<ReportReason>('fraud');
  const [reportDetails, setReportDetails] = useState('');
  const [sendingReport, setSendingReport] = useState(false);
  const [sharePayload, setSharePayload] = useState<SharePayload | null>(null);
  const [showListingMap, setShowListingMap] = useState(false);

  useEffect(() => {
    if (profile) {
      setInquiryName(profile.full_name || '');
      setInquiryPhone(profile.phone || '');
    }
  }, [profile]);

  useEffect(() => {
    if (!id) return;
    let active = true;
    setLoading(true);

    fetchListingById(id)
      .then(async (data) => {
        if (!active) return;
        setListing(data);
        if (data) {
          if (data.status === 'approved') {
            recordListingView(data.id).catch(() => {});
            trackVisitorEvent({
              eventType: 'listing_view',
              sectionType: data.section_type,
              targetId: data.id,
              targetLabel: data.title,
            });
          }
          const sim = await fetchSimilarListings(data, 4).catch(() => []);
          if (active) setSimilar(sim);
        }
      })
      .catch(() => {
        if (active) setListing(null);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [id]);

  const handleShare = () => {
    if (!listing) return;
    setSharePayload({
      title: `${listing.title} – ${formatPrice(listing.price, listing.currency)}`,
      description: `${SECTIONS_META[listing.section_type].titleAr} في ${
        listing.region?.name_ar ?? 'سقطرى'
      }`,
      path: `/listings/${listing.id}`,
      kind: 'listing',
    });
  };

  const handleOpenInquiry = () => {
    if (!user) {
      toast.info('سجّل دخولك أولاً', 'يرجى تسجيل الدخول لإرسال استفسار للمعلن.');
      navigate('/auth', { state: { from: `/listings/${id}` } });
      return;
    }
    setInquiryOpen(true);
  };

  const handleSubmitInquiry = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!listing || !user) return;
    if (inquiryMessage.trim().length < 3) {
      toast.error('يرجى كتابة نص الاستفسار');
      return;
    }
    setSendingInquiry(true);
    try {
      await sendInquiry({
        listing_id: listing.id,
        sender_id: user.id,
        receiver_id: listing.user_id,
        sender_name: inquiryName.trim() || profile?.full_name || 'مهتم بالإعلان',
        sender_phone: inquiryPhone.trim(),
        message: inquiryMessage.trim(),
      });
      toast.success('تم إرسال استفسارك للمعلن بنجاح');
      setInquiryMessage('');
      setInquiryOpen(false);
    } catch (err) {
      toast.error(
        'تعذر إرسال الاستفسار',
        err instanceof Error ? err.message : undefined
      );
    } finally {
      setSendingInquiry(false);
    }
  };

  const handleOpenReport = () => {
    if (!user) {
      toast.info('سجّل دخولك أولاً', 'يرجى تسجيل الدخول للإبلاغ عن إعلان مشبوه.');
      navigate('/auth', { state: { from: `/listings/${id}` } });
      return;
    }
    setReportOpen(true);
  };

  const handleSubmitReport = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!listing || !user) return;
    setSendingReport(true);
    try {
      await submitListingReport({
        listing_id: listing.id,
        reporter_id: user.id,
        reason: reportReason,
        details: reportDetails.trim(),
      });
      toast.success('تم استلام البلاغ وسيتم مراجعته من قِبل الإدارة');
      setReportDetails('');
      setReportOpen(false);
    } catch (err) {
      toast.error(
        'تعذر إرسال البلاغ',
        err instanceof Error ? err.message : undefined
      );
    } finally {
      setSendingReport(false);
    }
  };

  if (loading) {
    return (
      <div className="container-market py-8">
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <div className="space-y-4 lg:col-span-8">
            <SkeletonBox className="aspect-[16/10] w-full" />
            <SkeletonBox className="h-44 w-full" />
          </div>
          <div className="space-y-4 lg:col-span-4">
            <SkeletonBox className="h-64 w-full" />
            <SkeletonBox className="h-48 w-full" />
          </div>
        </div>
      </div>
    );
  }

  if (!listing) {
    return (
      <div className="container-market py-16">
        <EmptyState
          icon={<AlertTriangle className="h-8 w-8 text-amber-600" />}
          title="الإعلان غير موجود أو غير متاح للعرض"
          description="قد يكون الإعلان قد تم حذفه، أو أنه لا يزال قيد المراجعة الإدارية قبل النشر للزوار."
          action={
            <Link to="/search">
              <Button variant="primary">تصفح الإعلانات المعتمدة</Button>
            </Link>
          }
        />
      </div>
    );
  }

  const isOwner = user?.id === listing.user_id;
  const fav = isFavorite(listing.id);
  const sectionMeta = SECTIONS_META[listing.section_type];
  const prop = listing.property_details;
  const statusMeta = LISTING_STATUS_META[listing.status];
  const mapLat = listing.latitude ?? listing.region?.latitude ?? null;
  const mapLng = listing.longitude ?? listing.region?.longitude ?? null;
  const whatsappNumber = listing.contact_whatsapp || listing.contact_phone;

  return (
    <PageTransition className="container-market py-6 sm:py-8">
      {/* Back Button + Breadcrumb */}
      <div className="mb-5 flex flex-wrap items-center justify-between gap-2">
        <button
          type="button"
          onClick={() => {
            if (window.history.length > 1) navigate(-1);
            else navigate(sectionMeta.route);
          }}
          className="inline-flex items-center gap-1.5 rounded-full border border-[#CBE6D2] bg-white px-3.5 py-1.5 text-xs font-extrabold text-[#0D5229] shadow-xs transition hover:bg-[#EEFAEF]"
        >
          <ArrowRight className="h-3.5 w-3.5" />
          رجوع لنفس المكان
        </button>

        <nav
          aria-label="مسار التنقل"
          className="flex flex-wrap items-center gap-2 text-xs font-semibold text-[#616E6A]"
        >
          <Link to="/" className="hover:text-[#123D32]">
            الرئيسية
          </Link>
          <span>/</span>
          <Link to={sectionMeta.route} className="hover:text-[#123D32]">
            {sectionMeta.titleAr}
          </Link>
          {listing.subcategory && (
            <>
              <span>/</span>
              <span>{listing.subcategory.name_ar}</span>
            </>
          )}
          <span>/</span>
          <span className="truncate text-[#123D32]">{listing.title}</span>
        </nav>
      </div>

      {/* Moderation Status Alert for Owner / Admin */}
      {(isOwner || isAdmin) && listing.status !== 'approved' && (
        <div
          className={cn(
            'mb-6 flex flex-wrap items-center justify-between gap-3 rounded-2xl border p-4 text-sm',
            statusMeta.colorClass
          )}
        >
          <div>
            <p className="font-extrabold">حالة الإعلان: {statusMeta.label}</p>
            {listing.status === 'pending' && (
              <p className="mt-0.5 text-xs">
                هذا الإعلان قيد المراجعة الإدارية حالياً ولا يظهر للزوار إلا بعد
                اعتماده.
              </p>
            )}
            {listing.status === 'rejected' && listing.rejection_reason && (
              <p className="mt-0.5 text-xs font-semibold">
                سبب الرفض: {listing.rejection_reason}
              </p>
            )}
          </div>
          {isOwner && (
            <Link to={`/listings/${listing.id}/edit`}>
              <Button variant="outline" size="sm" icon={<Edit3 className="h-4 w-4" />}>
                تعديل الإعلان
              </Button>
            </Link>
          )}
        </div>
      )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Main Column */}
        <div className="space-y-6 lg:col-span-8">
          {/* Interactive Gallery */}
          <ImageGallery images={listing.images ?? []} title={listing.title} />

          {/* Title & Core Info Card */}
          <div className="surface-card p-6">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div className="space-y-2">
                <div className="flex flex-wrap items-center gap-2">
                  <Badge variant="secondary">
                    {sectionMeta.titleAr} • {LISTING_TYPE_LABELS[listing.listing_type]}
                  </Badge>
                  {listing.subcategory && (
                    <Badge>{listing.subcategory.name_ar}</Badge>
                  )}
                  {listing.condition && (
                    <Badge variant="default">
                      {CONDITION_LABELS[listing.condition]}
                    </Badge>
                  )}
                  {listing.is_featured && (
                    <Badge variant="accent">
                      <Sparkles className="h-3 w-3" />
                      إعلان مميز
                    </Badge>
                  )}
                </div>
                <h1 className="text-2xl font-black leading-snug text-[#123D32] sm:text-3xl">
                  {listing.title}
                </h1>
              </div>

              <div className="flex items-center gap-2">
                <Button
                  variant={fav ? 'danger' : 'outline'}
                  size="sm"
                  onClick={() => toggleFavorite(listing.id)}
                  icon={<Heart className={cn('h-4 w-4', fav && 'fill-current')} />}
                >
                  {fav ? 'في المفضلة' : 'حفظ'}
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={handleShare}
                  icon={<Share2 className="h-4 w-4" />}
                >
                  مشاركة
                </Button>
              </div>
            </div>

            <div className="mt-4 flex flex-wrap items-center gap-4 border-t border-[#EDF2EE] pt-4 text-xs font-semibold text-[#616E6A]">
              <span className="inline-flex items-center gap-1.5 text-[#123D32]">
                <MapPin className="h-4 w-4 text-[#208568]" />
                {listing.region?.name_ar ?? 'سقطرى'}
                {listing.address_text ? ` – ${listing.address_text}` : ''}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Clock className="h-4 w-4 text-[#8DA098]" />
                {formatFullDate(listing.created_at)}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Eye className="h-4 w-4 text-[#8DA098]" />
                <span className="font-latin">{listing.views_count}</span> مشاهدة
              </span>
            </div>
          </div>

          {/* Real Estate / Land Technical Specs */}
          {prop && (
            <div className="surface-card p-6">
              <h2 className="mb-4 text-lg font-extrabold text-[#123D32]">
                مواصفات {listing.section_type === 'lands' ? 'الأرض' : 'العقار'}
              </h2>
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                <SpecTile
                  icon={<Building className="h-4 w-4" />}
                  label="النوع"
                  value={PROPERTY_TYPE_LABELS[prop.property_type]}
                />
                {prop.area_sqm && (
                  <SpecTile
                    icon={<Maximize2 className="h-4 w-4" />}
                    label="المساحة"
                    value={`${prop.area_sqm} م²`}
                  />
                )}
                {prop.usage_type && (
                  <SpecTile
                    icon={<CheckCircle2 className="h-4 w-4" />}
                    label="نوع الاستخدام"
                    value={USAGE_TYPE_LABELS[prop.usage_type]}
                  />
                )}
                {typeof prop.rooms === 'number' && (
                  <SpecTile
                    icon={<BedDouble className="h-4 w-4" />}
                    label="عدد الغرف"
                    value={`${prop.rooms} غرف`}
                  />
                )}
                {typeof prop.bathrooms === 'number' && (
                  <SpecTile
                    icon={<Bath className="h-4 w-4" />}
                    label="الحمامات"
                    value={`${prop.bathrooms} حمام`}
                  />
                )}
                {prop.furnishing_status && (
                  <SpecTile
                    icon={<Sofa className="h-4 w-4" />}
                    label="التأثيث"
                    value={FURNISHING_LABELS[prop.furnishing_status]}
                  />
                )}
                {prop.rent_period && (
                  <SpecTile
                    icon={<Clock className="h-4 w-4" />}
                    label="نوع الإيجار"
                    value={RENT_PERIOD_LABELS[prop.rent_period]}
                  />
                )}
                {prop.ownership_doc_status && (
                  <SpecTile
                    icon={<FileCheck2 className="h-4 w-4" />}
                    label="مستندات الملكية"
                    value={OWNERSHIP_DOC_LABELS[prop.ownership_doc_status]}
                  />
                )}
                {prop.street_width_m && (
                  <SpecTile
                    icon={<Compass className="h-4 w-4" />}
                    label="عرض الشارع"
                    value={`${prop.street_width_m} متر`}
                  />
                )}
                {prop.facade && (
                  <SpecTile
                    icon={<Compass className="h-4 w-4" />}
                    label="الواجهة"
                    value={prop.facade}
                  />
                )}
              </div>

              {(prop.has_water || prop.has_electricity) && (
                <div className="mt-4 flex flex-wrap gap-2 border-t border-[#EDF2EE] pt-4">
                  {prop.has_water && (
                    <span className="inline-flex items-center gap-1.5 rounded-xl bg-[#E9F5F0] px-3 py-1.5 text-xs font-bold text-[#123D32]">
                      <Droplets className="h-4 w-4 text-[#208568]" />
                      توفر المياه
                    </span>
                  )}
                  {prop.has_electricity && (
                    <span className="inline-flex items-center gap-1.5 rounded-xl bg-[#FDF5E6] px-3 py-1.5 text-xs font-bold text-[#9A6708]">
                      <Zap className="h-4 w-4 text-[#E9A83A]" />
                      توفر الكهرباء / الطاقة
                    </span>
                  )}
                </div>
              )}
            </div>
          )}

          {/* Detailed Description */}
          <div className="surface-card p-6">
            <h2 className="mb-3 text-lg font-extrabold text-[#123D32]">
              الوصف التفصيلي
            </h2>
            <p className="whitespace-pre-line text-sm leading-8 text-[#252B29]">
              {listing.description}
            </p>
          </div>

          {/* On-Demand Location Map (Only opens when user clicks!) */}
          <div className="surface-card p-6">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-lg font-extrabold text-[#123D32]">
                  الموقع على خريطة سقطرى
                </h2>
                <span className="text-xs font-bold text-[#208568]">
                  {listing.region?.name_ar}
                </span>
              </div>
              <button
                type="button"
                onClick={() => setShowListingMap((v) => !v)}
                className={cn(
                  'inline-flex items-center gap-1.5 rounded-full border px-4 py-2 text-xs font-extrabold transition',
                  showListingMap
                    ? 'border-[#0C5A2B] bg-[#0C5A2B] text-white'
                    : 'border-[#CBE6D2] bg-[#F2FBF4] text-[#0D5229] hover:bg-[#E4F7E9]'
                )}
              >
                <MapPin className="h-3.5 w-3.5" />
                {showListingMap ? 'إخفاء الخريطة' : 'إظهار الموقع على الخريطة'}
              </button>
            </div>
            {showListingMap && (
              <div className="mt-4">
                <SocotraMap
                  latitude={mapLat}
                  longitude={mapLng}
                  heightClass="h-72"
                />
              </div>
            )}
          </div>
        </div>

        {/* Sticky Sidebar: Price, Seller, Contact & Safety */}
        <div className="space-y-5 lg:col-span-4">
          <div className="sticky top-24 space-y-5">
            {/* Price & Actions Card with Multi-Currency Equivalents */}
            <div className="surface-card p-6">
              <p className="text-xs font-bold text-[#616E6A]">السعر المطلوب</p>
              <div className="mt-1 flex flex-wrap items-baseline gap-2">
                <span className="font-latin text-3xl font-black text-[#123D32]">
                  {formatWithEquivalent(listing.price, listing.currency).primary}
                </span>
                {prop?.rent_period && (
                  <span className="text-sm font-bold text-[#208568]">
                    / {RENT_PERIOD_LABELS[prop.rent_period].replace('إيجار ', '')}
                  </span>
                )}
              </div>

              {listing.price > 0 && (
                <div className="mt-2.5 flex flex-wrap gap-1.5">
                  {(['YER', 'SAR', 'AED', 'USD'] as const)
                    .filter((c) => c !== listing.currency)
                    .map((targetCur) => (
                      <span
                        key={targetCur}
                        className="rounded-lg bg-[#F6F7F5] px-2 py-0.5 font-latin text-[11px] font-bold text-[#208568]"
                      >
                        ≈ {formatPrice(convertPrice(listing.price, listing.currency, targetCur), targetCur)}
                      </span>
                    ))}
                </div>
              )}

              {listing.is_negotiable && (
                <p className="mt-1 text-xs font-bold text-[#208568]">
                  ✓ السعر قابل للتفاوض
                </p>
              )}

              <div className="mt-5 space-y-2.5">
                {listing.status === 'sold' ? (
                  <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-center text-sm font-black text-red-700">
                    ✓ تم البيع – هذا الإعلان لم يعد متوفراً
                  </div>
                ) : (
                  !isOwner && (
                    <Button
                      variant="accent"
                      size="lg"
                      className="w-full"
                      onClick={() => {
                        addToCart({
                          itemType: 'listing',
                          listingId: listing.id,
                          storeId: listing.store_id ?? null,
                          storeName:
                            listing.store?.name ||
                            listing.seller?.full_name ||
                            'سوق سقطرى',
                          sellerId: listing.user_id,
                          title: listing.title,
                          unitPrice: listing.price,
                          currency: listing.currency,
                          quantity: 1,
                          maxQuantity: 1,
                          imageUrl: listing.images?.[0]?.image_url ?? null,
                        });
                        openCart();
                      }}
                      icon={<ShoppingCart className="h-4 w-4" />}
                    >
                      إضافة إلى السلة والطلب
                    </Button>
                  )
                )}

                <a
                  href={`tel:${listing.contact_phone}`}
                  onClick={() =>
                    trackVisitorEvent({
                      eventType: 'phone_click',
                      sectionType: listing.section_type,
                      targetId: listing.id,
                      targetLabel: listing.title,
                    })
                  }
                  className="block w-full"
                >
                  <Button
                    variant="primary"
                    size="lg"
                    className="w-full"
                    icon={<Phone className="h-4 w-4" />}
                  >
                    اتصال هاتفي ({listing.contact_phone})
                  </Button>
                </a>

                <a
                  href={buildWhatsAppLink(
                    whatsappNumber,
                    listing.title,
                    window.location.href
                  )}
                  onClick={() =>
                    trackVisitorEvent({
                      eventType: 'whatsapp_click',
                      sectionType: listing.section_type,
                      targetId: listing.id,
                      targetLabel: listing.title,
                    })
                  }
                  target="_blank"
                  rel="noopener noreferrer"
                  className="block w-full"
                >
                  <Button
                    variant="secondary"
                    size="lg"
                    className="w-full"
                    icon={<MessageCircle className="h-4 w-4" />}
                  >
                    تواصل عبر واتساب
                  </Button>
                </a>

                {!isOwner && (
                  <Button
                    variant="outline"
                    size="lg"
                    className="w-full"
                    onClick={handleOpenInquiry}
                    icon={<MessageSquare className="h-4 w-4" />}
                  >
                    إرسال استفسار داخل المنصة
                  </Button>
                )}

                {isOwner && (
                  <Link to={`/listings/${listing.id}/edit`} className="block w-full">
                    <Button
                      variant="accent"
                      size="lg"
                      className="w-full"
                      icon={<Edit3 className="h-4 w-4" />}
                    >
                      تعديل هذا الإعلان
                    </Button>
                  </Link>
                )}
              </div>
            </div>

            {/* Seller Info Card */}
            <div className="surface-card space-y-3 p-5">
              <p className="text-xs font-bold text-[#616E6A]">بيانات المعلن</p>
              <div className="flex items-center gap-3">
                <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-[#123D32] text-lg font-extrabold text-white">
                  {(listing.seller?.full_name?.[0] || 'م').toUpperCase()}
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <p className="truncate text-base font-extrabold text-[#123D32]">
                      {listing.seller?.full_name || 'معلن في سوق سقطرى'}
                    </p>
                    {listing.seller?.is_verified && (
                      <UserCheck
                        className="h-4 w-4 shrink-0 text-[#208568]"
                        aria-label="حساب موثق"
                      />
                    )}
                  </div>
                  {listing.seller?.created_at && (
                    <p className="text-xs text-[#616E6A]">
                      عضو منذ{' '}
                      {new Date(listing.seller.created_at).getFullYear()}
                    </p>
                  )}
                </div>
              </div>

              {listing.store && (
                <div className="space-y-2">
                  <Link
                    to={`/store/${listing.store.slug}`}
                    className="flex items-center justify-between gap-2 rounded-xl border border-[#C5E3D6] bg-[#E9F5F0]/70 px-3.5 py-2.5 text-xs font-extrabold text-[#123D32] transition-colors hover:bg-[#E9F5F0]"
                  >
                    <span>
                      منشور عبر: {listing.store.name}
                      {listing.store.is_verified ? ' ✓' : ''}
                    </span>
                    <span className="text-[#208568]">زيارة الصفحة ←</span>
                  </Link>
                  {!isOwner && (
                    <Button
                      variant="primary"
                      size="sm"
                      className="w-full"
                      onClick={async () => {
                        if (!user?.id) {
                          toast.info('سجّل دخولك أولاً للدردشة مع المتجر');
                          navigate('/auth', { state: { from: `/listings/${listing.id}` } });
                          return;
                        }
                        try {
                          const conv = await getOrCreateStoreConversation(
                            user.id,
                            listing.store!.id,
                            listing.title
                          );
                          navigate(`/messages?conv=${conv.id}`);
                        } catch (err) {
                          toast.error(
                            'تعذر فتح الدردشة',
                            err instanceof Error ? err.message : undefined
                          );
                        }
                      }}
                      icon={<MessageSquare className="h-3.5 w-3.5" />}
                    >
                      دردشة فورية مع {listing.store.name}
                    </Button>
                  )}
                </div>
              )}
            </div>

            {/* Safety & Report */}
            <div className="rounded-2xl border border-[#DCE4DF] bg-white p-4 text-xs text-[#616E6A]">
              <p className="font-bold text-[#123D32]">نصيحة أمان عند الشراء</p>
              <p className="mt-1 leading-relaxed">
                عاين المنتج أو العقار ومستندات الملكية على أرض الواقع في سقطرى
                قبل تحويل أي مبالغ مالية.
              </p>
              {!isOwner && (
                <button
                  type="button"
                  onClick={handleOpenReport}
                  className="mt-3 inline-flex items-center gap-1.5 font-bold text-red-600 hover:underline"
                >
                  <Flag className="h-3.5 w-3.5" />
                  الإبلاغ عن إعلان مشبوه
                </button>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Similar Listings */}
      {similar.length > 0 && (
        <section className="mt-14 border-t border-[#DCE4DF] pt-10">
          <h2 className="section-heading mb-6">إعلانات مشابهة</h2>
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {similar.map((item) =>
              isPropertySection(item.section_type) ? (
                <PropertyCard key={item.id} listing={item} />
              ) : (
                <ListingCard key={item.id} listing={item} />
              )
            )}
          </div>
        </section>
      )}

      {/* Inquiry Modal */}
      <Modal
        isOpen={inquiryOpen}
        onClose={() => setInquiryOpen(false)}
        title="إرسال استفسار للمعلن"
        subtitle={listing.title}
      >
        <form onSubmit={handleSubmitInquiry} className="space-y-4">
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
                رقم هاتفك للتواصل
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
              رسالتك للمعلن *
            </label>
            <textarea
              required
              rows={4}
              value={inquiryMessage}
              onChange={(e) => setInquiryMessage(e.target.value)}
              placeholder="اكتب استفسارك حول السعر أو المعاينة أو التفاصيل..."
              className="input-field"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="outline" onClick={() => setInquiryOpen(false)}>
              إلغاء
            </Button>
            <Button type="submit" variant="primary" loading={sendingInquiry}>
              إرسال الاستفسار
            </Button>
          </div>
        </form>
      </Modal>

      {/* Report Modal */}
      <Modal
        isOpen={reportOpen}
        onClose={() => setReportOpen(false)}
        title="الإبلاغ عن إعلان مشبوه"
        subtitle="تساعد بلاغاتك في إبقاء سوق سقطرى آمناً وموثوقاً للجميع"
      >
        <form onSubmit={handleSubmitReport} className="space-y-4">
          <div>
            <label className="mb-1.5 block text-xs font-bold text-[#123D32]">
              سبب البلاغ *
            </label>
            <select
              value={reportReason}
              onChange={(e) => setReportReason(e.target.value as ReportReason)}
              className="input-field"
            >
              {(Object.keys(REPORT_REASON_LABELS) as ReportReason[]).map((r) => (
                <option key={r} value={r}>
                  {REPORT_REASON_LABELS[r]}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="mb-1.5 block text-xs font-bold text-[#123D32]">
              تفاصيل إضافية (اختياري)
            </label>
            <textarea
              rows={4}
              value={reportDetails}
              onChange={(e) => setReportDetails(e.target.value)}
              placeholder="اشرح سبب البلاغ لمساعدة فريق الإدارة في المراجعة..."
              className="input-field"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="outline" onClick={() => setReportOpen(false)}>
              إلغاء
            </Button>
            <Button type="submit" variant="danger" loading={sendingReport}>
              إرسال البلاغ
            </Button>
          </div>
        </form>
      </Modal>

      {/* Social Media Share Modal */}
      <ShareModal
        payload={sharePayload}
        onClose={() => setSharePayload(null)}
      />
    </PageTransition>
  );
};

const SpecTile: React.FC<{
  icon: React.ReactNode;
  label: string;
  value: string;
}> = ({ icon, label, value }) => (
  <div className="rounded-xl border border-[#EDF2EE] bg-[#F6F7F5] p-3">
    <div className="flex items-center gap-1.5 text-xs font-semibold text-[#616E6A]">
      <span className="text-[#208568]">{icon}</span>
      {label}
    </div>
    <p className="mt-1 text-sm font-extrabold text-[#123D32]">{value}</p>
  </div>
);
