import React, { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  Activity,
  BadgeCheck,
  Ban,
  BarChart3,
  Bell,
  Bot,
  Box,
  Building2,
  CalendarClock,
  Camera,
  Check,
  CheckCircle2,
  ChevronDown,
  Clock,
  Crown,
  Eye,
  FileCheck2,
  Flag,
  FolderTree,
  Heart,
  History,
  LayoutList,
  MapPin,
  MessageCircle,
  Monitor,
  Package,
  Phone,
  Plus,
  Search,
  Settings,
  ShieldCheck,
  ShieldAlert,
  Smartphone,
  Sparkles,
  Store as StoreIcon,
  Tablet,
  Trash2,
  TrendingUp,
  UserCheck,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { useToast } from '../contexts/ToastContext';
import {
  DEFAULT_ABOUT_PAGE,
  DEFAULT_HOME_CONTENT,
  DEFAULT_IDENTITY,
  usePlatformSettings,
} from '../contexts/PlatformSettingsContext';
import {
  DEFAULT_EXCHANGE_RATES,
  useCurrency,
} from '../contexts/CurrencyContext';
import {
  compressLogoImage,
  uploadStoreMediaFile,
} from '../services/storesService';
import {
  fetchAdminVisitorAnalytics,
  type AdminVisitorAnalytics,
} from '../services/analyticsService';
import {
  fetchAdminSecurityData,
  type AdminSecurityDashboardData,
} from '../services/securityService';
import {
  broadcastPlatformNotificationAdmin,
  fetchNotificationOutboxAdmin,
  triggerEmailOutboxDispatch,
} from '../services/notificationsService';
import { fetchAllOrdersAdmin } from '../services/ordersService';
import {
  approveListingAdmin,
  createCategoryAdmin,
  createRegionAdmin,
  createUserAdmin,
  deleteListingAdmin,
  extendListingDurationAdmin,
  fetchAdminLogs,
  fetchAdminOverviewStats,
  fetchAllListingsAdmin,
  fetchAllStoreProductsAdmin,
  fetchAllStoresAdmin,
  fetchAllUsersAdmin,
  fetchFeaturedRequestsAdmin,
  fetchReportsAdmin,
  moderateStoreProductAdmin,
  rejectListingAdmin,
  reviewFeaturedRequestAdmin,
  toggleFeaturedListingAdmin,
  toggleStoreProductFeaturedAdmin,
  toggleStoreVerifiedAdmin,
  updateCategoryAdmin,
  updatePlatformSettingAdmin,
  updateRegionAdmin,
  updateReportStatusAdmin,
  updateStoreStatusAdmin,
  updateUserAdmin,
  type AdminOverviewStats,
} from '../services/adminService';
import {
  fetchCategories,
  fetchPlatformSettings,
  fetchRegions,
} from '../services/metaService';
import type {
  AccountType,
  AdminLog,
  Category,
  FeaturedRequest,
  Listing,
  ListingStatus,
  NotificationOutboxRow,
  Order,
  PlatformSetting,
  Profile,
  Region,
  Report,
  ReportStatus,
  SectionType,
  Store,
  StoreProduct,
  StoreStatus,
  UserRole,
} from '../types/database';
import {
  ACCOUNT_TYPE_LABELS,
  BUSINESS_TYPE_LABELS,
  LISTING_STATUS_META,
  PROPERTY_TYPE_LABELS,
  REPORT_REASON_LABELS,
  SECTIONS_META,
  STORE_KIND_LABELS,
  STORE_PRODUCT_STATUS_META,
  STORE_STATUS_META,
  USER_ROLE_LABELS,
} from '../lib/constants';
import {
  cn,
  formatFullDate,
  formatPrice,
  isPropertySection,
} from '../lib/utils';
import { Button } from '../components/ui/Button';
import { Badge } from '../components/ui/Badge';
import { Modal } from '../components/ui/Modal';
import { SkeletonBox } from '../components/ui/Skeleton';
import { PageTransition } from '../components/motion/MotionPrimitives';
import { ChatWorkspace } from '../components/chat/ChatWorkspace';
import { SecurityCenterTab } from '../components/admin/SecurityCenterTab';
import { InvoicesAdminTab } from '../components/admin/InvoicesAdminTab';
import { SubscriptionsAdminTab } from '../components/admin/SubscriptionsAdminTab';
import { StoriesAdminTab } from '../components/admin/StoriesAdminTab';
import { AppAndStorageAdminTab } from '../components/admin/AppAndStorageAdminTab';
import { Store3DCustomizerModal } from '../components/stores/Store3DCustomizerModal';
import { Admin3DGovernanceCard } from '../components/admin/Admin3DGovernanceCard';
import { SoqotraAiAdminTab } from '../components/admin/SoqotraAiAdminTab';
import { resolveStoreShowroom3D } from '../lib/showroom3d';

type AdminTab =
  | 'overview'
  | 'analytics'
  | 'soqotra_ai'
  | 'app_storage'
  | 'security'
  | 'invoices'
  | 'subscriptions'
  | 'stories'
  | 'broadcast'
  | 'chat'
  | 'listings'
  | 'properties'
  | 'stores'
  | 'store_products'
  | 'users'
  | 'categories'
  | 'regions'
  | 'reports'
  | 'featured'
  | 'logs'
  | 'settings';

export const AdminDashboardPage: React.FC = () => {
  const { user, isSuperAdmin } = useAuth();
  const { refreshSettings } = usePlatformSettings();
  const { refreshRates } = useCurrency();
  const toast = useToast();
  const [searchParams] = useSearchParams();

  const initialTab = (searchParams.get('tab') as AdminTab) || 'overview';
  const [activeTab, setActiveTab] = useState<AdminTab>(initialTab);
  const [adminNavDropdownOpen, setAdminNavDropdownOpen] = useState(false);
  const [loading, setLoading] = useState(true);

  const [stats, setStats] = useState<AdminOverviewStats | null>(null);
  const [visitorAnalytics, setVisitorAnalytics] =
    useState<AdminVisitorAnalytics | null>(null);
  const [securityData, setSecurityData] =
    useState<AdminSecurityDashboardData | null>(null);
  const [listings, setListings] = useState<Listing[]>([]);
  const [stores, setStores] = useState<Store[]>([]);
  const [storeProducts, setStoreProducts] = useState<StoreProduct[]>([]);
  const [users, setUsers] = useState<Profile[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [regions, setRegions] = useState<Region[]>([]);
  const [reports, setReports] = useState<Report[]>([]);
  const [featuredRequests, setFeaturedRequests] = useState<FeaturedRequest[]>([]);
  const [logs, setLogs] = useState<AdminLog[]>([]);
  const [settings, setSettings] = useState<PlatformSetting[]>([]);
  const [emailOutbox, setEmailOutbox] = useState<NotificationOutboxRow[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);

  // Broadcast Platform Update Form
  const [broadcastTitle, setBroadcastTitle] = useState('');
  const [broadcastBody, setBroadcastBody] = useState('');
  const [broadcastAudience, setBroadcastAudience] = useState<'all' | 'stores'>('all');
  const [broadcastLink, setBroadcastLink] = useState('/');
  const [sendingBroadcast, setSendingBroadcast] = useState(false);
  const [dispatchingEmails, setDispatchingEmails] = useState(false);

  // Approve / Extend Listing Duration Modal
  const [approveTarget, setApproveTarget] = useState<{
    listing: Listing;
    mode: 'approve' | 'extend';
  } | null>(null);
  const [durationChoice, setDurationChoice] = useState<'7' | '15' | '30' | '60' | '90' | 'unlimited' | 'custom'>('30');
  const [customDays, setCustomDays] = useState('45');

  // Store rejection / suspension modal
  const [storeModTarget, setStoreModTarget] = useState<{
    store: Store;
    nextStatus: StoreStatus;
  } | null>(null);
  const [storeModReason, setStoreModReason] = useState('');

  // Store 3D Size / Shelves / Decor / Owner Avatar Customizer Modal
  const [customizing3DStore, setCustomizing3DStore] = useState<Store | null>(null);

  // Filters & search
  const [listingSearch, setListingSearch] = useState('');
  const [listingStatusFilter, setListingStatusFilter] = useState<'all' | ListingStatus>('all');
  const [userSearch, setUserSearch] = useState('');

  // Reject Modal
  const [rejectTarget, setRejectTarget] = useState<Listing | null>(null);
  const [rejectReason, setRejectReason] = useState('');
  const [actionBusyId, setActionBusyId] = useState<string | null>(null);

  // Delete Confirmation Modal
  const [deleteTarget, setDeleteTarget] = useState<Listing | null>(null);

  // Add New User Modal (Super Admin)
  const [addUserOpen, setAddUserOpen] = useState(false);
  const [newUserName, setNewUserName] = useState('');
  const [newUserEmail, setNewUserEmail] = useState('');
  const [newUserPassword, setNewUserPassword] = useState('');
  const [newUserPhone, setNewUserPhone] = useState('');
  const [newUserWhatsapp, setNewUserWhatsapp] = useState('');
  const [newUserRole, setNewUserRole] = useState<UserRole>('user');
  const [newUserAccountType, setNewUserAccountType] =
    useState<AccountType>('personal');
  const [newUserVerified, setNewUserVerified] = useState(false);
  const [creatingUser, setCreatingUser] = useState(false);

  // Add Category Form & Filter
  const [newCatNameAr, setNewCatNameAr] = useState('');
  const [newCatNameEn, setNewCatNameEn] = useState('');
  const [newCatSection, setNewCatSection] = useState<SectionType>('used');
  const [newCatParentId, setNewCatParentId] = useState('');
  const [catFilterSection, setCatFilterSection] = useState<SectionType | 'all'>('all');
  const [catFilterKind, setCatFilterKind] = useState<'all' | 'roots' | 'subs'>('all');

  // Add Region Form
  const [newRegNameAr, setNewRegNameAr] = useState('');
  const [newRegNameEn, setNewRegNameEn] = useState('');
  const [newRegLat, setNewRegLat] = useState('12.6488');
  const [newRegLng, setNewRegLng] = useState('54.0189');

  // Platform Settings State
  const [siteNameAr, setSiteNameAr] = useState(DEFAULT_IDENTITY.name_ar);
  const [siteNameEn, setSiteNameEn] = useState(DEFAULT_IDENTITY.name_en);
  const [siteTagline, setSiteTagline] = useState(DEFAULT_IDENTITY.tagline);
  const [siteLogoUrl, setSiteLogoUrl] = useState('');
  const [uploadingLogo, setUploadingLogo] = useState(false);
  const [supportPhone, setSupportPhone] = useState('');
  const [supportWhatsapp, setSupportWhatsapp] = useState('');
  const [supportEmail, setSupportEmail] = useState('');
  const [locationLabel, setLocationLabel] = useState(DEFAULT_IDENTITY.location_label);
  const [safetyTitle, setSafetyTitle] = useState(DEFAULT_IDENTITY.safety_title);
  const [safetyText, setSafetyText] = useState(DEFAULT_IDENTITY.safety_text);
  const [copyrightNote, setCopyrightNote] = useState(DEFAULT_IDENTITY.copyright_note);

  // Home Page Editable CMS Fields
  const [announcementBanner, setAnnouncementBanner] = useState('');
  const [heroBadge, setHeroBadge] = useState(DEFAULT_HOME_CONTENT.hero_badge);
  const [heroTitleMain, setHeroTitleMain] = useState(DEFAULT_HOME_CONTENT.hero_title_main);
  const [heroTitleAccent, setHeroTitleAccent] = useState(DEFAULT_HOME_CONTENT.hero_title_accent);
  const [heroSubtitle, setHeroSubtitle] = useState(DEFAULT_HOME_CONTENT.hero_subtitle);
  const [heroSearchPlaceholder, setHeroSearchPlaceholder] = useState(DEFAULT_HOME_CONTENT.hero_search_placeholder);
  const [heroCtaAdd, setHeroCtaAdd] = useState(DEFAULT_HOME_CONTENT.hero_cta_add);
  const [heroCtaBrowse, setHeroCtaBrowse] = useState(DEFAULT_HOME_CONTENT.hero_cta_browse);
  const [ctaTitle, setCtaTitle] = useState(DEFAULT_HOME_CONTENT.cta_title);
  const [ctaSubtitle, setCtaSubtitle] = useState(DEFAULT_HOME_CONTENT.cta_subtitle);
  const [aboutTitle, setAboutTitle] = useState(DEFAULT_HOME_CONTENT.about_title);
  const [aboutBody, setAboutBody] = useState(DEFAULT_HOME_CONTENT.about_body);

  // About Us Page & Platform Owner CMS Fields
  const [aboutStoryTitle, setAboutStoryTitle] = useState(DEFAULT_ABOUT_PAGE.story_title);
  const [aboutStoryBody, setAboutStoryBody] = useState(DEFAULT_ABOUT_PAGE.story_body);
  const [aboutVision, setAboutVision] = useState(DEFAULT_ABOUT_PAGE.vision);
  const [aboutMission, setAboutMission] = useState(DEFAULT_ABOUT_PAGE.mission);
  const [ownerName, setOwnerName] = useState(DEFAULT_ABOUT_PAGE.owner_name);
  const [ownerTitle, setOwnerTitle] = useState(DEFAULT_ABOUT_PAGE.owner_title);
  const [ownerPhotoUrl, setOwnerPhotoUrl] = useState(DEFAULT_ABOUT_PAGE.owner_photo_url);
  const [ownerBio, setOwnerBio] = useState(DEFAULT_ABOUT_PAGE.owner_bio);
  const [uploadingOwnerPhoto, setUploadingOwnerPhoto] = useState(false);

  const [maxImages, setMaxImages] = useState(8);
  const [featuredDefaultDays, setFeaturedDefaultDays] = useState(7);
  const [rateUsd, setRateUsd] = useState(DEFAULT_EXCHANGE_RATES.USD);
  const [rateSar, setRateSar] = useState(DEFAULT_EXCHANGE_RATES.SAR);
  const [rateAed, setRateAed] = useState(DEFAULT_EXCHANGE_RATES.AED);
  const [savingSettings, setSavingSettings] = useState(false);

  const loadAll = async () => {
    setLoading(true);
    try {
      const [
        statsData,
        analyticsData,
        secData,
        listingsData,
        storesData,
        storeProductsData,
        usersData,
        catsData,
        regsData,
        reportsData,
        featReqData,
        logsData,
        settingsData,
        outboxData,
        ordersData,
      ] = await Promise.all([
        fetchAdminOverviewStats(),
        fetchAdminVisitorAnalytics(),
        isSuperAdmin
          ? fetchAdminSecurityData().catch(() => null)
          : Promise.resolve(null),
        fetchAllListingsAdmin(),
        fetchAllStoresAdmin(),
        fetchAllStoreProductsAdmin(),
        fetchAllUsersAdmin(),
        fetchCategories(true),
        fetchRegions(true),
        fetchReportsAdmin(),
        fetchFeaturedRequestsAdmin(),
        fetchAdminLogs(),
        fetchPlatformSettings(),
        isSuperAdmin
          ? fetchNotificationOutboxAdmin().catch(() => [])
          : Promise.resolve([]),
        isSuperAdmin
          ? fetchAllOrdersAdmin().catch(() => [])
          : Promise.resolve([]),
      ]);

      setStats(statsData);
      setVisitorAnalytics(analyticsData);
      setSecurityData(secData);
      setListings(listingsData);
      setStores(storesData);
      setStoreProducts(storeProductsData);
      setUsers(usersData);
      setCategories(catsData);
      setRegions(regsData);
      setReports(reportsData);
      setFeaturedRequests(featReqData);
      setLogs(logsData);
      setSettings(settingsData);
      setEmailOutbox(outboxData);
      setOrders(ordersData);

      const identity = settingsData.find((s) => s.key === 'site_identity')?.value;
      if (identity) {
        setSiteNameAr(String(identity.name_ar || DEFAULT_IDENTITY.name_ar));
        setSiteNameEn(String(identity.name_en || DEFAULT_IDENTITY.name_en));
        setSiteTagline(String(identity.tagline || DEFAULT_IDENTITY.tagline));
        setSiteLogoUrl(String(identity.logo_url || ''));
        setSupportPhone(String(identity.support_phone || ''));
        setSupportWhatsapp(String(identity.support_whatsapp || ''));
        setSupportEmail(String(identity.support_email || ''));
        setLocationLabel(String(identity.location_label || DEFAULT_IDENTITY.location_label));
        setSafetyTitle(String(identity.safety_title || DEFAULT_IDENTITY.safety_title));
        setSafetyText(String(identity.safety_text || DEFAULT_IDENTITY.safety_text));
        setCopyrightNote(String(identity.copyright_note || DEFAULT_IDENTITY.copyright_note));
      }
      const homeCms = settingsData.find((s) => s.key === 'home_content')?.value;
      if (homeCms) {
        setAnnouncementBanner(String(homeCms.announcement_banner || ''));
        setHeroBadge(String(homeCms.hero_badge || DEFAULT_HOME_CONTENT.hero_badge));
        setHeroTitleMain(String(homeCms.hero_title_main || DEFAULT_HOME_CONTENT.hero_title_main));
        setHeroTitleAccent(String(homeCms.hero_title_accent || DEFAULT_HOME_CONTENT.hero_title_accent));
        setHeroSubtitle(String(homeCms.hero_subtitle || DEFAULT_HOME_CONTENT.hero_subtitle));
        setHeroSearchPlaceholder(String(homeCms.hero_search_placeholder || DEFAULT_HOME_CONTENT.hero_search_placeholder));
        setHeroCtaAdd(String(homeCms.hero_cta_add || DEFAULT_HOME_CONTENT.hero_cta_add));
        setHeroCtaBrowse(String(homeCms.hero_cta_browse || DEFAULT_HOME_CONTENT.hero_cta_browse));
        setCtaTitle(String(homeCms.cta_title || DEFAULT_HOME_CONTENT.cta_title));
        setCtaSubtitle(String(homeCms.cta_subtitle || DEFAULT_HOME_CONTENT.cta_subtitle));
        setAboutTitle(String(homeCms.about_title || DEFAULT_HOME_CONTENT.about_title));
        setAboutBody(String(homeCms.about_body || DEFAULT_HOME_CONTENT.about_body));
      }
      const modPolicy = settingsData.find((s) => s.key === 'moderation_policy')?.value;
      if (modPolicy) {
        setMaxImages(Number(modPolicy.max_images_per_listing || 8));
        setFeaturedDefaultDays(Number(modPolicy.featured_default_days || 7));
      }
      const exRates = settingsData.find((s) => s.key === 'exchange_rates')?.value;
      if (exRates) {
        setRateUsd(Number(exRates.USD || DEFAULT_EXCHANGE_RATES.USD));
        setRateSar(Number(exRates.SAR || DEFAULT_EXCHANGE_RATES.SAR));
        setRateAed(Number(exRates.AED || DEFAULT_EXCHANGE_RATES.AED));
      }
      const aboutData = settingsData.find((s) => s.key === 'about_page')?.value;
      if (aboutData) {
        setAboutStoryTitle(String(aboutData.story_title || DEFAULT_ABOUT_PAGE.story_title));
        setAboutStoryBody(String(aboutData.story_body || DEFAULT_ABOUT_PAGE.story_body));
        setAboutVision(String(aboutData.vision || DEFAULT_ABOUT_PAGE.vision));
        setAboutMission(String(aboutData.mission || DEFAULT_ABOUT_PAGE.mission));
        setOwnerName(String(aboutData.owner_name || DEFAULT_ABOUT_PAGE.owner_name));
        setOwnerTitle(String(aboutData.owner_title || DEFAULT_ABOUT_PAGE.owner_title));
        setOwnerPhotoUrl(String(aboutData.owner_photo_url || ''));
        setOwnerBio(String(aboutData.owner_bio || DEFAULT_ABOUT_PAGE.owner_bio));
      }
    } catch (err) {
      toast.error(
        'تعذر تحميل بيانات لوحة الإدارة',
        err instanceof Error ? err.message : undefined
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAll();
  }, []);

  const filteredListings = useMemo(() => {
    const base =
      activeTab === 'properties'
        ? listings.filter((l) => isPropertySection(l.section_type))
        : listings;

    return base.filter((l) => {
      if (listingStatusFilter !== 'all' && l.status !== listingStatusFilter) {
        return false;
      }
      if (listingSearch.trim()) {
        const q = listingSearch.trim().toLowerCase();
        return (
          l.title.toLowerCase().includes(q) ||
          (l.seller?.full_name || '').toLowerCase().includes(q) ||
          (l.region?.name_ar || '').toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [listings, activeTab, listingStatusFilter, listingSearch]);

  const filteredUsers = useMemo(() => {
    if (!userSearch.trim()) return users;
    const q = userSearch.trim().toLowerCase();
    return users.filter(
      (u) =>
        (u.full_name || '').toLowerCase().includes(q) ||
        (u.email || '').toLowerCase().includes(q) ||
        (u.phone || '').toLowerCase().includes(q)
    );
  }, [users, userSearch]);

  const sectionChartData = useMemo(
    () =>
      (stats?.sectionCounts ?? []).map((item) => ({
        name: SECTIONS_META[item.section].titleAr,
        count: item.count,
      })),
    [stats]
  );

  // Actions
  const openApproveDurationModal = (
    listing: Listing,
    mode: 'approve' | 'extend'
  ) => {
    setApproveTarget({ listing, mode });
    setDurationChoice('30');
    setCustomDays('45');
  };

  const handleConfirmApproveWithDuration = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!approveTarget || !user?.id) return;

    let days: number | null = 30;
    if (durationChoice === 'unlimited') {
      days = null;
    } else if (durationChoice === 'custom') {
      const parsed = Math.max(1, Math.min(3650, Number(customDays) || 30));
      days = parsed;
    } else {
      days = Number(durationChoice);
    }

    setActionBusyId(approveTarget.listing.id);
    try {
      if (approveTarget.mode === 'extend') {
        await extendListingDurationAdmin(approveTarget.listing.id, user.id, days);
        toast.success(
          days
            ? `تم تمديد مدة ظهور الإعلان لمدة ${days} يوماً`
            : 'تم فتح مدة ظهور الإعلان بدون تاريخ انتهاء'
        );
      } else {
        await approveListingAdmin(approveTarget.listing.id, user.id, days);
        toast.success(
          days
            ? `تم قبول الإعلان ونشره للزوار لمدة ${days} يوماً`
            : 'تم قبول الإعلان ونشره للزوار بدون تاريخ انتهاء'
        );
      }
      setApproveTarget(null);
      await loadAll();
    } catch (err) {
      toast.error(
        'تعذر اعتماد الإعلان',
        err instanceof Error ? err.message : undefined
      );
    } finally {
      setActionBusyId(null);
    }
  };

  const handleRejectListing = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!rejectTarget || !user?.id) return;
    if (rejectReason.trim().length < 3) {
      toast.error('يرجى كتابة سبب الرفض بوضوح');
      return;
    }
    setActionBusyId(rejectTarget.id);
    try {
      await rejectListingAdmin(rejectTarget.id, user.id, rejectReason.trim());
      toast.success('تم رفض الإعلان وإبلاغ المعلن بالسبب');
      setRejectTarget(null);
      setRejectReason('');
      await loadAll();
    } catch (err) {
      toast.error('تعذر رفض الإعلان', err instanceof Error ? err.message : undefined);
    } finally {
      setActionBusyId(null);
    }
  };

  const handleToggleFeatured = async (item: Listing) => {
    if (!user?.id) return;
    setActionBusyId(item.id);
    try {
      await toggleFeaturedListingAdmin(
        item.id,
        user.id,
        !item.is_featured,
        featuredDefaultDays
      );
      toast.success(
        item.is_featured ? 'تم إلغاء تمييز الإعلان' : 'تم تمييز الإعلان بنجاح'
      );
      await loadAll();
    } catch (err) {
      toast.error('تعذر تحديث حالة التمييز', err instanceof Error ? err.message : undefined);
    } finally {
      setActionBusyId(null);
    }
  };

  const handleDeleteListing = async () => {
    if (!deleteTarget || !user?.id) return;
    setActionBusyId(deleteTarget.id);
    try {
      await deleteListingAdmin(deleteTarget.id, user.id);
      toast.success('تم حذف الإعلان وتسجيل العملية');
      setDeleteTarget(null);
      await loadAll();
    } catch (err) {
      toast.error('تعذر حذف الإعلان', err instanceof Error ? err.message : undefined);
    } finally {
      setActionBusyId(null);
    }
  };

  const handleUpdateUser = async (
    target: Profile,
    patch: Partial<Pick<Profile, 'role' | 'is_banned' | 'is_verified'>>
  ) => {
    if (!user?.id) return;
    try {
      await updateUserAdmin(target.id, user.id, patch);
      toast.success('تم تحديث صلاحيات المستخدم');
      await loadAll();
    } catch (err) {
      toast.error('تعذر تحديث المستخدم', err instanceof Error ? err.message : undefined);
    }
  };

  const handleCreateUser = async (e: React.FormEvent) => {
    e.preventDefault();
    if (newUserName.trim().length < 2) {
      toast.error('يرجى إدخال الاسم الكامل للمستخدم');
      return;
    }
    if (newUserPassword.length < 6) {
      toast.error('كلمة المرور يجب أن تكون 6 أحرف على الأقل');
      return;
    }
    setCreatingUser(true);
    try {
      await createUserAdmin({
        email: newUserEmail,
        password: newUserPassword,
        fullName: newUserName,
        phone: newUserPhone,
        whatsapp: newUserWhatsapp,
        role: newUserRole,
        accountType: newUserAccountType,
        isVerified: newUserVerified,
      });
      toast.success(
        'تم إنشاء المستخدم وتفعيل حسابه بنجاح',
        `يمكن للمستخدم تسجيل الدخول فوراً بالبريد ${newUserEmail.trim()}`
      );
      setAddUserOpen(false);
      setNewUserName('');
      setNewUserEmail('');
      setNewUserPassword('');
      setNewUserPhone('');
      setNewUserWhatsapp('');
      setNewUserRole('user');
      setNewUserAccountType('personal');
      setNewUserVerified(false);
      await loadAll();
    } catch (err) {
      toast.error(
        'تعذر إضافة المستخدم',
        err instanceof Error ? err.message : undefined
      );
    } finally {
      setCreatingUser(false);
    }
  };

  const handleCreateCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user?.id || !newCatNameAr.trim()) return;
    const slug = `${newCatSection}-${Date.now().toString(36)}`;
    try {
      await createCategoryAdmin(user.id, {
        parent_id: newCatParentId || null,
        section_type: newCatSection,
        name_ar: newCatNameAr.trim(),
        name_en: newCatNameEn.trim() || newCatNameAr.trim(),
        slug,
        icon: 'Tag',
        description: null,
        sort_order: categories.length + 1,
        is_active: true,
      });
      toast.success('تمت إضافة التصنيف بنجاح');
      setNewCatNameAr('');
      setNewCatNameEn('');
      await loadAll();
    } catch (err) {
      toast.error('تعذر إضافة التصنيف', err instanceof Error ? err.message : undefined);
    }
  };

  const handleCreateRegion = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user?.id || !newRegNameAr.trim()) return;
    const slug = `region-${Date.now().toString(36)}`;
    try {
      await createRegionAdmin(user.id, {
        name_ar: newRegNameAr.trim(),
        name_en: newRegNameEn.trim() || newRegNameAr.trim(),
        slug,
        latitude: Number(newRegLat) || 12.5,
        longitude: Number(newRegLng) || 53.9,
        sort_order: regions.length + 1,
        is_active: true,
      });
      toast.success('تمت إضافة المنطقة بنجاح');
      setNewRegNameAr('');
      setNewRegNameEn('');
      await loadAll();
    } catch (err) {
      toast.error('تعذر إضافة المنطقة', err instanceof Error ? err.message : undefined);
    }
  };

  const handleUpdateReport = async (reportId: string, status: ReportStatus) => {
    if (!user?.id) return;
    try {
      await updateReportStatusAdmin(reportId, user.id, status, '');
      toast.success('تم تحديث حالة البلاغ');
      await loadAll();
    } catch (err) {
      toast.error('تعذر تحديث البلاغ', err instanceof Error ? err.message : undefined);
    }
  };

  const handleReviewFeaturedReq = async (
    req: FeaturedRequest,
    status: 'approved' | 'rejected'
  ) => {
    if (!user?.id) return;
    try {
      await reviewFeaturedRequestAdmin({
        requestId: req.id,
        listingId: req.listing_id,
        adminId: user.id,
        status,
        durationDays: req.duration_days,
      });
      toast.success(
        status === 'approved'
          ? 'تمت الموافقة وتفعيل تمييز الإعلان'
          : 'تم رفض طلب التمييز'
      );
      await loadAll();
    } catch (err) {
      toast.error('تعذر تنفيذ العملية', err instanceof Error ? err.message : undefined);
    }
  };

  const handleUploadPlatformLogo = async (file: File | undefined) => {
    if (!file || !user?.id) return;
    if (!file.type.startsWith('image/') && !/\.(png|jpe?g|webp|gif|svg)$/i.test(file.name)) {
      toast.error('يرجى اختيار ملف صورة صالح (PNG / JPG / WebP)');
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      toast.error('حجم الصورة كبير جداً (الحد الأقصى 10 ميجابايت)');
      return;
    }
    setUploadingLogo(true);
    try {
      const { file: optimizedFile, dataUrl } = await compressLogoImage(file, 320);
      try {
        const { publicUrl } = await uploadStoreMediaFile(
          user.id,
          'platform-logo',
          optimizedFile
        );
        setSiteLogoUrl(publicUrl);
        toast.success(
          'تم رفع الشعار بنجاح!',
          'اضغط زر «حفظ وتطبيق جميع بيانات المنصة فوراً» في الأسفل لتفعيله.'
        );
      } catch {
        // Reliable fallback if Storage is slow/unreachable: save compressed lightweight PNG DataURL
        setSiteLogoUrl(dataUrl);
        toast.success(
          'تم تجهيز الشعار بنجاح!',
          'اضغط زر «حفظ وتطبيق جميع بيانات المنصة فوراً» في الأسفل لتفعيله.'
        );
      }
    } catch (err) {
      toast.error(
        'تعذر قراءة أو معالجة الشعار',
        err instanceof Error ? err.message : undefined
      );
    } finally {
      setUploadingLogo(false);
    }
  };

  const handleUploadOwnerPhoto = async (file: File | undefined) => {
    if (!file || !user?.id) return;
    if (!file.type.startsWith('image/') && !/\.(png|jpe?g|webp|gif)$/i.test(file.name)) {
      toast.error('يرجى اختيار صورة شخصية صالحة (PNG / JPG / WebP)');
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      toast.error('حجم الصورة كبير جداً (الحد الأقصى 10 ميجابايت)');
      return;
    }
    setUploadingOwnerPhoto(true);
    try {
      const { file: optimizedFile, dataUrl } = await compressLogoImage(file, 512);
      try {
        const { publicUrl } = await uploadStoreMediaFile(
          user.id,
          'owner-photo',
          optimizedFile
        );
        setOwnerPhotoUrl(publicUrl);
      } catch {
        setOwnerPhotoUrl(dataUrl);
      }
      toast.success(
        'تم تجهيز صورة مالك المنصة بنجاح!',
        'اضغط زر «حفظ وتطبيق جميع بيانات المنصة فوراً» في الأسفل لتظهر في صفحة من نحن.'
      );
    } catch (err) {
      toast.error(
        'تعذر قراءة أو معالجة صورة مالك المنصة',
        err instanceof Error ? err.message : undefined
      );
    } finally {
      setUploadingOwnerPhoto(false);
    }
  };

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user?.id) return;
    setSavingSettings(true);
    try {
      await Promise.all([
        updatePlatformSettingAdmin(
          'site_identity',
          {
            name_ar: siteNameAr.trim() || DEFAULT_IDENTITY.name_ar,
            name_en: siteNameEn.trim() || DEFAULT_IDENTITY.name_en,
            tagline: siteTagline.trim(),
            logo_url: siteLogoUrl.trim(),
            support_phone: supportPhone.trim(),
            support_whatsapp: supportWhatsapp.trim(),
            support_email: supportEmail.trim(),
            location_label: locationLabel.trim(),
            safety_title: safetyTitle.trim(),
            safety_text: safetyText.trim(),
            copyright_note: copyrightNote.trim(),
          },
          user.id
        ),
        updatePlatformSettingAdmin(
          'home_content',
          {
            announcement_banner: announcementBanner.trim(),
            hero_badge: heroBadge.trim(),
            hero_title_main: heroTitleMain.trim(),
            hero_title_accent: heroTitleAccent.trim(),
            hero_subtitle: heroSubtitle.trim(),
            hero_search_placeholder: heroSearchPlaceholder.trim(),
            hero_cta_add: heroCtaAdd.trim(),
            hero_cta_browse: heroCtaBrowse.trim(),
            cta_title: ctaTitle.trim(),
            cta_subtitle: ctaSubtitle.trim(),
            about_title: aboutTitle.trim(),
            about_body: aboutBody.trim(),
          },
          user.id
        ),
        updatePlatformSettingAdmin(
          'moderation_policy',
          {
            require_approval: true,
            max_images_per_listing: Number(maxImages),
            featured_default_days: Number(featuredDefaultDays),
          },
          user.id
        ),
        updatePlatformSettingAdmin(
          'about_page',
          {
            story_title: aboutStoryTitle.trim() || DEFAULT_ABOUT_PAGE.story_title,
            story_body: aboutStoryBody.trim() || DEFAULT_ABOUT_PAGE.story_body,
            vision: aboutVision.trim() || DEFAULT_ABOUT_PAGE.vision,
            mission: aboutMission.trim() || DEFAULT_ABOUT_PAGE.mission,
            owner_name: ownerName.trim() || DEFAULT_ABOUT_PAGE.owner_name,
            owner_title: ownerTitle.trim() || DEFAULT_ABOUT_PAGE.owner_title,
            owner_photo_url: ownerPhotoUrl.trim(),
            owner_bio: ownerBio.trim() || DEFAULT_ABOUT_PAGE.owner_bio,
          },
          user.id
        ),
        updatePlatformSettingAdmin(
          'exchange_rates',
          {
            YER: 1,
            USD: Math.max(1, Number(rateUsd) || DEFAULT_EXCHANGE_RATES.USD),
            SAR: Math.max(1, Number(rateSar) || DEFAULT_EXCHANGE_RATES.SAR),
            AED: Math.max(1, Number(rateAed) || DEFAULT_EXCHANGE_RATES.AED),
          },
          user.id
        ),
      ]);
      await Promise.all([refreshSettings(), refreshRates()]);
      toast.success('تم حفظ جميع بيانات وإعدادات المنصة وتطبيقها فوراً');
      await loadAll();
    } catch (err) {
      toast.error('تعذر حفظ الإعدادات', err instanceof Error ? err.message : undefined);
    } finally {
      setSavingSettings(false);
    }
  };

  const handleConfirmStoreModeration = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!storeModTarget || !user?.id) return;
    setActionBusyId(storeModTarget.store.id);
    try {
      await updateStoreStatusAdmin({
        storeId: storeModTarget.store.id,
        adminId: user.id,
        status: storeModTarget.nextStatus,
        rejectionReason: storeModReason.trim(),
      });
      toast.success('تم تحديث حالة المتجر بنجاح');
      setStoreModTarget(null);
      setStoreModReason('');
      await loadAll();
    } catch (err) {
      toast.error('تعذر تحديث حالة المتجر', err instanceof Error ? err.message : undefined);
    } finally {
      setActionBusyId(null);
    }
  };

  const pendingStoresCount = stores.filter((s) => s.status === 'pending').length;
  const pendingProductsCount = storeProducts.filter((p) => p.status === 'pending').length;
  const pendingInvoicesCount = orders.filter(
    (o) =>
      o.status === 'confirmed_sold' &&
      (o.invoice_status === 'pending_admin_approval' || o.invoice_status === 'none')
  ).length;

  const navItems: {
    id: AdminTab;
    label: string;
    icon: React.FC<{ className?: string }>;
    badge?: number;
  }[] = [
    { id: 'overview', label: 'الإحصائيات والرسوم', icon: BarChart3 },
    {
      id: 'analytics',
      label: 'الزوار والأكثر جذباً',
      icon: TrendingUp,
      badge: visitorAnalytics?.uniqueVisitorsToday,
    },
    {
      id: 'app_storage',
      label: 'التطبيق ومساحة القاعدة',
      icon: Smartphone,
    },
    ...(isSuperAdmin
      ? [
          {
            id: 'security' as const,
            label: 'الأمن السيبراني والاختراق',
            icon: ShieldAlert,
            badge: securityData?.unreviewedCount,
          },
          {
            id: 'invoices' as const,
            label: 'الفواتير وقالب الفاتورة',
            icon: FileCheck2,
            badge: pendingInvoicesCount,
          },
          {
            id: 'subscriptions' as const,
            label: 'باقات واشتراكات المتاجر',
            icon: Crown,
          },
          {
            id: 'broadcast' as const,
            label: 'إشعارات وتحديثات المنصة',
            icon: Bell,
          },
          {
            id: 'soqotra_ai' as const,
            label: 'إدارة SOQOTRA AI',
            icon: Bot,
          },
        ]
      : []),
    {
      id: 'chat',
      label: 'محادثات الزبائن',
      icon: MessageCircle,
    },
    {
      id: 'listings',
      label: 'مراجعة الإعلانات',
      icon: LayoutList,
      badge: stats?.pendingListings,
    },
    { id: 'properties', label: 'العقارات والأراضي', icon: Building2 },
    {
      id: 'stores',
      label: 'المتاجر والمكاتب',
      icon: StoreIcon,
      badge: pendingStoresCount,
    },
    {
      id: 'stories',
      label: 'ستوريات المتاجر',
      icon: Sparkles,
    },
    {
      id: 'store_products',
      label: 'منتجات المتاجر',
      icon: Package,
      badge: pendingProductsCount,
    },
    {
      id: 'reports',
      label: 'إدارة البلاغات',
      icon: Flag,
      badge: stats?.openReports,
    },
    ...(isSuperAdmin
      ? [
          {
            id: 'users' as const,
            label: 'المستخدمون والصلاحيات',
            icon: Users,
            badge: users.length,
          },
          { id: 'categories' as const, label: 'الأقسام والتصنيفات', icon: FolderTree },
          { id: 'regions' as const, label: 'مناطق سقطرى', icon: MapPin },
          {
            id: 'featured' as const,
            label: 'الإعلانات المميزة',
            icon: Sparkles,
            badge: stats?.pendingFeaturedRequests,
          },
          { id: 'settings' as const, label: 'إعدادات المنصة', icon: Settings },
        ]
      : []),
    { id: 'logs', label: 'سجل عمليات الإدارة', icon: History },
  ];

  const mainCategories = categories.filter((c) => c.parent_id === null);

  return (
    <PageTransition className="container-market py-8">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="socotra-pill-green flex h-12 w-12 items-center justify-center rounded-2xl text-white">
            <ShieldCheck className="h-6 w-6 text-[#FFE066]" />
          </div>
          <div>
            <h1 className="text-2xl font-black text-[#0D5229] sm:text-3xl">
              لوحة إدارة سوق سقطرى
            </h1>
            <p className="text-xs font-medium text-[#5E7068]">
              تحكم كامل ومحمّي بصلاحيات قاعدة البيانات (RLS) وجميع العمليات مسجّلة
              في سجل الإدارة.
            </p>
          </div>
        </div>
        <Button variant="outline" size="sm" onClick={loadAll}>
          تحديث البيانات
        </Button>
      </div>

      <div className="flex flex-col gap-6 lg:flex-row">
        {/* Sidebar (Desktop Vertical List + Mobile/Tablet Professional Dropdown) */}
        <aside className="w-full shrink-0 lg:w-64">
          {/* Mobile & Tablet Clean Dropdown Menu (< lg) */}
          <div className="relative lg:hidden">
            {(() => {
              const currentNav =
                navItems.find((item) => item.id === activeTab) || navItems[0];
              const CurrentIcon = currentNav.icon;
              return (
                <>
                  <button
                    type="button"
                    onClick={() => setAdminNavDropdownOpen((prev) => !prev)}
                    aria-expanded={adminNavDropdownOpen}
                    className="surface-card flex w-full items-center justify-between gap-3 rounded-2xl border border-[#CBE6D2] bg-white px-4 py-3 text-right shadow-sm transition hover:border-[#1E8E3E]"
                  >
                    <span className="flex min-w-0 items-center gap-2.5">
                      <span className="socotra-pill-green flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-white">
                        <CurrentIcon className="h-4.5 w-4.5 text-[#FFE066]" />
                      </span>
                      <span className="min-w-0">
                        <span className="block text-[10.5px] font-bold text-[#5E7068]">
                          أقسام لوحة الإدارة ({navItems.length})
                        </span>
                        <span className="flex items-center gap-2 truncate text-sm font-black text-[#0D5229]">
                          <span className="truncate">{currentNav.label}</span>
                          {typeof currentNav.badge === 'number' && currentNav.badge > 0 && (
                            <span className="rounded-full bg-[#FDF5E6] px-2 py-0.5 font-latin text-[11px] font-extrabold text-[#9A6708]">
                              {currentNav.badge}
                            </span>
                          )}
                        </span>
                      </span>
                    </span>
                    <ChevronDown
                      className={cn(
                        'h-5 w-5 shrink-0 text-[#0D5229] transition-transform duration-200',
                        adminNavDropdownOpen && 'rotate-180'
                      )}
                    />
                  </button>

                  {adminNavDropdownOpen && (
                    <div className="mt-2 rounded-2xl border border-[#CBE6D2] bg-white p-2.5 shadow-[0_18px_40px_rgba(10,45,25,0.14)]">
                      <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
                        {navItems.map((item) => {
                          const Icon = item.icon;
                          const active = activeTab === item.id;
                          return (
                            <button
                              key={item.id}
                              type="button"
                              onClick={() => {
                                setActiveTab(item.id);
                                setAdminNavDropdownOpen(false);
                              }}
                              className={cn(
                                'flex items-center justify-between gap-2 rounded-xl border px-3 py-2.5 text-right text-xs font-extrabold transition-all',
                                active
                                  ? 'socotra-pill-green border-transparent text-white shadow-xs'
                                  : 'border-[#E6F0E9] bg-[#F8FCF9] text-[#162720] hover:border-[#6BC644] hover:bg-[#EEFAEF] hover:text-[#0D5B2B]'
                              )}
                            >
                              <span className="inline-flex min-w-0 items-center gap-2">
                                <Icon
                                  className={cn(
                                    'h-4 w-4 shrink-0',
                                    active ? 'text-[#FFE066]' : 'text-[#16813B]'
                                  )}
                                />
                                <span className="truncate">{item.label}</span>
                              </span>
                              {typeof item.badge === 'number' && item.badge > 0 && (
                                <span
                                  className={cn(
                                    'shrink-0 rounded-full px-2 py-0.5 font-latin text-[11px] font-extrabold',
                                    active
                                      ? 'bg-white/20 text-white'
                                      : 'bg-[#FDF5E6] text-[#9A6708]'
                                  )}
                                >
                                  {item.badge}
                                </span>
                              )}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </>
              );
            })()}
          </div>

          {/* Desktop Vertical Sidebar (lg+) */}
          <div className="surface-card hidden p-2.5 lg:sticky lg:top-24 lg:block">
            <nav className="flex flex-col gap-1">
              {navItems.map((item) => {
                const Icon = item.icon;
                const active = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setActiveTab(item.id)}
                    className={cn(
                      'flex shrink-0 items-center justify-between gap-2 rounded-2xl px-3.5 py-2.5 text-xs font-extrabold transition-all sm:text-sm',
                      active
                        ? 'socotra-pill-green text-white'
                        : 'text-[#162720] hover:bg-[#EEFAEF] hover:text-[#0D5B2B]'
                    )}
                  >
                    <span className="inline-flex items-center gap-2">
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
                            : 'bg-[#FDF5E6] text-[#9A6708]'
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

        {/* Main Content */}
        <div className="min-w-0 flex-1 space-y-6">
          {loading ? (
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
                {[1, 2, 3, 4].map((n) => (
                  <SkeletonBox key={n} className="h-24" />
                ))}
              </div>
              <SkeletonBox className="h-80 w-full" />
            </div>
          ) : (
            <>
              {/* OVERVIEW & CHARTS */}
              {activeTab === 'overview' && stats && (
                <div className="space-y-6">
                  <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
                    <AdminKpi
                      label="إجمالي الإعلانات"
                      value={stats.totalListings}
                      icon={<LayoutList className="h-5 w-5 text-[#123D32]" />}
                    />
                    <AdminKpi
                      label="بانتظار المراجعة"
                      value={stats.pendingListings}
                      highlight={stats.pendingListings > 0}
                      icon={<Clock className="h-5 w-5 text-amber-600" />}
                      onClick={() => {
                        setListingStatusFilter('pending');
                        setActiveTab('listings');
                      }}
                    />
                    <AdminKpi
                      label="المستخدمون"
                      value={stats.totalUsers}
                      icon={<Users className="h-5 w-5 text-[#208568]" />}
                      onClick={() => setActiveTab('users')}
                    />
                    <AdminKpi
                      label="البلاغات المفتوحة"
                      value={stats.openReports}
                      highlight={stats.openReports > 0}
                      icon={<Flag className="h-5 w-5 text-red-600" />}
                      onClick={() => setActiveTab('reports')}
                    />
                    <AdminKpi
                      label="الإعلانات المعتمدة"
                      value={stats.approvedListings}
                      icon={<CheckCircle2 className="h-5 w-5 text-emerald-600" />}
                    />
                    <AdminKpi
                      label="الإعلانات المميزة"
                      value={stats.featuredListings}
                      icon={<Sparkles className="h-5 w-5 text-[#E9A83A]" />}
                    />
                    <AdminKpi
                      label="طلبات التمييز"
                      value={stats.pendingFeaturedRequests}
                      icon={<Sparkles className="h-5 w-5 text-amber-600" />}
                      onClick={() => setActiveTab('featured')}
                    />
                    <AdminKpi
                      label="إجمالي المشاهدات"
                      value={stats.totalViews}
                      icon={<Eye className="h-5 w-5 text-[#208568]" />}
                    />
                  </div>

                  {/* Quick Visitor Summary Banner */}
                  {visitorAnalytics && (
                    <div className="surface-card flex flex-wrap items-center justify-between gap-4 bg-gradient-to-l from-[#123D32] to-[#1D5A49] p-5 text-white">
                      <div className="flex flex-wrap items-center gap-6">
                        <div>
                          <p className="text-xs text-white/75">زوار المنصة اليوم</p>
                          <p className="font-latin text-2xl font-black text-[#E9A83A]">
                            {visitorAnalytics.uniqueVisitorsToday}
                          </p>
                        </div>
                        <div>
                          <p className="text-xs text-white/75">آخر 7 أيام</p>
                          <p className="font-latin text-2xl font-black">
                            {visitorAnalytics.uniqueVisitors7d}
                          </p>
                        </div>
                        <div>
                          <p className="text-xs text-white/75">إجمالي الزوار الفريدين</p>
                          <p className="font-latin text-2xl font-black">
                            {visitorAnalytics.uniqueVisitorsTotal}
                          </p>
                        </div>
                        <div>
                          <p className="text-xs text-white/75">إجمالي الزيارات</p>
                          <p className="font-latin text-2xl font-black">
                            {visitorAnalytics.totalPageVisits}
                          </p>
                        </div>
                      </div>
                      <Button
                        variant="accent"
                        size="sm"
                        onClick={() => setActiveTab('analytics')}
                        icon={<TrendingUp className="h-4 w-4" />}
                      >
                        تقرير الزوار وما يجذبهم
                      </Button>
                    </div>
                  )}

                  <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
                    <div className="surface-card p-6">
                      <h2 className="mb-4 text-base font-extrabold text-[#123D32]">
                        توزيع الإعلانات حسب الأقسام
                      </h2>
                      <div className="h-64 w-full" dir="ltr">
                        <ResponsiveContainer width="100%" height="100%">
                          <BarChart data={sectionChartData}>
                            <CartesianGrid strokeDasharray="3 3" stroke="#E8EEEA" />
                            <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                            <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                            <Tooltip />
                            <Bar
                              dataKey="count"
                              name="عدد الإعلانات"
                              fill="#208568"
                              radius={[8, 8, 0, 0]}
                            />
                          </BarChart>
                        </ResponsiveContainer>
                      </div>
                    </div>

                    <div className="surface-card p-6">
                      <h2 className="mb-4 text-base font-extrabold text-[#123D32]">
                        الإعلانات المضافة خلال آخر 14 يوماً
                      </h2>
                      <div className="h-64 w-full" dir="ltr">
                        <ResponsiveContainer width="100%" height="100%">
                          <AreaChart data={stats.dailyListings}>
                            <defs>
                              <linearGradient id="adminArea" x1="0" y1="0" x2="0" y2="1">
                                <stop offset="5%" stopColor="#E9A83A" stopOpacity={0.45} />
                                <stop offset="95%" stopColor="#E9A83A" stopOpacity={0} />
                              </linearGradient>
                            </defs>
                            <CartesianGrid strokeDasharray="3 3" stroke="#E8EEEA" />
                            <XAxis dataKey="date" tick={{ fontSize: 11 }} />
                            <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                            <Tooltip />
                            <Area
                              type="monotone"
                              dataKey="count"
                              name="إعلانات جديدة"
                              stroke="#123D32"
                              strokeWidth={2.5}
                              fill="url(#adminArea)"
                            />
                          </AreaChart>
                        </ResponsiveContainer>
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* VISITOR ANALYTICS & WHAT ATTRACTS VISITORS */}
              {activeTab === 'analytics' && visitorAnalytics && (
                <div className="space-y-6">
                  {/* Visitor Count KPIs */}
                  <div className="grid grid-cols-2 gap-4 sm:grid-cols-5">
                    <AdminKpi
                      label="زوار اليوم"
                      value={visitorAnalytics.uniqueVisitorsToday}
                      highlight={visitorAnalytics.uniqueVisitorsToday > 0}
                      icon={<Activity className="h-5 w-5 text-[#208568]" />}
                    />
                    <AdminKpi
                      label="زوار آخر 7 أيام"
                      value={visitorAnalytics.uniqueVisitors7d}
                      icon={<Users className="h-5 w-5 text-[#123D32]" />}
                    />
                    <AdminKpi
                      label="زوار آخر 30 يوماً"
                      value={visitorAnalytics.uniqueVisitors30d}
                      icon={<TrendingUp className="h-5 w-5 text-[#208568]" />}
                    />
                    <AdminKpi
                      label="إجمالي الزوار الفريدين"
                      value={visitorAnalytics.uniqueVisitorsTotal}
                      icon={<Users className="h-5 w-5 text-[#E9A83A]" />}
                    />
                    <AdminKpi
                      label="إجمالي تصفح الصفحات"
                      value={visitorAnalytics.totalPageVisits}
                      icon={<Eye className="h-5 w-5 text-[#123D32]" />}
                    />
                  </div>

                  {/* Engagement Actions KPIs */}
                  <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
                    <AdminKpi
                      label="نقرات واتساب"
                      value={visitorAnalytics.engagementSummary.whatsappClicks}
                      icon={<MessageCircle className="h-5 w-5 text-emerald-600" />}
                    />
                    <AdminKpi
                      label="نقرات الاتصال الهاتفي"
                      value={visitorAnalytics.engagementSummary.phoneClicks}
                      icon={<Phone className="h-5 w-5 text-[#123D32]" />}
                    />
                    <AdminKpi
                      label="إضافات للمفضلة"
                      value={visitorAnalytics.engagementSummary.favoriteAdds}
                      icon={<Heart className="h-5 w-5 text-red-500" />}
                    />
                    <AdminKpi
                      label="عمليات البحث"
                      value={visitorAnalytics.engagementSummary.searches}
                      icon={<Search className="h-5 w-5 text-[#E9A83A]" />}
                    />
                  </div>

                  {/* Daily Visitors & Most Attractive Sections Charts */}
                  <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
                    <div className="surface-card p-6">
                      <h2 className="mb-1 text-base font-extrabold text-[#123D32]">
                        حركة زوار المنصة يومياً (آخر 14 يوماً)
                      </h2>
                      <p className="mb-4 text-xs text-[#616E6A]">
                        مقارنة عدد الزوار الفريدين مقابل إجمالي الزيارات
                      </p>
                      <div className="h-64 w-full" dir="ltr">
                        <ResponsiveContainer width="100%" height="100%">
                          <AreaChart data={visitorAnalytics.dailyVisitors}>
                            <defs>
                              <linearGradient id="visGrad" x1="0" y1="0" x2="0" y2="1">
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
                              dataKey="visits"
                              name="إجمالي الزيارات"
                              stroke="#E9A83A"
                              strokeWidth={2}
                              fill="transparent"
                            />
                            <Area
                              type="monotone"
                              dataKey="visitors"
                              name="زوار فريدون"
                              stroke="#123D32"
                              strokeWidth={2.5}
                              fill="url(#visGrad)"
                            />
                          </AreaChart>
                        </ResponsiveContainer>
                      </div>
                    </div>

                    <div className="surface-card p-6">
                      <h2 className="mb-1 text-base font-extrabold text-[#123D32]">
                        الأقسام الأكثر جذباً للزوار
                      </h2>
                      <p className="mb-4 text-xs text-[#616E6A]">
                        بناءً على عدد الزيارات ومشاهدات الإعلانات في كل قسم
                      </p>
                      {visitorAnalytics.topSections.length === 0 ? (
                        <p className="py-12 text-center text-sm text-[#616E6A]">
                          سيظهر الترتيب تلقائياً فور بدء تصفح الزوار لأقسام المنصة.
                        </p>
                      ) : (
                        <div className="h-64 w-full" dir="ltr">
                          <ResponsiveContainer width="100%" height="100%">
                            <BarChart data={visitorAnalytics.topSections}>
                              <CartesianGrid strokeDasharray="3 3" stroke="#E8EEEA" />
                              <XAxis dataKey="label" tick={{ fontSize: 11 }} />
                              <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                              <Tooltip />
                              <Bar
                                dataKey="count"
                                name="الزيارات والتفاعل"
                                fill="#123D32"
                                radius={[8, 8, 0, 0]}
                              />
                            </BarChart>
                          </ResponsiveContainer>
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Top Searched Keywords + Device Breakdown + Top Attracting Items */}
                  <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
                    <div className="surface-card p-6 lg:col-span-5">
                      <h2 className="mb-3 text-base font-extrabold text-[#123D32]">
                        أكثر ما يبحث عنه الزوار في سقطرى
                      </h2>
                      {visitorAnalytics.topSearches.length === 0 ? (
                        <p className="text-xs text-[#616E6A]">
                          لم تُسجّل عمليات بحث بعد. كل كلمة يبحث عنها الزوار
                          ستظهر هنا مرتّبة حسب الأكثر طلباً.
                        </p>
                      ) : (
                        <div className="flex flex-wrap gap-2">
                          {visitorAnalytics.topSearches.map((s) => (
                            <span
                              key={s.query}
                              className="inline-flex items-center gap-2 rounded-full border border-[#DCE4DF] bg-[#F6F7F5] px-3 py-1.5 text-xs font-bold text-[#123D32]"
                            >
                              <span>{s.query}</span>
                              <span className="rounded-full bg-[#123D32] px-2 py-0.5 font-latin text-[10px] text-white">
                                {s.count}
                              </span>
                            </span>
                          ))}
                        </div>
                      )}

                      {/* Devices */}
                      <div className="mt-6 border-t border-[#EDF2EE] pt-5">
                        <h3 className="mb-3 text-sm font-extrabold text-[#123D32]">
                          أجهزة الزوار
                        </h3>
                        <div className="grid grid-cols-3 gap-2">
                          {visitorAnalytics.deviceBreakdown.map((d) => {
                            const Icon =
                              d.device === 'mobile'
                                ? Smartphone
                                : d.device === 'tablet'
                                ? Tablet
                                : Monitor;
                            return (
                              <div
                                key={d.device}
                                className="rounded-xl border border-[#EDF2EE] bg-[#F6F7F5] p-3 text-center"
                              >
                                <Icon className="mx-auto mb-1 h-4 w-4 text-[#208568]" />
                                <p className="font-latin text-lg font-black text-[#123D32]">
                                  {d.count}
                                </p>
                                <p className="text-[11px] font-semibold text-[#616E6A]">
                                  {d.label}
                                </p>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    </div>

                    <div className="surface-card p-6 lg:col-span-7">
                      <h2 className="mb-3 text-base font-extrabold text-[#123D32]">
                        أكثر الإعلانات والمتاجر جذباً للزوار
                      </h2>
                      {visitorAnalytics.topAttractingItems.length === 0 ? (
                        <p className="text-xs text-[#616E6A]">
                          لا توجد إعلانات أو متاجر معتمدة بمشاهدات حتى الآن.
                        </p>
                      ) : (
                        <div className="divide-y divide-[#EDF2EE]">
                          {visitorAnalytics.topAttractingItems.map((item, idx) => (
                            <div
                              key={item.id}
                              className="flex items-center justify-between gap-3 py-3"
                            >
                              <div className="flex min-w-0 items-center gap-3">
                                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[#E9F5F0] font-latin text-xs font-black text-[#123D32]">
                                  {idx + 1}
                                </span>
                                <div className="min-w-0">
                                  <p className="truncate text-sm font-bold text-[#123D32]">
                                    {item.title}
                                  </p>
                                  <p className="text-[11px] text-[#616E6A]">
                                    {item.type === 'store' ? 'متجر / مكتب' : 'إعلان'}
                                  </p>
                                </div>
                              </div>
                              <div className="flex shrink-0 items-center gap-3 text-xs font-bold">
                                <span className="inline-flex items-center gap-1 text-[#208568]">
                                  <Eye className="h-3.5 w-3.5" />
                                  <span className="font-latin">{item.views}</span>
                                </span>
                                <span className="inline-flex items-center gap-1 text-[#9A6708]">
                                  <MessageCircle className="h-3.5 w-3.5" />
                                  <span className="font-latin">{item.contacts}</span>
                                </span>
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              )}

              {/* CYBERSECURITY & INTRUSION REPORTS CENTER */}
              {activeTab === 'security' && isSuperAdmin && securityData && (
                <SecurityCenterTab data={securityData} onRefresh={loadAll} />
              )}

              {/* STORE SUBSCRIPTION PLANS & UPGRADE APPROVALS */}
              {activeTab === 'subscriptions' && isSuperAdmin && (
                <SubscriptionsAdminTab />
              )}

              {/* STORE STORIES MODERATION */}
              {activeTab === 'stories' && <StoriesAdminTab />}

              {/* APP DOWNLOADS & REAL DATABASE/STORAGE QUOTA MONITOR */}
              {activeTab === 'app_storage' && <AppAndStorageAdminTab />}

              {/* PLATFORM UPDATE BROADCAST & EMAIL NOTIFICATIONS QUEUE */}
              {activeTab === 'broadcast' && isSuperAdmin && (
                <div className="space-y-6">
                  <form
                    onSubmit={async (e) => {
                      e.preventDefault();
                      if (!broadcastTitle.trim() || !broadcastBody.trim()) return;
                      setSendingBroadcast(true);
                      try {
                        const count = await broadcastPlatformNotificationAdmin({
                          title: broadcastTitle.trim(),
                          body: broadcastBody.trim(),
                          audience: broadcastAudience,
                          linkUrl: broadcastLink.trim() || '/',
                        });
                        toast.success(
                          `تم إرسال الإشعار الفوري لـ ${count} مستخدم!`,
                          'تمت إضافة الرسائل إلى قائمة البريد الإلكتروني والتنبيهات الفورية للجوال.'
                        );
                        setBroadcastTitle('');
                        setBroadcastBody('');
                        await loadAll();
                      } catch (err) {
                        toast.error(
                          'تعذر إرسال الإشعار الجماعي',
                          err instanceof Error ? err.message : undefined
                        );
                      } finally {
                        setSendingBroadcast(false);
                      }
                    }}
                    className="surface-card max-w-3xl space-y-4 p-6"
                  >
                    <div>
                      <h2 className="text-lg font-extrabold text-[#123D32]">
                        إرسال إشعار وتحديث للمستخدمين (جوال + داخل المنصة + بريد)
                      </h2>
                      <p className="text-xs text-[#616E6A]">
                        يصل الإشعار لحظياً لجوالات ومتصفحات المستخدمين داخل المنصة
                        ويُدرج في طابور الإرسال إلى البريد الإلكتروني المسجّل لكل
                        مستخدم.
                      </p>
                    </div>

                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                      <div className="sm:col-span-2">
                        <label className="mb-1 block text-xs font-bold text-[#123D32]">
                          عنوان التحديث أو الإشعار *
                        </label>
                        <input
                          type="text"
                          required
                          value={broadcastTitle}
                          onChange={(e) => setBroadcastTitle(e.target.value)}
                          placeholder="مثال: تحديث جديد في سوق سقطرى – تمت إضافة السلة والعملات الجديدة!"
                          className="input-field"
                        />
                      </div>

                      <div>
                        <label className="mb-1 block text-xs font-bold text-[#123D32]">
                          الفئة المستهدفة
                        </label>
                        <select
                          value={broadcastAudience}
                          onChange={(e) =>
                            setBroadcastAudience(e.target.value as 'all' | 'stores')
                          }
                          className="input-field"
                        >
                          <option value="all">جميع المستخدمين المسجلين</option>
                          <option value="stores">أصحاب المتاجر والمكاتب فقط</option>
                        </select>
                      </div>

                      <div>
                        <label className="mb-1 block text-xs font-bold text-[#123D32]">
                          رابط الانتقال عند النقر (اختياري)
                        </label>
                        <input
                          type="text"
                          value={broadcastLink}
                          onChange={(e) => setBroadcastLink(e.target.value)}
                          placeholder="/stores أو /"
                          dir="ltr"
                          className="input-field font-latin text-right"
                        />
                      </div>

                      <div className="sm:col-span-2">
                        <label className="mb-1 block text-xs font-bold text-[#123D32]">
                          نص الرسالة *
                        </label>
                        <textarea
                          required
                          rows={4}
                          value={broadcastBody}
                          onChange={(e) => setBroadcastBody(e.target.value)}
                          placeholder="اكتب تفاصيل التحديث أو الإعلان الرسمي هنا..."
                          className="input-field"
                        />
                      </div>
                    </div>

                    <Button
                      type="submit"
                      variant="accent"
                      size="lg"
                      loading={sendingBroadcast}
                      icon={<Bell className="h-4 w-4" />}
                    >
                      إرسال الإشعار الآن للجميع
                    </Button>
                  </form>

                  {/* Email Outbox Log */}
                  <div className="surface-card overflow-x-auto">
                    <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#DCE4DF] p-5">
                      <div>
                        <h3 className="text-base font-extrabold text-[#123D32]">
                          سجل إشعارات البريد الإلكتروني ({emailOutbox.length})
                        </h3>
                        <p className="text-xs text-[#616E6A]">
                          يتم تسجيل كل إشعار بريد تلقائياً عند: تحديث المنصة، طلب
                          جديد لمتجر، تأكيد البيع، واعتماد فتح متجر جديد.
                        </p>
                      </div>
                      <Button
                        type="button"
                        variant="secondary"
                        size="sm"
                        loading={dispatchingEmails}
                        onClick={async () => {
                          setDispatchingEmails(true);
                          try {
                            const res = await triggerEmailOutboxDispatch();
                            if (res.error) {
                              toast.info(
                                'ملاحظة بخصوص الإرسال عبر Resend',
                                'تأكد من نشر دالة send-email-notifications وإضافة RESEND_API_KEY في Supabase Secrets.'
                              );
                            } else {
                              toast.success(
                                `تم إرسال ${res.sentCount} رسالة بريد إلكتروني بنجاح!`
                              );
                              await loadAll();
                            }
                          } finally {
                            setDispatchingEmails(false);
                          }
                        }}
                      >
                        تشغيل إرسال البريد المعلّق الآن
                      </Button>
                    </div>
                    <table className="w-full min-w-[680px] text-right text-sm">
                      <thead className="bg-[#F6F7F5] text-xs font-bold text-[#616E6A]">
                        <tr>
                          <th className="px-4 py-3">البريد المستلم</th>
                          <th className="px-4 py-3">الموضوع والنوع</th>
                          <th className="px-4 py-3">الحالة</th>
                          <th className="px-4 py-3">التاريخ</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#EDF2EE]">
                        {emailOutbox.length === 0 ? (
                          <tr>
                            <td
                              colSpan={4}
                              className="px-4 py-8 text-center text-xs text-[#616E6A]"
                            >
                              لا توجد رسائل بريد في الطابور بعد.
                            </td>
                          </tr>
                        ) : (
                          emailOutbox.map((row) => (
                            <tr key={row.id}>
                              <td className="px-4 py-3 font-latin text-xs font-bold text-[#123D32]">
                                {row.recipient_email}
                              </td>
                              <td className="px-4 py-3 text-xs">
                                <p className="font-bold text-[#252B29]">
                                  {row.subject}
                                </p>
                                <p className="font-latin text-[11px] text-[#616E6A]">
                                  {row.event_type}
                                </p>
                              </td>
                              <td className="px-4 py-3">
                                <Badge
                                  variant={
                                    row.status === 'sent'
                                      ? 'success'
                                      : row.status === 'failed'
                                      ? 'danger'
                                      : 'warning'
                                  }
                                >
                                  {row.status === 'sent'
                                    ? 'تم الإرسال'
                                    : row.status === 'failed'
                                    ? 'فشل'
                                    : 'بانتظار الإرسال'}
                                </Badge>
                              </td>
                              <td className="px-4 py-3 text-xs text-[#616E6A]">
                                {formatFullDate(row.created_at)}
                              </td>
                            </tr>
                          ))
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {/* OFFICIAL INVOICES APPROVAL & TEMPLATE EDITOR */}
              {activeTab === 'invoices' && isSuperAdmin && (
                <InvoicesAdminTab orders={orders} onRefresh={loadAll} />
              )}

              {/* PLATFORM SUPPORT LIVE CHAT */}
              {activeTab === 'chat' && (
                <ChatWorkspace mode="admin" heightClass="h-[600px]" />
              )}

              {/* LISTINGS MODERATION & REAL ESTATE MANAGEMENT */}
              {(activeTab === 'listings' || activeTab === 'properties') && (
                <div className="surface-card overflow-hidden">
                  <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#DCE4DF] p-5">
                    <div>
                      <h2 className="text-lg font-extrabold text-[#123D32]">
                        {activeTab === 'properties'
                          ? 'إدارة العقارات والأراضي'
                          : 'مراجعة وإدارة جميع الإعلانات'}
                      </h2>
                      <p className="text-xs text-[#616E6A]">
                        عرض ({filteredListings.length}) إعلان
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <div className="relative">
                        <Search className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#616E6A]" />
                        <input
                          type="text"
                          value={listingSearch}
                          onChange={(e) => setListingSearch(e.target.value)}
                          placeholder="بحث بالعنوان أو المعلن..."
                          className="input-field w-56 pr-9"
                        />
                      </div>
                      <select
                        value={listingStatusFilter}
                        onChange={(e) =>
                          setListingStatusFilter(
                            e.target.value as 'all' | ListingStatus
                          )
                        }
                        className="input-field w-40"
                      >
                        <option value="all">كل الحالات</option>
                        <option value="pending">قيد المراجعة</option>
                        <option value="approved">معتمد</option>
                        <option value="rejected">مرفوض</option>
                        <option value="sold">مباع</option>
                      </select>
                    </div>
                  </div>

                  <div className="overflow-x-auto">
                    <table className="w-full min-w-[760px] text-right text-sm">
                      <thead className="bg-[#F6F7F5] text-xs font-bold text-[#616E6A]">
                        <tr>
                          <th className="px-4 py-3">الإعلان</th>
                          <th className="px-4 py-3">القسم / المنطقة</th>
                          <th className="px-4 py-3">السعر</th>
                          <th className="px-4 py-3">الحالة ومدة الظهور</th>
                          <th className="px-4 py-3">المعلن</th>
                          <th className="px-4 py-3">الإجراءات</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#EDF2EE]">
                        {filteredListings.map((item) => {
                          const statusMeta = LISTING_STATUS_META[item.status];
                          const busy = actionBusyId === item.id;
                          return (
                            <tr key={item.id} className="hover:bg-[#F6F7F5]/60">
                              <td className="px-4 py-3">
                                <Link
                                  to={`/listings/${item.id}`}
                                  className="line-clamp-1 font-bold text-[#123D32] hover:text-[#208568]"
                                >
                                  {item.title}
                                </Link>
                                {item.property_details && (
                                  <p className="mt-0.5 text-[11px] text-[#616E6A]">
                                    {PROPERTY_TYPE_LABELS[item.property_details.property_type]}
                                    {item.property_details.area_sqm
                                      ? ` • ${item.property_details.area_sqm} م²`
                                      : ''}
                                  </p>
                                )}
                              </td>
                              <td className="px-4 py-3 text-xs">
                                <p className="font-bold text-[#252B29]">
                                  {SECTIONS_META[item.section_type].titleAr}
                                </p>
                                <p className="text-[#616E6A]">
                                  {item.region?.name_ar}
                                </p>
                              </td>
                              <td className="px-4 py-3 font-latin text-xs font-extrabold text-[#123D32]">
                                {formatPrice(item.price, item.currency)}
                              </td>
                              <td className="px-4 py-3">
                                <div className="space-y-1">
                                  <div className="flex flex-wrap items-center gap-1">
                                    <span
                                      className={cn(
                                        'inline-flex rounded-full border px-2.5 py-0.5 text-[11px] font-bold',
                                        statusMeta.colorClass
                                      )}
                                    >
                                      {statusMeta.label}
                                    </span>
                                    {item.is_featured && (
                                      <Badge variant="accent">مميز</Badge>
                                    )}
                                  </div>
                                  {item.status === 'approved' && (
                                    <ListingExpiryLabel expiresAt={item.expires_at} />
                                  )}
                                </div>
                              </td>
                              <td className="px-4 py-3 text-xs text-[#616E6A]">
                                {item.seller?.full_name || '—'}
                              </td>
                              <td className="px-4 py-3">
                                <div className="flex flex-wrap items-center gap-1.5">
                                  {item.status !== 'approved' && (
                                    <Button
                                      variant="secondary"
                                      size="sm"
                                      loading={busy}
                                      onClick={() =>
                                        openApproveDurationModal(item, 'approve')
                                      }
                                      icon={<Check className="h-3.5 w-3.5" />}
                                    >
                                      موافقة ومدة
                                    </Button>
                                  )}
                                  {item.status === 'approved' && (
                                    <Button
                                      variant="outline"
                                      size="sm"
                                      onClick={() =>
                                        openApproveDurationModal(item, 'extend')
                                      }
                                      icon={<CalendarClock className="h-3.5 w-3.5 text-[#208568]" />}
                                    >
                                      تعديل المدة
                                    </Button>
                                  )}
                                  {item.status !== 'rejected' && (
                                    <Button
                                      variant="outline"
                                      size="sm"
                                      onClick={() => {
                                        setRejectTarget(item);
                                        setRejectReason(item.rejection_reason || '');
                                      }}
                                      icon={<X className="h-3.5 w-3.5 text-red-600" />}
                                    >
                                      رفض
                                    </Button>
                                  )}
                                  {item.status === 'approved' && (
                                    <Button
                                      variant={item.is_featured ? 'outline' : 'accent'}
                                      size="sm"
                                      loading={busy}
                                      onClick={() => handleToggleFeatured(item)}
                                      icon={<Sparkles className="h-3.5 w-3.5" />}
                                    >
                                      {item.is_featured ? 'إلغاء التمييز' : 'تمييز'}
                                    </Button>
                                  )}
                                  <Button
                                    variant="ghost"
                                    size="sm"
                                    className="text-red-600 hover:bg-red-50"
                                    onClick={() => setDeleteTarget(item)}
                                    icon={<Trash2 className="h-3.5 w-3.5" />}
                                  />
                                </div>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {/* SOQOTRA AI ADMIN GOVERNANCE */}
              {activeTab === 'soqotra_ai' && isSuperAdmin && user?.id && (
                <SoqotraAiAdminTab adminId={user.id} />
              )}

              {/* STORES & REAL ESTATE OFFICES MODERATION */}
              {activeTab === 'stores' && (
                <div>
                  {user?.id && <Admin3DGovernanceCard adminId={user.id} />}
                  <div className="surface-card overflow-x-auto">
                  <div className="border-b border-[#DCE4DF] p-5">
                    <h2 className="text-lg font-extrabold text-[#123D32]">
                      مراجعة وتوثيق المتاجر والمكاتب العقارية ({stores.length})
                    </h2>
                    <p className="text-xs text-[#616E6A]">
                      يمكنك اعتماد المتاجر الجديدة، رفضها مع ذكر السبب، إيقافها
                      عند المخالفة، ومنح شارة التوثيق.
                    </p>
                  </div>
                  <table className="w-full min-w-[780px] text-right text-sm">
                    <thead className="bg-[#F6F7F5] text-xs font-bold text-[#616E6A]">
                      <tr>
                        <th className="px-4 py-3">المتجر / المكتب</th>
                        <th className="px-4 py-3">النوع والنشاط</th>
                        <th className="px-4 py-3">المالك والمنطقة</th>
                        <th className="px-4 py-3">الحالة</th>
                        <th className="px-4 py-3">الإجراءات</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#EDF2EE]">
                      {stores.map((st) => {
                        const meta = STORE_STATUS_META[st.status];
                        const busy = actionBusyId === st.id;
                        const s3d = resolveStoreShowroom3D(st);
                        return (
                          <tr key={st.id} className="hover:bg-[#F6F7F5]/60">
                            <td className="px-4 py-3">
                              <Link
                                to={`/store/${st.slug}`}
                                className="font-extrabold text-[#123D32] hover:text-[#208568]"
                              >
                                {st.name}
                              </Link>
                              <p className="font-latin text-xs text-[#616E6A]">
                                /store/{st.slug}
                              </p>
                              <span className="mt-1 inline-flex items-center gap-1 rounded-full border border-[#0C5A2B]/20 bg-[#ECF9F0] px-2 py-0.5 text-[10px] font-bold text-[#0C5A2B]">
                                {s3d.decor.emoji} {s3d.sizeSpec.labelAr} • {s3d.config.shelf_tiers} طوابق ({s3d.totalShelfCapacity} خانة)
                              </span>
                            </td>
                            <td className="px-4 py-3 text-xs">
                              <p className="font-bold text-[#252B29]">
                                {STORE_KIND_LABELS[st.store_kind]}
                              </p>
                              <p className="text-[#616E6A]">
                                {BUSINESS_TYPE_LABELS[st.business_type]}
                              </p>
                            </td>
                            <td className="px-4 py-3 text-xs">
                              <p className="font-bold text-[#123D32]">
                                {st.owner?.full_name || '—'}
                              </p>
                              <p className="text-[#616E6A]">
                                {st.region?.name_ar || 'سقطرى'} • {st.phone}
                              </p>
                            </td>
                            <td className="px-4 py-3">
                              <div className="flex flex-wrap items-center gap-1">
                                <span
                                  className={cn(
                                    'rounded-full border px-2.5 py-0.5 text-[11px] font-bold',
                                    meta.colorClass
                                  )}
                                >
                                  {meta.label}
                                </span>
                                {st.is_verified && (
                                  <Badge variant="primary" className="text-[#E9A83A]">
                                    <BadgeCheck className="h-3 w-3" />
                                    موثق
                                  </Badge>
                                )}
                              </div>
                            </td>
                            <td className="px-4 py-3">
                              <div className="flex flex-wrap gap-1.5">
                                <Button
                                  variant="primary"
                                  size="sm"
                                  onClick={() => setCustomizing3DStore(st)}
                                  icon={<Box className="h-3.5 w-3.5" />}
                                >
                                  تخصيص 3D والرفوف
                                </Button>
                                {st.status !== 'approved' && (
                                  <Button
                                    variant="secondary"
                                    size="sm"
                                    loading={busy}
                                    onClick={async () => {
                                      if (!user?.id) return;
                                      setActionBusyId(st.id);
                                      try {
                                        await updateStoreStatusAdmin({
                                          storeId: st.id,
                                          adminId: user.id,
                                          status: 'approved',
                                        });
                                        toast.success('تم اعتماد المتجر ونشره');
                                        await loadAll();
                                      } finally {
                                        setActionBusyId(null);
                                      }
                                    }}
                                    icon={<Check className="h-3.5 w-3.5" />}
                                  >
                                    موافقة
                                  </Button>
                                )}
                                {st.status !== 'rejected' && (
                                  <Button
                                    variant="outline"
                                    size="sm"
                                    onClick={() => {
                                      setStoreModTarget({
                                        store: st,
                                        nextStatus: 'rejected',
                                      });
                                      setStoreModReason(st.rejection_reason || '');
                                    }}
                                  >
                                    رفض
                                  </Button>
                                )}
                                {st.status === 'approved' && (
                                  <>
                                    <Button
                                      variant={st.is_verified ? 'outline' : 'accent'}
                                      size="sm"
                                      loading={busy}
                                      onClick={async () => {
                                        if (!user?.id) return;
                                        setActionBusyId(st.id);
                                        try {
                                          await toggleStoreVerifiedAdmin(
                                            st.id,
                                            user.id,
                                            !st.is_verified
                                          );
                                          toast.success(
                                            st.is_verified
                                              ? 'تم إلغاء التوثيق'
                                              : 'تم توثيق المتجر بنجاح'
                                          );
                                          await loadAll();
                                        } finally {
                                          setActionBusyId(null);
                                        }
                                      }}
                                      icon={<BadgeCheck className="h-3.5 w-3.5" />}
                                    >
                                      {st.is_verified ? 'إلغاء التوثيق' : 'توثيق'}
                                    </Button>
                                    <Button
                                      variant="danger"
                                      size="sm"
                                      onClick={() => {
                                        setStoreModTarget({
                                          store: st,
                                          nextStatus: 'suspended',
                                        });
                                        setStoreModReason('');
                                      }}
                                      icon={<Ban className="h-3.5 w-3.5" />}
                                    >
                                      إيقاف
                                    </Button>
                                  </>
                                )}
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                  </div>
                </div>
              )}

              {/* STORE PRODUCTS MODERATION */}
              {activeTab === 'store_products' && (
                <div className="surface-card overflow-x-auto">
                  <div className="border-b border-[#DCE4DF] p-5">
                    <h2 className="text-lg font-extrabold text-[#123D32]">
                      مراجعة منتجات المتاجر ({storeProducts.length})
                    </h2>
                    <p className="text-xs text-[#616E6A]">
                      لا تظهر المنتجات غير المعتمدة للعامة إلا بعد الموافقة عليها.
                    </p>
                  </div>
                  <table className="w-full min-w-[720px] text-right text-sm">
                    <thead className="bg-[#F6F7F5] text-xs font-bold text-[#616E6A]">
                      <tr>
                        <th className="px-4 py-3">المنتج</th>
                        <th className="px-4 py-3">المتجر</th>
                        <th className="px-4 py-3">السعر والكمية</th>
                        <th className="px-4 py-3">الحالة</th>
                        <th className="px-4 py-3">الإجراء</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#EDF2EE]">
                      {storeProducts.map((prod) => {
                        const pMeta = STORE_PRODUCT_STATUS_META[prod.status];
                        return (
                          <tr key={prod.id}>
                            <td className="px-4 py-3 font-bold text-[#123D32]">
                              <p>{prod.title}</p>
                              {prod.model_3d_url && (
                                <a
                                  href={prod.model_3d_url}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="mt-1 inline-flex items-center gap-1 rounded-full border border-[#E9A83A]/40 bg-[#FFF8E1] px-2 py-0.5 text-[10px] font-black text-[#8A5A00] hover:underline"
                                >
                                  🧊 مجسم 3D (GLB) ↗
                                </a>
                              )}
                            </td>
                            <td className="px-4 py-3 text-xs">
                              {prod.store ? (
                                <Link
                                  to={`/store/${prod.store.slug}`}
                                  className="font-bold text-[#208568] hover:underline"
                                >
                                  {prod.store.name}
                                </Link>
                              ) : (
                                '—'
                              )}
                            </td>
                            <td className="px-4 py-3 font-latin text-xs font-bold">
                              {formatPrice(prod.price, prod.currency)} • كمية{' '}
                              {prod.quantity}
                            </td>
                            <td className="px-4 py-3">
                              <span
                                className={cn(
                                  'rounded-full border px-2.5 py-0.5 text-[11px] font-bold',
                                  pMeta.colorClass
                                )}
                              >
                                {pMeta.label}
                              </span>
                            </td>
                            <td className="px-4 py-3">
                              <div className="flex flex-wrap gap-1.5">
                                {prod.status !== 'approved' && (
                                  <Button
                                    variant="secondary"
                                    size="sm"
                                    onClick={async () => {
                                      if (!user?.id) return;
                                      await moderateStoreProductAdmin({
                                        productId: prod.id,
                                        adminId: user.id,
                                        status: 'approved',
                                      });
                                      toast.success('تم اعتماد المنتج');
                                      await loadAll();
                                    }}
                                  >
                                    موافقة
                                  </Button>
                                )}
                                {prod.status !== 'rejected' && (
                                  <Button
                                    variant="outline"
                                    size="sm"
                                    onClick={async () => {
                                      if (!user?.id) return;
                                      await moderateStoreProductAdmin({
                                        productId: prod.id,
                                        adminId: user.id,
                                        status: 'rejected',
                                        rejectionReason: 'مخالفة سياسات النشر',
                                      });
                                      toast.success('تم رفض المنتج');
                                      await loadAll();
                                    }}
                                  >
                                    رفض
                                  </Button>
                                )}
                                {prod.status === 'approved' && (
                                  <Button
                                    variant={prod.is_featured ? 'outline' : 'accent'}
                                    size="sm"
                                    onClick={async () => {
                                      if (!user?.id) return;
                                      await toggleStoreProductFeaturedAdmin(
                                        prod.id,
                                        user.id,
                                        !prod.is_featured
                                      );
                                      toast.success(
                                        prod.is_featured
                                          ? 'تم إلغاء تمييز المنتج'
                                          : 'تم تمييز المنتج'
                                      );
                                      await loadAll();
                                    }}
                                  >
                                    {prod.is_featured ? 'إلغاء التمييز' : 'تمييز'}
                                  </Button>
                                )}
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}

              {/* USERS MANAGEMENT (Super Admin Only) */}
              {activeTab === 'users' && isSuperAdmin && (
                <div className="surface-card overflow-hidden">
                  <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#DCE4DF] p-5">
                    <h2 className="text-lg font-extrabold text-[#123D32]">
                      إدارة المستخدمين ({filteredUsers.length})
                    </h2>
                    <div className="flex flex-wrap items-center gap-2">
                      <input
                        type="text"
                        value={userSearch}
                        onChange={(e) => setUserSearch(e.target.value)}
                        placeholder="بحث بالاسم، البريد، الهاتف..."
                        className="input-field w-56"
                      />
                      <Button
                        variant="accent"
                        size="md"
                        onClick={() => setAddUserOpen(true)}
                        icon={<UserPlus className="h-4 w-4" />}
                      >
                        إضافة مستخدم جديد
                      </Button>
                    </div>
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full min-w-[700px] text-right text-sm">
                      <thead className="bg-[#F6F7F5] text-xs font-bold text-[#616E6A]">
                        <tr>
                          <th className="px-4 py-3">المستخدم</th>
                          <th className="px-4 py-3">الهاتف</th>
                          <th className="px-4 py-3">الدور</th>
                          <th className="px-4 py-3">الحالة</th>
                          <th className="px-4 py-3">الإجراءات</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#EDF2EE]">
                        {filteredUsers.map((u) => (
                          <tr key={u.id} className="hover:bg-[#F6F7F5]/60">
                            <td className="px-4 py-3">
                              <p className="font-bold text-[#123D32]">
                                {u.full_name || 'بدون اسم'}
                              </p>
                              <p className="font-latin text-xs text-[#616E6A]">
                                {u.email}
                              </p>
                            </td>
                            <td className="px-4 py-3 font-latin text-xs">
                              {u.phone || '—'}
                            </td>
                            <td className="px-4 py-3">
                              <div className="space-y-1">
                                <Badge
                                  variant={
                                    u.role === 'super_admin' || u.role === 'admin'
                                      ? 'accent'
                                      : u.role === 'moderator'
                                      ? 'secondary'
                                      : 'default'
                                  }
                                >
                                  {USER_ROLE_LABELS[u.role] || u.role}
                                </Badge>
                                {u.account_type && (
                                  <p className="text-[11px] text-[#616E6A]">
                                    {ACCOUNT_TYPE_LABELS[u.account_type]}
                                  </p>
                                )}
                              </div>
                            </td>
                            <td className="px-4 py-3">
                              <div className="flex flex-wrap gap-1">
                                {u.is_verified && (
                                  <Badge variant="success">موثق</Badge>
                                )}
                                {u.is_banned ? (
                                  <Badge variant="danger">محظور</Badge>
                                ) : (
                                  <Badge variant="secondary">نشط</Badge>
                                )}
                              </div>
                            </td>
                            <td className="px-4 py-3">
                              <div className="flex flex-wrap items-center gap-1.5">
                                <Button
                                  variant="outline"
                                  size="sm"
                                  onClick={() =>
                                    handleUpdateUser(u, {
                                      is_verified: !u.is_verified,
                                    })
                                  }
                                  icon={<UserCheck className="h-3.5 w-3.5" />}
                                >
                                  {u.is_verified ? 'إلغاء التوثيق' : 'توثيق'}
                                </Button>
                                {u.id !== user?.id && (
                                  <>
                                    <select
                                      value={u.role}
                                      onChange={(e) =>
                                        handleUpdateUser(u, {
                                          role: e.target.value as UserRole,
                                        })
                                      }
                                      aria-label="تغيير دور المستخدم"
                                      className="rounded-lg border border-[#DCE4DF] bg-white px-2 py-1.5 text-xs font-bold text-[#123D32]"
                                    >
                                      <option value="user">مستخدم</option>
                                      <option value="moderator">مشرف (Moderator)</option>
                                      <option value="admin">مدير (Admin)</option>
                                      <option value="super_admin">
                                        مدير النظام (Super Admin)
                                      </option>
                                    </select>
                                    <Button
                                      variant={u.is_banned ? 'secondary' : 'danger'}
                                      size="sm"
                                      onClick={() =>
                                        handleUpdateUser(u, {
                                          is_banned: !u.is_banned,
                                        })
                                      }
                                      icon={<Ban className="h-3.5 w-3.5" />}
                                    >
                                      {u.is_banned ? 'فك الحظر' : 'حظر'}
                                    </Button>
                                  </>
                                )}
                              </div>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {/* CATEGORIES MANAGEMENT */}
              {activeTab === 'categories' && (
                <div className="space-y-5">
                  <form
                    onSubmit={handleCreateCategory}
                    className="surface-card grid grid-cols-1 gap-3 p-5 sm:grid-cols-5"
                  >
                    <input
                      type="text"
                      required
                      value={newCatNameAr}
                      onChange={(e) => setNewCatNameAr(e.target.value)}
                      placeholder="اسم التصنيف بالعربي *"
                      className="input-field"
                    />
                    <input
                      type="text"
                      value={newCatNameEn}
                      onChange={(e) => setNewCatNameEn(e.target.value)}
                      placeholder="English Name"
                      className="input-field font-latin"
                    />
                    <select
                      value={newCatSection}
                      onChange={(e) =>
                        setNewCatSection(e.target.value as SectionType)
                      }
                      className="input-field"
                    >
                      {(Object.keys(SECTIONS_META) as SectionType[]).map((s) => (
                        <option key={s} value={s}>
                          {SECTIONS_META[s].titleAr}
                        </option>
                      ))}
                    </select>
                    <select
                      value={newCatParentId}
                      onChange={(e) => setNewCatParentId(e.target.value)}
                      className="input-field"
                    >
                      <option value="">قسم رئيسي</option>
                      {mainCategories
                        .filter((m) => m.section_type === newCatSection)
                        .map((m) => (
                          <option key={m.id} value={m.id}>
                            فرعي تحت: {m.name_ar}
                          </option>
                        ))}
                    </select>
                    <Button
                      type="submit"
                      variant="primary"
                      icon={<Plus className="h-4 w-4" />}
                    >
                      إضافة تصنيف
                    </Button>
                  </form>

                  {/* Quick Section Filter Bar for Managing All 20 Sections & Subcategories */}
                  <div className="surface-card flex flex-wrap items-center justify-between gap-3 p-4">
                    <div className="flex flex-wrap items-center gap-2">
                      <select
                        value={catFilterSection}
                        onChange={(e) =>
                          setCatFilterSection(e.target.value as SectionType | 'all')
                        }
                        className="input-field w-56"
                      >
                        <option value="all">جميع الأقسام (20 قسماً)</option>
                        {(Object.keys(SECTIONS_META) as SectionType[]).map((s) => (
                          <option key={s} value={s}>
                            {SECTIONS_META[s].titleAr}
                          </option>
                        ))}
                      </select>
                      <select
                        value={catFilterKind}
                        onChange={(e) =>
                          setCatFilterKind(
                            e.target.value as 'all' | 'roots' | 'subs'
                          )
                        }
                        className="input-field w-44"
                      >
                        <option value="all">الرئيسية والفرعية</option>
                        <option value="roots">الأقسام الرئيسية فقط</option>
                        <option value="subs">التصنيفات الفرعية فقط</option>
                      </select>
                    </div>
                    <p className="text-xs font-bold text-[#616E6A]">
                      تعطيل أي <strong>قسم رئيسي</strong> يخفيه فوراً من المنصة ونموذج الإعلانات دون حذف بياناته.
                    </p>
                  </div>

                  <div className="surface-card overflow-x-auto">
                    <table className="w-full min-w-[600px] text-right text-sm">
                      <thead className="bg-[#F6F7F5] text-xs font-bold text-[#616E6A]">
                        <tr>
                          <th className="px-4 py-3">التصنيف</th>
                          <th className="px-4 py-3">القسم</th>
                          <th className="px-4 py-3">النوع</th>
                          <th className="px-4 py-3">الحالة</th>
                          <th className="px-4 py-3">تحكم</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#EDF2EE]">
                        {categories
                          .filter((cat) => {
                            if (
                              catFilterSection !== 'all' &&
                              cat.section_type !== catFilterSection
                            ) {
                              return false;
                            }
                            if (catFilterKind === 'roots' && cat.parent_id !== null)
                              return false;
                            if (catFilterKind === 'subs' && cat.parent_id === null)
                              return false;
                            return true;
                          })
                          .map((cat) => (
                          <tr key={cat.id}>
                            <td className="px-4 py-3">
                              <p className="font-bold text-[#123D32]">
                                {cat.name_ar}
                              </p>
                              <p className="font-latin text-xs text-[#616E6A]">
                                {cat.name_en}
                              </p>
                            </td>
                            <td className="px-4 py-3 text-xs font-semibold">
                              {SECTIONS_META[cat.section_type].titleAr}
                            </td>
                            <td className="px-4 py-3 text-xs">
                              {cat.parent_id ? 'تصنيف فرعي' : 'قسم رئيسي'}
                            </td>
                            <td className="px-4 py-3">
                              <Badge variant={cat.is_active ? 'success' : 'default'}>
                                {cat.is_active ? 'مفعّل' : 'معطّل'}
                              </Badge>
                            </td>
                            <td className="px-4 py-3">
                              <Button
                                variant="outline"
                                size="sm"
                                onClick={async () => {
                                  if (!user?.id) return;
                                  await updateCategoryAdmin(cat.id, user.id, {
                                    is_active: !cat.is_active,
                                  });
                                  await loadAll();
                                }}
                              >
                                {cat.is_active ? 'تعطيل' : 'تفعيل'}
                              </Button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {/* REGIONS MANAGEMENT */}
              {activeTab === 'regions' && (
                <div className="space-y-5">
                  <form
                    onSubmit={handleCreateRegion}
                    className="surface-card grid grid-cols-1 gap-3 p-5 sm:grid-cols-5"
                  >
                    <input
                      type="text"
                      required
                      value={newRegNameAr}
                      onChange={(e) => setNewRegNameAr(e.target.value)}
                      placeholder="اسم المنطقة بالعربي *"
                      className="input-field"
                    />
                    <input
                      type="text"
                      value={newRegNameEn}
                      onChange={(e) => setNewRegNameEn(e.target.value)}
                      placeholder="English Name"
                      className="input-field font-latin"
                    />
                    <input
                      type="number"
                      step="any"
                      value={newRegLat}
                      onChange={(e) => setNewRegLat(e.target.value)}
                      placeholder="Latitude"
                      className="input-field font-latin"
                    />
                    <input
                      type="number"
                      step="any"
                      value={newRegLng}
                      onChange={(e) => setNewRegLng(e.target.value)}
                      placeholder="Longitude"
                      className="input-field font-latin"
                    />
                    <Button
                      type="submit"
                      variant="primary"
                      icon={<Plus className="h-4 w-4" />}
                    >
                      إضافة منطقة
                    </Button>
                  </form>

                  <div className="surface-card overflow-x-auto">
                    <table className="w-full min-w-[600px] text-right text-sm">
                      <thead className="bg-[#F6F7F5] text-xs font-bold text-[#616E6A]">
                        <tr>
                          <th className="px-4 py-3">المنطقة</th>
                          <th className="px-4 py-3">الإحداثيات</th>
                          <th className="px-4 py-3">الحالة</th>
                          <th className="px-4 py-3">تحكم</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#EDF2EE]">
                        {regions.map((reg) => (
                          <tr key={reg.id}>
                            <td className="px-4 py-3">
                              <p className="font-bold text-[#123D32]">
                                {reg.name_ar}
                              </p>
                              <p className="font-latin text-xs text-[#616E6A]">
                                {reg.name_en}
                              </p>
                            </td>
                            <td className="px-4 py-3 font-latin text-xs text-[#616E6A]">
                              {reg.latitude}, {reg.longitude}
                            </td>
                            <td className="px-4 py-3">
                              <Badge variant={reg.is_active ? 'success' : 'default'}>
                                {reg.is_active ? 'مفعّلة' : 'معطّلة'}
                              </Badge>
                            </td>
                            <td className="px-4 py-3">
                              <Button
                                variant="outline"
                                size="sm"
                                onClick={async () => {
                                  if (!user?.id) return;
                                  await updateRegionAdmin(reg.id, user.id, {
                                    is_active: !reg.is_active,
                                  });
                                  await loadAll();
                                }}
                              >
                                {reg.is_active ? 'تعطيل' : 'تفعيل'}
                              </Button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {/* REPORTS MANAGEMENT */}
              {activeTab === 'reports' && (
                <div className="surface-card overflow-x-auto">
                  <div className="border-b border-[#DCE4DF] p-5">
                    <h2 className="text-lg font-extrabold text-[#123D32]">
                      بلاغات الإعلانات المشبوهة ({reports.length})
                    </h2>
                  </div>
                  <table className="w-full min-w-[680px] text-right text-sm">
                    <thead className="bg-[#F6F7F5] text-xs font-bold text-[#616E6A]">
                      <tr>
                        <th className="px-4 py-3">الإعلان</th>
                        <th className="px-4 py-3">السبب والتفاصيل</th>
                        <th className="px-4 py-3">المُبلّغ</th>
                        <th className="px-4 py-3">الحالة</th>
                        <th className="px-4 py-3">الإجراء</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#EDF2EE]">
                      {reports.map((rep) => (
                        <tr key={rep.id}>
                          <td className="px-4 py-3">
                            {rep.listing ? (
                              <Link
                                to={`/listings/${rep.listing.id}`}
                                className="font-bold text-[#123D32] hover:text-[#208568]"
                              >
                                {rep.listing.title}
                              </Link>
                            ) : (
                              'إعلان محذوف'
                            )}
                          </td>
                          <td className="px-4 py-3 text-xs">
                            <p className="font-bold text-red-700">
                              {REPORT_REASON_LABELS[rep.reason]}
                            </p>
                            {rep.details && (
                              <p className="mt-0.5 text-[#616E6A]">
                                {rep.details}
                              </p>
                            )}
                          </td>
                          <td className="px-4 py-3 text-xs">
                            {rep.reporter?.full_name || 'مستخدم'}
                          </td>
                          <td className="px-4 py-3">
                            <Badge
                              variant={
                                rep.status === 'resolved'
                                  ? 'success'
                                  : rep.status === 'dismissed'
                                  ? 'default'
                                  : 'danger'
                              }
                            >
                              {rep.status === 'open'
                                ? 'مفتوح'
                                : rep.status === 'reviewing'
                                ? 'قيد الفحص'
                                : rep.status === 'resolved'
                                ? 'تم الحل'
                                : 'مرفوض'}
                            </Badge>
                          </td>
                          <td className="px-4 py-3">
                            <div className="flex flex-wrap gap-1.5">
                              <Button
                                variant="secondary"
                                size="sm"
                                onClick={() =>
                                  handleUpdateReport(rep.id, 'resolved')
                                }
                              >
                                تم الحل
                              </Button>
                              <Button
                                variant="outline"
                                size="sm"
                                onClick={() =>
                                  handleUpdateReport(rep.id, 'dismissed')
                                }
                              >
                                تجاهل
                              </Button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}

              {/* FEATURED REQUESTS */}
              {activeTab === 'featured' && (
                <div className="surface-card overflow-x-auto">
                  <div className="border-b border-[#DCE4DF] p-5">
                    <h2 className="text-lg font-extrabold text-[#123D32]">
                      طلبات تمييز الإعلانات ({featuredRequests.length})
                    </h2>
                  </div>
                  <table className="w-full min-w-[660px] text-right text-sm">
                    <thead className="bg-[#F6F7F5] text-xs font-bold text-[#616E6A]">
                      <tr>
                        <th className="px-4 py-3">الإعلان</th>
                        <th className="px-4 py-3">المعلن</th>
                        <th className="px-4 py-3">المدة</th>
                        <th className="px-4 py-3">الحالة</th>
                        <th className="px-4 py-3">الإجراء</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#EDF2EE]">
                      {featuredRequests.map((req) => (
                        <tr key={req.id}>
                          <td className="px-4 py-3">
                            {req.listing ? (
                              <Link
                                to={`/listings/${req.listing.id}`}
                                className="font-bold text-[#123D32] hover:text-[#208568]"
                              >
                                {req.listing.title}
                              </Link>
                            ) : (
                              '—'
                            )}
                            {req.notes && (
                              <p className="mt-0.5 text-xs text-[#616E6A]">
                                {req.notes}
                              </p>
                            )}
                          </td>
                          <td className="px-4 py-3 text-xs">
                            {req.user?.full_name} ({req.user?.phone || '—'})
                          </td>
                          <td className="px-4 py-3 text-xs font-bold">
                            {req.duration_days} أيام
                          </td>
                          <td className="px-4 py-3">
                            <Badge
                              variant={
                                req.status === 'approved'
                                  ? 'success'
                                  : req.status === 'rejected'
                                  ? 'danger'
                                  : 'warning'
                              }
                            >
                              {req.status === 'pending'
                                ? 'معلّق'
                                : req.status === 'approved'
                                ? 'معتمد'
                                : 'مرفوض'}
                            </Badge>
                          </td>
                          <td className="px-4 py-3">
                            {req.status === 'pending' && (
                              <div className="flex gap-1.5">
                                <Button
                                  variant="accent"
                                  size="sm"
                                  onClick={() =>
                                    handleReviewFeaturedReq(req, 'approved')
                                  }
                                >
                                  موافقة وتمييز
                                </Button>
                                <Button
                                  variant="outline"
                                  size="sm"
                                  onClick={() =>
                                    handleReviewFeaturedReq(req, 'rejected')
                                  }
                                >
                                  رفض
                                </Button>
                              </div>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}

              {/* ADMIN AUDIT LOGS */}
              {activeTab === 'logs' && (
                <div className="surface-card overflow-x-auto">
                  <div className="border-b border-[#DCE4DF] p-5">
                    <h2 className="text-lg font-extrabold text-[#123D32]">
                      سجل عمليات الإدارة ({logs.length})
                    </h2>
                  </div>
                  <table className="w-full min-w-[650px] text-right text-sm">
                    <thead className="bg-[#F6F7F5] text-xs font-bold text-[#616E6A]">
                      <tr>
                        <th className="px-4 py-3">المشرف</th>
                        <th className="px-4 py-3">العملية</th>
                        <th className="px-4 py-3">الهدف</th>
                        <th className="px-4 py-3">التاريخ</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#EDF2EE]">
                      {logs.map((log) => (
                        <tr key={log.id}>
                          <td className="px-4 py-3 text-xs font-bold text-[#123D32]">
                            {log.admin?.full_name || log.admin?.email || 'مشرف'}
                          </td>
                          <td className="px-4 py-3 font-latin text-xs font-semibold text-[#208568]">
                            {log.action}
                          </td>
                          <td className="px-4 py-3 font-latin text-xs text-[#616E6A]">
                            {log.target_type}
                            {log.target_id ? ` • ${log.target_id.slice(0, 8)}` : ''}
                          </td>
                          <td className="px-4 py-3 text-xs text-[#616E6A]">
                            {formatFullDate(log.created_at)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}

              {/* PLATFORM SETTINGS & FULL PAGE CMS */}
              {activeTab === 'settings' && (
                <form
                  onSubmit={handleSaveSettings}
                  className="max-w-4xl space-y-6"
                >
                  {/* Card 1: Brand Identity, Logo & Contact */}
                  <div className="surface-card space-y-5 p-6">
                    <div>
                      <h2 className="text-lg font-extrabold text-[#123D32]">
                        1. هوية المنصة، الشعار، والتواصل الرسمي
                      </h2>
                      <p className="text-xs text-[#616E6A]">
                        أي تعديل هنا ينعكس فوراً في الشعار، القائمة العلوية،
                        والتذييل ({settings.length} سجل محفوظ).
                      </p>
                    </div>

                    {/* Platform Logo Uploader */}
                    <div className="rounded-2xl border border-[#DCE4DF] bg-[#F6F7F5] p-4">
                      <p className="mb-3 text-xs font-extrabold text-[#123D32]">
                        شعار المنصة الرسمي (Logo)
                      </p>
                      <div className="flex flex-wrap items-center gap-4">
                        <div className="flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-2xl border-2 border-[#DCE4DF] bg-gradient-to-br from-[#123D32] to-[#208568] shadow-sm">
                          {siteLogoUrl ? (
                            <img
                              src={siteLogoUrl}
                              alt={siteNameAr}
                              className="h-full w-full object-cover"
                            />
                          ) : (
                            <span className="text-xs font-bold text-[#E9A83A]">
                              افتراضي
                            </span>
                          )}
                        </div>
                        <div className="flex flex-wrap items-center gap-2">
                          <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-[#DCE4DF] bg-white px-4 py-2 text-xs font-bold text-[#123D32] transition-colors hover:border-[#208568]">
                            <Camera className="h-4 w-4 text-[#208568]" />
                            {uploadingLogo ? 'جاري رفع الشعار...' : 'رفع شعار جديد'}
                            <input
                              type="file"
                              accept="image/*"
                              disabled={uploadingLogo}
                              onChange={(e) => {
                                handleUploadPlatformLogo(e.target.files?.[0]);
                                e.target.value = '';
                              }}
                              className="hidden"
                            />
                          </label>
                          {siteLogoUrl && (
                            <Button
                              variant="ghost"
                              size="sm"
                              className="text-red-600 hover:bg-red-50"
                              onClick={() => setSiteLogoUrl('')}
                            >
                              استعادة الشعار الافتراضي
                            </Button>
                          )}
                        </div>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                      <div>
                        <label className="mb-1 block text-xs font-bold text-[#123D32]">
                          الاسم العربي للمنصة
                        </label>
                        <input
                          type="text"
                          value={siteNameAr}
                          onChange={(e) => setSiteNameAr(e.target.value)}
                          className="input-field"
                        />
                      </div>
                      <div>
                        <label className="mb-1 block text-xs font-bold text-[#123D32]">
                          الاسم الإنجليزي
                        </label>
                        <input
                          type="text"
                          value={siteNameEn}
                          onChange={(e) => setSiteNameEn(e.target.value)}
                          className="input-field font-latin"
                        />
                      </div>
                      <div className="sm:col-span-2">
                        <label className="mb-1 block text-xs font-bold text-[#123D32]">
                          وصف المنصة في التذييل
                        </label>
                        <textarea
                          rows={2}
                          value={siteTagline}
                          onChange={(e) => setSiteTagline(e.target.value)}
                          className="input-field"
                        />
                      </div>
                      <div>
                        <label className="mb-1 block text-xs font-bold text-[#123D32]">
                          هاتف الدعم الرسمي
                        </label>
                        <input
                          type="tel"
                          value={supportPhone}
                          onChange={(e) => setSupportPhone(e.target.value)}
                          dir="ltr"
                          className="input-field font-latin text-right"
                        />
                      </div>
                      <div>
                        <label className="mb-1 block text-xs font-bold text-[#123D32]">
                          واتساب الدعم الرسمي
                        </label>
                        <input
                          type="tel"
                          value={supportWhatsapp}
                          onChange={(e) => setSupportWhatsapp(e.target.value)}
                          dir="ltr"
                          className="input-field font-latin text-right"
                        />
                      </div>
                      <div>
                        <label className="mb-1 block text-xs font-bold text-[#123D32]">
                          بريد الدعم الرسمي
                        </label>
                        <input
                          type="email"
                          value={supportEmail}
                          onChange={(e) => setSupportEmail(e.target.value)}
                          dir="ltr"
                          className="input-field font-latin text-right"
                        />
                      </div>
                      <div>
                        <label className="mb-1 block text-xs font-bold text-[#123D32]">
                          شارة الموقع الجغرافي في التذييل
                        </label>
                        <input
                          type="text"
                          value={locationLabel}
                          onChange={(e) => setLocationLabel(e.target.value)}
                          className="input-field"
                        />
                      </div>
                      <div>
                        <label className="mb-1 block text-xs font-bold text-[#123D32]">
                          عنوان صندوق الأمان في التذييل
                        </label>
                        <input
                          type="text"
                          value={safetyTitle}
                          onChange={(e) => setSafetyTitle(e.target.value)}
                          className="input-field"
                        />
                      </div>
                      <div>
                        <label className="mb-1 block text-xs font-bold text-[#123D32]">
                          سطر الحقوق السفلي (إنجليزي/عربي)
                        </label>
                        <input
                          type="text"
                          value={copyrightNote}
                          onChange={(e) => setCopyrightNote(e.target.value)}
                          className="input-field font-latin"
                        />
                      </div>
                      <div className="sm:col-span-2">
                        <label className="mb-1 block text-xs font-bold text-[#123D32]">
                          نص صندوق الأمان في التذييل
                        </label>
                        <textarea
                          rows={2}
                          value={safetyText}
                          onChange={(e) => setSafetyText(e.target.value)}
                          className="input-field"
                        />
                      </div>
                    </div>
                  </div>

                  {/* Card 2: Full Home Page Content Editor */}
                  <div className="surface-card space-y-5 p-6">
                    <div>
                      <h2 className="text-lg font-extrabold text-[#123D32]">
                        2. تعديل جميع نصوص وبيانات الصفحة الرئيسية
                      </h2>
                      <p className="text-xs text-[#616E6A]">
                        تحكم كامل في الشريط الإعلاني العلوي، واجهة الترحيب (Hero)،
                        أزرار الدعوة، وفقرة التعريف أسفل الصفحة.
                      </p>
                    </div>

                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                      <div className="sm:col-span-2">
                        <label className="mb-1 block text-xs font-bold text-[#123D32]">
                          شريط تنبيه / إعلان علوي (اتركه فارغاً لإخفائه)
                        </label>
                        <input
                          type="text"
                          value={announcementBanner}
                          onChange={(e) => setAnnouncementBanner(e.target.value)}
                          placeholder="مثال: أهلاً بكم في سوق سقطرى – التسجيل وفتح المتاجر مجاني الآن!"
                          className="input-field"
                        />
                      </div>

                      <div className="sm:col-span-2">
                        <label className="mb-1 block text-xs font-bold text-[#123D32]">
                          الشارة العلوية في واجهة الرئيسية (Hero Badge)
                        </label>
                        <input
                          type="text"
                          value={heroBadge}
                          onChange={(e) => setHeroBadge(e.target.value)}
                          className="input-field"
                        />
                      </div>

                      <div>
                        <label className="mb-1 block text-xs font-bold text-[#123D32]">
                          العنوان الرئيسي (الجزء الأبيض)
                        </label>
                        <input
                          type="text"
                          value={heroTitleMain}
                          onChange={(e) => setHeroTitleMain(e.target.value)}
                          className="input-field"
                        />
                      </div>

                      <div>
                        <label className="mb-1 block text-xs font-bold text-[#123D32]">
                          العنوان الرئيسي (الجزء الذهبي المميّز)
                        </label>
                        <input
                          type="text"
                          value={heroTitleAccent}
                          onChange={(e) => setHeroTitleAccent(e.target.value)}
                          className="input-field"
                        />
                      </div>

                      <div className="sm:col-span-2">
                        <label className="mb-1 block text-xs font-bold text-[#123D32]">
                          الوصف تحت العنوان الرئيسي
                        </label>
                        <textarea
                          rows={2}
                          value={heroSubtitle}
                          onChange={(e) => setHeroSubtitle(e.target.value)}
                          className="input-field"
                        />
                      </div>

                      <div className="sm:col-span-2">
                        <label className="mb-1 block text-xs font-bold text-[#123D32]">
                          النص التوضيحي داخل مربع البحث
                        </label>
                        <input
                          type="text"
                          value={heroSearchPlaceholder}
                          onChange={(e) =>
                            setHeroSearchPlaceholder(e.target.value)
                          }
                          className="input-field"
                        />
                      </div>

                      <div>
                        <label className="mb-1 block text-xs font-bold text-[#123D32]">
                          نص زر إضافة إعلان
                        </label>
                        <input
                          type="text"
                          value={heroCtaAdd}
                          onChange={(e) => setHeroCtaAdd(e.target.value)}
                          className="input-field"
                        />
                      </div>

                      <div>
                        <label className="mb-1 block text-xs font-bold text-[#123D32]">
                          نص زر تصفح الإعلانات
                        </label>
                        <input
                          type="text"
                          value={heroCtaBrowse}
                          onChange={(e) => setHeroCtaBrowse(e.target.value)}
                          className="input-field"
                        />
                      </div>

                      <div className="sm:col-span-2">
                        <label className="mb-1 block text-xs font-bold text-[#123D32]">
                          عنوان بانر فتح المتاجر والمكاتب السفلي
                        </label>
                        <input
                          type="text"
                          value={ctaTitle}
                          onChange={(e) => setCtaTitle(e.target.value)}
                          className="input-field"
                        />
                      </div>

                      <div className="sm:col-span-2">
                        <label className="mb-1 block text-xs font-bold text-[#123D32]">
                          وصف بانر فتح المتاجر والمكاتب السفلي
                        </label>
                        <textarea
                          rows={2}
                          value={ctaSubtitle}
                          onChange={(e) => setCtaSubtitle(e.target.value)}
                          className="input-field"
                        />
                      </div>

                      <div className="sm:col-span-2">
                        <label className="mb-1 block text-xs font-bold text-[#123D32]">
                          عنوان فقرة التعريف بجزيرة سقطرى أسفل الصفحة
                        </label>
                        <input
                          type="text"
                          value={aboutTitle}
                          onChange={(e) => setAboutTitle(e.target.value)}
                          className="input-field"
                        />
                      </div>

                      <div className="sm:col-span-2">
                        <label className="mb-1 block text-xs font-bold text-[#123D32]">
                          نص فقرة التعريف بجزيرة سقطرى
                        </label>
                        <textarea
                          rows={3}
                          value={aboutBody}
                          onChange={(e) => setAboutBody(e.target.value)}
                          className="input-field"
                        />
                      </div>
                    </div>
                  </div>

                  {/* Card 3: About Us Page & Platform Owner Photo */}
                  <div className="surface-card space-y-5 p-6">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <h2 className="text-lg font-extrabold text-[#123D32]">
                          3. صفحة «من نحن وعن المنصة» وصورة مالك المنصة
                        </h2>
                        <p className="text-xs text-[#616E6A]">
                          ارفع صورة مالك المنصة وعدّل اسمه وكلمته وقصة المنصة لتظهر فوراً في صفحة{' '}
                          <Link to="/about" className="font-bold text-[#208568] underline">
                            /about
                          </Link>
                          .
                        </p>
                      </div>
                    </div>

                    {/* Owner Photo Uploader */}
                    <div className="rounded-2xl border border-[#DCE4DF] bg-[#F6F7F5] p-4">
                      <div className="flex flex-wrap items-center gap-4">
                        <div className="flex h-24 w-24 shrink-0 items-center justify-center overflow-hidden rounded-2xl border-2 border-dashed border-[#C5D5CD] bg-white">
                          {ownerPhotoUrl ? (
                            <img
                              src={ownerPhotoUrl}
                              alt="صورة مالك المنصة"
                              className="h-full w-full object-cover"
                            />
                          ) : (
                            <UserCheck className="h-9 w-9 text-[#9AA8A3]" />
                          )}
                        </div>
                        <div className="min-w-0 flex-1 space-y-2">
                          <p className="text-sm font-extrabold text-[#123D32]">
                            صورة مؤسس ومالك المنصة
                          </p>
                          <p className="text-xs text-[#616E6A]">
                            تظهر صورتك الرسمية بإطار فاخر داخل صفحة «عن المنصة ومن نحن».
                          </p>
                          <div className="flex flex-wrap items-center gap-2">
                            <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl bg-[#123D32] px-3.5 py-2 text-xs font-bold text-white transition hover:bg-[#195344]">
                              <Camera className="h-4 w-4 text-[#E9A83A]" />
                              {uploadingOwnerPhoto
                                ? 'جاري رفع الصورة...'
                                : ownerPhotoUrl
                                ? 'تغيير صورة مالك المنصة'
                                : 'رفع صورة مالك المنصة'}
                              <input
                                type="file"
                                accept="image/*"
                                disabled={uploadingOwnerPhoto}
                                className="hidden"
                                onChange={(e) => {
                                  const f = e.target.files?.[0];
                                  e.target.value = '';
                                  handleUploadOwnerPhoto(f);
                                }}
                              />
                            </label>
                            {ownerPhotoUrl && (
                              <Button
                                type="button"
                                variant="outline"
                                size="sm"
                                onClick={() => setOwnerPhotoUrl('')}
                              >
                                إزالة الصورة
                              </Button>
                            )}
                          </div>
                        </div>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                      <div>
                        <label className="mb-1 block text-xs font-bold text-[#123D32]">
                          اسم مالك ومؤسس المنصة
                        </label>
                        <input
                          type="text"
                          value={ownerName}
                          onChange={(e) => setOwnerName(e.target.value)}
                          className="input-field"
                        />
                      </div>
                      <div>
                        <label className="mb-1 block text-xs font-bold text-[#123D32]">
                          الصفة / المنصب
                        </label>
                        <input
                          type="text"
                          value={ownerTitle}
                          onChange={(e) => setOwnerTitle(e.target.value)}
                          className="input-field"
                        />
                      </div>
                      <div className="sm:col-span-2">
                        <label className="mb-1 block text-xs font-bold text-[#123D32]">
                          كلمة مالك المنصة للزوار
                        </label>
                        <textarea
                          rows={3}
                          value={ownerBio}
                          onChange={(e) => setOwnerBio(e.target.value)}
                          className="input-field"
                        />
                      </div>
                      <div className="sm:col-span-2">
                        <label className="mb-1 block text-xs font-bold text-[#123D32]">
                          عنوان صفحة «عن المنصة ومن نحن»
                        </label>
                        <input
                          type="text"
                          value={aboutStoryTitle}
                          onChange={(e) => setAboutStoryTitle(e.target.value)}
                          className="input-field"
                        />
                      </div>
                      <div className="sm:col-span-2">
                        <label className="mb-1 block text-xs font-bold text-[#123D32]">
                          قصة وتعريف المنصة
                        </label>
                        <textarea
                          rows={3}
                          value={aboutStoryBody}
                          onChange={(e) => setAboutStoryBody(e.target.value)}
                          className="input-field"
                        />
                      </div>
                      <div>
                        <label className="mb-1 block text-xs font-bold text-[#123D32]">
                          رؤية المنصة
                        </label>
                        <textarea
                          rows={3}
                          value={aboutVision}
                          onChange={(e) => setAboutVision(e.target.value)}
                          className="input-field"
                        />
                      </div>
                      <div>
                        <label className="mb-1 block text-xs font-bold text-[#123D32]">
                          رسالة المنصة
                        </label>
                        <textarea
                          rows={3}
                          value={aboutMission}
                          onChange={(e) => setAboutMission(e.target.value)}
                          className="input-field"
                        />
                      </div>
                    </div>
                  </div>

                  {/* Card 4: Moderation & Currency Policy */}
                  <div className="surface-card space-y-4 p-6">
                    <h2 className="text-lg font-extrabold text-[#123D32]">
                      4. سياسات الإعلانات والعملات المعتمدة
                    </h2>
                    <p className="text-xs text-[#208568] font-bold">
                      العملات المفعّلة في المنصة: الريال اليمني (YER) • الريال
                      السعودي (SAR) • الدرهم الإماراتي (AED) • الدولار الأمريكي
                      (USD)
                    </p>
                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                      <div>
                        <label className="mb-1 block text-xs font-bold text-[#123D32]">
                          الحد الأقصى للصور في الإعلان
                        </label>
                        <input
                          type="number"
                          min={1}
                          max={15}
                          value={maxImages}
                          onChange={(e) => setMaxImages(Number(e.target.value))}
                          className="input-field font-latin"
                        />
                      </div>
                      <div>
                        <label className="mb-1 block text-xs font-bold text-[#123D32]">
                          مدة التمييز الافتراضية (أيام)
                        </label>
                        <input
                          type="number"
                          min={1}
                          max={90}
                          value={featuredDefaultDays}
                          onChange={(e) =>
                            setFeaturedDefaultDays(Number(e.target.value))
                          }
                          className="input-field font-latin"
                        />
                      </div>
                    </div>

                    {/* Live Currency Exchange Rates (YER per 1 unit) */}
                    <div className="border-t border-[#EDF2EE] pt-4">
                      <p className="mb-2 text-xs font-extrabold text-[#123D32]">
                        أسعار الصرف للتحويل التلقائي (كم ريال يمني YER مقابل 1 وحدة):
                      </p>
                      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                        <div>
                          <label className="mb-1 block text-xs font-bold text-[#616E6A]">
                            1 دولار أمريكي (USD) = YER
                          </label>
                          <input
                            type="number"
                            min={1}
                            value={rateUsd}
                            onChange={(e) => setRateUsd(Number(e.target.value))}
                            className="input-field font-latin"
                          />
                        </div>
                        <div>
                          <label className="mb-1 block text-xs font-bold text-[#616E6A]">
                            1 ريال سعودي (SAR) = YER
                          </label>
                          <input
                            type="number"
                            min={1}
                            value={rateSar}
                            onChange={(e) => setRateSar(Number(e.target.value))}
                            className="input-field font-latin"
                          />
                        </div>
                        <div>
                          <label className="mb-1 block text-xs font-bold text-[#616E6A]">
                            1 درهم إماراتي (AED) = YER
                          </label>
                          <input
                            type="number"
                            min={1}
                            value={rateAed}
                            onChange={(e) => setRateAed(Number(e.target.value))}
                            className="input-field font-latin"
                          />
                        </div>
                      </div>
                    </div>
                  </div>

                  <div className="flex justify-end">
                    <Button
                      type="submit"
                      variant="accent"
                      size="lg"
                      loading={savingSettings}
                    >
                      حفظ وتطبيق جميع بيانات المنصة فوراً
                    </Button>
                  </div>
                </form>
              )}
            </>
          )}
        </div>
      </div>

      {/* Add New User Modal (Super Admin) */}
      <Modal
        isOpen={addUserOpen}
        onClose={() => setAddUserOpen(false)}
        title="إضافة مستخدم جديد للمنصة"
        subtitle="يتم إنشاء الحساب وتفعيله تلقائياً ليتمكن المستخدم من تسجيل الدخول فوراً"
        size="md"
      >
        <form onSubmit={handleCreateUser} className="space-y-4">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <label className="mb-1 block text-xs font-bold text-[#123D32]">
                الاسم الكامل *
              </label>
              <input
                type="text"
                required
                value={newUserName}
                onChange={(e) => setNewUserName(e.target.value)}
                placeholder="مثال: أحمد السقطري"
                className="input-field"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-bold text-[#123D32]">
                البريد الإلكتروني *
              </label>
              <input
                type="email"
                required
                value={newUserEmail}
                onChange={(e) => setNewUserEmail(e.target.value)}
                placeholder="user@example.com"
                dir="ltr"
                className="input-field font-latin text-right"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-bold text-[#123D32]">
                كلمة المرور *
              </label>
              <input
                type="text"
                required
                minLength={6}
                value={newUserPassword}
                onChange={(e) => setNewUserPassword(e.target.value)}
                placeholder="6 أحرف على الأقل"
                dir="ltr"
                className="input-field font-latin text-right"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-bold text-[#123D32]">
                رقم الهاتف
              </label>
              <input
                type="tel"
                value={newUserPhone}
                onChange={(e) => setNewUserPhone(e.target.value)}
                placeholder="77XXXXXXX"
                dir="ltr"
                className="input-field font-latin text-right"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-bold text-[#123D32]">
                رقم واتساب (اختياري)
              </label>
              <input
                type="tel"
                value={newUserWhatsapp}
                onChange={(e) => setNewUserWhatsapp(e.target.value)}
                placeholder="نفس رقم الهاتف"
                dir="ltr"
                className="input-field font-latin text-right"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-bold text-[#123D32]">
                الصلاحية / الدور *
              </label>
              <select
                value={newUserRole}
                onChange={(e) => setNewUserRole(e.target.value as UserRole)}
                className="input-field"
              >
                <option value="user">مستخدم عادي</option>
                <option value="moderator">مشرف (Moderator)</option>
                <option value="admin">مدير (Admin)</option>
                <option value="super_admin">مدير النظام (Super Admin)</option>
              </select>
            </div>

            <div>
              <label className="mb-1 block text-xs font-bold text-[#123D32]">
                نوع النشاط
              </label>
              <select
                value={newUserAccountType}
                onChange={(e) =>
                  setNewUserAccountType(e.target.value as AccountType)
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
          </div>

          <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-bold text-[#123D32]">
            <input
              type="checkbox"
              checked={newUserVerified}
              onChange={(e) => setNewUserVerified(e.target.checked)}
              className="h-4 w-4 accent-[#123D32]"
            />
            توثيق الحساب مباشرة (شارة موثق)
          </label>

          <div className="flex justify-end gap-2 pt-2">
            <Button variant="outline" onClick={() => setAddUserOpen(false)}>
              إلغاء
            </Button>
            <Button
              type="submit"
              variant="primary"
              loading={creatingUser}
              icon={<UserPlus className="h-4 w-4" />}
            >
              إنشاء المستخدم
            </Button>
          </div>
        </form>
      </Modal>

      {/* Approve / Set Display Duration Modal */}
      <Modal
        isOpen={Boolean(approveTarget)}
        onClose={() => setApproveTarget(null)}
        title={
          approveTarget?.mode === 'extend'
            ? 'تحديد / تمديد مدة ظهور الإعلان'
            : 'قبول الإعلان وتحديد مدة ظهوره'
        }
        subtitle={approveTarget?.listing.title}
        size="sm"
      >
        <form onSubmit={handleConfirmApproveWithDuration} className="space-y-4">
          <p className="text-xs leading-relaxed text-[#616E6A]">
            اختر المدة التي سيظهر فيها هذا الإعلان للزوار في سوق سقطرى. بعد
            انتهاء المدة سيختفي الإعلان تلقائياً من العرض العام حتى يتم تجديده.
          </p>

          <div className="grid grid-cols-3 gap-2">
            {(
              [
                { id: '7', label: '7 أيام' },
                { id: '15', label: '15 يوماً' },
                { id: '30', label: '30 يوماً' },
                { id: '60', label: '60 يوماً' },
                { id: '90', label: '90 يوماً' },
                { id: 'unlimited', label: 'مفتوح' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setDurationChoice(opt.id)}
                className={cn(
                  'rounded-xl border py-2.5 text-xs font-extrabold transition-colors',
                  durationChoice === opt.id
                    ? 'border-[#123D32] bg-[#123D32] text-white'
                    : 'border-[#DCE4DF] bg-[#F6F7F5] text-[#252B29] hover:border-[#208568]'
                )}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <div className="space-y-2">
            <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-bold text-[#123D32]">
              <input
                type="radio"
                checked={durationChoice === 'custom'}
                onChange={() => setDurationChoice('custom')}
                className="accent-[#123D32]"
              />
              تحديد مدة مخصصة بالأيام
            </label>
            {durationChoice === 'custom' && (
              <input
                type="number"
                min={1}
                max={3650}
                required
                value={customDays}
                onChange={(e) => setCustomDays(e.target.value)}
                placeholder="عدد الأيام..."
                className="input-field font-latin"
              />
            )}
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button variant="outline" onClick={() => setApproveTarget(null)}>
              إلغاء
            </Button>
            <Button
              type="submit"
              variant="secondary"
              loading={actionBusyId === approveTarget?.listing.id}
              icon={<Check className="h-4 w-4" />}
            >
              {approveTarget?.mode === 'extend'
                ? 'حفظ المدة الجديدة'
                : 'قبول ونشر الإعلان'}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Store Reject / Suspend Modal */}
      <Modal
        isOpen={Boolean(storeModTarget)}
        onClose={() => setStoreModTarget(null)}
        title={
          storeModTarget?.nextStatus === 'suspended'
            ? 'إيقاف المتجر مؤقتاً'
            : 'رفض طلب فتح المتجر'
        }
        subtitle={storeModTarget?.store.name}
        size="sm"
      >
        <form onSubmit={handleConfirmStoreModeration} className="space-y-4">
          <div>
            <label className="mb-1 block text-xs font-bold text-[#123D32]">
              السبب (سيظهر لصاحب المتجر) *
            </label>
            <textarea
              required
              rows={4}
              value={storeModReason}
              onChange={(e) => setStoreModReason(e.target.value)}
              placeholder="اكتب سبب الرفض أو الإيقاف بوضوح..."
              className="input-field"
            />
          </div>
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setStoreModTarget(null)}>
              إلغاء
            </Button>
            <Button
              type="submit"
              variant="danger"
              loading={actionBusyId === storeModTarget?.store.id}
            >
              تأكيد الإجراء
            </Button>
          </div>
        </form>
      </Modal>

      {/* Reject Listing with Reason Modal */}
      <Modal
        isOpen={Boolean(rejectTarget)}
        onClose={() => setRejectTarget(null)}
        title="رفض الإعلان مع ذكر السبب"
        subtitle={rejectTarget?.title}
        size="sm"
      >
        <form onSubmit={handleRejectListing} className="space-y-4">
          <div>
            <label className="mb-1 block text-xs font-bold text-[#123D32]">
              سبب الرفض (سيظهر للمعلن ليتمكن من التعديل) *
            </label>
            <textarea
              required
              rows={4}
              value={rejectReason}
              onChange={(e) => setRejectReason(e.target.value)}
              placeholder="مثال: الصور غير واضحة أو السعر غير منطقي أو القسم غير مطابق..."
              className="input-field"
            />
          </div>
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setRejectTarget(null)}>
              إلغاء
            </Button>
            <Button
              type="submit"
              variant="danger"
              loading={actionBusyId === rejectTarget?.id}
            >
              تأكيد الرفض
            </Button>
          </div>
        </form>
      </Modal>

      {/* Confirm Delete Modal */}
      <Modal
        isOpen={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        title="تأكيد حذف الإعلان نهائياً"
        subtitle={deleteTarget?.title}
        size="sm"
      >
        <p className="text-sm text-[#252B29]">
          سيتم حذف الإعلان وجميع صوره وتفاصيله نهائياً من قاعدة البيانات مع
          توثيق العملية في سجل الإدارة.
        </p>
        <div className="mt-6 flex justify-end gap-2">
          <Button variant="outline" onClick={() => setDeleteTarget(null)}>
            إلغاء
          </Button>
          <Button
            variant="danger"
            loading={actionBusyId === deleteTarget?.id}
            onClick={handleDeleteListing}
          >
            نعم، احذف نهائياً
          </Button>
        </div>
      </Modal>

      {/* Admin 3D Store Size, Shelves, Decor & Owner Avatar Customizer Modal */}
      {user?.id && (
        <Store3DCustomizerModal
          store={customizing3DStore}
          adminId={user.id}
          onClose={() => setCustomizing3DStore(null)}
          onSaved={loadAll}
        />
      )}
    </PageTransition>
  );
};

const ListingExpiryLabel: React.FC<{ expiresAt?: string | null }> = ({
  expiresAt,
}) => {
  if (!expiresAt) {
    return (
      <span className="block text-[11px] font-semibold text-[#208568]">
        مدة الظهور: مفتوحة
      </span>
    );
  }
  const diffMs = new Date(expiresAt).getTime() - Date.now();
  if (diffMs <= 0) {
    return (
      <span className="inline-flex items-center gap-1 rounded bg-red-50 px-1.5 py-0.5 text-[10px] font-extrabold text-red-700">
        منتهي الصلاحية (مخفي عن الزوار)
      </span>
    );
  }
  const daysLeft = Math.ceil(diffMs / 86400000);
  return (
    <span className="block text-[11px] font-semibold text-[#616E6A]">
      متبقي للظهور: <strong className="font-latin text-[#123D32]">{daysLeft}</strong> يوم
    </span>
  );
};

const AdminKpi: React.FC<{
  label: string;
  value: number;
  icon: React.ReactNode;
  highlight?: boolean;
  onClick?: () => void;
}> = ({ label, value, icon, highlight, onClick }) => (
  <button
    type="button"
    onClick={onClick}
    className={cn(
      'surface-card flex flex-col items-start p-4 text-right transition-all hover:shadow-card',
      highlight && 'border-amber-300 bg-amber-50/40'
    )}
  >
    <div className="mb-2 flex h-9 w-9 items-center justify-center rounded-xl bg-[#F6F7F5]">
      {icon}
    </div>
    <span className="font-latin text-2xl font-black text-[#123D32]">{value}</span>
    <span className="text-xs font-semibold text-[#616E6A]">{label}</span>
  </button>
);
