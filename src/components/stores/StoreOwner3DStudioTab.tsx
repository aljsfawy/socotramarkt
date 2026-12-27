import React, { Suspense, lazy, useEffect, useMemo, useState } from 'react';
import {
  Box,
  Camera,
  Check,
  Eye,
  Layers,
  Palette,
  Plus,
  Rocket,
  Sparkles,
  UserCheck,
} from 'lucide-react';
import type {
  PlatformStore3DSettings,
  ShowroomDecorTheme,
  Store,
  StoreProduct,
  StoreShowroom3DConfig,
} from '../../types/database';
import {
  DECOR_THEME_OPTIONS,
  DECOR_THEME_SPECS,
  extractRawShowroom3DConfig,
  resolveDecorThemeForStore,
} from '../../lib/showroom3d';
import {
  DEFAULT_PLATFORM_STORE_3D_SETTINGS,
  fetchPlatformStore3DSettings,
} from '../../services/ai3dGeneratorService';
import {
  updateStoreShowroom3DForOwner,
  uploadStoreMediaFile,
} from '../../services/storesService';
import { useToast } from '../../contexts/ToastContext';
import { Button } from '../ui/Button';
import { cn } from '../../lib/utils';

const LazyStoreVirtualShopfront = lazy(() =>
  import('./StoreVirtualShopfront').then((m) => ({
    default: m.StoreVirtualShopfront,
  }))
);

interface StoreOwner3DStudioTabProps {
  store: Store;
  userId: string;
  products: StoreProduct[];
  onStoreUpdated: (updated: Store) => void;
  onAddProduct: () => void;
  onEditProduct: (prod: StoreProduct) => void;
}

export const StoreOwner3DStudioTab: React.FC<StoreOwner3DStudioTabProps> = ({
  store,
  userId,
  products,
  onStoreUpdated,
  onAddProduct,
  onEditProduct,
}) => {
  const toast = useToast();
  const [platform3D, setPlatform3D] = useState<PlatformStore3DSettings>(
    DEFAULT_PLATFORM_STORE_3D_SETTINGS
  );
  const [config, setConfig] = useState<StoreShowroom3DConfig>(() =>
    extractRawShowroom3DConfig(store)
  );
  const [showLivePreview, setShowLivePreview] = useState(false);
  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const [publishing, setPublishing] = useState(false);

  useEffect(() => {
    setConfig(extractRawShowroom3DConfig(store));
  }, [store.id, store.extra_info]);

  useEffect(() => {
    fetchPlatformStore3DSettings().then(setPlatform3D).catch(() => {});
  }, []);

  const allowedDecorOptions = useMemo(() => {
    return DECOR_THEME_OPTIONS.filter(
      (opt) =>
        opt.value === 'auto' ||
        platform3D.approved_templates.includes(
          opt.value as Exclude<ShowroomDecorTheme, 'auto'>
        )
    );
  }, [platform3D.approved_templates]);

  const effectiveDecor = resolveDecorThemeForStore(store, config.decor_theme);
  const totalCapacity = 2 + 3 + 2 * config.shelf_tiers * config.shelves_per_wall;
  const productsWith3D = products.filter((p) => Boolean(p.model_3d_url)).length;

  // Build an in-memory live preview Store object BEFORE publishing!
  const previewStore = useMemo<Store>(
    () => ({
      ...store,
      extra_info: {
        ...(store.extra_info || {}),
        showroom_3d: config,
      },
    }),
    [store, config]
  );

  const handleUploadOwnerAvatar = async (file?: File) => {
    if (!file) return;
    if (!file.type.startsWith('image/') || file.size > 5 * 1024 * 1024) {
      toast.error('يرجى اختيار صورة صالحة بحجم أقل من 5 ميجابايت');
      return;
    }
    setUploadingAvatar(true);
    try {
      const { publicUrl } = await uploadStoreMediaFile(
        userId,
        `stores/owner-avatar-${store.id}`,
        file
      );
      setConfig((prev) => ({ ...prev, owner_avatar_url: publicUrl }));
      toast.success('تم رفع صورة مجسم البائع بنجاح — اضغط "نشر التعديلات" للحفظ');
    } catch (err) {
      toast.error(
        'تعذر رفع الصورة',
        err instanceof Error ? err.message : undefined
      );
    } finally {
      setUploadingAvatar(false);
    }
  };

  const handlePublish = async () => {
    setPublishing(true);
    try {
      const updated = await updateStoreShowroom3DForOwner({
        storeId: store.id,
        existingExtraInfo: store.extra_info,
        config: {
          ...config,
          owner_display_name: config.owner_display_name?.trim() || null,
          owner_greeting: config.owner_greeting?.trim() || null,
        },
      });
      onStoreUpdated(updated);
      toast.success(
        'تم نشر تعديلات متجرك ثلاثي الأبعاد مباشرة!',
        `أصبح القالب الفعّال "${effectiveDecor.labelAr}" بسعة ${totalCapacity} منتجاً.`
      );
    } catch (err) {
      toast.error(
        'تعذر نشر تعديلات المتجر الـ 3D',
        err instanceof Error ? err.message : undefined
      );
    } finally {
      setPublishing(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Top Studio Header */}
      <div className="surface-card flex flex-wrap items-center justify-between gap-4 border-2 border-[#6BC644]/50 bg-gradient-to-l from-[#EEFBF1] via-white to-[#FFFDF7] p-5">
        <div className="flex items-center gap-3">
          <span className="socotra-pill-green flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl text-white">
            <Box className="h-6 w-6 text-[#FFE066]" />
          </span>
          <div>
            <h2 className="text-lg font-black text-[#0D5229]">
              إدارة المتجر ثلاثي الأبعاد (3D Studio)
            </h2>
            <p className="text-xs font-semibold text-[#5E7068]">
              صمّم متجرك، اختر القالب المعتمد، أضف الرفوف والطاولات، ارفع مجسمات{' '}
              <span className="font-latin">GLB/glTF</span>، وعاين المحل قبل النشر المباشر.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => setShowLivePreview((v) => !v)}
            icon={<Eye className="h-4 w-4 text-[#0E6431]" />}
          >
            {showLivePreview ? 'إخفاء المعاينة' : 'معاينة المتجر 3D قبل النشر'}
          </Button>
          <Button
            variant="primary"
            size="sm"
            loading={publishing}
            onClick={handlePublish}
            icon={<Rocket className="h-4 w-4 text-[#FFE066]" />}
          >
            نشر التعديلات مباشرة
          </Button>
        </div>
      </div>

      {/* Live Embedded 3D Preview Before Publishing */}
      {showLivePreview && (
        <div className="space-y-2">
          <div className="flex items-center justify-between rounded-2xl bg-[#0D5229] px-4 py-2 text-xs font-black text-white">
            <span>👁️ معاينة حية لمتجرك ثلاثي الأبعاد قبل النشر</span>
            <span className="text-[#FFE066]">
              {effectiveDecor.emoji} {effectiveDecor.labelAr} • {config.shelf_tiers} طوابق
            </span>
          </div>
          <Suspense
            fallback={
              <div className="h-[460px] w-full animate-pulse rounded-[28px] bg-[#EFEAE0]" />
            }
          >
            <LazyStoreVirtualShopfront
              store={previewStore}
              products={products}
              onAddToCart={() =>
                toast.info('هذه معاينة — سيتمكن الزبائن من الإضافة للسلة في الصفحة العامة')
              }
              onInquireProduct={() => {}}
              onOpenLiveChat={() => {}}
            />
          </Suspense>
        </div>
      )}

      {/* 1. Store 3D Template Selection */}
      <div className="surface-card space-y-3 p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="flex items-center gap-2 text-sm font-black text-[#123D32]">
            <Palette className="h-4 w-4 text-[#208568]" />
            1. اختيار قالب وتصميم المتجر ثلاثي الأبعاد
          </h3>
          <span className="rounded-full bg-[#EEF9F1] px-2.5 py-1 text-[11px] font-extrabold text-[#0D5229]">
            القوالب المعتمدة من الإدارة ({allowedDecorOptions.length - 1})
          </span>
        </div>

        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
          {allowedDecorOptions.map((opt) => {
            const active = config.decor_theme === opt.value;
            const swatch =
              opt.value !== 'auto'
                ? DECOR_THEME_SPECS[opt.value]
                : effectiveDecor;
            return (
              <button
                key={opt.value}
                type="button"
                onClick={() =>
                  setConfig((prev) => ({
                    ...prev,
                    decor_theme: opt.value as ShowroomDecorTheme,
                  }))
                }
                className={cn(
                  'flex items-start gap-2.5 rounded-2xl border p-3 text-right transition-all',
                  active
                    ? 'border-[#0C5A2B] bg-[#EEFBF1] ring-1 ring-[#0C5A2B]'
                    : 'border-[#DCE6DF] bg-white hover:border-[#0C5A2B]/40'
                )}
              >
                <span
                  className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-base shadow-xs"
                  style={{
                    backgroundColor: swatch.backWallColor,
                    border: `2px solid ${swatch.accentColor}`,
                  }}
                >
                  {opt.emoji}
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-1">
                    <span className="truncate text-xs font-extrabold text-[#123D32]">
                      {opt.labelAr}
                    </span>
                    {active && <Check className="h-3.5 w-3.5 shrink-0 text-[#0C5A2B]" />}
                  </div>
                  <p className="mt-0.5 text-[10px] leading-snug text-[#5E7068]">
                    {opt.descAr}
                  </p>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* 2. Shelves & Tables Capacity + Shopkeeper Avatar */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        <div className="surface-card space-y-4 p-5">
          <h3 className="flex items-center gap-2 text-sm font-black text-[#123D32]">
            <Layers className="h-4 w-4 text-[#208568]" />
            2. إضافة وتنظيم الرفوف وطاولات العرض
          </h3>

          <div>
            <label className="mb-1.5 block text-xs font-bold text-[#123D32]">
              عدد طبقات الرفوف في كل جدار:
            </label>
            <div className="grid grid-cols-3 gap-2">
              {([2, 3, 4] as const).map((tier) => (
                <button
                  key={tier}
                  type="button"
                  onClick={() =>
                    setConfig((prev) => ({ ...prev, shelf_tiers: tier }))
                  }
                  className={cn(
                    'rounded-xl border py-2 text-xs font-black transition',
                    config.shelf_tiers === tier
                      ? 'border-[#0C5A2B] bg-[#0C5A2B] text-white'
                      : 'border-[#DCE6DF] bg-white text-[#123D32] hover:border-[#0C5A2B]/50'
                  )}
                >
                  {tier} طوابق
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-bold text-[#123D32]">
              عدد خانات العرض في كل رف:
            </label>
            <div className="grid grid-cols-4 gap-2">
              {([3, 4, 5, 6] as const).map((bays) => (
                <button
                  key={bays}
                  type="button"
                  onClick={() =>
                    setConfig((prev) => ({ ...prev, shelves_per_wall: bays }))
                  }
                  className={cn(
                    'rounded-xl border py-2 font-latin text-xs font-black transition',
                    config.shelves_per_wall === bays
                      ? 'border-[#E9A83A] bg-[#FFF5DC] text-[#8A5A00]'
                      : 'border-[#DCE6DF] bg-white text-[#123D32] hover:border-[#0C5A2B]/50'
                  )}
                >
                  {bays}
                </button>
              ))}
            </div>
          </div>

          <div className="rounded-xl bg-[#F4FBF6] p-3 text-xs font-bold text-[#0D5229]">
            📦 السعة الحالية لمتجرك الـ 3D:{' '}
            <strong className="font-latin">{totalCapacity}</strong> منتج (تشمل طاولة العرض الوسطى + فاترينة الواجهة + الرفوف الجانبية).
          </div>
        </div>

        <div className="surface-card space-y-3.5 p-5">
          <div className="flex items-center justify-between gap-2">
            <h3 className="flex items-center gap-2 text-sm font-black text-[#123D32]">
              <UserCheck className="h-4 w-4 text-[#208568]" />
              3. مجسم البائع التفاعلي داخل المحل
            </h3>
            <label className="inline-flex cursor-pointer items-center gap-1.5 text-xs font-extrabold text-[#0D5229]">
              <input
                type="checkbox"
                checked={config.show_owner_avatar}
                onChange={(e) =>
                  setConfig((prev) => ({
                    ...prev,
                    show_owner_avatar: e.target.checked,
                  }))
                }
                className="h-4 w-4 accent-[#0C5A2B]"
              />
              مفعّل
            </label>
          </div>

          <div className="flex items-center gap-3">
            <div className="h-14 w-14 shrink-0 overflow-hidden rounded-full border-2 border-[#E9A83A] bg-[#F4FBF6]">
              {config.owner_avatar_url || store.logo_url ? (
                <img
                  src={config.owner_avatar_url || store.logo_url || ''}
                  alt="البائع"
                  className="h-full w-full object-cover"
                />
              ) : (
                <div className="flex h-full items-center justify-center text-xs font-bold text-[#6B7E74]">
                  بائع
                </div>
              )}
            </div>
            <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-[#CBE6D2] bg-white px-3 py-2 text-xs font-extrabold text-[#0D5229] hover:bg-[#EEFAEF]">
              <Camera className="h-4 w-4 text-[#14813B]" />
              {uploadingAvatar ? 'جاري الرفع...' : 'تغيير صورة البائع'}
              <input
                type="file"
                accept="image/*"
                onChange={(e) => handleUploadOwnerAvatar(e.target.files?.[0])}
                className="hidden"
              />
            </label>
          </div>

          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            <input
              type="text"
              value={config.owner_display_name || ''}
              onChange={(e) =>
                setConfig((prev) => ({
                  ...prev,
                  owner_display_name: e.target.value,
                }))
              }
              placeholder="اسم البائع داخل المحل"
              className="input-field text-xs"
            />
            <input
              type="text"
              value={config.owner_greeting || ''}
              onChange={(e) =>
                setConfig((prev) => ({
                  ...prev,
                  owner_greeting: e.target.value,
                }))
              }
              placeholder="رسالة الترحيب للزبائن..."
              className="input-field text-xs"
            />
          </div>
        </div>
      </div>

      {/* 3. Quick 3D Products & GLB Models Manager */}
      <div className="surface-card space-y-4 p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="flex items-center gap-2 text-sm font-black text-[#123D32]">
              <Sparkles className="h-4 w-4 text-[#E9A83A]" />
              4. المنتجات والمجسمات ثلاثية الأبعاد (GLB/glTF) ({productsWith3D} / {products.length} بمجسم 3D)
            </h3>
            <p className="text-[11px] text-[#5E7068]">
              اضغط على أي منتج لرفع ملف <span className="font-latin">.glb/.gltf</span> أو تعديل حجمه واتجاهه وموقعه على الرفوف (الحد الأقصى {platform3D.max_model_3d_size_mb} MB).
            </p>
          </div>
          <Button
            variant="accent"
            size="sm"
            onClick={onAddProduct}
            icon={<Plus className="h-4 w-4" />}
          >
            إضافة منتج / مجسم 3D جديد
          </Button>
        </div>

        {products.length === 0 ? (
          <p className="rounded-2xl border border-dashed border-[#CBE6D2] bg-[#FAFDFB] p-6 text-center text-xs font-bold text-[#5E7068]">
            لم تضف منتجات بعد — أضف منتجك الأول وارفع صوره أو مجسمه الـ 3D ليظهر مباشرة على الرفوف.
          </p>
        ) : (
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
            {products.map((prod) => {
              const thumb =
                prod.images?.find((i) => i.is_cover)?.image_url ||
                prod.images?.[0]?.image_url;
              return (
                <button
                  key={prod.id}
                  type="button"
                  onClick={() => onEditProduct(prod)}
                  className="flex items-center gap-3 rounded-2xl border border-[#DCE8DF] bg-white p-3 text-right transition hover:border-[#0C5A2B] hover:bg-[#F5FCF7]"
                >
                  <div className="h-14 w-14 shrink-0 overflow-hidden rounded-xl bg-[#EEF3EF]">
                    {thumb ? (
                      <img
                        src={thumb}
                        alt={prod.title}
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      <div className="flex h-full items-center justify-center text-[10px] text-[#7A8E84]">
                        3D
                      </div>
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-xs font-black text-[#123D32]">
                      {prod.title}
                    </p>
                    <div className="mt-1 flex flex-wrap items-center gap-1">
                      <span
                        className={cn(
                          'rounded-full px-2 py-0.5 text-[10px] font-black',
                          prod.model_3d_url
                            ? 'bg-[#E5FAD2] text-[#0D5B2B]'
                            : 'bg-[#F3F5F4] text-[#6B7E74]'
                        )}
                      >
                        {prod.model_3d_url ? '🧊 مجسم GLB' : '🖼️ صور فقط'}
                      </span>
                      <span className="rounded-full bg-[#F4F8F5] px-2 py-0.5 font-latin text-[10px] font-bold text-[#4B6156]">
                        {prod.model_scale ?? 1}x • {prod.model_rotation_y ?? 0}°
                      </span>
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
