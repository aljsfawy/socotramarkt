import React, { useEffect, useState } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import {
  Briefcase,
  Building2,
  Camera,
  CheckCircle2,
  ImagePlus,
  LocateFixed,
  MapPin,
  Send,
  Store as StoreIcon,
  Trash2,
} from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { useToast } from '../contexts/ToastContext';
import { fetchRegions } from '../services/metaService';
import {
  checkStoreSlugAvailable,
  createStore,
  fetchStoreById,
  updateStore,
  uploadStoreMediaFile,
} from '../services/storesService';
import type { BusinessType, Region, StoreKind } from '../types/database';
import { BUSINESS_TYPE_LABELS, STORE_KIND_LABELS } from '../lib/constants';
import { cn, slugifyStoreName } from '../lib/utils';
import { SocotraMap } from '../components/listings/SocotraMap';
import { Button } from '../components/ui/Button';
import { SkeletonBox } from '../components/ui/Skeleton';
import { PageTransition } from '../components/motion/MotionPrimitives';

export const CreateEditStorePage: React.FC = () => {
  const { id: editId } = useParams<{ id?: string }>();
  const [searchParams] = useSearchParams();
  const isEditMode = Boolean(editId);

  const { user, profile, refreshManagedStores, refreshProfile } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();

  const initialKind = (searchParams.get('kind') as StoreKind) || 'business_store';

  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [locatingGps, setLocatingGps] = useState(false);
  const [regions, setRegions] = useState<Region[]>([]);

  const [storeKind, setStoreKind] = useState<StoreKind>(
    initialKind in STORE_KIND_LABELS ? initialKind : 'business_store'
  );
  const [name, setName] = useState('');
  const [slug, setSlug] = useState('');
  const [slugTouched, setSlugTouched] = useState(false);
  const [slugAvailable, setSlugAvailable] = useState<boolean | null>(null);
  const [businessType, setBusinessType] = useState<BusinessType>(
    initialKind === 'real_estate_office' ? 'real_estate' : 'electronics'
  );
  const [description, setDescription] = useState('');
  const [phone, setPhone] = useState('');
  const [whatsapp, setWhatsapp] = useState('');
  const [regionId, setRegionId] = useState('');
  const [address, setAddress] = useState('');
  const [latitude, setLatitude] = useState<number | null>(null);
  const [longitude, setLongitude] = useState<number | null>(null);
  const [openingHours, setOpeningHours] = useState('السبت - الخميس: 8:00 صباحاً - 9:00 مساءً');
  const [deliveryAvailable, setDeliveryAvailable] = useState(false);
  const [extraNotes, setExtraNotes] = useState('');

  // Media URLs & Uploads
  const [logoUrl, setLogoUrl] = useState('');
  const [coverUrl, setCoverUrl] = useState('');
  const [ownerAvatarUrl, setOwnerAvatarUrl] = useState('');
  const [existingShowroom3D, setExistingShowroom3D] = useState<Record<string, unknown>>({});
  const [shopPhotos, setShopPhotos] = useState<string[]>([]);
  const [uploadingField, setUploadingField] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    const init = async () => {
      setLoading(true);
      try {
        const regs = await fetchRegions();
        if (!active) return;
        setRegions(regs);

        if (!isEditMode && profile) {
          setPhone((p) => p || profile.phone || '');
          setWhatsapp((w) => w || profile.whatsapp || profile.phone || '');
          if (profile.region_id) {
            setRegionId((r) => r || profile.region_id || '');
            const profReg = regs.find((rg) => rg.id === profile.region_id);
            if (profReg?.latitude && profReg?.longitude) {
              setLatitude((cur) => cur ?? profReg.latitude);
              setLongitude((cur) => cur ?? profReg.longitude);
            }
          }
        }

        // Auto-detect GPS location gently for new stores so the map immediately pins their location
        if (!isEditMode && typeof navigator !== 'undefined' && navigator.geolocation) {
          navigator.geolocation.getCurrentPosition(
            (pos) => {
              if (!active) return;
              setLatitude((cur) => cur ?? Number(pos.coords.latitude.toFixed(6)));
              setLongitude((cur) => cur ?? Number(pos.coords.longitude.toFixed(6)));
            },
            () => {
              // Silent fallback to Socotra center / selected region
            },
            { enableHighAccuracy: true, timeout: 6000 }
          );
        }

        if (editId) {
          const existing = await fetchStoreById(editId);
          if (!active) return;
          if (!existing) {
            toast.error('لم يتم العثور على المتجر');
            navigate('/store-dashboard');
            return;
          }
          setStoreKind(existing.store_kind);
          setName(existing.name);
          setSlug(existing.slug);
          setSlugTouched(true);
          setBusinessType(existing.business_type);
          setDescription(existing.description || '');
          setPhone(existing.phone);
          setWhatsapp(existing.whatsapp || '');
          setRegionId(existing.region_id || '');
          setAddress(existing.address || '');
          setLatitude(existing.latitude);
          setLongitude(existing.longitude);
          setOpeningHours(existing.opening_hours || '');
          setLogoUrl(existing.logo_url || '');
          setCoverUrl(existing.cover_url || '');
          setShopPhotos(existing.shop_photos || []);
          setDeliveryAvailable(Boolean(existing.extra_info?.delivery_available));
          setExtraNotes(String(existing.extra_info?.notes || ''));
          const raw3d =
            existing.extra_info &&
            typeof existing.extra_info === 'object' &&
            'showroom_3d' in existing.extra_info &&
            existing.extra_info.showroom_3d &&
            typeof existing.extra_info.showroom_3d === 'object'
              ? (existing.extra_info.showroom_3d as Record<string, unknown>)
              : {};
          setExistingShowroom3D(raw3d);
          if (typeof raw3d.owner_avatar_url === 'string') {
            setOwnerAvatarUrl(raw3d.owner_avatar_url);
          }
        }
      } finally {
        if (active) setLoading(false);
      }
    };
    init();
    return () => {
      active = false;
    };
  }, [editId, profile?.id]);

  const handleLocateStoreGps = () => {
    if (!navigator.geolocation) {
      toast.error('جهازك لا يدعم تحديد الموقع المباشر GPS');
      return;
    }
    setLocatingGps(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const lat = Number(pos.coords.latitude.toFixed(6));
        const lng = Number(pos.coords.longitude.toFixed(6));
        setLatitude(lat);
        setLongitude(lng);
        toast.success('تم تحديد موقع متجرك بدقة عبر GPS على خريطة سقطرى!');
        setLocatingGps(false);
      },
      () => {
        toast.error('تعذر الوصول إلى GPS — يمكنك النقر مباشرة على الخريطة لتحديد الموقع');
        setLocatingGps(false);
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  };

  // Live slug check
  useEffect(() => {
    if (!slug || slug.length < 3) {
      setSlugAvailable(null);
      return;
    }
    const timer = window.setTimeout(async () => {
      const ok = await checkStoreSlugAvailable(slug, editId);
      setSlugAvailable(ok);
    }, 300);
    return () => window.clearTimeout(timer);
  }, [slug, editId]);

  const handleNameChange = (val: string) => {
    setName(val);
    if (!slugTouched && !isEditMode) {
      setSlug(slugifyStoreName(val));
    }
  };

  const handleSelectKind = (kind: StoreKind) => {
    setStoreKind(kind);
    if (kind === 'real_estate_office') {
      setBusinessType('real_estate');
    } else if (businessType === 'real_estate') {
      setBusinessType('electronics');
    }
  };

  const handleUploadSingle = async (
    field: 'logo' | 'cover' | 'owner_avatar',
    file: File | undefined
  ) => {
    if (!file || !user?.id) return;
    if (!file.type.startsWith('image/') || file.size > 5 * 1024 * 1024) {
      toast.error('يرجى اختيار صورة صالحة بحجم أقل من 5 ميجابايت');
      return;
    }
    setUploadingField(field);
    try {
      const { publicUrl } = await uploadStoreMediaFile(
        user.id,
        `stores/${field}`,
        file
      );
      if (field === 'logo') setLogoUrl(publicUrl);
      else if (field === 'cover') setCoverUrl(publicUrl);
      else setOwnerAvatarUrl(publicUrl);
      toast.success(
        field === 'logo'
          ? 'تم رفع الشعار بنجاح'
          : field === 'cover'
          ? 'تم رفع الغلاف بنجاح'
          : 'تم رفع صورة صاحب المحل لمجسم الدردشة 3D بنجاح'
      );
    } catch (err) {
      toast.error('تعذر رفع الصورة', err instanceof Error ? err.message : undefined);
    } finally {
      setUploadingField(null);
    }
  };

  const handleUploadShopPhotos = async (files: FileList | null) => {
    if (!files || !user?.id) return;
    setUploadingField('shop_photos');
    try {
      const uploaded: string[] = [];
      for (const file of Array.from(files).slice(0, 6 - shopPhotos.length)) {
        if (!file.type.startsWith('image/') || file.size > 5 * 1024 * 1024) continue;
        const { publicUrl } = await uploadStoreMediaFile(
          user.id,
          'stores/photos',
          file
        );
        uploaded.push(publicUrl);
      }
      if (uploaded.length > 0) {
        setShopPhotos((prev) => [...prev, ...uploaded]);
        toast.success(`تم رفع ${uploaded.length} صور بنجاح`);
      }
    } catch (err) {
      toast.error('تعذر رفع صور المحل', err instanceof Error ? err.message : undefined);
    } finally {
      setUploadingField(null);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user?.id) return;

    const cleanSlug = slug
      .toLowerCase()
      .trim()
      .replace(/[^a-z0-9-]/g, '');

    if (name.trim().length < 2) {
      toast.error('يرجى إدخال اسم المتجر أو المكتب');
      return;
    }
    if (!/^[a-z0-9][a-z0-9-]{1,78}[a-z0-9]$/.test(cleanSlug)) {
      toast.error(
        'الرابط الفريد (Slug) يجب أن يكون بأحرف إنجليزية صغيرة وأرقام وشرطات فقط (3 أحرف على الأقل)'
      );
      return;
    }
    if (slugAvailable === false) {
      toast.error('هذا الرابط الفريد مستخدم لمتجر آخر، اختر رابطاً مختلفاً');
      return;
    }
    if (phone.trim().length < 7) {
      toast.error('يرجى إدخال رقم هاتف صحيح للتواصل');
      return;
    }

    const payload = {
      name: name.trim(),
      slug: cleanSlug,
      description: description.trim() || null,
      logo_url: logoUrl || null,
      cover_url: coverUrl || null,
      store_kind: storeKind,
      business_type: businessType,
      phone: phone.trim(),
      whatsapp: whatsapp.trim() || phone.trim(),
      region_id: regionId || null,
      address: address.trim() || null,
      latitude,
      longitude,
      opening_hours: openingHours.trim() || null,
      shop_photos: shopPhotos,
      extra_info: {
        delivery_available: deliveryAvailable,
        notes: extraNotes.trim(),
        showroom_3d: {
          ...existingShowroom3D,
          ...(ownerAvatarUrl.trim()
            ? { owner_avatar_url: ownerAvatarUrl.trim() }
            : {}),
        },
      },
    };

    setSubmitting(true);
    try {
      if (isEditMode && editId) {
        const updated = await updateStore(editId, payload);
        toast.success('تم تحديث بيانات محلك بنجاح');
        await Promise.all([refreshManagedStores(), refreshProfile()]);
        navigate(updated?.slug ? `/store/${updated.slug}` : '/store-dashboard');
      } else {
        const created = await createStore(user.id, payload);
        toast.success(
          'مبارك! تم فتح محلك الحقيقي وإرساله للاعتماد',
          'شاهد واجهة محلك الآن وابدأ بإضافة بضاعتك فوراً.'
        );
        await Promise.all([refreshManagedStores(), refreshProfile()]);
        navigate(created?.slug ? `/store/${created.slug}` : '/store-dashboard');
      }
    } catch (err) {
      toast.error(
        'تعذر حفظ بيانات المتجر',
        err instanceof Error ? err.message : undefined
      );
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="container-market py-10">
        <div className="mx-auto max-w-3xl space-y-4">
          <SkeletonBox className="h-14 w-1/2" />
          <SkeletonBox className="h-96 w-full" />
        </div>
      </div>
    );
  }

  return (
    <PageTransition className="container-market py-8">
      <div className="mx-auto max-w-3xl">
        <div className="mb-6">
          <h1 className="text-2xl font-black text-[#0D5229] sm:text-3xl">
            {isEditMode
              ? 'تعديل واجهة وبيانات محلك التجاري'
              : storeKind === 'real_estate_office'
              ? 'افتح مكتبك العقاري الحقيقي في سوق سقطرى'
              : 'افتح محلك التجاري الحقيقي في سوق سقطرى'}
          </h1>
          <p className="mt-1 text-sm font-medium text-[#5E7068]">
            شاهد واجهة محلك الحقيقي تتشكل أمامك لحظة بلحظة مع اللوحة والشعار والموقع على خريطة سقطرى.
          </p>
        </div>

        {/* LIVE REAL-TIME PHYSICAL SHOPFRONT PREVIEW */}
        <div className="mb-6 overflow-hidden rounded-[26px] border-2 border-[#6BC644] bg-white shadow-[0_14px_34px_rgba(12,68,34,0.12)]">
          <div className="relative h-36 w-full overflow-hidden bg-gradient-to-l from-[#0B5D28] via-[#157F37] to-[#2EA93F]">
            <img
              src={coverUrl || '/sections/socotra-banner.jpg'}
              alt="معاينة واجهة محلك"
              className="h-full w-full object-cover opacity-85"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-[#072B15]/80 via-black/20 to-black/15" />
            {/* Classic Boutique Striped Awning */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-0 top-0 h-4 shadow-sm"
              style={{
                backgroundImage:
                  'repeating-linear-gradient(90deg, #0D622F 0px, #0D622F 20px, #FFFFFF 20px, #FFFFFF 40px)',
              }}
            />
            <span className="absolute top-6 right-3 inline-flex items-center gap-1.5 rounded-full border border-white/40 bg-[#072B15]/75 px-3 py-1 text-[11px] font-black text-white backdrop-blur-md">
              <span className="h-2 w-2 animate-pulse rounded-full bg-[#4ADE80]" />
              معاينة حية لمحلك الحقيقي
            </span>
          </div>

          <div className="relative flex flex-wrap items-center justify-between gap-3 px-5 pt-3 pb-4">
            <div className="flex items-center gap-3.5">
              <div className="socotra-pill-green -mt-12 flex h-18 w-18 shrink-0 items-center justify-center overflow-hidden rounded-2xl border-4 border-white text-2xl font-black text-white shadow-md">
                {logoUrl ? (
                  <img src={logoUrl} alt="شعار المحل" className="h-full w-full object-cover" />
                ) : (
                  (name.trim()[0] || 'م')
                )}
              </div>
              <div>
                <p className="text-base font-black text-[#0D5229]">
                  {name.trim() || 'اسم محلك التجاري هنا'}
                </p>
                <p className="text-xs font-semibold text-[#5E7068]">
                  {regions.find((r) => r.id === regionId)?.name_ar || 'جزيرة سقطرى'}
                  {address.trim() ? ` • ${address.trim()}` : ''}
                  {openingHours.trim() ? ` • ${openingHours.trim()}` : ' • مفتوح يومياً'}
                </p>
              </div>
            </div>
            <span className="rounded-full bg-[#E5FAD2] px-3 py-1 text-[11px] font-black text-[#0D5B2B]">
              {storeKind === 'real_estate_office'
                ? 'مكتب عقاري'
                : storeKind === 'professional_seller'
                ? 'تاجر محترف'
                : 'محل تجاري حقيقي'}
            </span>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-6">
          {/* 1. Store Kind */}
          <div className="surface-card space-y-4 p-6">
            <h2 className="text-base font-extrabold text-[#123D32]">
              1. نوع النشاط التجاري
            </h2>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              {(
                [
                  {
                    id: 'business_store',
                    label: 'متجر تجاري',
                    desc: 'عرض منتجات ومخزون وتصنيفات خاصة',
                    icon: StoreIcon,
                  },
                  {
                    id: 'real_estate_office',
                    label: 'مكتب عقاري',
                    desc: 'نشر وإدارة الأراضي والعقارات للبيع والإيجار',
                    icon: Building2,
                  },
                  {
                    id: 'professional_seller',
                    label: 'تاجر محترف',
                    desc: 'إدارة منتجات وإعلانات ومخزون احترافي',
                    icon: Briefcase,
                  },
                ] as const
              ).map((item) => {
                const Icon = item.icon;
                const active = storeKind === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleSelectKind(item.id)}
                    className={cn(
                      'flex flex-col items-start rounded-2xl border-2 p-4 text-right transition-all',
                      active
                        ? 'border-[#123D32] bg-[#E9F5F0]/70'
                        : 'border-[#DCE4DF] bg-white hover:border-[#208568]/60'
                    )}
                  >
                    <Icon
                      className={cn(
                        'mb-2 h-6 w-6',
                        active ? 'text-[#123D32]' : 'text-[#208568]'
                      )}
                    />
                    <span className="text-sm font-extrabold text-[#123D32]">
                      {item.label}
                    </span>
                    <span className="mt-0.5 text-[11px] text-[#616E6A]">
                      {item.desc}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* 2. Identity & Visuals */}
          <div className="surface-card space-y-5 p-6">
            <h2 className="text-base font-extrabold text-[#123D32]">
              2. الهوية والرابط الفريد والصور
            </h2>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1.5 block text-xs font-bold text-[#123D32]">
                  اسم المتجر / المكتب *
                </label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => handleNameChange(e.target.value)}
                  placeholder="مثال: متجر سقطرى للإلكترونيات"
                  className="input-field"
                />
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-bold text-[#123D32]">
                  مجال النشاط *
                </label>
                <select
                  value={businessType}
                  onChange={(e) => setBusinessType(e.target.value as BusinessType)}
                  className="input-field"
                >
                  {(Object.keys(BUSINESS_TYPE_LABELS) as BusinessType[]).map(
                    (bt) => (
                      <option key={bt} value={bt}>
                        {BUSINESS_TYPE_LABELS[bt]}
                      </option>
                    )
                  )}
                </select>
                {businessType === 'clothing' && (
                  <p className="mt-1.5 text-[11px] font-bold text-[#0C5A2B]">
                    👗 سيتم تجهيز محلك الـ 3D تلقائياً بوضع بوتيك الملابس (شماعات ذهبية، مانيكانات، ومرآة قياس مضيئة).
                  </p>
                )}
              </div>
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-bold text-[#123D32]">
                رابط المتجر الفريد (Slug) *
              </label>
              <div className="flex items-center overflow-hidden rounded-xl border border-[#DCE4DF] bg-[#F6F7F5]" dir="ltr">
                <span className="px-3 font-latin text-xs font-semibold text-[#616E6A]">
                  /store/
                </span>
                <input
                  type="text"
                  required
                  value={slug}
                  onChange={(e) => {
                    setSlugTouched(true);
                    setSlug(e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, ''));
                  }}
                  placeholder="socotra-electronics"
                  className="w-full bg-white px-3 py-2.5 font-latin text-sm font-semibold text-[#123D32] focus:outline-none"
                />
              </div>
              {slugAvailable === true && (
                <p className="mt-1 inline-flex items-center gap-1 text-xs font-bold text-emerald-700">
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  الرابط متاح للاستخدام
                </p>
              )}
              {slugAvailable === false && (
                <p className="mt-1 text-xs font-bold text-red-600">
                  هذا الرابط محجوز لمتجر آخر، يرجى تعديله.
                </p>
              )}
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-bold text-[#123D32]">
                وصف المتجر / المكتب
              </label>
              <textarea
                rows={4}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="عرّف العملاء بنشاطك ومنتجاتك أو خدماتك العقارية في سقطرى..."
                className="input-field"
              />
            </div>

            {/* Logo & Signboard / Cover Uploaders */}
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="rounded-2xl border border-[#0C5A2B]/20 bg-[#F4FBF6] p-4">
                <p className="mb-0.5 text-xs font-extrabold text-[#0C5A2B]">
                  شعار المحل / العلامة التجارية (Logo)
                </p>
                <p className="mb-2.5 text-[11px] text-[#5B7065]">
                  يظهر مضيئاً على اللوحة الخارجية والداخلية لمحلك الـ 3D
                </p>
                <div className="flex items-center gap-3">
                  <div className="flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-2xl border border-[#DCE4DF] bg-white">
                    {logoUrl ? (
                      <img
                        src={logoUrl}
                        alt="الشعار"
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      <StoreIcon className="h-6 w-6 text-[#8DA098]" />
                    )}
                  </div>
                  <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-[#DCE4DF] bg-white px-3 py-2 text-xs font-bold text-[#123D32] hover:border-[#208568]">
                    <Camera className="h-4 w-4 text-[#208568]" />
                    {uploadingField === 'logo' ? 'جاري الرفع...' : 'رفع الشعار'}
                    <input
                      type="file"
                      accept="image/*"
                      onChange={(e) => handleUploadSingle('logo', e.target.files?.[0])}
                      className="hidden"
                    />
                  </label>
                </div>
              </div>

              <div className="rounded-2xl border border-[#0C5A2B]/20 bg-[#F4FBF6] p-4">
                <p className="mb-0.5 text-xs font-extrabold text-[#0C5A2B]">
                  لوحة وغلاف واجهة المحل (Signboard / Cover)
                </p>
                <p className="mb-2.5 text-[11px] text-[#5B7065]">
                  صورة الواجهة أو اللافتة العريضة أعلى صفحة متجرك
                </p>
                <div className="flex items-center gap-3">
                  <div className="flex h-16 w-24 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-[#DCE4DF] bg-white">
                    {coverUrl ? (
                      <img
                        src={coverUrl}
                        alt="الغلاف"
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      <ImagePlus className="h-6 w-6 text-[#8DA098]" />
                    )}
                  </div>
                  <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-[#DCE4DF] bg-white px-3 py-2 text-xs font-bold text-[#123D32] hover:border-[#208568]">
                    <Camera className="h-4 w-4 text-[#208568]" />
                    {uploadingField === 'cover' ? 'جاري الرفع...' : 'رفع لوحة الغلاف'}
                    <input
                      type="file"
                      accept="image/*"
                      onChange={(e) => handleUploadSingle('cover', e.target.files?.[0])}
                      className="hidden"
                    />
                  </label>
                </div>
              </div>
            </div>

            {/* 3D Shopkeeper / Owner Portrait Uploader */}
            <div className="rounded-2xl border border-[#0C5A2B]/20 bg-gradient-to-l from-[#F4FBF6] to-[#FFFDF7] p-4">
              <p className="mb-0.5 text-xs font-extrabold text-[#0C5A2B]">
                صورة صاحب المحل / البائع لمجسم الدردشة داخل المحل (3D)
              </p>
              <p className="mb-2.5 text-[11px] text-[#5B7065]">
                تظهر صورتك داخل مجسم البائع خلف الكاشير في المحل ثلاثي الأبعاد ليتحدث معك الزبائن مباشرة!
              </p>
              <div className="flex flex-wrap items-center gap-3">
                <div className="flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-full border-2 border-[#E9A83A] bg-white">
                  {ownerAvatarUrl ? (
                    <img
                      src={ownerAvatarUrl}
                      alt="صورة صاحب المحل"
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <StoreIcon className="h-6 w-6 text-[#8DA098]" />
                  )}
                </div>
                <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-[#DCE4DF] bg-white px-3.5 py-2 text-xs font-bold text-[#123D32] hover:border-[#208568]">
                  <Camera className="h-4 w-4 text-[#208568]" />
                  {uploadingField === 'owner_avatar'
                    ? 'جاري الرفع...'
                    : 'رفع صورة صاحب المحل'}
                  <input
                    type="file"
                    accept="image/*"
                    onChange={(e) =>
                      handleUploadSingle('owner_avatar', e.target.files?.[0])
                    }
                    className="hidden"
                  />
                </label>
              </div>
            </div>

            {/* Shop Photos */}
            <div>
              <div className="mb-2 flex items-center justify-between">
                <p className="text-xs font-bold text-[#123D32]">
                  صور المحل / المكتب (حتى 6 صور اختيارية)
                </p>
                <label className="inline-flex cursor-pointer items-center gap-1.5 text-xs font-bold text-[#208568] hover:underline">
                  <ImagePlus className="h-4 w-4" />
                  {uploadingField === 'shop_photos' ? 'جاري الرفع...' : 'إضافة صور'}
                  <input
                    type="file"
                    accept="image/*"
                    multiple
                    onChange={(e) => handleUploadShopPhotos(e.target.files)}
                    className="hidden"
                  />
                </label>
              </div>
              {shopPhotos.length > 0 && (
                <div className="grid grid-cols-3 gap-2.5 sm:grid-cols-6">
                  {shopPhotos.map((url, idx) => (
                    <div
                      key={url}
                      className="relative aspect-square overflow-hidden rounded-xl border border-[#DCE4DF]"
                    >
                      <img
                        src={url}
                        alt={`صورة المحل ${idx + 1}`}
                        className="h-full w-full object-cover"
                      />
                      <button
                        type="button"
                        onClick={() =>
                          setShopPhotos((prev) => prev.filter((_, i) => i !== idx))
                        }
                        className="absolute top-1 left-1 rounded-md bg-red-600/85 p-1 text-white"
                      >
                        <Trash2 className="h-3 w-3" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* 3. Contact, Location & Hours */}
          <div className="surface-card space-y-5 p-6">
            <h2 className="text-base font-extrabold text-[#123D32]">
              3. التواصل، الموقع، وساعات العمل
            </h2>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1.5 block text-xs font-bold text-[#123D32]">
                  رقم الهاتف *
                </label>
                <input
                  type="tel"
                  required
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  dir="ltr"
                  className="input-field font-latin text-right"
                />
              </div>
              <div>
                <label className="mb-1.5 block text-xs font-bold text-[#123D32]">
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
              <div>
                <label className="mb-1.5 block text-xs font-bold text-[#123D32]">
                  المنطقة في سقطرى
                </label>
                <select
                  value={regionId}
                  onChange={(e) => {
                    setRegionId(e.target.value);
                    const reg = regions.find((r) => r.id === e.target.value);
                    if (reg?.latitude && reg?.longitude && !latitude) {
                      setLatitude(reg.latitude);
                      setLongitude(reg.longitude);
                    }
                  }}
                  className="input-field"
                >
                  <option value="">اختر المنطقة...</option>
                  {regions.map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.name_ar}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1.5 block text-xs font-bold text-[#123D32]">
                  العنوان التفصيلي
                </label>
                <input
                  type="text"
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  placeholder="مثال: الشارع العام - حديبو"
                  className="input-field"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="mb-1.5 block text-xs font-bold text-[#123D32]">
                  ساعات العمل
                </label>
                <input
                  type="text"
                  value={openingHours}
                  onChange={(e) => setOpeningHours(e.target.value)}
                  className="input-field"
                />
              </div>
            </div>

            <div className="space-y-2.5 rounded-2xl border border-[#DCE4DF] bg-[#F6F7F5] p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="flex items-center gap-1.5 text-xs font-extrabold text-[#123D32]">
                    <MapPin className="h-4 w-4 text-[#208568]" />
                    موقع المتجر / المكتب على خريطة سقطرى المباشرة
                  </p>
                  <p className="text-[11px] text-[#616E6A]">
                    اضغط «تحديد موقعي الآن GPS» أو انقر على الخريطة لتحديد موقع متجرك ليصل إليه العملاء بسهولة.
                  </p>
                </div>
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  loading={locatingGps}
                  onClick={handleLocateStoreGps}
                  icon={<LocateFixed className="h-3.5 w-3.5" />}
                >
                  تحديد موقع متجري الآن (GPS)
                </Button>
              </div>
              <SocotraMap
                latitude={latitude}
                longitude={longitude}
                interactive
                onSelectLocation={(lat, lng) => {
                  setLatitude(lat);
                  setLongitude(lng);
                }}
                heightClass="h-72 sm:h-80"
              />
              {latitude && longitude && (
                <p className="font-latin text-xs font-bold text-[#208568]">
                  ✓ الموقع المحدد: {latitude}, {longitude}
                </p>
              )}
            </div>

            <div className="space-y-3 border-t border-[#EDF2EE] pt-4">
              <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-bold text-[#123D32]">
                <input
                  type="checkbox"
                  checked={deliveryAvailable}
                  onChange={(e) => setDeliveryAvailable(e.target.checked)}
                  className="h-4 w-4 accent-[#123D32]"
                />
                تتوفر خدمة التوصيل داخل سقطرى
              </label>
              <div>
                <label className="mb-1 block text-xs font-bold text-[#123D32]">
                  معلومات إضافية (اختياري)
                </label>
                <input
                  type="text"
                  value={extraNotes}
                  onChange={(e) => setExtraNotes(e.target.value)}
                  placeholder="طرق الدفع، الضمان، رقم السجل التجاري إن وجد..."
                  className="input-field"
                />
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-4">
            <p className="text-xs text-[#616E6A]">
              سيتم إرسال المتجر بحالة <strong>قيد المراجعة</strong> ويُفعّل فور
              اعتماده من الإدارة.
            </p>
            <Button
              type="submit"
              variant="accent"
              size="lg"
              loading={submitting}
              icon={<Send className="h-4 w-4" />}
            >
              {isEditMode ? 'حفظ التعديلات' : 'إنشاء المتجر وإرساله للمراجعة'}
            </Button>
          </div>
        </form>
      </div>
    </PageTransition>
  );
};
