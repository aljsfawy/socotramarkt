import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  BadgeCheck,
  BarChart3,
  Box,
  Building2,
  CheckCircle2,
  ChevronDown,
  Cpu,
  Crown,
  Edit3,
  ExternalLink,
  Eye,
  FileCheck2,
  Flame,
  FolderPlus,
  ImagePlus,
  MessageSquare,
  Package,
  Plus,
  Send,
  Settings,
  Share2,
  ShoppingBag,
  Sparkles,
  Star,
  Store as StoreIcon,
  Trash2,
  Upload,
  UserPlus,
  Users,
  XCircle,
} from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { useToast } from '../contexts/ToastContext';
import {
  addStoreMemberByEmail,
  createStoreCategory,
  createStoreProductWithImages,
  deleteStoreCategory,
  deleteStoreProduct,
  fetchMyManagedStores,
  fetchStoreCategories,
  fetchStoreInquiries,
  fetchStoreListings,
  fetchStoreMembers,
  fetchStoreProducts,
  removeStoreMember,
  replyToStoreInquiry,
  updateStoreProductWithImages,
  uploadStore3DModelFile,
} from '../services/storesService';
import {
  DEFAULT_PLATFORM_STORE_3D_SETTINGS,
  fetchPlatformStore3DSettings,
  requestAI3DModelGeneration,
} from '../services/ai3dGeneratorService';
import {
  cancelOrder,
  confirmOrderSale,
  fetchStoreOrders,
} from '../services/ordersService';
import type {
  CurrencyType,
  Listing,
  Order,
  PlatformStore3DSettings,
  ProductAvailability,
  ProductDisplayStyle,
  ShelfSlotType,
  Store,
  StoreCategory,
  StoreImage,
  StoreInquiry,
  StoreMember,
  StoreMemberRole,
  StoreProduct,
} from '../types/database';
import {
  BUSINESS_TYPE_LABELS,
  LISTING_STATUS_META,
  PAYMENT_METHOD_LABELS,
  PRODUCT_AVAILABILITY_META,
  SECTIONS_META,
  STORE_KIND_LABELS,
  STORE_MEMBER_ROLE_LABELS,
  STORE_PRODUCT_STATUS_META,
  STORE_STATUS_META,
} from '../lib/constants';
import { cn, formatPrice, formatRelativeTime } from '../lib/utils';
import { Button } from '../components/ui/Button';
import { Badge } from '../components/ui/Badge';
import { Modal } from '../components/ui/Modal';
import { EmptyState } from '../components/ui/EmptyState';
import { SkeletonBox } from '../components/ui/Skeleton';
import { PageTransition } from '../components/motion/MotionPrimitives';
import { ChatWorkspace } from '../components/chat/ChatWorkspace';
import { InvoiceModal } from '../components/invoices/InvoiceModal';
import { ShareModal, type SharePayload } from '../components/ui/ShareModal';
import {
  StoreDealsManager,
  StorePlansManager,
} from '../components/stores/StoreDealsAndPlansTab';
import { StoreStoriesManager } from '../components/stores/StoreStoriesManager';
import { StoreOwner3DStudioTab } from '../components/stores/StoreOwner3DStudioTab';

type StoreTab =
  | 'overview'
  | 'orders'
  | 'products'
  | 'showroom_3d'
  | 'stories'
  | 'deals'
  | 'plans'
  | 'categories'
  | 'properties'
  | 'chat'
  | 'inquiries'
  | 'members';

const SHELF_SLOT_OPTIONS: {
  value: ShelfSlotType;
  icon: string;
  label: string;
  hint: string;
}[] = [
  {
    value: 'window_display',
    icon: '🪟',
    label: 'واجهة المحل (فاترينة)',
    hint: 'أول ما يراه الزبون عند المدخل',
  },
  {
    value: 'center_island',
    icon: '👑',
    label: 'طاولة العرض الوسطى VIP',
    hint: 'للمنتجات المميزة والملابس البارزة',
  },
  {
    value: 'right_lower',
    icon: '➡️',
    label: 'الرف الأيمن السفلي',
    hint: 'بمستوى النظر — مثالي للعرض الرئيسي',
  },
  {
    value: 'right_upper',
    icon: '↗️',
    label: 'الرف الأيمن العلوي',
    hint: 'للمنتجات الإضافية والعلب المرتبة',
  },
  {
    value: 'left_lower',
    icon: '⬅️',
    label: 'الرف الأيسر السفلي',
    hint: 'بمستوى النظر — وعلاقات الملابس',
  },
  {
    value: 'left_upper',
    icon: '↖️',
    label: 'الرف الأيسر العلوي',
    hint: 'للبضائع المتنوعة والإكسسوارات',
  },
];

const SHELF_SLOT_LABELS: Record<ShelfSlotType, string> = {
  window_display: 'واجهة المحل',
  center_island: 'طاولة VIP الوسطى',
  right_lower: 'الرف الأيمن السفلي',
  right_upper: 'الرف الأيمن العلوي',
  left_lower: 'الرف الأيسر السفلي',
  left_upper: 'الرف الأيسر العلوي',
};

const DISPLAY_STYLE_OPTIONS: {
  value: ProductDisplayStyle;
  icon: string;
  label: string;
}[] = [
  { value: 'auto', icon: '✨', label: 'تلقائي حسب نشاط المحل' },
  { value: 'clothing_hanger', icon: '🧥', label: 'شماعة ملابس معلّقة' },
  { value: 'mannequin_stand', icon: '👗', label: 'مجسّم مانيكان أزياء' },
  { value: 'glass_case', icon: '💎', label: 'فاترينة زجاجية مضيئة' },
  { value: 'shelf_box', icon: '📦', label: 'عرض مباشر على الرف' },
];

export const StoreDashboardPage: React.FC = () => {
  const { user, refreshManagedStores } = useAuth();
  const toast = useToast();

  const [loadingStores, setLoadingStores] = useState(true);
  const [stores, setStores] = useState<Store[]>([]);
  const [selectedStoreId, setSelectedStoreId] = useState<string>('');
  const [activeTab, setActiveTab] = useState<StoreTab>('overview');
  const [storeNavDropdownOpen, setStoreNavDropdownOpen] = useState(false);

  const [loadingData, setLoadingData] = useState(false);
  const [orders, setOrders] = useState<Order[]>([]);
  const [confirmingOrderId, setConfirmingOrderId] = useState<string | null>(null);
  const [invoiceOrder, setInvoiceOrder] = useState<Order | null>(null);
  const [sharePayload, setSharePayload] = useState<SharePayload | null>(null);
  const [products, setProducts] = useState<StoreProduct[]>([]);
  const [categories, setCategories] = useState<StoreCategory[]>([]);
  const [properties, setProperties] = useState<Listing[]>([]);
  const [inquiries, setInquiries] = useState<StoreInquiry[]>([]);
  const [members, setMembers] = useState<StoreMember[]>([]);

  // Category Form
  const [newCategoryName, setNewCategoryName] = useState('');
  const [addingCat, setAddingCat] = useState(false);

  // Member Form
  const [memberEmail, setMemberEmail] = useState('');
  const [memberRole, setMemberRole] = useState<StoreMemberRole>('editor');
  const [addingMember, setAddingMember] = useState(false);

  // Inquiry Reply
  const [replyDrafts, setReplyDrafts] = useState<Record<string, string>>({});
  const [replyingId, setReplyingId] = useState<string | null>(null);

  // Product Modal (Add / Edit)
  const [productModalOpen, setProductModalOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<StoreProduct | null>(null);
  const [prodTitle, setProdTitle] = useState('');
  const [prodDesc, setProdDesc] = useState('');
  const [prodCategoryId, setProdCategoryId] = useState('');
  const [prodPrice, setProdPrice] = useState('');
  const [prodCurrency, setProdCurrency] = useState<CurrencyType>('YER');
  const [prodQty, setProdQty] = useState('1');
  const [prodAvail, setProdAvail] = useState<ProductAvailability>('in_stock');
  const [prodShelfSlot, setProdShelfSlot] = useState<ShelfSlotType>('right_lower');
  const [prodDisplayStyle, setProdDisplayStyle] = useState<ProductDisplayStyle>('auto');
  const [prodModel3DUrl, setProdModel3DUrl] = useState('');
  const [prodModelStoragePath, setProdModelStoragePath] = useState('');
  const [prodModelScale, setProdModelScale] = useState('1');
  const [prodModelRotationY, setProdModelRotationY] = useState('0');
  const [uploadingModel3D, setUploadingModel3D] = useState(false);
  const [requestingAI3D, setRequestingAI3D] = useState(false);
  const [platform3DSettings, setPlatform3DSettings] =
    useState<PlatformStore3DSettings>(DEFAULT_PLATFORM_STORE_3D_SETTINGS);
  const [prodExistingImages, setProdExistingImages] = useState<StoreImage[]>([]);
  const [prodRemovedIds, setProdRemovedIds] = useState<string[]>([]);
  const [prodRemovedPaths, setProdRemovedPaths] = useState<string[]>([]);
  const [prodNewFiles, setProdNewFiles] = useState<{ file: File; url: string }[]>([]);
  const [prodCoverIndex, setProdCoverIndex] = useState(0);
  const [savingProduct, setSavingProduct] = useState(false);

  // Delete Product Confirm
  const [deleteProdTarget, setDeleteProdTarget] = useState<StoreProduct | null>(null);
  const [deletingProd, setDeletingProd] = useState(false);

  useEffect(() => {
    fetchPlatformStore3DSettings().then(setPlatform3DSettings).catch(() => {});
  }, []);

  useEffect(() => {
    if (!user?.id) return;
    setLoadingStores(true);
    fetchMyManagedStores(user.id)
      .then((list) => {
        setStores(list);
        if (list[0]) setSelectedStoreId(list[0].id);
      })
      .catch(() => setStores([]))
      .finally(() => setLoadingStores(false));
  }, [user?.id]);

  const activeStore = useMemo(
    () => stores.find((s) => s.id === selectedStoreId) ?? null,
    [stores, selectedStoreId]
  );

  const loadStoreWorkspace = async (storeId: string) => {
    setLoadingData(true);
    try {
      const [ords, prods, cats, props, inqs, mems] = await Promise.all([
        fetchStoreOrders(storeId).catch(() => []),
        fetchStoreProducts(storeId, false),
        fetchStoreCategories(storeId),
        fetchStoreListings(storeId, false),
        fetchStoreInquiries(storeId),
        fetchStoreMembers(storeId),
      ]);
      setOrders(ords);
      setProducts(prods);
      setCategories(cats);
      setProperties(props);
      setInquiries(inqs);
      setMembers(mems);
    } catch (err) {
      toast.error(
        'تعذر تحميل بيانات المتجر',
        err instanceof Error ? err.message : undefined
      );
    } finally {
      setLoadingData(false);
    }
  };

  useEffect(() => {
    if (selectedStoreId) {
      loadStoreWorkspace(selectedStoreId);
    }
  }, [selectedStoreId]);

  const myMemberRole = useMemo(() => {
    if (!activeStore || !user?.id) return null;
    if (activeStore.owner_id === user.id) return 'owner' as const;
    return members.find((m) => m.user_id === user.id)?.member_role ?? null;
  }, [activeStore, members, user?.id]);

  const canManageTeam = myMemberRole === 'owner' || myMemberRole === 'manager';

  const openAddProductModal = () => {
    setEditingProduct(null);
    setProdTitle('');
    setProdDesc('');
    setProdCategoryId('');
    setProdPrice('');
    setProdCurrency('YER');
    setProdQty('1');
    setProdAvail('in_stock');
    setProdShelfSlot('right_lower');
    setProdDisplayStyle(
      activeStore?.business_type === 'clothing' ? 'clothing_hanger' : 'auto'
    );
    setProdModel3DUrl('');
    setProdModelStoragePath('');
    setProdModelScale('1');
    setProdModelRotationY('0');
    setProdExistingImages([]);
    setProdRemovedIds([]);
    setProdRemovedPaths([]);
    setProdNewFiles([]);
    setProdCoverIndex(0);
    setProductModalOpen(true);
  };

  const openEditProductModal = (prod: StoreProduct) => {
    setEditingProduct(prod);
    setProdTitle(prod.title);
    setProdDesc(prod.description);
    setProdCategoryId(prod.category_id || '');
    setProdPrice(String(prod.price));
    setProdCurrency(prod.currency);
    setProdQty(String(prod.quantity));
    setProdAvail(prod.availability_status);
    setProdShelfSlot(prod.shelf_slot || 'right_lower');
    setProdDisplayStyle(prod.display_style || 'auto');
    setProdModel3DUrl(prod.model_3d_url || '');
    setProdModelStoragePath(prod.model_storage_path || '');
    setProdModelScale(String(prod.model_scale ?? 1));
    setProdModelRotationY(String(prod.model_rotation_y ?? 0));
    setProdExistingImages(prod.images || []);
    setProdRemovedIds([]);
    setProdRemovedPaths([]);
    setProdNewFiles([]);
    setProdCoverIndex(0);
    setProductModalOpen(true);
  };

  const handleProductFilesChange = (files: FileList | null) => {
    if (!files) return;
    const added: { file: File; url: string }[] = [];
    for (const file of Array.from(files).slice(0, 6)) {
      if (!file.type.startsWith('image/') || file.size > 5 * 1024 * 1024) continue;
      added.push({ file, url: URL.createObjectURL(file) });
    }
    setProdNewFiles((prev) => [...prev, ...added]);
  };

  const handleSaveProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user?.id || !activeStore) return;
    if (prodTitle.trim().length < 2) {
      toast.error('يرجى كتابة اسم المنتج');
      return;
    }

    const payload = {
      category_id: prodCategoryId || null,
      title: prodTitle.trim(),
      description: prodDesc.trim(),
      price: Number(prodPrice) || 0,
      currency: prodCurrency,
      quantity: Math.max(0, Number(prodQty) || 0),
      availability_status: prodAvail,
      shelf_slot: prodShelfSlot,
      display_style: prodDisplayStyle,
      model_3d_url: prodModel3DUrl.trim() || null,
      model_storage_path: prodModelStoragePath.trim() || null,
      model_scale: Math.min(3, Math.max(0.25, Number(prodModelScale) || 1)),
      model_rotation_y: Number(prodModelRotationY) || 0,
    };

    setSavingProduct(true);
    try {
      if (editingProduct) {
        await updateStoreProductWithImages({
          userId: user.id,
          productId: editingProduct.id,
          payload,
          newImageFiles: prodNewFiles.map((f) => f.file),
          removedImageIds: prodRemovedIds,
          removedStoragePaths: prodRemovedPaths,
        });
        toast.success('تم تحديث المنتج بنجاح');
      } else {
        await createStoreProductWithImages({
          userId: user.id,
          storeId: activeStore.id,
          payload,
          imageFiles: prodNewFiles.map((f) => f.file),
          coverIndex: prodCoverIndex,
        });
        toast.success(
          'تمت إضافة المنتج وإرساله للمراجعة',
          'سيظهر للعامة في متجرك فور اعتماده.'
        );
      }
      setProductModalOpen(false);
      await loadStoreWorkspace(activeStore.id);
    } catch (err) {
      toast.error(
        'تعذر حفظ المنتج',
        err instanceof Error ? err.message : undefined
      );
    } finally {
      setSavingProduct(false);
    }
  };

  const handleConfirmDeleteProduct = async () => {
    if (!deleteProdTarget || !activeStore) return;
    setDeletingProd(true);
    try {
      await deleteStoreProduct(deleteProdTarget);
      toast.success('تم حذف المنتج');
      setDeleteProdTarget(null);
      await loadStoreWorkspace(activeStore.id);
    } catch (err) {
      toast.error('تعذر حذف المنتج', err instanceof Error ? err.message : undefined);
    } finally {
      setDeletingProd(false);
    }
  };

  const handleAddCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeStore || !newCategoryName.trim()) return;
    setAddingCat(true);
    try {
      await createStoreCategory(activeStore.id, newCategoryName);
      setNewCategoryName('');
      toast.success('تمت إضافة التصنيف');
      await loadStoreWorkspace(activeStore.id);
    } catch (err) {
      toast.error('تعذر إضافة التصنيف', err instanceof Error ? err.message : undefined);
    } finally {
      setAddingCat(false);
    }
  };

  const handleAddMember = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeStore || !memberEmail.trim()) return;
    setAddingMember(true);
    try {
      await addStoreMemberByEmail({
        storeId: activeStore.id,
        email: memberEmail.trim(),
        memberRole,
      });
      setMemberEmail('');
      toast.success('تمت إضافة الموظف لفريق المتجر');
      await loadStoreWorkspace(activeStore.id);
    } catch (err) {
      toast.error('تعذر إضافة الموظف', err instanceof Error ? err.message : undefined);
    } finally {
      setAddingMember(false);
    }
  };

  const handleReplyInquiry = async (inqId: string) => {
    const text = (replyDrafts[inqId] || '').trim();
    if (!text) return;
    setReplyingId(inqId);
    try {
      await replyToStoreInquiry(inqId, text);
      toast.success('تم إرسال الرد للعميل');
      if (activeStore) await loadStoreWorkspace(activeStore.id);
    } catch (err) {
      toast.error('تعذر إرسال الرد', err instanceof Error ? err.message : undefined);
    } finally {
      setReplyingId(null);
    }
  };

  if (loadingStores) {
    return (
      <div className="container-market py-12 space-y-4">
        <SkeletonBox className="h-14 w-1/3" />
        <SkeletonBox className="h-64 w-full" />
      </div>
    );
  }

  if (stores.length === 0) {
    return (
      <div className="container-market py-16">
        <EmptyState
          icon={<StoreIcon className="h-9 w-9" />}
          title="ليس لديك متجر أو مكتب عقاري مسجّل بعد"
          description="يمكنك فتح متجرك الإلكتروني أو تسجيل مكتبك العقاري مجاناً من نفس حسابك الشخصي والحصول على لوحة تحكم مستقلة وصفحة عامة احترافية."
          action={
            <div className="flex flex-wrap justify-center gap-3">
              <Link to="/stores/new?kind=business_store">
                <Button variant="accent" icon={<StoreIcon className="h-4 w-4" />}>
                  افتح متجرك الآن
                </Button>
              </Link>
              <Link to="/stores/new?kind=real_estate_office">
                <Button variant="primary" icon={<Building2 className="h-4 w-4" />}>
                  سجّل مكتبك العقاري
                </Button>
              </Link>
            </div>
          }
        />
      </div>
    );
  }

  if (!activeStore) return null;

  const isOffice = activeStore.store_kind === 'real_estate_office';
  const statusMeta = STORE_STATUS_META[activeStore.status];
  const unreadInquiries = inquiries.filter((i) => !i.is_read).length;

  const pendingOrdersCount = orders.filter((o) => o.status === 'pending').length;

  const tabs: {
    id: StoreTab;
    label: string;
    icon: React.FC<{ className?: string }>;
    badge?: number;
  }[] = [
    { id: 'overview', label: 'نظرة عامة', icon: BarChart3 },
    {
      id: 'orders',
      label: 'الطلبات والمبيعات',
      icon: ShoppingBag,
      badge: pendingOrdersCount || orders.length,
    },
    {
      id: 'products',
      label: 'إدارة المنتجات',
      icon: Package,
      badge: products.length,
    },
    {
      id: 'showroom_3d',
      label: 'إدارة المتجر 3D',
      icon: Box,
    },
    {
      id: 'stories',
      label: 'ستوري المتجر',
      icon: Sparkles,
    },
    {
      id: 'deals',
      label: 'العروض والكوبونات',
      icon: Flame,
    },
    {
      id: 'plans',
      label: 'باقة المتجر والترقية',
      icon: Crown,
    },
    {
      id: 'categories',
      label: 'تصنيفات المتجر',
      icon: FolderPlus,
      badge: categories.length,
    },
    {
      id: 'properties',
      label: 'العقارات والأراضي',
      icon: Building2,
      badge: properties.length,
    },
    {
      id: 'chat',
      label: 'الدردشة المباشرة',
      icon: MessageSquare,
    },
    {
      id: 'inquiries',
      label: 'استفسارات العملاء',
      icon: MessageSquare,
      badge: unreadInquiries || inquiries.length,
    },
    ...(canManageTeam
      ? [
          {
            id: 'members' as const,
            label: 'إدارة الموظفين',
            icon: Users,
            badge: members.length,
          },
        ]
      : []),
  ];

  return (
    <PageTransition className="container-market py-8">
      {/* Header & Store Switcher */}
      <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="socotra-pill-green flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-2xl text-lg font-black text-white">
            {activeStore.logo_url ? (
              <img
                src={activeStore.logo_url}
                alt={activeStore.name}
                className="h-full w-full object-cover"
              />
            ) : (
              activeStore.name[0]
            )}
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-xl font-black text-[#0D5229] sm:text-2xl">
                {activeStore.name}
              </h1>
              {activeStore.is_verified && (
                <Badge variant="primary" className="text-[#E9A83A]">
                  <BadgeCheck className="h-3.5 w-3.5" />
                  موثق
                </Badge>
              )}
              <span
                className={cn(
                  'rounded-full border px-2.5 py-0.5 text-[11px] font-bold',
                  statusMeta.colorClass
                )}
              >
                {statusMeta.label}
              </span>
            </div>
            <p className="text-xs text-[#616E6A]">
              {STORE_KIND_LABELS[activeStore.store_kind]} •{' '}
              {BUSINESS_TYPE_LABELS[activeStore.business_type]}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {stores.length > 1 && (
            <select
              value={selectedStoreId}
              onChange={(e) => setSelectedStoreId(e.target.value)}
              className="input-field w-48"
            >
              {stores.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
          )}
          <Button
            variant="accent"
            size="sm"
            onClick={() =>
              setSharePayload({
                title: activeStore.name,
                description:
                  activeStore.description ||
                  `تسوّق منتجات وعروض ${activeStore.name} في سوق سقطرى`,
                path: `/store/${activeStore.slug}`,
                kind: 'store',
              })
            }
            icon={<Share2 className="h-4 w-4" />}
          >
            مشاركة رابط {isOffice ? 'المكتب' : 'المتجر'}
          </Button>
          <Link to={`/store/${activeStore.slug}`}>
            <Button
              variant="primary"
              size="sm"
              icon={<ExternalLink className="h-4 w-4" />}
            >
              شاهد {isOffice ? 'مكتبك' : 'محلك'} الحقيقي
            </Button>
          </Link>
          <Link to={`/stores/${activeStore.id}/edit`}>
            <Button
              variant="outline"
              size="sm"
              icon={<Settings className="h-4 w-4" />}
            >
              تعديل لوحة وشعار {isOffice ? 'المكتب' : 'المحل'}
            </Button>
          </Link>
          <Link to="/stores/new">
            <Button variant="ghost" size="sm" icon={<Plus className="h-4 w-4" />}>
              متجر / مكتب جديد
            </Button>
          </Link>
        </div>
      </div>

      {/* Status Alert */}
      {activeStore.status !== 'approved' && (
        <div
          className={cn(
            'mb-6 rounded-2xl border p-4 text-sm',
            statusMeta.colorClass
          )}
        >
          <p className="font-extrabold">حالة المتجر الحالية: {statusMeta.label}</p>
          {activeStore.status === 'pending' && (
            <p className="mt-0.5 text-xs">
              متجرك قيد المراجعة الإدارية حالياً. يمكنك البدء بتجهيز تصنيفاتك
              ومنتجاتك وسيظهر للجميع فور الموافقة.
            </p>
          )}
          {(activeStore.status === 'rejected' ||
            activeStore.status === 'suspended') &&
            activeStore.rejection_reason && (
              <p className="mt-0.5 text-xs font-semibold">
                السبب: {activeStore.rejection_reason}
              </p>
            )}
        </div>
      )}

      <div className="flex flex-col gap-6 lg:flex-row">
        {/* Sidebar (Desktop Vertical + Mobile/Tablet Professional Dropdown) */}
        <aside className="w-full shrink-0 lg:w-64">
          {/* Mobile & Tablet Clean Dropdown Menu (< lg) */}
          <div className="relative lg:hidden">
            {(() => {
              const currentTab = tabs.find((t) => t.id === activeTab) || tabs[0];
              const CurrentIcon = currentTab.icon;
              return (
                <>
                  <button
                    type="button"
                    onClick={() => setStoreNavDropdownOpen((prev) => !prev)}
                    aria-expanded={storeNavDropdownOpen}
                    className="surface-card flex w-full items-center justify-between gap-3 rounded-2xl border border-[#CBE6D2] bg-white px-4 py-3 text-right shadow-sm transition hover:border-[#1E8E3E]"
                  >
                    <span className="flex min-w-0 items-center gap-2.5">
                      <span className="socotra-pill-green flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-white">
                        <CurrentIcon className="h-4.5 w-4.5 text-[#FFE066]" />
                      </span>
                      <span className="min-w-0">
                        <span className="block text-[10.5px] font-bold text-[#5E7068]">
                          أقسام لوحة المتجر ({tabs.length})
                        </span>
                        <span className="flex items-center gap-2 truncate text-sm font-black text-[#0D5229]">
                          <span className="truncate">{currentTab.label}</span>
                          {typeof currentTab.badge === 'number' && currentTab.badge > 0 && (
                            <span className="rounded-full bg-[#FDF5E6] px-2 py-0.5 font-latin text-[11px] font-extrabold text-[#9A6708]">
                              {currentTab.badge}
                            </span>
                          )}
                        </span>
                      </span>
                    </span>
                    <ChevronDown
                      className={cn(
                        'h-5 w-5 shrink-0 text-[#0D5229] transition-transform duration-200',
                        storeNavDropdownOpen && 'rotate-180'
                      )}
                    />
                  </button>

                  {storeNavDropdownOpen && (
                    <div className="mt-2 rounded-2xl border border-[#CBE6D2] bg-white p-2.5 shadow-[0_18px_40px_rgba(10,45,25,0.14)]">
                      <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
                        {tabs.map((tab) => {
                          const Icon = tab.icon;
                          const active = activeTab === tab.id;
                          return (
                            <button
                              key={tab.id}
                              type="button"
                              onClick={() => {
                                setActiveTab(tab.id);
                                setStoreNavDropdownOpen(false);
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
                                <span className="truncate">{tab.label}</span>
                              </span>
                              {typeof tab.badge === 'number' && tab.badge > 0 && (
                                <span
                                  className={cn(
                                    'shrink-0 rounded-full px-2 py-0.5 font-latin text-[11px] font-extrabold',
                                    active
                                      ? 'bg-white/20 text-white'
                                      : 'bg-[#F6F7F5] text-[#123D32]'
                                  )}
                                >
                                  {tab.badge}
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
          <div className="surface-card hidden p-3 lg:sticky lg:top-24 lg:block">
            <nav className="flex flex-col gap-1">
              {tabs.map((tab) => {
                const Icon = tab.icon;
                const active = activeTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setActiveTab(tab.id)}
                    className={cn(
                      'flex shrink-0 items-center justify-between gap-2 rounded-2xl px-3.5 py-2.5 text-sm font-extrabold transition-all',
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
                      <span>{tab.label}</span>
                    </span>
                    {typeof tab.badge === 'number' && tab.badge > 0 && (
                      <span
                        className={cn(
                          'rounded-full px-2 py-0.5 font-latin text-[11px] font-extrabold',
                          active
                            ? 'bg-white/20 text-white'
                            : 'bg-[#F6F7F5] text-[#123D32]'
                        )}
                      >
                        {tab.badge}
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
          {loadingData ? (
            <SkeletonBox className="h-72 w-full" />
          ) : (
            <>
              {/* OVERVIEW */}
              {activeTab === 'overview' && (
                <div className="space-y-6">
                  <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
                    <KpiBox
                      label="عدد الزيارات"
                      value={activeStore.views_count}
                      icon={<Eye className="h-5 w-5 text-[#208568]" />}
                    />
                    <KpiBox
                      label="المنتجات"
                      value={products.length}
                      icon={<Package className="h-5 w-5 text-[#123D32]" />}
                    />
                    <KpiBox
                      label="العقارات والأراضي"
                      value={properties.length}
                      icon={<Building2 className="h-5 w-5 text-[#E9A83A]" />}
                    />
                    <KpiBox
                      label="استفسارات العملاء"
                      value={inquiries.length}
                      icon={<MessageSquare className="h-5 w-5 text-emerald-600" />}
                    />
                  </div>

                  <div className="surface-card flex flex-wrap items-center justify-between gap-4 p-6">
                    <div>
                      <h2 className="text-base font-extrabold text-[#123D32]">
                        إجراءات سريعة لـ {activeStore.name}
                      </h2>
                      <p className="mt-1 text-xs text-[#616E6A]">
                        أضف منتجات جديدة لمخزونك أو انشر أراضي وعقارات مرتبطة
                        بصفحة مكتبك.
                      </p>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {!isOffice && (
                        <Button
                          variant="accent"
                          onClick={openAddProductModal}
                          icon={<Plus className="h-4 w-4" />}
                        >
                          إضافة منتج جديد
                        </Button>
                      )}
                      <Link
                        to={`/listings/new?storeId=${activeStore.id}&section=real_estate_sale`}
                      >
                        <Button
                          variant={isOffice ? 'accent' : 'outline'}
                          icon={<Building2 className="h-4 w-4" />}
                        >
                          إضافة عقار / أرض باسم{' '}
                          {isOffice ? 'المكتب' : 'المتجر'}
                        </Button>
                      </Link>
                    </div>
                  </div>
                </div>
              )}

              {/* STORE ORDERS & CONFIRM SALE (ATOMIC STOCK DEDUCTION) */}
              {activeTab === 'orders' && (
                <div className="space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <h2 className="text-lg font-extrabold text-[#123D32]">
                        طلبات العملاء والمبيعات ({orders.length})
                      </h2>
                      <p className="text-xs text-[#616E6A]">
                        عند الضغط على «تأكيد البيع»، يتحول الطلب إلى «تم البيع»
                        ويُنقص المخزون تلقائياً من متجرك والمنصة ويصل إشعار للعميل.
                      </p>
                    </div>
                  </div>

                  {orders.length === 0 ? (
                    <EmptyState
                      icon={<ShoppingBag className="h-8 w-8" />}
                      title="لا توجد طلبات شراء واردة بعد"
                      description="ستصلك إشعارات فورية هنا وعبر الجوال والبريد فور قيام أي زبون بالطلب من سلة متجرك."
                    />
                  ) : (
                    <div className="space-y-4">
                      {orders.map((ord) => {
                        const busy = confirmingOrderId === ord.id;
                        return (
                          <div
                            key={ord.id}
                            className="surface-card space-y-3 p-5"
                          >
                            <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#EDF2EE] pb-3">
                              <div>
                                <div className="flex flex-wrap items-center gap-2">
                                  <span className="font-latin text-sm font-black text-[#123D32]">
                                    #{ord.order_number}
                                  </span>
                                  {ord.status === 'confirmed_sold' ? (
                                    <Badge variant="success">✓ تم البيع</Badge>
                                  ) : ord.status === 'cancelled' ? (
                                    <Badge variant="danger">ملغي</Badge>
                                  ) : (
                                    <Badge variant="warning">
                                      طلب جديد – بانتظار التأكيد
                                    </Badge>
                                  )}
                                </div>
                                <p className="mt-1 text-xs font-bold text-[#252B29]">
                                  العميل: {ord.customer_name} •{' '}
                                  <span className="font-latin text-[#208568]">
                                    {ord.customer_phone}
                                  </span>
                                </p>
                                {ord.delivery_address && (
                                  <p className="text-xs text-[#616E6A]">
                                    العنوان: {ord.delivery_address}
                                  </p>
                                )}
                                {ord.notes && (
                                  <p className="text-xs text-[#616E6A]">
                                    ملاحظة: {ord.notes}
                                  </p>
                                )}
                                {ord.payment_method && (
                                  <div className="mt-1.5 flex flex-wrap items-center gap-2 text-[11px]">
                                    <span className="rounded-lg bg-[#E9F5F0] px-2 py-0.5 font-bold text-[#123D32]">
                                      الدفع: {PAYMENT_METHOD_LABELS[ord.payment_method]}
                                    </span>
                                    {ord.payment_reference && (
                                      <span className="font-latin font-bold text-[#208568]">
                                        مرجع: {ord.payment_reference}
                                      </span>
                                    )}
                                    {ord.payment_receipt_url && (
                                      <a
                                        href={ord.payment_receipt_url}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        className="font-extrabold text-[#B87A0B] underline"
                                      >
                                        عرض سند التحويل ↗
                                      </a>
                                    )}
                                  </div>
                                )}
                              </div>

                              <div className="text-left">
                                <p className="font-latin text-lg font-black text-[#123D32]">
                                  {formatPrice(ord.total_amount, ord.currency)}
                                </p>
                                <p className="text-[11px] text-[#616E6A]">
                                  {formatRelativeTime(ord.created_at)}
                                </p>
                              </div>
                            </div>

                            {/* Ordered Items */}
                            <div className="space-y-2">
                              {(ord.items ?? []).map((it) => (
                                <div
                                  key={it.id}
                                  className="flex items-center justify-between rounded-xl bg-[#F6F7F5] px-3 py-2 text-xs"
                                >
                                  <span className="font-bold text-[#123D32]">
                                    {it.title}{' '}
                                    <span className="font-latin text-[#208568]">
                                      × {it.quantity}
                                    </span>
                                  </span>
                                  <span className="font-latin font-extrabold text-[#252B29]">
                                    {formatPrice(
                                      it.unit_price * it.quantity,
                                      it.currency
                                    )}
                                  </span>
                                </div>
                              ))}
                            </div>

                            {ord.status === 'pending' && (
                              <div className="flex flex-wrap justify-end gap-2 pt-2">
                                <Button
                                  variant="outline"
                                  size="sm"
                                  disabled={busy}
                                  onClick={async () => {
                                    setConfirmingOrderId(ord.id);
                                    try {
                                      await cancelOrder(ord.id);
                                      toast.info('تم إلغاء الطلب');
                                      await loadStoreWorkspace(activeStore.id);
                                    } catch (err) {
                                      toast.error(
                                        'تعذر إلغاء الطلب',
                                        err instanceof Error ? err.message : undefined
                                      );
                                    } finally {
                                      setConfirmingOrderId(null);
                                    }
                                  }}
                                  icon={<XCircle className="h-4 w-4 text-red-600" />}
                                >
                                  إلغاء الطلب
                                </Button>
                                <Button
                                  variant="secondary"
                                  size="sm"
                                  loading={busy}
                                  onClick={async () => {
                                    setConfirmingOrderId(ord.id);
                                    try {
                                      await confirmOrderSale(ord.id);
                                      toast.success(
                                        '✓ تم البيع وتحديث المخزون وإصدار الفاتورة!',
                                        'نقصت الكمية المباعة وأُرسلت الفاتورة الرسمية لمدير المنصة لاعتماد صرفها للعميل.'
                                      );
                                      await loadStoreWorkspace(activeStore.id);
                                    } catch (err) {
                                      toast.error(
                                        'تعذر تأكيد البيع',
                                        err instanceof Error ? err.message : undefined
                                      );
                                    } finally {
                                      setConfirmingOrderId(null);
                                    }
                                  }}
                                  icon={<CheckCircle2 className="h-4 w-4" />}
                                >
                                  تأكيد البيع وخصم المخزون
                                </Button>
                              </div>
                            )}

                            {ord.status === 'confirmed_sold' && (
                              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#EDF2EE] pt-3">
                                <div className="flex flex-wrap items-center gap-2 text-xs">
                                  {ord.invoice_number && (
                                    <span className="font-latin font-black text-[#123D32]">
                                      {ord.invoice_number}
                                    </span>
                                  )}
                                  {ord.invoice_status === 'approved' ? (
                                    <Badge variant="success">
                                      فاتورة معتمدة ومصروفة ✓
                                    </Badge>
                                  ) : ord.invoice_status === 'rejected' ? (
                                    <Badge variant="danger">
                                      صرف الفاتورة مرفوض
                                      {ord.invoice_admin_notes
                                        ? ` (${ord.invoice_admin_notes})`
                                        : ''}
                                    </Badge>
                                  ) : (
                                    <Badge variant="warning">
                                      بانتظار اعتماد مدير المنصة لصرف الفاتورة
                                    </Badge>
                                  )}
                                </div>
                                <Button
                                  variant={
                                    ord.invoice_status === 'approved'
                                      ? 'primary'
                                      : 'outline'
                                  }
                                  size="sm"
                                  onClick={() => setInvoiceOrder(ord)}
                                  icon={<FileCheck2 className="h-4 w-4" />}
                                >
                                  {ord.invoice_status === 'approved'
                                    ? 'الفاتورة الرسمية (PDF)'
                                    : 'معاينة مسودة الفاتورة'}
                                </Button>
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}

              {/* 3D STORE STUDIO MANAGEMENT TAB */}
              {activeTab === 'showroom_3d' && user?.id && (
                <StoreOwner3DStudioTab
                  store={activeStore}
                  userId={user.id}
                  products={products}
                  onStoreUpdated={(updated) => {
                    setStores((prev) =>
                      prev.map((s) => (s.id === updated.id ? updated : s))
                    );
                  }}
                  onAddProduct={openAddProductModal}
                  onEditProduct={openEditProductModal}
                />
              )}

              {/* PRODUCTS MANAGEMENT */}
              {activeTab === 'products' && (
                <div className="space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <h2 className="text-lg font-extrabold text-[#123D32]">
                      إدارة منتجات المتجر ({products.length})
                    </h2>
                    <Button
                      variant="accent"
                      onClick={openAddProductModal}
                      icon={<Plus className="h-4 w-4" />}
                    >
                      إضافة منتج
                    </Button>
                  </div>

                  {products.length === 0 ? (
                    <EmptyState
                      icon={<Package className="h-8 w-8" />}
                      title="لا توجد منتجات في متجرك بعد"
                      description="أضف منتجك الأول مع الصور، السعر، العملة، التصنيف، والكمية المتاحة."
                      action={
                        <Button variant="primary" onClick={openAddProductModal}>
                          إضافة أول منتج
                        </Button>
                      }
                    />
                  ) : (
                    <div className="space-y-3">
                      {products.map((prod) => {
                        const cover =
                          prod.images?.find((i) => i.is_cover)?.image_url ||
                          prod.images?.[0]?.image_url;
                        const pStatus = STORE_PRODUCT_STATUS_META[prod.status];
                        const pAvail =
                          PRODUCT_AVAILABILITY_META[prod.availability_status];

                        return (
                          <div
                            key={prod.id}
                            className="surface-card flex flex-col gap-4 p-4 sm:flex-row sm:items-center"
                          >
                            <div className="h-20 w-full shrink-0 overflow-hidden rounded-xl bg-[#EEF3EF] sm:w-28">
                              {cover ? (
                                <img
                                  src={cover}
                                  alt={prod.title}
                                  className="h-full w-full object-cover"
                                />
                              ) : (
                                <div className="flex h-full items-center justify-center text-xs text-[#7D8A86]">
                                  بدون صورة
                                </div>
                              )}
                            </div>

                            <div className="min-w-0 flex-1 space-y-1">
                              <div className="flex flex-wrap items-center gap-1.5">
                                <span
                                  className={cn(
                                    'rounded-full border px-2 py-0.5 text-[10px] font-bold',
                                    pStatus.colorClass
                                  )}
                                >
                                  {pStatus.label}
                                </span>
                                <span
                                  className={cn(
                                    'rounded-full border px-2 py-0.5 text-[10px] font-bold',
                                    pAvail.colorClass
                                  )}
                                >
                                  {pAvail.label}
                                </span>
                                {prod.is_featured && (
                                  <Badge variant="accent">
                                    <Sparkles className="h-3 w-3" />
                                    مميز
                                  </Badge>
                                )}
                                <span className="rounded-full border border-[#0C5A2B]/20 bg-[#ECF9F0] px-2 py-0.5 text-[10px] font-bold text-[#0C5A2B]">
                                  📍{' '}
                                  {SHELF_SLOT_LABELS[
                                    prod.shelf_slot || 'right_lower'
                                  ]}
                                </span>
                                {prod.model_3d_url && (
                                  <span className="rounded-full border border-[#E9A83A]/40 bg-[#FFF8E1] px-2 py-0.5 text-[10px] font-black text-[#8A5A00]">
                                    🧊 مجسم 3D (GLB)
                                  </span>
                                )}
                              </div>

                              <h3 className="truncate text-base font-extrabold text-[#123D32]">
                                {prod.title}
                              </h3>

                              <div className="flex flex-wrap items-center gap-4 text-xs text-[#616E6A]">
                                <span className="font-latin font-black text-[#123D32]">
                                  {formatPrice(prod.price, prod.currency)}
                                </span>
                                <span>
                                  الكمية:{' '}
                                  <strong className="font-latin">
                                    {prod.quantity}
                                  </strong>
                                </span>
                                {prod.category && (
                                  <span>التصنيف: {prod.category.name}</span>
                                )}
                              </div>

                              {prod.status === 'rejected' &&
                                prod.rejection_reason && (
                                  <p className="rounded-lg bg-red-50 px-2.5 py-1 text-xs font-semibold text-red-700">
                                    سبب الرفض: {prod.rejection_reason}
                                  </p>
                                )}
                            </div>

                            <div className="flex flex-wrap items-center gap-1.5">
                              <Button
                                variant="ghost"
                                size="sm"
                                onClick={() =>
                                  setSharePayload({
                                    title: `${prod.title} – ${formatPrice(
                                      prod.price,
                                      prod.currency
                                    )}`,
                                    description: `متوفر الآن في ${activeStore.name} على سوق سقطرى`,
                                    path: `/store/${activeStore.slug}`,
                                    kind: 'product',
                                  })
                                }
                                icon={<Share2 className="h-3.5 w-3.5 text-[#208568]" />}
                              >
                                مشاركة
                              </Button>
                              <Button
                                variant="outline"
                                size="sm"
                                onClick={() => openEditProductModal(prod)}
                                icon={<Edit3 className="h-3.5 w-3.5" />}
                              >
                                تعديل
                              </Button>
                              <Button
                                variant="ghost"
                                size="sm"
                                className="text-red-600 hover:bg-red-50"
                                onClick={() => setDeleteProdTarget(prod)}
                                icon={<Trash2 className="h-3.5 w-3.5" />}
                              />
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}

              {/* STORE CATEGORIES */}
              {activeTab === 'categories' && (
                <div className="space-y-5">
                  <form
                    onSubmit={handleAddCategory}
                    className="surface-card flex flex-col gap-3 p-5 sm:flex-row"
                  >
                    <input
                      type="text"
                      required
                      value={newCategoryName}
                      onChange={(e) => setNewCategoryName(e.target.value)}
                      placeholder="اسم التصنيف الداخلي (مثال: هواتف، شواحن، عروض اليوم...)"
                      className="input-field flex-1"
                    />
                    <Button
                      type="submit"
                      variant="primary"
                      loading={addingCat}
                      icon={<Plus className="h-4 w-4" />}
                    >
                      إضافة تصنيف
                    </Button>
                  </form>

                  <div className="surface-card divide-y divide-[#EDF2EE]">
                    {categories.length === 0 ? (
                      <p className="p-6 text-center text-sm text-[#616E6A]">
                        لم تقم بإنشاء تصنيفات لمتجرك بعد.
                      </p>
                    ) : (
                      categories.map((cat) => (
                        <div
                          key={cat.id}
                          className="flex items-center justify-between px-5 py-3.5"
                        >
                          <span className="text-sm font-bold text-[#123D32]">
                            {cat.name}
                          </span>
                          <Button
                            variant="ghost"
                            size="sm"
                            className="text-red-600 hover:bg-red-50"
                            onClick={async () => {
                              await deleteStoreCategory(cat.id);
                              toast.success('تم حذف التصنيف');
                              await loadStoreWorkspace(activeStore.id);
                            }}
                            icon={<Trash2 className="h-3.5 w-3.5" />}
                          >
                            حذف
                          </Button>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              )}

              {/* REAL ESTATE OFFICE PROPERTIES */}
              {activeTab === 'properties' && (
                <div className="space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <h2 className="text-lg font-extrabold text-[#123D32]">
                      عروض العقارات والأراضي التابعة لـ {activeStore.name} (
                      {properties.length})
                    </h2>
                    <div className="flex flex-wrap gap-2">
                      <Link
                        to={`/listings/new?storeId=${activeStore.id}&section=lands`}
                      >
                        <Button variant="outline" size="sm">
                          + إضافة أرض
                        </Button>
                      </Link>
                      <Link
                        to={`/listings/new?storeId=${activeStore.id}&section=real_estate_sale`}
                      >
                        <Button variant="accent" size="sm">
                          + عقار للبيع / الإيجار
                        </Button>
                      </Link>
                    </div>
                  </div>

                  {properties.length === 0 ? (
                    <EmptyState
                      icon={<Building2 className="h-8 w-8" />}
                      title="لا توجد عقارات مرتبطة بهذا المكتب بعد"
                      description="انشر الأراضي والعقارات للبيع أو الإيجار باسم مكتبك لتظهر في صفحتك المستقلة وفي السوق العام."
                      action={
                        <Link
                          to={`/listings/new?storeId=${activeStore.id}&section=real_estate_sale`}
                        >
                          <Button variant="primary">نشر أول عقار</Button>
                        </Link>
                      }
                    />
                  ) : (
                    <div className="space-y-3">
                      {properties.map((item) => {
                        const st = LISTING_STATUS_META[item.status];
                        return (
                          <div
                            key={item.id}
                            className="surface-card flex flex-wrap items-center justify-between gap-4 p-4"
                          >
                            <div className="space-y-1">
                              <div className="flex flex-wrap items-center gap-2">
                                <span
                                  className={cn(
                                    'rounded-full border px-2.5 py-0.5 text-[11px] font-bold',
                                    st.colorClass
                                  )}
                                >
                                  {st.label}
                                </span>
                                <Badge variant="secondary">
                                  {SECTIONS_META[item.section_type].titleAr}
                                </Badge>
                              </div>
                              <Link
                                to={`/listings/${item.id}`}
                                className="block text-base font-extrabold text-[#123D32] hover:text-[#208568]"
                              >
                                {item.title}
                              </Link>
                              <p className="font-latin text-xs font-extrabold text-[#208568]">
                                {formatPrice(item.price, item.currency)} •{' '}
                                {item.views_count} مشاهدة
                              </p>
                            </div>
                            <div className="flex flex-wrap items-center gap-2">
                              <Button
                                variant="secondary"
                                size="sm"
                                onClick={() =>
                                  setSharePayload({
                                    title: `${item.title} – ${formatPrice(
                                      item.price,
                                      item.currency
                                    )}`,
                                    description: `إعلان من ${activeStore.name} في سوق سقطرى`,
                                    path: `/listings/${item.id}`,
                                    kind: 'listing',
                                  })
                                }
                                icon={<Share2 className="h-3.5 w-3.5" />}
                              >
                                مشاركة الإعلان
                              </Button>
                              <Link to={`/listings/${item.id}/edit`}>
                                <Button
                                  variant="outline"
                                  size="sm"
                                  icon={<Edit3 className="h-3.5 w-3.5" />}
                                >
                                  تعديل العرض
                                </Button>
                              </Link>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}

              {/* LIVE STORE CHAT */}
              {activeTab === 'chat' && (
                <ChatWorkspace
                  mode="store"
                  storeId={activeStore.id}
                  heightClass="h-[580px]"
                />
              )}

              {/* CUSTOMER INQUIRIES */}
              {activeTab === 'inquiries' && (
                <div className="surface-card space-y-4 p-6">
                  <h2 className="text-lg font-extrabold text-[#123D32]">
                    استفسارات العملاء ({inquiries.length})
                  </h2>
                  {inquiries.length === 0 ? (
                    <p className="text-sm text-[#616E6A]">
                      لا توجد استفسارات من العملاء حتى الآن.
                    </p>
                  ) : (
                    inquiries.map((inq) => (
                      <div
                        key={inq.id}
                        className="rounded-2xl border border-[#DCE4DF] bg-[#F6F7F5] p-4"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                          <span className="font-extrabold text-[#123D32]">
                            {inq.sender_name}{' '}
                            {inq.sender_phone && (
                              <span className="font-latin text-[#208568]">
                                ({inq.sender_phone})
                              </span>
                            )}
                          </span>
                          <span className="text-[#616E6A]">
                            {formatRelativeTime(inq.created_at)}
                          </span>
                        </div>
                        {inq.product && (
                          <p className="mt-0.5 text-xs font-bold text-[#208568]">
                            بخصوص المنتج: {inq.product.title}
                          </p>
                        )}
                        <p className="mt-2 rounded-xl bg-white p-3 text-sm text-[#252B29]">
                          {inq.message}
                        </p>
                        {inq.reply_text ? (
                          <p className="mt-2 rounded-xl border border-[#C5E3D6] bg-[#E9F5F0] p-3 text-xs font-semibold text-[#123D32]">
                            رد المتجر: {inq.reply_text}
                          </p>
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
                              placeholder="اكتب ردك للعميل..."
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
                    ))
                  )}
                </div>
              )}

              {/* TEAM MEMBERS MANAGEMENT */}
              {activeTab === 'members' && canManageTeam && (
                <div className="space-y-5">
                  <form
                    onSubmit={handleAddMember}
                    className="surface-card grid grid-cols-1 gap-3 p-5 sm:grid-cols-4"
                  >
                    <input
                      type="email"
                      required
                      value={memberEmail}
                      onChange={(e) => setMemberEmail(e.target.value)}
                      placeholder="البريد الإلكتروني للموظف المسجّل..."
                      dir="ltr"
                      className="input-field font-latin text-right sm:col-span-2"
                    />
                    <select
                      value={memberRole}
                      onChange={(e) =>
                        setMemberRole(e.target.value as StoreMemberRole)
                      }
                      className="input-field"
                    >
                      <option value="manager">مدير المتجر</option>
                      <option value="editor">محرر منتجات</option>
                      <option value="staff">موظف متابعة</option>
                    </select>
                    <Button
                      type="submit"
                      variant="primary"
                      loading={addingMember}
                      icon={<UserPlus className="h-4 w-4" />}
                    >
                      إضافة موظف
                    </Button>
                  </form>

                  <div className="surface-card divide-y divide-[#EDF2EE]">
                    {members.map((m) => (
                      <div
                        key={m.id}
                        className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5"
                      >
                        <div>
                          <p className="text-sm font-extrabold text-[#123D32]">
                            {m.profile?.full_name || m.profile?.email || 'عضو'}
                          </p>
                          <p className="font-latin text-xs text-[#616E6A]">
                            {m.profile?.email}
                          </p>
                        </div>
                        <div className="flex items-center gap-2">
                          <Badge variant="secondary">
                            {STORE_MEMBER_ROLE_LABELS[m.member_role]}
                          </Badge>
                          {m.member_role !== 'owner' &&
                            m.user_id !== activeStore.owner_id && (
                              <Button
                                variant="ghost"
                                size="sm"
                                className="text-red-600 hover:bg-red-50"
                                onClick={async () => {
                                  await removeStoreMember(m.id);
                                  toast.success('تمت إزالة الموظف');
                                  await loadStoreWorkspace(activeStore.id);
                                  refreshManagedStores();
                                }}
                                icon={<Trash2 className="h-3.5 w-3.5" />}
                              >
                                إزالة
                              </Button>
                            )}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
              {/* STORE STORIES TAB */}
              {activeTab === 'stories' && user?.id && (
                <StoreStoriesManager
                  storeId={activeStore.id}
                  storeName={activeStore.name}
                  userId={user.id}
                />
              )}

              {/* DEALS & COUPONS TAB */}
              {activeTab === 'deals' && (
                <StoreDealsManager storeId={activeStore.id} products={products} />
              )}

              {/* SUBSCRIPTION PLANS & VERIFICATION TIER TAB */}
              {activeTab === 'plans' && user?.id && (
                <StorePlansManager storeId={activeStore.id} userId={user.id} />
              )}
            </>
          )}
        </div>
      </div>

      {/* Add / Edit Store Product Modal */}
      <Modal
        isOpen={productModalOpen}
        onClose={() => setProductModalOpen(false)}
        title={editingProduct ? 'تعديل المنتج' : 'إضافة منتج جديد للمتجر'}
        subtitle={activeStore.name}
        size="lg"
      >
        <form onSubmit={handleSaveProduct} className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <label className="mb-1 block text-xs font-bold text-[#123D32]">
                اسم المنتج *
              </label>
              <input
                type="text"
                required
                value={prodTitle}
                onChange={(e) => setProdTitle(e.target.value)}
                placeholder="مثال: لوح طاقة شمسية 450 واط مع الضمان"
                className="input-field"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-bold text-[#123D32]">
                السعر *
              </label>
              <input
                type="number"
                required
                min={0}
                step="any"
                value={prodPrice}
                onChange={(e) => setProdPrice(e.target.value)}
                className="input-field font-latin"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-bold text-[#123D32]">
                العملة *
              </label>
              <select
                value={prodCurrency}
                onChange={(e) => setProdCurrency(e.target.value as CurrencyType)}
                className="input-field"
              >
                <option value="YER">ريال يمني (YER)</option>
                <option value="SAR">ريال سعودي (SAR)</option>
                <option value="AED">درهم إماراتي (AED)</option>
                <option value="USD">دولار أمريكي (USD)</option>
              </select>
            </div>

            <div>
              <label className="mb-1 block text-xs font-bold text-[#123D32]">
                تصنيف المتجر
              </label>
              <select
                value={prodCategoryId}
                onChange={(e) => setProdCategoryId(e.target.value)}
                className="input-field"
              >
                <option value="">بدون تصنيف</option>
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="mb-1 block text-xs font-bold text-[#123D32]">
                  الكمية المتاحة *
                </label>
                <input
                  type="number"
                  min={0}
                  required
                  value={prodQty}
                  onChange={(e) => setProdQty(e.target.value)}
                  className="input-field font-latin"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold text-[#123D32]">
                  حالة التوفر *
                </label>
                <select
                  value={prodAvail}
                  onChange={(e) =>
                    setProdAvail(e.target.value as ProductAvailability)
                  }
                  className="input-field"
                >
                  {(
                    Object.keys(
                      PRODUCT_AVAILABILITY_META
                    ) as ProductAvailability[]
                  ).map((k) => (
                    <option key={k} value={k}>
                      {PRODUCT_AVAILABILITY_META[k].label}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </div>

          {/* 3D Showroom Shelf & Display Style Selector */}
          <div className="rounded-2xl border border-[#0C5A2B]/20 bg-gradient-to-br from-[#F4FBF6] to-[#FFFDF7] p-3.5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="text-xs font-extrabold text-[#0C5A2B]">
                  🏪 موقع البضاعة داخل المحل ثلاثي الأبعاد (3D)
                </p>
                <p className="text-[11px] text-[#5B7065]">
                  اختر الرف وطريقة العرض التي سيرى بها الزبون هذا المنتج عند دخوله متجرك الحقيقي
                </p>
              </div>
              {activeStore?.business_type === 'clothing' && (
                <span className="rounded-full bg-[#E9A83A]/15 px-2.5 py-0.5 text-[10px] font-extrabold text-[#9A6708]">
                  👗 وضع بوتيك الملابس مفعّل
                </span>
              )}
            </div>

            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
              {SHELF_SLOT_OPTIONS.map((slot) => {
                const active = prodShelfSlot === slot.value;
                return (
                  <button
                    key={slot.value}
                    type="button"
                    onClick={() => setProdShelfSlot(slot.value)}
                    className={cn(
                      'flex flex-col items-start gap-0.5 rounded-xl border p-2.5 text-right transition-all',
                      active
                        ? 'border-[#0C5A2B] bg-[#0C5A2B] text-white shadow-sm'
                        : 'border-[#DCE6DF] bg-white text-[#123D32] hover:border-[#0C5A2B]/50 hover:bg-[#F7FCF8]'
                    )}
                  >
                    <span className="text-xs font-extrabold leading-snug">
                      {slot.icon} {slot.label}
                    </span>
                    <span
                      className={cn(
                        'text-[10px] leading-tight',
                        active ? 'text-white/80' : 'text-[#6B7F75]'
                      )}
                    >
                      {slot.hint}
                    </span>
                  </button>
                );
              })}
            </div>

            <div>
              <label className="mb-1.5 block text-[11px] font-extrabold text-[#123D32]">
                طريقة ترتيب وعرض المنتج على الرف:
              </label>
              <div className="flex flex-wrap gap-1.5">
                {DISPLAY_STYLE_OPTIONS.map((style) => {
                  const active = prodDisplayStyle === style.value;
                  return (
                    <button
                      key={style.value}
                      type="button"
                      onClick={() => setProdDisplayStyle(style.value)}
                      className={cn(
                        'rounded-full border px-3 py-1.5 text-[11px] font-bold transition-all',
                        active
                          ? 'border-[#E9A83A] bg-[#FFF6E0] text-[#8A5A00] shadow-xs'
                          : 'border-[#DCE6DF] bg-white text-[#3F574D] hover:border-[#0C5A2B]/40'
                      )}
                    >
                      {style.icon} {style.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Real 3D Model (.glb / .gltf) Uploader + Scale & Rotation + Honest AI 3D Generator */}
            <div className="space-y-2.5 rounded-xl border border-[#CBE6D2] bg-white p-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="text-xs font-black text-[#0D5229]">
                    🧊 نموذج المنتج ثلاثي الأبعاد الحقيقي (GLB / glTF)
                  </p>
                  <p className="text-[10px] text-[#5B7065]">
                    ارفع ملف <span className="font-latin">.glb</span> أو{' '}
                    <span className="font-latin">.gltf</span> (بحد أقصى{' '}
                    {platform3DSettings.max_model_3d_size_mb} MB) ليظهر المنتج كمجسم حقيقي قابل للدوران 360° على الرف.
                  </p>
                </div>
                <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-[#0E6431] px-3 py-1.5 text-[11px] font-black text-white hover:bg-[#0A4E26]">
                  <Upload className="h-3.5 w-3.5 text-[#FFE066]" />
                  {uploadingModel3D ? 'جاري رفع المجسم...' : 'رفع ملف GLB / glTF'}
                  <input
                    type="file"
                    accept=".glb,.gltf,model/gltf-binary,model/gltf+json"
                    onChange={async (e) => {
                      const file = e.target.files?.[0];
                      if (!file || !user?.id) return;
                      setUploadingModel3D(true);
                      try {
                        const res = await uploadStore3DModelFile(
                          user.id,
                          file,
                          platform3DSettings.max_model_3d_size_mb
                        );
                        setProdModel3DUrl(res.publicUrl);
                        setProdModelStoragePath(res.storagePath);
                        toast.success('تم رفع المجسم ثلاثي الأبعاد (GLB) بنجاح!');
                      } catch (err) {
                        toast.error(
                          'تعذر رفع المجسم ثلاثي الأبعاد',
                          err instanceof Error ? err.message : undefined
                        );
                      } finally {
                        setUploadingModel3D(false);
                        e.target.value = '';
                      }
                    }}
                    className="hidden"
                  />
                </label>
              </div>

              {prodModel3DUrl ? (
                <div className="space-y-2 rounded-xl bg-[#EEF9F1] p-2.5">
                  <div className="flex items-center justify-between gap-2 text-[11px]">
                    <span className="font-extrabold text-[#0D5229]">
                      ✓ تم ربط مجسم 3D حقيقي بهذا المنتج
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        setProdModel3DUrl('');
                        setProdModelStoragePath('');
                      }}
                      className="font-bold text-red-600 hover:underline"
                    >
                      إزالة المجسم
                    </button>
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="mb-1 flex items-center justify-between text-[10px] font-bold text-[#123D32]">
                        <span>حجم المجسم على الرف</span>
                        <span className="font-latin font-black text-[#0E6431]">
                          {prodModelScale}x
                        </span>
                      </label>
                      <input
                        type="range"
                        min={0.5}
                        max={2}
                        step={0.1}
                        value={prodModelScale}
                        onChange={(e) => setProdModelScale(e.target.value)}
                        className="w-full accent-[#0E6431]"
                      />
                    </div>
                    <div>
                      <label className="mb-1 flex items-center justify-between text-[10px] font-bold text-[#123D32]">
                        <span>اتجاه دوران المجسم</span>
                        <span className="font-latin font-black text-[#0E6431]">
                          {prodModelRotationY}°
                        </span>
                      </label>
                      <input
                        type="range"
                        min={0}
                        max={360}
                        step={15}
                        value={prodModelRotationY}
                        onChange={(e) => setProdModelRotationY(e.target.value)}
                        className="w-full accent-[#0E6431]"
                      />
                    </div>
                  </div>
                </div>
              ) : (
                <p className="text-[10px] font-semibold text-[#6B7E74]">
                  إذا لم ترفع ملف GLB الآن، سيُعرض المنتج بصوره مؤقتاً على الرف مع توضيح ذلك للزبون دون ادعاء أنه مجسم 3D.
                </p>
              )}

              {/* Honest AI Product 3D Generator Panel */}
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-dashed border-[#DCE8DF] bg-[#FAFDFB] px-3 py-2">
                <div className="flex items-center gap-2">
                  <Cpu className="h-4 w-4 shrink-0 text-[#208568]" />
                  <div>
                    <p className="text-[11px] font-extrabold text-[#123D32]">
                      تحويل صور المنتج إلى مجسم 3D بالذكاء الاصطناعي (AI 3D)
                    </p>
                    <p className="text-[10px] text-[#5E7068]">
                      {platform3DSettings.ai_3d_enabled &&
                      platform3DSettings.ai_3d_provider !== 'none'
                        ? `مربوط بمزود: ${platform3DSettings.ai_3d_provider.toUpperCase()}`
                        : 'غير مربوط بمزود AI خارجي بعد (Meshy / Tripo3D) — يتطلب تفعيل المفتاح من لوحة الإدارة.'}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  disabled={
                    requestingAI3D ||
                    !platform3DSettings.ai_3d_enabled ||
                    platform3DSettings.ai_3d_provider === 'none'
                  }
                  onClick={async () => {
                    const sourceImage = prodExistingImages[0]?.image_url;
                    if (!sourceImage) {
                      toast.info(
                        'احفظ المنتج مع صورة واضحة أولاً، ثم اضغط إنشاء المجسم بالذكاء الاصطناعي.'
                      );
                      return;
                    }
                    setRequestingAI3D(true);
                    try {
                      const res = await requestAI3DModelGeneration({
                        imageUrl: sourceImage,
                        productId: editingProduct?.id,
                        provider:
                          platform3DSettings.ai_3d_provider === 'tripo'
                            ? 'tripo'
                            : 'meshy',
                      });
                      if (!res.ok) {
                        toast.error('تعذر التحويل بالذكاء الاصطناعي', res.message);
                      } else {
                        if (res.modelUrl) setProdModel3DUrl(res.modelUrl);
                        toast.success('تم إرسال الطلب بنجاح', res.message);
                      }
                    } finally {
                      setRequestingAI3D(false);
                    }
                  }}
                  className="rounded-full border border-[#CBE6D2] bg-white px-3 py-1 text-[10px] font-extrabold text-[#0D5229] transition hover:bg-[#EEFAEF] disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {requestingAI3D ? 'جاري الإرسال...' : 'توليد 3D بالذكاء الاصطناعي'}
                </button>
              </div>
            </div>
          </div>

          <div>
            <div className="mb-1 flex items-center justify-between gap-2">
              <label className="text-xs font-bold text-[#123D32]">
                وصف المنتج
              </label>
              <button
                type="button"
                onClick={() => {
                  window.dispatchEvent(
                    new CustomEvent('socotra:open-ai', {
                      detail: {
                        mode: 'seller',
                        storeName: activeStore?.name,
                        productTitle: prodTitle.trim() || undefined,
                        prompt: prodTitle.trim()
                          ? `اكتب وصفاً إعلانياً احترافياً لمنتج: ${prodTitle.trim()}`
                          : 'ساعدني في كتابة وصف منتج احترافي لمتجري في سوق سقطرى',
                      },
                    })
                  );
                }}
                className="inline-flex items-center gap-1 rounded-full border border-[#CBE6D2] bg-[#EEF9F1] px-2.5 py-0.5 text-[10px] font-black text-[#0D5229] transition hover:bg-[#E1F6E7]"
              >
                <Sparkles className="h-3 w-3 text-[#E9A83A]" />
                اكتب الوصف بـ SOQOTRA AI
              </button>
            </div>
            <textarea
              rows={3}
              value={prodDesc}
              onChange={(e) => setProdDesc(e.target.value)}
              placeholder="المواصفات، الضمان، الألوان المتاحة..."
              className="input-field"
            />
          </div>

          {/* Multi-image upload */}
          <div>
            <div className="mb-2 flex items-center justify-between">
              <label className="text-xs font-bold text-[#123D32]">
                صور المنتج (يمكن رفع عدة صور)
              </label>
              <label className="inline-flex cursor-pointer items-center gap-1.5 text-xs font-bold text-[#208568] hover:underline">
                <ImagePlus className="h-4 w-4" />
                اختر صوراً
                <input
                  type="file"
                  accept="image/*"
                  multiple
                  onChange={(e) => handleProductFilesChange(e.target.files)}
                  className="hidden"
                />
              </label>
            </div>

            {(prodExistingImages.length > 0 || prodNewFiles.length > 0) && (
              <div className="grid grid-cols-3 gap-2.5 sm:grid-cols-4">
                {prodExistingImages.map((img) => (
                  <div
                    key={img.id}
                    className="relative aspect-[4/3] overflow-hidden rounded-xl border border-[#DCE4DF]"
                  >
                    <img
                      src={img.image_url}
                      alt=""
                      className="h-full w-full object-cover"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        setProdExistingImages((prev) =>
                          prev.filter((i) => i.id !== img.id)
                        );
                        setProdRemovedIds((prev) => [...prev, img.id]);
                        if (img.storage_path)
                          setProdRemovedPaths((prev) => [
                            ...prev,
                            img.storage_path!,
                          ]);
                      }}
                      className="absolute top-1 left-1 rounded bg-red-600/85 p-1 text-white"
                    >
                      <Trash2 className="h-3 w-3" />
                    </button>
                  </div>
                ))}

                {prodNewFiles.map((item, idx) => (
                  <div
                    key={item.url}
                    className={cn(
                      'relative aspect-[4/3] overflow-hidden rounded-xl border-2',
                      idx === prodCoverIndex
                        ? 'border-[#E9A83A]'
                        : 'border-[#DCE4DF]'
                    )}
                  >
                    <img
                      src={item.url}
                      alt=""
                      className="h-full w-full object-cover"
                    />
                    <div className="absolute inset-x-0 bottom-0 flex items-center justify-between bg-black/55 p-1">
                      <button
                        type="button"
                        onClick={() => setProdCoverIndex(idx)}
                        className="rounded px-1.5 py-0.5 text-[10px] font-bold text-white"
                      >
                        <Star
                          className={cn(
                            'inline h-3 w-3',
                            idx === prodCoverIndex &&
                              'fill-[#E9A83A] text-[#E9A83A]'
                          )}
                        />
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setProdNewFiles((prev) =>
                            prev.filter((_, i) => i !== idx)
                          )
                        }
                        className="rounded bg-red-600/85 p-0.5 text-white"
                      >
                        <Trash2 className="h-3 w-3" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button
              variant="outline"
              onClick={() => setProductModalOpen(false)}
            >
              إلغاء
            </Button>
            <Button type="submit" variant="primary" loading={savingProduct}>
              {editingProduct ? 'حفظ التعديلات' : 'إضافة المنتج'}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Delete Product Confirm */}
      <Modal
        isOpen={Boolean(deleteProdTarget)}
        onClose={() => setDeleteProdTarget(null)}
        title="تأكيد حذف المنتج"
        size="sm"
      >
        <p className="text-sm text-[#252B29]">
          هل تريد حذف المنتج{' '}
          <strong className="text-[#123D32]">«{deleteProdTarget?.title}»</strong>
          ؟
        </p>
        <div className="mt-5 flex justify-end gap-2">
          <Button variant="outline" onClick={() => setDeleteProdTarget(null)}>
            إلغاء
          </Button>
          <Button
            variant="danger"
            loading={deletingProd}
            onClick={handleConfirmDeleteProduct}
          >
            نعم، احذف
          </Button>
        </div>
      </Modal>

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

const KpiBox: React.FC<{
  label: string;
  value: number;
  icon: React.ReactNode;
}> = ({ label, value, icon }) => (
  <div className="surface-card flex flex-col items-start p-4">
    <div className="mb-2 flex h-9 w-9 items-center justify-center rounded-xl bg-[#F6F7F5]">
      {icon}
    </div>
    <span className="font-latin text-2xl font-black text-[#123D32]">
      {value}
    </span>
    <span className="text-xs font-semibold text-[#616E6A]">{label}</span>
  </div>
);
