import React, { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  BarChart3,
  Building2,
  Camera,
  CheckCircle2,
  Clock,
  Edit3,
  Eye,
  FileCheck2,
  Heart,
  KeyRound,
  LayoutList,
  MessageSquare,
  PlusCircle,
  Send,
  Share2,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  Store as StoreIcon,
  Trash2,
  User as UserIcon,
  XCircle,
} from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { useToast } from '../contexts/ToastContext';
import { uploadStoreMediaFile } from '../services/storesService';
import {
  deleteListingWithMedia,
  fetchUserListings,
  updateListingStatusByOwner,
} from '../services/listingsService';
import {
  fetchUserFavorites,
  fetchUserInquiries,
  fetchUserViewTimeline,
  replyToInquiry,
} from '../services/interactionsService';
import { fetchUserListingSubscriptions } from '../services/growthService';
import {
  getOrCreateSupportConversation,
  sendChatMessage,
} from '../services/chatService';
import { fetchRegions } from '../services/metaService';
import {
  cancelOrder,
  confirmOrderSale,
  fetchUserOrders,
} from '../services/ordersService';
import type {
  AccountType,
  Favorite,
  Inquiry,
  Listing,
  ListingStatus,
  Order,
  Region,
  StoreSubscription,
} from '../types/database';
import {
  ACCOUNT_TYPE_LABELS,
  LISTING_STATUS_META,
  SECTIONS_META,
} from '../lib/constants';
import {
  cn,
  formatPrice,
  formatRelativeTime,
  getPrimaryImageUrl,
  isPropertySection,
} from '../lib/utils';
import { Button } from '../components/ui/Button';
import { Badge } from '../components/ui/Badge';
import { AnimatedTabs } from '../components/ui/AnimatedTabs';
import { Modal } from '../components/ui/Modal';
import { EmptyState } from '../components/ui/EmptyState';
import { SkeletonBox } from '../components/ui/Skeleton';
import { ListingCard } from '../components/listings/ListingCard';
import { PropertyCard } from '../components/listings/PropertyCard';
import { PageTransition } from '../components/motion/MotionPrimitives';
import { InvoiceModal } from '../components/invoices/InvoiceModal';
import { SubscriptionInvoiceModal } from '../components/invoices/SubscriptionInvoiceModal';
import { ListingSubscriptionModal } from '../components/listings/ListingSubscriptionModal';
import { ShareModal, type SharePayload } from '../components/ui/ShareModal';

type DashboardTab =
  | 'overview'
  | 'listings'
  | 'orders'
  | 'favorites'
  | 'inquiries'
  | 'profile';

export const UserDashboardPage: React.FC = () => {
  const { user, profile, managedStores, canModerate, isSuperAdmin, updateProfile, changePassword } = useAuth();
  const toast = useToast();
  const [searchParams, setSearchParams] = useSearchParams();

  const activeTab = (searchParams.get('tab') as DashboardTab) || 'overview';
  const setTab = (tab: DashboardTab) => setSearchParams({ tab });

  const [loading, setLoading] = useState(true);
  const [myListings, setMyListings] = useState<Listing[]>([]);
  const [customerOrders, setCustomerOrders] = useState<Order[]>([]);
  const [sellerOrders, setSellerOrders] = useState<Order[]>([]);
  const [busyOrderId, setBusyOrderId] = useState<string | null>(null);
  const [invoiceOrder, setInvoiceOrder] = useState<Order | null>(null);
  const [sharePayload, setSharePayload] = useState<SharePayload | null>(null);
  const [favorites, setFavorites] = useState<Favorite[]>([]);
  const [receivedInquiries, setReceivedInquiries] = useState<Inquiry[]>([]);
  const [sentInquiries, setSentInquiries] = useState<Inquiry[]>([]);
  const [viewTimeline, setViewTimeline] = useState<{ date: string; views: number }[]>([]);
  const [regions, setRegions] = useState<Region[]>([]);

  // Listing Status Filter
  const [statusFilter, setStatusFilter] = useState<'all' | ListingStatus>('all');

  // Delete Modal
  const [deleteTarget, setDeleteTarget] = useState<Listing | null>(null);
  const [deleting, setDeleting] = useState(false);

  // Featured Listing Subscription Modal & Invoices
  const [featureTarget, setFeatureTarget] = useState<Listing | null>(null);
  const [listingSubs, setListingSubs] = useState<StoreSubscription[]>([]);
  const [subInvoiceTarget, setSubInvoiceTarget] = useState<StoreSubscription | null>(
    null
  );

  // Inquiry Reply
  const [replyDrafts, setReplyDrafts] = useState<Record<string, string>>({});
  const [replyingId, setReplyingId] = useState<string | null>(null);

  // Profile Form
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [whatsapp, setWhatsapp] = useState('');
  const [bio, setBio] = useState('');
  const [regionId, setRegionId] = useState('');
  const [accountType, setAccountType] = useState<AccountType>('personal');
  const [avatarUrl, setAvatarUrl] = useState('');
  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const [savingProfile, setSavingProfile] = useState(false);

  // Password Change
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [changingPassword, setChangingPassword] = useState(false);

  // Google Play Compliant Account Deletion Request
  const [deleteAccountOpen, setDeleteAccountOpen] = useState(false);
  const [deleteAccountReason, setDeleteAccountReason] = useState('');
  const [requestingAccountDelete, setRequestingAccountDelete] = useState(false);

  const handleRequestAccountDeletion = async () => {
    if (!user?.id) return;
    setRequestingAccountDelete(true);
    try {
      const conv = await getOrCreateSupportConversation(user.id);
      await sendChatMessage({
        conversationId: conv.id,
        senderId: user.id,
        senderRole: 'customer',
        body: `⚠️ طلب رسمي لحذف الحساب وإزالة البيانات نهائياً\nالبريد الإلكتروني: ${user.email || '-'}\nالاسم: ${profile?.full_name || '-'}${
          deleteAccountReason.trim() ? `\nالسبب: ${deleteAccountReason.trim()}` : ''
        }`,
      });
      setDeleteAccountOpen(false);
      setDeleteAccountReason('');
      toast.success(
        'تم استلام طلب حذف الحساب بنجاح',
        'سيقوم فريق الإدارة بمراجعة الطلب وحذف حسابك وبياناتك نهائياً خلال 7 أيام عمل كحد أقصى.'
      );
    } catch (err) {
      toast.error(
        'تعذر إرسال طلب حذف الحساب',
        err instanceof Error ? err.message : undefined
      );
    } finally {
      setRequestingAccountDelete(false);
    }
  };

  useEffect(() => {
    if (profile) {
      setFullName(profile.full_name || '');
      setPhone(profile.phone || '');
      setWhatsapp(profile.whatsapp || '');
      setBio(profile.bio || '');
      setRegionId(profile.region_id || '');
      setAccountType(profile.account_type || 'personal');
      setAvatarUrl(profile.avatar_url || '');
    }
  }, [profile]);

  const loadDashboard = async () => {
    if (!user?.id) return;
    setLoading(true);
    try {
      const [listingsData, favsData, inqData, regsData, ordersData, lSubsData] =
        await Promise.all([
          fetchUserListings(user.id),
          fetchUserFavorites(user.id),
          fetchUserInquiries(user.id),
          fetchRegions(),
          fetchUserOrders(user.id).catch(() => ({ asCustomer: [], asSeller: [] })),
          fetchUserListingSubscriptions(user.id).catch(() => []),
        ]);
      setMyListings(listingsData);
      setFavorites(favsData);
      setReceivedInquiries(inqData.received);
      setSentInquiries(inqData.sent);
      setRegions(regsData);
      setCustomerOrders(ordersData.asCustomer);
      setSellerOrders(ordersData.asSeller);
      setListingSubs(lSubsData);

      const timeline = await fetchUserViewTimeline(listingsData);
      setViewTimeline(timeline);
    } catch (err) {
      toast.error(
        'تعذر تحميل بيانات لوحة المستخدم',
        err instanceof Error ? err.message : undefined
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadDashboard();
  }, [user?.id]);

  const stats = useMemo(() => {
    const pending = myListings.filter((l) => l.status === 'pending').length;
    const approved = myListings.filter((l) => l.status === 'approved').length;
    const rejected = myListings.filter((l) => l.status === 'rejected').length;
    const totalViews = myListings.reduce((sum, l) => sum + (l.views_count || 0), 0);
    const unreadInquiries = receivedInquiries.filter((i) => !i.is_read).length;
    return { pending, approved, rejected, totalViews, unreadInquiries };
  }, [myListings, receivedInquiries]);

  const filteredListings = useMemo(
    () =>
      statusFilter === 'all'
        ? myListings
        : myListings.filter((l) => l.status === statusFilter),
    [myListings, statusFilter]
  );

  const handleDeleteListing = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await deleteListingWithMedia(deleteTarget);
      setMyListings((prev) => prev.filter((l) => l.id !== deleteTarget.id));
      toast.success('تم حذف الإعلان وصوره بنجاح');
      setDeleteTarget(null);
    } catch (err) {
      toast.error(
        'تعذر حذف الإعلان',
        err instanceof Error ? err.message : undefined
      );
    } finally {
      setDeleting(false);
    }
  };

  const handleMarkSold = async (listing: Listing) => {
    try {
      await updateListingStatusByOwner(listing.id, 'sold');
      setMyListings((prev) =>
        prev.map((l) => (l.id === listing.id ? { ...l, status: 'sold' } : l))
      );
      toast.success('تم تحديث حالة الإعلان إلى مباع / مؤجر');
    } catch (err) {
      toast.error('تعذر تحديث الحالة', err instanceof Error ? err.message : undefined);
    }
  };

  const handleReplyInquiry = async (inquiryId: string) => {
    const text = (replyDrafts[inquiryId] || '').trim();
    if (!text) return;
    setReplyingId(inquiryId);
    try {
      await replyToInquiry(inquiryId, text);
      setReceivedInquiries((prev) =>
        prev.map((inq) =>
          inq.id === inquiryId
            ? {
                ...inq,
                reply_text: text,
                replied_at: new Date().toISOString(),
                is_read: true,
              }
            : inq
        )
      );
      toast.success('تم إرسال الرد بنجاح');
    } catch (err) {
      toast.error('تعذر إرسال الرد', err instanceof Error ? err.message : undefined);
    } finally {
      setReplyingId(null);
    }
  };

  const handleAvatarUpload = async (file: File | undefined) => {
    if (!file || !user?.id) return;
    if (!file.type.startsWith('image/') || file.size > 5 * 1024 * 1024) {
      toast.error('يرجى اختيار صورة صالحة بحجم أقل من 5 ميجابايت');
      return;
    }
    setUploadingAvatar(true);
    try {
      const { publicUrl } = await uploadStoreMediaFile(user.id, 'avatars', file);
      setAvatarUrl(publicUrl);
      const { error } = await updateProfile({ avatar_url: publicUrl });
      if (error) toast.error('تعذر حفظ الصورة الشخصية', error);
      else toast.success('تم تحديث صورتك الشخصية بنجاح');
    } catch (err) {
      toast.error(
        'تعذر رفع الصورة',
        err instanceof Error ? err.message : undefined
      );
    } finally {
      setUploadingAvatar(false);
    }
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingProfile(true);
    const { error } = await updateProfile({
      full_name: fullName.trim(),
      phone: phone.trim(),
      whatsapp: whatsapp.trim() || phone.trim(),
      bio: bio.trim(),
      region_id: regionId || null,
      account_type: accountType,
      avatar_url: avatarUrl || null,
    });
    setSavingProfile(false);
    if (error) toast.error('تعذر حفظ الملف الشخصي', error);
    else toast.success('تم تحديث بيانات ملفك الشخصي بنجاح');
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (newPassword.length < 6) {
      toast.error('كلمة المرور يجب أن تكون 6 أحرف على الأقل');
      return;
    }
    if (newPassword !== confirmPassword) {
      toast.error('كلمتا المرور غير متطابقتين');
      return;
    }
    setChangingPassword(true);
    const { error } = await changePassword(newPassword);
    setChangingPassword(false);
    if (error) toast.error('تعذر تغيير كلمة المرور', error);
    else {
      toast.success('تم تغيير كلمة المرور بنجاح');
      setNewPassword('');
      setConfirmPassword('');
    }
  };

  const sidebarItems: {
    id: DashboardTab;
    label: string;
    icon: React.FC<{ className?: string }>;
    badge?: number;
  }[] = [
    { id: 'overview', label: 'نظرة عامة والإحصائيات', icon: BarChart3 },
    {
      id: 'listings',
      label: 'إعلاناتي',
      icon: LayoutList,
      badge: myListings.length,
    },
    {
      id: 'orders',
      label: 'طلباتي ومبيعاتي',
      icon: ShoppingBag,
      badge: customerOrders.length + sellerOrders.length,
    },
    {
      id: 'favorites',
      label: 'المفضلة',
      icon: Heart,
      badge: favorites.length,
    },
    {
      id: 'inquiries',
      label: 'الاستفسارات',
      icon: MessageSquare,
      badge: stats.unreadInquiries || receivedInquiries.length,
    },
    { id: 'profile', label: 'الملف الشخصي', icon: UserIcon },
  ];

  return (
    <PageTransition className="container-market py-8">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-black text-[#0D5229] sm:text-3xl">
            لوحة المستخدم
          </h1>
          <p className="mt-1 text-sm font-medium text-[#5E7068]">
            أهلاً بك، {profile?.full_name || user?.email} – أدر إعلاناتك
            واستفساراتك وإحصائياتك من مكان واحد.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {canModerate && (
            <Link to="/admin">
              <Button
                variant="primary"
                icon={<ShieldCheck className="h-4 w-4 text-[#E9A83A]" />}
              >
                {isSuperAdmin ? 'دخول لوحة الإدارة' : 'دخول لوحة الإشراف'}
              </Button>
            </Link>
          )}
          {managedStores.length > 0 && (
            <Link to="/store-dashboard">
              <Button variant="primary" icon={<StoreIcon className="h-4 w-4" />}>
                لوحة متجري / مكتبي
              </Button>
            </Link>
          )}
          <Link to="/listings/new">
            <Button variant="accent" icon={<PlusCircle className="h-4 w-4" />}>
              إضافة إعلان جديد
            </Button>
          </Link>
        </div>
      </div>

      {/* Multi-Vendor Launch Banner (Open Store / Register Real Estate Office) */}
      <div className="mb-6 grid grid-cols-1 gap-4 md:grid-cols-2">
        <div className="socotra-pill-green flex flex-wrap items-center justify-between gap-4 rounded-[24px] p-5 text-white">
          <div className="flex items-center gap-3.5">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-white/15 text-[#E9A83A]">
              <StoreIcon className="h-6 w-6" />
            </div>
            <div>
              <h2 className="text-base font-extrabold">
                {managedStores.some((s) => s.store_kind !== 'real_estate_office')
                  ? 'أدر متجرك الإلكتروني ومنتجاتك'
                  : 'افتح متجرك الإلكتروني في سوق سقطرى'}
              </h2>
              <p className="mt-0.5 text-xs text-white/80">
                صفحة متجر مستقلة، إدارة مخزون، منتجات متعددة، وتقييمات عملاء.
              </p>
            </div>
          </div>
          <Link
            to={
              managedStores.some((s) => s.store_kind !== 'real_estate_office')
                ? '/store-dashboard'
                : '/stores/new?kind=business_store'
            }
          >
            <Button variant="accent" size="sm">
              {managedStores.some((s) => s.store_kind !== 'real_estate_office')
                ? 'دخول لوحة المتجر'
                : 'افتح متجرك الآن'}
            </Button>
          </Link>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-[#DCE4DF] bg-white p-5 shadow-soft">
          <div className="flex items-center gap-3.5">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-[#FDF5E6] text-[#9A6708]">
              <Building2 className="h-6 w-6" />
            </div>
            <div>
              <h2 className="text-base font-extrabold text-[#123D32]">
                {managedStores.some((s) => s.store_kind === 'real_estate_office')
                  ? 'أدر مكتبك العقاري وعروضك'
                  : 'هل تدير مكتباً عقارياً في سقطرى؟'}
              </h2>
              <p className="mt-0.5 text-xs text-[#616E6A]">
                اعرض أراضيك وعقاراتك للبيع والإيجار في صفحة مكتب عقاري رسمية.
              </p>
            </div>
          </div>
          <Link
            to={
              managedStores.some((s) => s.store_kind === 'real_estate_office')
                ? '/store-dashboard'
                : '/stores/new?kind=real_estate_office'
            }
          >
            <Button variant="outline" size="sm">
              {managedStores.some((s) => s.store_kind === 'real_estate_office')
                ? 'لوحة المكتب العقاري'
                : 'سجّل مكتبك العقاري'}
            </Button>
          </Link>
        </div>
      </div>

      <div className="flex flex-col gap-6 lg:flex-row">
        {/* Sleek Sidebar */}
        <aside className="w-full shrink-0 lg:w-64">
          <div className="surface-card p-2.5 lg:sticky lg:top-24 lg:p-3">
            <nav className="no-scrollbar flex flex-row gap-1 overflow-x-auto lg:flex-col">
              {sidebarItems.map((item) => {
                const Icon = item.icon;
                const active = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setTab(item.id)}
                    className={cn(
                      'flex shrink-0 items-center justify-between gap-2.5 rounded-2xl px-3.5 py-2.5 text-sm font-extrabold transition-all',
                      active
                        ? 'socotra-pill-green text-white'
                        : 'text-[#162720] hover:bg-[#EEFAEF] hover:text-[#0D5B2B]'
                    )}
                  >
                    <span className="inline-flex items-center gap-2.5">
                      <Icon
                        className={cn(
                          'h-4 w-4',
                          active ? 'text-[#FFE066]' : 'text-[#16813B]'
                        )}
                      />
                      <span>{item.label}</span>
                    </span>
                    {typeof item.badge === 'number' && item.badge > 0 && (
                      <span
                        className={cn(
                          'rounded-full px-2 py-0.5 font-latin text-[11px] font-extrabold',
                          active
                            ? 'bg-white/20 text-white'
                            : 'bg-[#F6F7F5] text-[#123D32]'
                        )}
                      >
                        {item.badge}
                      </span>
                    )}
                  </button>
                );
              })}
            </nav>
          </div>
        </aside>

        {/* Main Panel */}
        <div className="min-w-0 flex-1 space-y-6">
          {loading ? (
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
                {[1, 2, 3, 4].map((i) => (
                  <SkeletonBox key={i} className="h-28" />
                ))}
              </div>
              <SkeletonBox className="h-72 w-full" />
            </div>
          ) : (
            <>
              {/* OVERVIEW & VIEW ANALYTICS */}
              {activeTab === 'overview' && (
                <div className="space-y-6">
                  <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
                    <StatCard
                      label="المنشورة"
                      value={stats.approved}
                      icon={<CheckCircle2 className="h-5 w-5 text-emerald-600" />}
                      onClick={() => {
                        setStatusFilter('approved');
                        setTab('listings');
                      }}
                    />
                    <StatCard
                      label="قيد المراجعة"
                      value={stats.pending}
                      icon={<Clock className="h-5 w-5 text-amber-600" />}
                      onClick={() => {
                        setStatusFilter('pending');
                        setTab('listings');
                      }}
                    />
                    <StatCard
                      label="المرفوضة"
                      value={stats.rejected}
                      icon={<XCircle className="h-5 w-5 text-red-600" />}
                      onClick={() => {
                        setStatusFilter('rejected');
                        setTab('listings');
                      }}
                    />
                    <StatCard
                      label="إجمالي المشاهدات"
                      value={stats.totalViews}
                      icon={<Eye className="h-5 w-5 text-[#208568]" />}
                    />
                  </div>

                  {/* Views Analytics Chart */}
                  <div className="surface-card p-6">
                    <h2 className="mb-1 text-base font-extrabold text-[#123D32]">
                      إحصائيات مشاهدات إعلاناتك (آخر 14 يوماً)
                    </h2>
                    <p className="mb-5 text-xs text-[#616E6A]">
                      يتم تسجيل المشاهدات تلقائياً من جدول listing_views في قاعدة
                      البيانات.
                    </p>
                    <div className="h-64 w-full" dir="ltr">
                      <ResponsiveContainer width="100%" height="100%">
                        <AreaChart data={viewTimeline}>
                          <defs>
                            <linearGradient id="viewsGrad" x1="0" y1="0" x2="0" y2="1">
                              <stop offset="5%" stopColor="#208568" stopOpacity={0.35} />
                              <stop offset="95%" stopColor="#208568" stopOpacity={0} />
                            </linearGradient>
                          </defs>
                          <CartesianGrid strokeDasharray="3 3" stroke="#E8EEEA" />
                          <XAxis dataKey="date" tick={{ fontSize: 11 }} />
                          <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                          <Tooltip />
                          <Area
                            type="monotone"
                            dataKey="views"
                            name="المشاهدات"
                            stroke="#123D32"
                            strokeWidth={2.5}
                            fill="url(#viewsGrad)"
                          />
                        </AreaChart>
                      </ResponsiveContainer>
                    </div>
                  </div>
                </div>
              )}

              {/* MY LISTINGS */}
              {activeTab === 'listings' && (
                <div className="space-y-5">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <AnimatedTabs
                      layoutId="user-listings-filter"
                      activeTab={statusFilter}
                      onChange={setStatusFilter}
                      tabs={[
                        { id: 'all', label: 'الكل', count: myListings.length },
                        { id: 'approved', label: 'المنشورة', count: stats.approved },
                        { id: 'pending', label: 'قيد المراجعة', count: stats.pending },
                        { id: 'rejected', label: 'المرفوضة', count: stats.rejected },
                        {
                          id: 'sold',
                          label: 'مباعة / مؤجرة',
                          count: myListings.filter((l) => l.status === 'sold').length,
                        },
                      ]}
                    />
                  </div>

                  {filteredListings.length === 0 ? (
                    <EmptyState
                      icon={<LayoutList className="h-7 w-7" />}
                      title="لا توجد إعلانات في هذا التبويب"
                      description="يمكنك إضافة إعلان جديد في سوق المستعمل أو الأراضي أو العقارات الآن."
                      action={
                        <Link to="/listings/new">
                          <Button variant="primary">إضافة إعلان جديد</Button>
                        </Link>
                      }
                    />
                  ) : (
                    <div className="space-y-3">
                      {filteredListings.map((item) => {
                        const img = getPrimaryImageUrl(item.images);
                        const statusMeta = LISTING_STATUS_META[item.status];
                        return (
                          <div
                            key={item.id}
                            className="surface-card flex flex-col gap-4 p-4 sm:flex-row sm:items-center"
                          >
                            <Link
                              to={`/listings/${item.id}`}
                              className="h-24 w-full shrink-0 overflow-hidden rounded-xl bg-[#EEF3EF] sm:w-32"
                            >
                              {img ? (
                                <img
                                  src={img}
                                  alt={item.title}
                                  className="h-full w-full object-cover"
                                />
                              ) : (
                                <div className="flex h-full items-center justify-center text-xs text-[#7D8A86]">
                                  بدون صورة
                                </div>
                              )}
                            </Link>

                            <div className="min-w-0 flex-1 space-y-1.5">
                              <div className="flex flex-wrap items-center gap-2">
                                <span
                                  className={cn(
                                    'rounded-full border px-2.5 py-0.5 text-[11px] font-bold',
                                    statusMeta.colorClass
                                  )}
                                >
                                  {statusMeta.label}
                                </span>
                                <Badge variant="secondary">
                                  {SECTIONS_META[item.section_type].titleAr}
                                </Badge>
                                {item.is_featured && (
                                  <Badge variant="accent">
                                    <Sparkles className="h-3 w-3" />
                                    مميز
                                  </Badge>
                                )}
                              </div>

                              <Link
                                to={`/listings/${item.id}`}
                                className="block truncate text-base font-extrabold text-[#123D32] hover:text-[#208568]"
                              >
                                {item.title}
                              </Link>

                              <div className="flex flex-wrap items-center gap-4 text-xs text-[#616E6A]">
                                <span className="font-latin font-extrabold text-[#123D32]">
                                  {formatPrice(item.price, item.currency)}
                                </span>
                                <span className="inline-flex items-center gap-1">
                                  <Eye className="h-3.5 w-3.5" />
                                  {item.views_count} مشاهدة
                                </span>
                                <span>{formatRelativeTime(item.created_at)}</span>
                                {item.status === 'approved' && item.expires_at && (
                                  <span
                                    className={cn(
                                      'font-bold',
                                      new Date(item.expires_at).getTime() <= Date.now()
                                        ? 'text-red-600'
                                        : 'text-[#208568]'
                                    )}
                                  >
                                    {new Date(item.expires_at).getTime() <= Date.now()
                                      ? 'انتهت مدة الظهور'
                                      : `متبقي ${Math.ceil(
                                          (new Date(item.expires_at).getTime() - Date.now()) /
                                            86400000
                                        )} يوم للظهور`}
                                  </span>
                                )}
                              </div>

                              {item.status === 'rejected' &&
                                item.rejection_reason && (
                                  <p className="rounded-lg bg-red-50 px-3 py-1.5 text-xs font-semibold text-red-700">
                                    سبب الرفض: {item.rejection_reason}
                                  </p>
                                )}
                            </div>

                            <div className="flex flex-wrap items-center gap-2 sm:flex-col sm:items-end">
                              <div className="flex flex-wrap items-center gap-1.5">
                                <Button
                                  variant="secondary"
                                  size="sm"
                                  onClick={() =>
                                    setSharePayload({
                                      title: `${item.title} – ${formatPrice(
                                        item.price,
                                        item.currency
                                      )}`,
                                      description: `${SECTIONS_META[item.section_type].titleAr} في ${
                                        item.region?.name_ar || 'سقطرى'
                                      }`,
                                      path: `/listings/${item.id}`,
                                      kind: 'listing',
                                    })
                                  }
                                  icon={<Share2 className="h-3.5 w-3.5" />}
                                >
                                  مشاركة
                                </Button>
                                <Link to={`/listings/${item.id}/edit`}>
                                  <Button
                                    variant="outline"
                                    size="sm"
                                    icon={<Edit3 className="h-3.5 w-3.5" />}
                                  >
                                    تعديل
                                  </Button>
                                </Link>
                                <Button
                                  variant="ghost"
                                  size="sm"
                                  className="text-red-600 hover:bg-red-50 hover:text-red-700"
                                  onClick={() => setDeleteTarget(item)}
                                  icon={<Trash2 className="h-3.5 w-3.5" />}
                                >
                                  حذف
                                </Button>
                              </div>

                              {item.status === 'approved' && (
                                <div className="flex items-center gap-1.5">
                                  {!item.is_featured && (
                                    <Button
                                      variant="accent"
                                      size="sm"
                                      onClick={() => setFeatureTarget(item)}
                                      icon={<Sparkles className="h-3.5 w-3.5" />}
                                    >
                                      اشترك لتمييز الإعلان
                                    </Button>
                                  )}
                                  <Button
                                    variant="outline"
                                    size="sm"
                                    onClick={() => handleMarkSold(item)}
                                  >
                                    تم البيع
                                  </Button>
                                </div>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}

              {/* MY ORDERS & SALES */}
              {activeTab === 'orders' && (
                <div className="space-y-6">
                  {/* Incoming Orders on Personal Listings */}
                  {sellerOrders.length > 0 && (
                    <div className="surface-card space-y-4 p-6">
                      <h2 className="text-base font-extrabold text-[#123D32]">
                        طلبات شراء واردة على إعلاناتك ({sellerOrders.length})
                      </h2>
                      {sellerOrders.map((ord) => (
                        <div
                          key={ord.id}
                          className="rounded-2xl border border-[#DCE4DF] bg-[#F6F7F5] p-4 space-y-2.5"
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="flex items-center gap-2">
                              <span className="font-latin text-sm font-black text-[#123D32]">
                                #{ord.order_number}
                              </span>
                              {ord.status === 'confirmed_sold' ? (
                                <Badge variant="success">✓ تم البيع</Badge>
                              ) : ord.status === 'cancelled' ? (
                                <Badge variant="danger">ملغي</Badge>
                              ) : (
                                <Badge variant="warning">طلب جديد</Badge>
                              )}
                            </div>
                            <span className="font-latin text-sm font-black text-[#123D32]">
                              {formatPrice(ord.total_amount, ord.currency)}
                            </span>
                          </div>
                          <p className="text-xs font-bold text-[#252B29]">
                            المشتري: {ord.customer_name} ({ord.customer_phone})
                          </p>
                          {(ord.items ?? []).map((it) => (
                            <p key={it.id} className="text-xs text-[#616E6A]">
                              • {it.title} × {it.quantity}
                            </p>
                          ))}
                          {ord.status === 'pending' && (
                            <div className="flex flex-wrap justify-end gap-2 pt-1">
                              <Button
                                variant="outline"
                                size="sm"
                                disabled={busyOrderId === ord.id}
                                onClick={async () => {
                                  setBusyOrderId(ord.id);
                                  try {
                                    await cancelOrder(ord.id);
                                    toast.info('تم إلغاء الطلب');
                                    await loadDashboard();
                                  } finally {
                                    setBusyOrderId(null);
                                  }
                                }}
                              >
                                إلغاء
                              </Button>
                              <Button
                                variant="secondary"
                                size="sm"
                                loading={busyOrderId === ord.id}
                                onClick={async () => {
                                  setBusyOrderId(ord.id);
                                  try {
                                    await confirmOrderSale(ord.id);
                                    toast.success(
                                      '✓ تم البيع وإصدار الفاتورة للمراجعة الإدارية!',
                                      'تم تحديث الإعلان إلى مباع وإرسال الفاتورة لمدير المنصة لاعتماد صرفها.'
                                    );
                                    await loadDashboard();
                                  } catch (err) {
                                    toast.error(
                                      'تعذر تأكيد البيع',
                                      err instanceof Error ? err.message : undefined
                                    );
                                  } finally {
                                    setBusyOrderId(null);
                                  }
                                }}
                                icon={<CheckCircle2 className="h-4 w-4" />}
                              >
                                تأكيد البيع
                              </Button>
                            </div>
                          )}
                          {ord.status === 'confirmed_sold' && (
                            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#DCE4DF] pt-2.5">
                              <div className="flex flex-wrap items-center gap-2 text-xs">
                                {ord.invoice_number && (
                                  <span className="font-latin font-bold text-[#123D32]">
                                    {ord.invoice_number}
                                  </span>
                                )}
                                {ord.invoice_status === 'approved' ? (
                                  <Badge variant="success">فاتورة رسمية معتمدة ✓</Badge>
                                ) : ord.invoice_status === 'rejected' ? (
                                  <Badge variant="danger">صرف الفاتورة مرفوض</Badge>
                                ) : (
                                  <Badge variant="warning">
                                    بانتظار اعتماد مدير المنصة لصرف الفاتورة
                                  </Badge>
                                )}
                              </div>
                              <Button
                                variant={
                                  ord.invoice_status === 'approved' ? 'primary' : 'outline'
                                }
                                size="sm"
                                onClick={() => setInvoiceOrder(ord)}
                                icon={<FileCheck2 className="h-4 w-4" />}
                              >
                                {ord.invoice_status === 'approved'
                                  ? 'تحميل الفاتورة الرسمية (PDF)'
                                  : 'معاينة مسودة الفاتورة'}
                              </Button>
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  )}

                  {/* Orders Placed as Customer */}
                  <div className="surface-card space-y-4 p-6">
                    <h2 className="text-base font-extrabold text-[#123D32]">
                      طلبات الشراء التي أرسلتها ({customerOrders.length})
                    </h2>
                    {customerOrders.length === 0 ? (
                      <p className="text-sm text-[#616E6A]">
                        لم ترسل أي طلبات شراء عبر السلة بعد.
                      </p>
                    ) : (
                      customerOrders.map((ord) => (
                        <div
                          key={ord.id}
                          className="rounded-2xl border border-[#DCE4DF] p-4 space-y-2"
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="flex items-center gap-2">
                              <span className="font-latin text-sm font-black text-[#123D32]">
                                #{ord.order_number}
                              </span>
                              {ord.status === 'confirmed_sold' ? (
                                <Badge variant="success">✓ تم البيع والتأكيد</Badge>
                              ) : ord.status === 'cancelled' ? (
                                <Badge variant="danger">ملغي</Badge>
                              ) : (
                                <Badge variant="warning">بانتظار تأكيد البائع</Badge>
                              )}
                            </div>
                            <span className="font-latin text-sm font-black text-[#123D32]">
                              {formatPrice(ord.total_amount, ord.currency)}
                            </span>
                          </div>
                          <p className="text-xs text-[#208568] font-bold">
                            البائع / المتجر: {ord.store?.name || ord.seller?.full_name || 'سوق سقطرى'}
                          </p>
                          {(ord.items ?? []).map((it) => (
                            <p key={it.id} className="text-xs text-[#616E6A]">
                              • {it.title} × {it.quantity} (
                              {formatPrice(it.unit_price * it.quantity, it.currency)})
                            </p>
                          ))}
                          {ord.status === 'confirmed_sold' && (
                            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#EDF2EE] pt-3">
                              {ord.invoice_status === 'approved' ? (
                                <>
                                  <div className="flex flex-wrap items-center gap-2 text-xs font-bold text-[#123D32]">
                                    <Badge variant="success">
                                      فاتورة معتمدة ومصروفة ✓
                                    </Badge>
                                    {ord.invoice_number && (
                                      <span className="font-latin text-[#208568]">
                                        {ord.invoice_number}
                                      </span>
                                    )}
                                  </div>
                                  <Button
                                    variant="primary"
                                    size="sm"
                                    onClick={() => setInvoiceOrder(ord)}
                                    icon={<FileCheck2 className="h-4 w-4" />}
                                  >
                                    تحميل الفاتورة الرسمية (PDF)
                                  </Button>
                                </>
                              ) : ord.invoice_status === 'rejected' ? (
                                <p className="text-xs font-bold text-red-600">
                                  تم تعليق صرف الفاتورة من الإدارة
                                  {ord.invoice_admin_notes
                                    ? `: ${ord.invoice_admin_notes}`
                                    : '.'}
                                </p>
                              ) : (
                                <div className="flex items-center gap-2 rounded-xl bg-amber-50 px-3 py-1.5 text-xs font-bold text-amber-800">
                                  <Clock className="h-3.5 w-3.5 shrink-0" />
                                  <span>
                                    تم البيع ✓ – بانتظار اعتماد مدير المنصة لصرف الفاتورة
                                    الرسمية للتحميل (PDF)
                                  </span>
                                </div>
                              )}
                            </div>
                          )}
                        </div>
                      ))
                    )}
                  </div>
                </div>
              )}

              {/* FAVORITES */}
              {activeTab === 'favorites' && (
                <div>
                  {favorites.length === 0 ? (
                    <EmptyState
                      icon={<Heart className="h-7 w-7" />}
                      title="قائمة المفضلة فارغة"
                      description="اضغط على أيقونة القلب في أي إعلان لحفظه هنا والرجوع إليه بسهولة."
                      action={
                        <Link to="/search">
                          <Button variant="primary">استكشف الإعلانات</Button>
                        </Link>
                      }
                    />
                  ) : (
                    <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-3">
                      {favorites
                        .filter((f) => Boolean(f.listing))
                        .map((f) =>
                          isPropertySection(f.listing!.section_type) ? (
                            <PropertyCard key={f.id} listing={f.listing!} />
                          ) : (
                            <ListingCard key={f.id} listing={f.listing!} />
                          )
                        )}
                    </div>
                  )}
                </div>
              )}

              {/* INQUIRIES */}
              {activeTab === 'inquiries' && (
                <div className="space-y-6">
                  <div className="surface-card p-6">
                    <h2 className="mb-4 text-base font-extrabold text-[#123D32]">
                      الاستفسارات الواردة على إعلاناتك ({receivedInquiries.length})
                    </h2>
                    {receivedInquiries.length === 0 ? (
                      <p className="text-sm text-[#616E6A]">
                        لا توجد استفسارات واردة حتى الآن.
                      </p>
                    ) : (
                      <div className="space-y-4">
                        {receivedInquiries.map((inq) => (
                          <div
                            key={inq.id}
                            className="rounded-2xl border border-[#DCE4DF] bg-[#F6F7F5] p-4"
                          >
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <div>
                                <p className="text-sm font-extrabold text-[#123D32]">
                                  {inq.sender_name}{' '}
                                  {inq.sender_phone && (
                                    <span className="font-latin text-xs text-[#208568]">
                                      ({inq.sender_phone})
                                    </span>
                                  )}
                                </p>
                                {inq.listing && (
                                  <Link
                                    to={`/listings/${inq.listing.id}`}
                                    className="text-xs font-semibold text-[#208568] hover:underline"
                                  >
                                    بخصوص: {inq.listing.title}
                                  </Link>
                                )}
                              </div>
                              <span className="text-xs text-[#616E6A]">
                                {formatRelativeTime(inq.created_at)}
                              </span>
                            </div>
                            <p className="mt-2 rounded-xl bg-white p-3 text-sm text-[#252B29]">
                              {inq.message}
                            </p>

                            {inq.reply_text ? (
                              <div className="mt-2 rounded-xl border border-[#C5E3D6] bg-[#E9F5F0] p-3 text-xs text-[#123D32]">
                                <strong>ردك:</strong> {inq.reply_text}
                              </div>
                            ) : (
                              <div className="mt-3 flex gap-2">
                                <input
                                  type="text"
                                  value={replyDrafts[inq.id] || ''}
                                  onChange={(e) =>
                                    setReplyDrafts((prev) => ({
                                      ...prev,
                                      [inq.id]: e.target.value,
                                    }))
                                  }
                                  placeholder="اكتب ردك هنا..."
                                  className="input-field flex-1"
                                />
                                <Button
                                  variant="primary"
                                  size="sm"
                                  loading={replyingId === inq.id}
                                  onClick={() => handleReplyInquiry(inq.id)}
                                  icon={<Send className="h-3.5 w-3.5" />}
                                >
                                  رد
                                </Button>
                              </div>
                            )}
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  <div className="surface-card p-6">
                    <h2 className="mb-4 text-base font-extrabold text-[#123D32]">
                      الاستفسارات التي أرسلتها ({sentInquiries.length})
                    </h2>
                    {sentInquiries.length === 0 ? (
                      <p className="text-sm text-[#616E6A]">
                        لم تقم بإرسال أي استفسارات بعد.
                      </p>
                    ) : (
                      <div className="space-y-3">
                        {sentInquiries.map((inq) => (
                          <div
                            key={inq.id}
                            className="rounded-xl border border-[#DCE4DF] p-4"
                          >
                            <div className="flex justify-between gap-2 text-xs">
                              {inq.listing && (
                                <Link
                                  to={`/listings/${inq.listing.id}`}
                                  className="font-bold text-[#123D32] hover:text-[#208568]"
                                >
                                  {inq.listing.title}
                                </Link>
                              )}
                              <span className="text-[#616E6A]">
                                {formatRelativeTime(inq.created_at)}
                              </span>
                            </div>
                            <p className="mt-1.5 text-sm text-[#252B29]">
                              {inq.message}
                            </p>
                            {inq.reply_text && (
                              <p className="mt-2 rounded-lg bg-[#E9F5F0] p-2.5 text-xs font-semibold text-[#123D32]">
                                رد المعلن: {inq.reply_text}
                              </p>
                            )}
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* PROFILE */}
              {activeTab === 'profile' && (
                <div className="space-y-6">
                  <form
                    onSubmit={handleSaveProfile}
                    className="surface-card max-w-2xl space-y-5 p-6"
                  >
                    <h2 className="text-lg font-extrabold text-[#123D32]">
                      تعديل الملف الشخصي ونوع النشاط
                    </h2>

                    {/* Personal Avatar Upload */}
                    <div className="flex flex-wrap items-center gap-4">
                      <div className="relative h-20 w-20 overflow-hidden rounded-2xl border border-[#DCE4DF] bg-[#123D32] text-white">
                        {avatarUrl ? (
                          <img
                            src={avatarUrl}
                            alt={fullName}
                            className="h-full w-full object-cover"
                          />
                        ) : (
                          <div className="flex h-full w-full items-center justify-center text-2xl font-black">
                            {(fullName?.[0] || 'م').toUpperCase()}
                          </div>
                        )}
                      </div>
                      <div className="space-y-1.5">
                        <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-[#DCE4DF] bg-[#F6F7F5] px-4 py-2 text-xs font-bold text-[#123D32] transition-colors hover:border-[#208568]">
                          <Camera className="h-4 w-4 text-[#208568]" />
                          {uploadingAvatar ? 'جاري الرفع...' : 'رفع صورة شخصية'}
                          <input
                            type="file"
                            accept="image/*"
                            disabled={uploadingAvatar}
                            onChange={(e) => handleAvatarUpload(e.target.files?.[0])}
                            className="hidden"
                          />
                        </label>
                        <p className="text-[11px] text-[#616E6A]">
                          JPG, PNG, WebP بحد أقصى 5 ميجابايت
                        </p>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                      <div>
                        <label className="mb-1 block text-xs font-bold text-[#123D32]">
                          الاسم الكامل *
                        </label>
                        <input
                          type="text"
                          required
                          value={fullName}
                          onChange={(e) => setFullName(e.target.value)}
                          className="input-field"
                        />
                      </div>
                      <div>
                        <label className="mb-1 block text-xs font-bold text-[#123D32]">
                          نوع النشاط في المنصة
                        </label>
                        <select
                          value={accountType}
                          onChange={(e) =>
                            setAccountType(e.target.value as AccountType)
                          }
                          className="input-field"
                        >
                          {(Object.keys(ACCOUNT_TYPE_LABELS) as AccountType[]).map(
                            (at) => (
                              <option key={at} value={at}>
                                {ACCOUNT_TYPE_LABELS[at]}
                              </option>
                            )
                          )}
                        </select>
                      </div>
                      <div>
                        <label className="mb-1 block text-xs font-bold text-[#123D32]">
                          المنطقة في سقطرى
                        </label>
                        <select
                          value={regionId}
                          onChange={(e) => setRegionId(e.target.value)}
                          className="input-field"
                        >
                          <option value="">اختر منطقتك...</option>
                          {regions.map((r) => (
                            <option key={r.id} value={r.id}>
                              {r.name_ar}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label className="mb-1 block text-xs font-bold text-[#123D32]">
                          رقم الهاتف
                        </label>
                        <input
                          type="tel"
                          value={phone}
                          onChange={(e) => setPhone(e.target.value)}
                          dir="ltr"
                          className="input-field font-latin text-right"
                        />
                      </div>
                      <div>
                        <label className="mb-1 block text-xs font-bold text-[#123D32]">
                          رقم واتساب
                        </label>
                        <input
                          type="tel"
                          value={whatsapp}
                          onChange={(e) => setWhatsapp(e.target.value)}
                          dir="ltr"
                          className="input-field font-latin text-right"
                        />
                      </div>
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-bold text-[#123D32]">
                        نبذة مختصرة
                      </label>
                      <textarea
                        rows={3}
                        value={bio}
                        onChange={(e) => setBio(e.target.value)}
                        placeholder="نبذة عن نشاطك أو متجرك في سقطرى..."
                        className="input-field"
                      />
                    </div>
                    <div className="pt-2">
                      <Button
                        type="submit"
                        variant="primary"
                        loading={savingProfile}
                      >
                        حفظ التغييرات
                      </Button>
                    </div>
                  </form>

                  {/* Change Password Card */}
                  <form
                    onSubmit={handleChangePassword}
                    className="surface-card max-w-2xl space-y-4 p-6"
                  >
                    <h2 className="flex items-center gap-2 text-lg font-extrabold text-[#123D32]">
                      <KeyRound className="h-5 w-5 text-[#208568]" />
                      تغيير كلمة المرور
                    </h2>
                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                      <div>
                        <label className="mb-1 block text-xs font-bold text-[#123D32]">
                          كلمة المرور الجديدة *
                        </label>
                        <input
                          type="password"
                          required
                          minLength={6}
                          value={newPassword}
                          onChange={(e) => setNewPassword(e.target.value)}
                          placeholder="6 أحرف على الأقل"
                          dir="ltr"
                          className="input-field font-latin text-right"
                        />
                      </div>
                      <div>
                        <label className="mb-1 block text-xs font-bold text-[#123D32]">
                          تأكيد كلمة المرور الجديدة *
                        </label>
                        <input
                          type="password"
                          required
                          minLength={6}
                          value={confirmPassword}
                          onChange={(e) => setConfirmPassword(e.target.value)}
                          placeholder="أعد كتابة كلمة المرور"
                          dir="ltr"
                          className="input-field font-latin text-right"
                        />
                      </div>
                    </div>
                    <Button
                      type="submit"
                      variant="outline"
                      loading={changingPassword}
                    >
                      تحديث كلمة المرور
                    </Button>
                  </form>

                  {/* Account Deletion Request Card (Google Play Data Safety Compliant) */}
                  <div className="surface-card max-w-2xl border-red-200/90 bg-red-50/40 p-6">
                    <div className="flex flex-wrap items-start justify-between gap-4">
                      <div className="space-y-1">
                        <h2 className="flex items-center gap-2 text-base font-black text-red-700">
                          <Trash2 className="h-4.5 w-4.5" />
                          حذف الحساب وإزالة البيانات نهائياً
                        </h2>
                        <p className="max-w-lg text-xs leading-relaxed text-[#5E7068]">
                          يمكنك في أي وقت إرسال طلب رسمي لحذف حسابك وجميع إعلاناتك
                          وبيانات ملفك الشخصي من منصة سوق سقطرى بشكل نهائي.
                        </p>
                      </div>
                      <Button
                        type="button"
                        variant="danger"
                        size="sm"
                        icon={<Trash2 className="h-3.5 w-3.5" />}
                        onClick={() => setDeleteAccountOpen(true)}
                      >
                        طلب حذف الحساب
                      </Button>
                    </div>
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      </div>

      {/* Delete Confirmation Modal */}
      <Modal
        isOpen={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        title="تأكيد حذف الإعلان"
        subtitle="سيتم حذف الإعلان وجميع صوره نهائياً من المنصة"
        size="sm"
      >
        <p className="text-sm text-[#252B29]">
          هل أنت متأكد من حذف الإعلان{' '}
          <strong className="text-[#123D32]">«{deleteTarget?.title}»</strong>؟
        </p>
        <div className="mt-6 flex justify-end gap-2">
          <Button variant="outline" onClick={() => setDeleteTarget(null)}>
            إلغاء
          </Button>
          <Button
            variant="danger"
            loading={deleting}
            onClick={handleDeleteListing}
          >
            نعم، احذف الإعلان
          </Button>
        </div>
      </Modal>

      {/* Account Deletion Confirmation Modal */}
      <Modal
        isOpen={deleteAccountOpen}
        onClose={() => setDeleteAccountOpen(false)}
        title="تأكيد طلب حذف الحساب"
        subtitle="إجراء نهائي لإزالة حسابك وبياناتك من سوق سقطرى"
        size="sm"
      >
        <div className="space-y-4">
          <p className="text-xs leading-6 text-[#5E7068]">
            عند تأكيد الطلب، سيصل إشعار فوري لإدارة المنصة لحذف حسابك (
            <strong className="font-latin text-[#0D5229]">{user?.email}</strong>)
            وجميع إعلاناتك وصورك نهائياً خلال مدة أقصاها 7 أيام عمل.
          </p>
          <div>
            <label className="label-field">سبب الحذف (اختياري)</label>
            <textarea
              rows={3}
              value={deleteAccountReason}
              onChange={(e) => setDeleteAccountReason(e.target.value)}
              placeholder="أخبرنا كيف يمكننا تحسين المنصة..."
              className="input-field resize-none"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button
              variant="outline"
              onClick={() => setDeleteAccountOpen(false)}
            >
              تراجع
            </Button>
            <Button
              variant="danger"
              loading={requestingAccountDelete}
              onClick={handleRequestAccountDeletion}
              icon={<Trash2 className="h-4 w-4" />}
            >
              تأكيد إرسال طلب الحذف
            </Button>
          </div>
        </div>
      </Modal>

      {/* Listing Promotion Subscription Modal (Plans + Banks + Receipt Upload) */}
      {user?.id && (
        <ListingSubscriptionModal
          listing={featureTarget}
          userId={user.id}
          onClose={() => setFeatureTarget(null)}
          onCreated={(createdSub) => {
            setListingSubs((prev) => [createdSub, ...prev]);
            setFeatureTarget(null);
            setSubInvoiceTarget(createdSub);
          }}
        />
      )}

      {/* Official Monthly Subscription Invoice PDF Modal */}
      <SubscriptionInvoiceModal
        subscription={subInvoiceTarget}
        subscriberName={profile?.full_name || user?.email || undefined}
        onClose={() => setSubInvoiceTarget(null)}
      />

      {/* Quick Listing Subscription Invoices Drawer Strip inside Listings tab */}
      {activeTab === 'listings' && listingSubs.length > 0 && (
        <div className="container-market mt-6">
          <div className="surface-card p-5">
            <h3 className="mb-3 flex items-center gap-2 text-sm font-black text-[#123D32]">
              <FileCheck2 className="h-4 w-4 text-[#E9A83A]" />
              فواتير اشتراكات تمييز إعلاناتي ({listingSubs.length})
            </h3>
            <div className="space-y-2">
              {listingSubs.map((sub) => (
                <div
                  key={sub.id}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#DCE4DF] bg-[#F8FAF8] px-3.5 py-2.5 text-xs"
                >
                  <div>
                    <span className="font-latin font-black text-[#123D32]">
                      #{sub.invoice_number || sub.id.slice(0, 6)}
                    </span>
                    <span className="mx-2 text-[#616E6A]">•</span>
                    <span className="font-bold text-[#123D32]">
                      {sub.listing?.title || 'إعلان'} ({sub.plan?.name_ar || 'تمييز'})
                    </span>
                    <span className="mx-2 text-[#616E6A]">•</span>
                    <span className="font-latin font-extrabold text-[#208568]">
                      {formatPrice(sub.amount_paid, sub.currency)}
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-[11px] font-extrabold ${
                        sub.status === 'active'
                          ? 'bg-emerald-100 text-emerald-800'
                          : sub.status === 'pending'
                          ? 'bg-amber-100 text-amber-800'
                          : 'bg-red-100 text-red-700'
                      }`}
                    >
                      {sub.status === 'active'
                        ? 'مفعّل'
                        : sub.status === 'pending'
                        ? 'قيد مراجعة السند'
                        : 'مرفوض'}
                    </span>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => setSubInvoiceTarget(sub)}
                      icon={<FileCheck2 className="h-3.5 w-3.5" />}
                    >
                      الفاتورة PDF
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Official Invoice Preview & PDF Modal */}
      <InvoiceModal
        order={invoiceOrder}
        onClose={() => setInvoiceOrder(null)}
      />

      {/* Social Media Share Modal */}
      <ShareModal
        payload={sharePayload}
        onClose={() => setSharePayload(null)}
      />
    </PageTransition>
  );
};

const StatCard: React.FC<{
  label: string;
  value: number;
  icon: React.ReactNode;
  onClick?: () => void;
}> = ({ label, value, icon, onClick }) => (
  <button
    type="button"
    onClick={onClick}
    className="surface-card flex flex-col items-start p-4 text-right transition-all hover:border-[#208568]/50 hover:shadow-card"
  >
    <div className="mb-2 flex h-10 w-10 items-center justify-center rounded-xl bg-[#F6F7F5]">
      {icon}
    </div>
    <span className="font-latin text-2xl font-black text-[#123D32]">
      {value}
    </span>
    <span className="text-xs font-semibold text-[#616E6A]">{label}</span>
  </button>
);
