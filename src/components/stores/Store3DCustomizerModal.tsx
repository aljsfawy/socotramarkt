import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Box,
  Camera,
  Check,
  ExternalLink,
  Layers,
  Maximize2,
  Palette,
  Sparkles,
  UserCheck,
} from 'lucide-react';
import type {
  ShowroomDecorTheme,
  ShowroomSize,
  Store,
  StoreShowroom3DConfig,
} from '../../types/database';
import {
  DECOR_THEME_OPTIONS,
  DECOR_THEME_SPECS,
  SHOWROOM_SIZE_OPTIONS,
  extractRawShowroom3DConfig,
  resolveDecorThemeForStore,
} from '../../lib/showroom3d';
import { uploadStoreMediaFile } from '../../services/storesService';
import { updateStore3DConfigAdmin } from '../../services/adminService';
import { useToast } from '../../contexts/ToastContext';
import { Modal } from '../ui/Modal';
import { Button } from '../ui/Button';
import { cn } from '../../lib/utils';

interface Store3DCustomizerModalProps {
  store: Store | null;
  adminId: string;
  onClose: () => void;
  onSaved: () => Promise<void> | void;
}

export const Store3DCustomizerModal: React.FC<Store3DCustomizerModalProps> = ({
  store,
  adminId,
  onClose,
  onSaved,
}) => {
  const toast = useToast();
  const [config, setConfig] = useState<StoreShowroom3DConfig>({
    shop_size: 'compact',
    shelf_tiers: 2,
    shelves_per_wall: 3,
    decor_theme: 'auto',
    show_owner_avatar: true,
    owner_avatar_url: null,
    owner_display_name: '',
    owner_greeting: '',
  });
  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!store) return;
    const initial = extractRawShowroom3DConfig(store);
    setConfig({
      ...initial,
      owner_display_name: initial.owner_display_name || store.owner?.full_name || '',
      owner_greeting: initial.owner_greeting || '',
    });
  }, [store]);

  if (!store) return null;

  const effectiveDecor = resolveDecorThemeForStore(store, config.decor_theme);
  const totalCapacity = 2 + 3 + 2 * config.shelf_tiers * config.shelves_per_wall;
  const previewAvatar =
    config.owner_avatar_url || store.owner?.avatar_url || store.logo_url || null;

  const handleUploadOwnerAvatar = async (file?: File) => {
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      toast.error('يرجى اختيار ملف صورة صالح');
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      toast.error('حجم الصورة يجب ألا يتجاوز 5 ميجابايت');
      return;
    }
    setUploadingAvatar(true);
    try {
      const { publicUrl } = await uploadStoreMediaFile(
        adminId,
        `stores/owner-avatar-${store.id}`,
        file
      );
      setConfig((prev) => ({ ...prev, owner_avatar_url: publicUrl }));
      toast.success('تم رفع صورة صاحب المحل لمجسم الـ 3D بنجاح');
    } catch (err) {
      toast.error(
        'تعذر رفع الصورة',
        err instanceof Error ? err.message : undefined
      );
    } finally {
      setUploadingAvatar(false);
    }
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      await updateStore3DConfigAdmin({
        storeId: store.id,
        adminId,
        existingExtraInfo: store.extra_info,
        config: {
          ...config,
          owner_display_name: config.owner_display_name?.trim() || null,
          owner_greeting: config.owner_greeting?.trim() || null,
        },
      });
      toast.success(
        `تم تحديث تصميم وحجم "${store.name}" الـ 3D بنجاح`,
        `السعة الآن ${totalCapacity} منتجاً على ${config.shelf_tiers} طوابق رفوف.`
      );
      await onSaved();
      onClose();
    } catch (err) {
      toast.error(
        'تعذر حفظ إعدادات المتجر الـ 3D',
        err instanceof Error ? err.message : undefined
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      isOpen={Boolean(store)}
      onClose={onClose}
      title={`تخصيص المحل الـ 3D: ${store.name}`}
      size="lg"
    >
      <div className="space-y-5 text-right">
        {/* Live Summary Pill */}
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[#0C5A2B]/20 bg-gradient-to-l from-[#EEFBF1] to-[#FFFDF7] p-3.5">
          <div className="flex items-center gap-2.5">
            <span className="socotra-pill-green flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-white">
              <Box className="h-5 w-5 text-[#FFE066]" />
            </span>
            <div>
              <p className="text-xs font-black text-[#0D5229]">
                الديكور الفعّال: {effectiveDecor.emoji} {effectiveDecor.labelAr}
              </p>
              <p className="text-[11px] font-semibold text-[#5B7065]">
                سعة العرض داخل الصالة الـ 3D:{' '}
                <strong className="font-latin text-[#0D622F]">
                  {totalCapacity} منتج
                </strong>{' '}
                ({config.shelf_tiers} طوابق × {config.shelves_per_wall} خانات لكل جدار)
              </p>
            </div>
          </div>
          <Link
            to={`/store/${store.slug}`}
            target="_blank"
            className="inline-flex items-center gap-1 rounded-full border border-[#CBE6D2] bg-white px-3 py-1.5 text-xs font-extrabold text-[#0D5229] hover:bg-[#EEFAEF]"
          >
            <ExternalLink className="h-3.5 w-3.5" />
            معاينة المحل 3D
          </Link>
        </div>

        {/* 1. Store Size */}
        <div className="space-y-2">
          <label className="flex items-center gap-1.5 text-xs font-extrabold text-[#123D32]">
            <Maximize2 className="h-4 w-4 text-[#208568]" />
            1. حجم ومساحة المتجر ثلاثي الأبعاد (تكبير / تصغير الصالة)
          </label>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
            {SHOWROOM_SIZE_OPTIONS.map((opt) => {
              const active = config.shop_size === opt.value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() =>
                    setConfig((prev) => ({
                      ...prev,
                      shop_size: opt.value as ShowroomSize,
                      shelves_per_wall:
                        opt.value === 'mega'
                          ? 6
                          : opt.value === 'large'
                          ? Math.max(prev.shelves_per_wall, 4) as 3 | 4 | 5 | 6
                          : prev.shelves_per_wall,
                    }))
                  }
                  className={cn(
                    'rounded-2xl border p-3 text-right transition-all',
                    active
                      ? 'border-[#0C5A2B] bg-[#0C5A2B] text-white shadow-md'
                      : 'border-[#DCE6DF] bg-white text-[#123D32] hover:border-[#0C5A2B]/50'
                  )}
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-black">{opt.labelAr}</span>
                    <span
                      className={cn(
                        'rounded-full px-2 py-0.5 font-latin text-[10px] font-black',
                        active
                          ? 'bg-white/20 text-[#FFE066]'
                          : 'bg-[#EEF7F0] text-[#0D5B2B]'
                      )}
                    >
                      {opt.badge}
                    </span>
                  </div>
                  <p
                    className={cn(
                      'mt-1 text-[11px] leading-snug',
                      active ? 'text-white/80' : 'text-[#61756B]'
                    )}
                  >
                    {opt.descAr}
                  </p>
                </button>
              );
            })}
          </div>
        </div>

        {/* 2. Number of Shelves & Bays */}
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div className="rounded-2xl border border-[#DCE6DF] bg-[#F8FBF9] p-3.5">
            <label className="mb-2 flex items-center gap-1.5 text-xs font-extrabold text-[#123D32]">
              <Layers className="h-4 w-4 text-[#208568]" />
              2. عدد طبقات الرفوف في كل جدار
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
                      : 'border-[#D8E5DD] bg-white text-[#123D32] hover:border-[#0C5A2B]/50'
                  )}
                >
                  {tier} طوابق
                </button>
              ))}
            </div>
          </div>

          <div className="rounded-2xl border border-[#DCE6DF] bg-[#F8FBF9] p-3.5">
            <label className="mb-2 flex items-center gap-1.5 text-xs font-extrabold text-[#123D32]">
              <Sparkles className="h-4 w-4 text-[#E9A83A]" />
              3. عدد خانات العرض في كل رف
            </label>
            <div className="grid grid-cols-4 gap-1.5">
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
                      : 'border-[#D8E5DD] bg-white text-[#123D32] hover:border-[#0C5A2B]/50'
                  )}
                >
                  {bays}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* 3. Decor Theme per Store Type */}
        <div className="space-y-2">
          <label className="flex items-center gap-1.5 text-xs font-extrabold text-[#123D32]">
            <Palette className="h-4 w-4 text-[#208568]" />
            4. ديكور وتصميم المتجر الداخلي (يختلف حسب نوع المتجر)
          </label>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            {DECOR_THEME_OPTIONS.map((opt) => {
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
                    'flex items-start gap-2.5 rounded-2xl border p-2.5 text-right transition-all',
                    active
                      ? 'border-[#0C5A2B] bg-[#EEFBF1] ring-1 ring-[#0C5A2B]'
                      : 'border-[#DCE6DF] bg-white hover:border-[#0C5A2B]/40'
                  )}
                >
                  <span
                    className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl text-base shadow-xs"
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

        {/* 4. Interactive 3D Shopkeeper / Store Owner Avatar & In-Shop Chat */}
        <div className="rounded-2xl border border-[#0C5A2B]/25 bg-[#F4FBF6] p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <UserCheck className="h-4 w-4 text-[#0C5A2B]" />
              <div>
                <p className="text-xs font-extrabold text-[#0C5A2B]">
                  5. مجسم صاحب المحل التفاعلي للدردشة داخل المحل (3D)
                </p>
                <p className="text-[11px] text-[#5B7065]">
                  يظهر مجسم البائع بصورته الحقيقية خلف الكاشير ويضغط عليه الزبون ليتحدث معه فوراً!
                </p>
              </div>
            </div>
            <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-extrabold text-[#0D5229]">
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
              تفعيل المجسم
            </label>
          </div>

          {config.show_owner_avatar && (
            <div className="space-y-3 pt-1">
              <div className="flex flex-wrap items-center gap-3">
                <div className="h-16 w-16 shrink-0 overflow-hidden rounded-full border-2 border-[#E9A83A] bg-white shadow-sm">
                  {previewAvatar ? (
                    <img
                      src={previewAvatar}
                      alt="صورة صاحب المحل"
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <div className="flex h-full items-center justify-center text-xs font-bold text-[#7A8E84]">
                      بدون صورة
                    </div>
                  )}
                </div>
                <div className="space-y-1.5">
                  <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-[#CBE6D2] bg-white px-3.5 py-2 text-xs font-extrabold text-[#0D5229] hover:bg-[#EEFAEF]">
                    <Camera className="h-4 w-4 text-[#14813B]" />
                    {uploadingAvatar
                      ? 'جاري رفع الصورة...'
                      : 'رفع صورة صاحب المحل للمجسم'}
                    <input
                      type="file"
                      accept="image/*"
                      onChange={(e) =>
                        handleUploadOwnerAvatar(e.target.files?.[0])
                      }
                      className="hidden"
                    />
                  </label>
                  <p className="text-[10px] text-[#5E7068]">
                    ستظهر هذه الصورة داخل المجسم ثلاثي الأبعاد وفي نافذة الدردشة المباشرة داخل المحل.
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-[11px] font-bold text-[#123D32]">
                    اسم البائع الظاهر داخل المحل
                  </label>
                  <input
                    type="text"
                    value={config.owner_display_name || ''}
                    onChange={(e) =>
                      setConfig((prev) => ({
                        ...prev,
                        owner_display_name: e.target.value,
                      }))
                    }
                    placeholder={store.owner?.full_name || 'اسم صاحب المحل'}
                    className="input-field text-xs"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-bold text-[#123D32]">
                    رسالة الترحيب فوق مجسم البائع
                  </label>
                  <input
                    type="text"
                    value={config.owner_greeting || ''}
                    onChange={(e) =>
                      setConfig((prev) => ({
                        ...prev,
                        owner_greeting: e.target.value,
                      }))
                    }
                    placeholder="أهلاً بك! اضغط عليّ للدردشة المباشرة 💬"
                    className="input-field text-xs"
                  />
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Footer Actions */}
        <div className="flex flex-wrap items-center justify-end gap-2 border-t border-[#E6EFE9] pt-3">
          <Button variant="ghost" onClick={onClose}>
            إلغاء
          </Button>
          <Button variant="primary" loading={saving} onClick={handleSave}>
            حفظ تخصيص المتجر الـ 3D
          </Button>
        </div>
      </div>
    </Modal>
  );
};
