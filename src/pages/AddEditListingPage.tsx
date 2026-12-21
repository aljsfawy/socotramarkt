import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import {
  ArrowLeft,
  ArrowRight,
  Building2,
  Check,
  ImagePlus,
  KeyRound,
  LocateFixed,
  Map,
  Send,
  ShoppingBag,
  Star,
  Trash2,
} from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { useToast } from '../contexts/ToastContext';
import { fetchCategories, fetchRegions } from '../services/metaService';
import {
  createListingWithMedia,
  fetchListingById,
  updateListingWithMedia,
  type UpsertListingPayload,
  type UpsertPropertyPayload,
} from '../services/listingsService';
import type {
  Category,
  ConditionType,
  CurrencyType,
  FurnishingStatus,
  ListingImage,
  ListingType,
  OwnershipDocStatus,
  PropertyType,
  Region,
  RentPeriod,
  SectionType,
  UsageType,
} from '../types/database';
import {
  CONDITION_LABELS,
  FURNISHING_LABELS,
  OWNERSHIP_DOC_LABELS,
  PROPERTY_TYPE_LABELS,
  PROPERTY_TYPES_BY_SECTION,
  RENT_PERIOD_LABELS,
  SECTIONS_META,
  USAGE_TYPE_LABELS,
} from '../lib/constants';
import { SECTION_ICONS } from '../lib/sectionIcons';
import { cn, isPropertySection } from '../lib/utils';
import { SocotraMap } from '../components/listings/SocotraMap';
import { Button } from '../components/ui/Button';
import { SkeletonBox } from '../components/ui/Skeleton';
import { MARKET_EASE, PageTransition } from '../components/motion/MotionPrimitives';

const STEPS = [
  { id: 1, title: 'القسم والتصنيف' },
  { id: 2, title: 'التفاصيل والمواصفات' },
  { id: 3, title: 'الموقع والتواصل' },
  { id: 4, title: 'الصور والإرسال' },
];

interface LocalPreviewFile {
  file: File;
  previewUrl: string;
}

export const AddEditListingPage: React.FC = () => {
  const { id: editId } = useParams<{ id?: string }>();
  const [searchParams] = useSearchParams();
  const isEditMode = Boolean(editId);

  const { user, profile, managedStores } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();

  const [step, setStep] = useState(1);
  const [sectionSearch, setSectionSearch] = useState('');
  const [selectedStoreId, setSelectedStoreId] = useState(
    searchParams.get('storeId') || ''
  );
  const [loadingInit, setLoadingInit] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);

  const [categories, setCategories] = useState<Category[]>([]);
  const [regions, setRegions] = useState<Region[]>([]);

  // Core Listing Fields
  const initialSection = (searchParams.get('section') as SectionType) || 'used';
  const [sectionType, setSectionType] = useState<SectionType>(
    initialSection in SECTIONS_META ? initialSection : 'used'
  );
  const [subcategoryId, setSubcategoryId] = useState('');
  const [listingType, setListingType] = useState<ListingType>(
    SECTIONS_META[initialSection in SECTIONS_META ? initialSection : 'used']
      .defaultListingType
  );
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [price, setPrice] = useState('');
  const [currency, setCurrency] = useState<CurrencyType>('YER');
  const [isNegotiable, setIsNegotiable] = useState(false);
  const [condition, setCondition] = useState<ConditionType>('good');

  // Location & Contact
  const [regionId, setRegionId] = useState('');
  const [addressText, setAddressText] = useState('');
  const [latitude, setLatitude] = useState<number | null>(null);
  const [longitude, setLongitude] = useState<number | null>(null);
  const [contactPhone, setContactPhone] = useState('');
  const [contactWhatsapp, setContactWhatsapp] = useState('');

  // Property Details (dynamic when lands / real_estate_sale / real_estate_rent)
  const [propertyType, setPropertyType] = useState<PropertyType>('residential_land');
  const [areaSqm, setAreaSqm] = useState('');
  const [rooms, setRooms] = useState('');
  const [bathrooms, setBathrooms] = useState('');
  const [furnishingStatus, setFurnishingStatus] = useState<FurnishingStatus | ''>('');
  const [usageType, setUsageType] = useState<UsageType>('residential');
  const [rentPeriod, setRentPeriod] = useState<RentPeriod>('monthly');
  const [ownershipDocStatus, setOwnershipDocStatus] =
    useState<OwnershipDocStatus>('official_deed');
  const [floorNumber, setFloorNumber] = useState('');
  const [streetWidth, setStreetWidth] = useState('');
  const [facade, setFacade] = useState('');
  const [hasWater, setHasWater] = useState(false);
  const [hasElectricity, setHasElectricity] = useState(false);

  // Media
  const [existingImages, setExistingImages] = useState<ListingImage[]>([]);
  const [removedImageIds, setRemovedImageIds] = useState<string[]>([]);
  const [removedStoragePaths, setRemovedStoragePaths] = useState<string[]>([]);
  const [newFiles, setNewFiles] = useState<LocalPreviewFile[]>([]);
  const [isDraggingFiles, setIsDraggingFiles] = useState(false);
  const [primaryKey, setPrimaryKey] = useState<
    { type: 'existing'; id: string } | { type: 'new'; index: number }
  >({ type: 'new', index: 0 });

  useEffect(() => {
    let active = true;
    const init = async () => {
      setLoadingInit(true);
      try {
        const [cats, regs] = await Promise.all([
          fetchCategories(),
          fetchRegions(),
        ]);
        if (!active) return;
        setCategories(cats);
        setRegions(regs);

        if (profile && !isEditMode) {
          setContactPhone((p) => p || profile.phone || '');
          setContactWhatsapp((w) => w || profile.whatsapp || profile.phone || '');
          if (profile.region_id) setRegionId((r) => r || profile.region_id || '');
        }

        if (editId) {
          const existing = await fetchListingById(editId);
          if (!active) return;
          if (!existing) {
            toast.error('لم يتم العثور على الإعلان المطلوب');
            navigate('/dashboard');
            return;
          }
          if (
            existing.user_id !== user?.id &&
            profile?.role !== 'admin' &&
            profile?.role !== 'super_admin'
          ) {
            toast.error('لا تملك صلاحية تعديل هذا الإعلان');
            navigate('/dashboard');
            return;
          }

          setSectionType(existing.section_type);
          setSelectedStoreId(existing.store_id ?? '');
          setSubcategoryId(existing.subcategory_id ?? '');
          setListingType(existing.listing_type);
          setTitle(existing.title);
          setDescription(existing.description);
          setPrice(String(existing.price));
          setCurrency(existing.currency);
          setIsNegotiable(existing.is_negotiable);
          if (existing.condition) setCondition(existing.condition);
          setRegionId(existing.region_id);
          setAddressText(existing.address_text ?? '');
          setLatitude(existing.latitude);
          setLongitude(existing.longitude);
          setContactPhone(existing.contact_phone);
          setContactWhatsapp(existing.contact_whatsapp ?? '');

          if (existing.property_details) {
            const pd = existing.property_details;
            setPropertyType(pd.property_type);
            setAreaSqm(pd.area_sqm ? String(pd.area_sqm) : '');
            setRooms(pd.rooms !== null ? String(pd.rooms) : '');
            setBathrooms(pd.bathrooms !== null ? String(pd.bathrooms) : '');
            setFurnishingStatus(pd.furnishing_status ?? '');
            if (pd.usage_type) setUsageType(pd.usage_type);
            if (pd.rent_period) setRentPeriod(pd.rent_period);
            if (pd.ownership_doc_status)
              setOwnershipDocStatus(pd.ownership_doc_status);
            setFloorNumber(pd.floor_number !== null ? String(pd.floor_number) : '');
            setStreetWidth(pd.street_width_m ? String(pd.street_width_m) : '');
            setFacade(pd.facade ?? '');
            setHasWater(pd.has_water);
            setHasElectricity(pd.has_electricity);
          }

          const imgs = existing.images ?? [];
          setExistingImages(imgs);
          const primaryImg = imgs.find((i) => i.is_primary) || imgs[0];
          if (primaryImg) {
            setPrimaryKey({ type: 'existing', id: primaryImg.id });
          }
        }
      } catch (err) {
        toast.error(
          'تعذر تحميل بيانات النموذج',
          err instanceof Error ? err.message : undefined
        );
      } finally {
        if (active) setLoadingInit(false);
      }
    };
    init();
    return () => {
      active = false;
    };
  }, [editId, user?.id, profile?.id]);

  // Revoke object URLs on unmount
  useEffect(() => {
    return () => {
      newFiles.forEach((f) => URL.revokeObjectURL(f.previewUrl));
    };
  }, []);

  const mainCategory = useMemo(
    () =>
      categories.find(
        (c) => c.parent_id === null && c.section_type === sectionType
      ),
    [categories, sectionType]
  );

  const subcategories = useMemo(
    () =>
      categories.filter(
        (c) => c.parent_id !== null && c.section_type === sectionType
      ),
    [categories, sectionType]
  );

  const activeSections = useMemo(() => {
    const activeRoots = categories.filter((c) => c.parent_id === null && c.is_active);
    const list =
      activeRoots.length === 0
        ? (Object.keys(SECTIONS_META) as SectionType[])
        : activeRoots
            .map((c) => c.section_type)
            .filter((k): k is SectionType => k in SECTIONS_META);

    const q = sectionSearch.trim().toLowerCase();
    if (!q) return list;
    return list.filter(
      (sec) =>
        SECTIONS_META[sec].titleAr.toLowerCase().includes(q) ||
        SECTIONS_META[sec].shortDesc.toLowerCase().includes(q)
    );
  }, [categories, sectionSearch]);

  // Auto-detect GPS gently when entering Step 3 on a new listing if no location picked yet
  useEffect(() => {
    if (isEditMode || step !== 3 || (latitude && longitude)) return;
    if (typeof navigator === 'undefined' || !navigator.geolocation) return;
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLatitude((cur) => cur ?? Number(pos.coords.latitude.toFixed(6)));
        setLongitude((cur) => cur ?? Number(pos.coords.longitude.toFixed(6)));
      },
      () => {
        // Silent fallback: user can tap the map or select region
      },
      { enableHighAccuracy: true, timeout: 6000 }
    );
  }, [isEditMode, step, latitude, longitude]);

  const isProperty = isPropertySection(sectionType);
  const currentSectionMeta = SECTIONS_META[sectionType];
  const allowedPropertyTypes = PROPERTY_TYPES_BY_SECTION[sectionType] ?? [];

  const handleSelectSection = (sec: SectionType) => {
    setSectionType(sec);
    setSubcategoryId('');
    setListingType(SECTIONS_META[sec].defaultListingType);
    const allowed = PROPERTY_TYPES_BY_SECTION[sec] ?? [];
    if (allowed.length > 0 && !allowed.includes(propertyType)) {
      setPropertyType(allowed[0]);
    }
  };

  const handleRegionChange = (nextRegionId: string) => {
    setRegionId(nextRegionId);
    const reg = regions.find((r) => r.id === nextRegionId);
    if (reg?.latitude && reg?.longitude && !latitude && !longitude) {
      setLatitude(reg.latitude);
      setLongitude(reg.longitude);
    }
  };

  const handleLocateMe = () => {
    if (!navigator.geolocation) {
      toast.error('المتصفح لا يدعم تحديد الموقع الجغرافي');
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLatitude(Number(pos.coords.latitude.toFixed(6)));
        setLongitude(Number(pos.coords.longitude.toFixed(6)));
        toast.success('تم تحديد موقعك على الخريطة');
      },
      () => {
        toast.error('تعذر الوصول للموقع، يمكنك النقر مباشرة على الخريطة');
      }
    );
  };

  const handleAddFiles = (fileList: FileList | null) => {
    if (!fileList) return;
    const totalCurrent = existingImages.length + newFiles.length;
    const maxAllowed = 8;
    const accepted: LocalPreviewFile[] = [];

    for (const file of Array.from(fileList)) {
      if (totalCurrent + accepted.length >= maxAllowed) {
        toast.info(`الحد الأقصى هو ${maxAllowed} صور لكل إعلان`);
        break;
      }
      if (!file.type.startsWith('image/')) {
        toast.error(`الملف ${file.name} ليس صورة صالحة`);
        continue;
      }
      if (file.size > 5 * 1024 * 1024) {
        toast.error(`الصورة ${file.name} تتجاوز 5 ميجابايت`);
        continue;
      }
      accepted.push({ file, previewUrl: URL.createObjectURL(file) });
    }

    if (accepted.length > 0) {
      setNewFiles((prev) => {
        const next = [...prev, ...accepted];
        if (existingImages.length === 0 && prev.length === 0) {
          setPrimaryKey({ type: 'new', index: 0 });
        }
        return next;
      });
    }
  };

  const handleRemoveExistingImage = (img: ListingImage) => {
    setExistingImages((prev) => {
      const next = prev.filter((i) => i.id !== img.id);
      if (primaryKey.type === 'existing' && primaryKey.id === img.id) {
        if (next[0]) setPrimaryKey({ type: 'existing', id: next[0].id });
        else if (newFiles[0]) setPrimaryKey({ type: 'new', index: 0 });
      }
      return next;
    });
    setRemovedImageIds((prev) => [...prev, img.id]);
    if (img.storage_path) {
      setRemovedStoragePaths((prev) => [...prev, img.storage_path!]);
    }
  };

  const handleRemoveNewFile = (idx: number) => {
    setNewFiles((prev) => {
      URL.revokeObjectURL(prev[idx].previewUrl);
      const next = prev.filter((_, i) => i !== idx);
      if (primaryKey.type === 'new') {
        if (primaryKey.index === idx) {
          if (existingImages[0])
            setPrimaryKey({ type: 'existing', id: existingImages[0].id });
          else if (next.length > 0) setPrimaryKey({ type: 'new', index: 0 });
        } else if (primaryKey.index > idx) {
          setPrimaryKey({ type: 'new', index: primaryKey.index - 1 });
        }
      }
      return next;
    });
  };

  const validateStep = (currentStep: number): boolean => {
    if (currentStep === 1) {
      if (!mainCategory) {
        toast.error(
          'الأقسام غير محملة من قاعدة البيانات',
          'تأكد من تنفيذ ملف supabase/seed.sql في Supabase.'
        );
        return false;
      }
      return true;
    }
    if (currentStep === 2) {
      if (title.trim().length < 3) {
        toast.error('يرجى كتابة عنوان واضح للإعلان (3 أحرف على الأقل)');
        return false;
      }
      if (description.trim().length < 10) {
        toast.error('يرجى كتابة وصف تفصيلي لا يقل عن 10 أحرف');
        return false;
      }
      if (!currentSectionMeta.optionalPrice && (price === '' || Number(price) < 0)) {
        toast.error('يرجى إدخال سعر صحيح');
        return false;
      }
      if (price !== '' && Number(price) < 0) {
        toast.error('السعر لا يمكن أن يكون سالباً');
        return false;
      }
      if (isProperty && (!areaSqm || Number(areaSqm) <= 0)) {
        toast.error('يرجى إدخال المساحة بالمتر المربع');
        return false;
      }
      return true;
    }
    if (currentStep === 3) {
      if (!regionId) {
        toast.error('يرجى اختيار المنطقة في جزيرة سقطرى');
        return false;
      }
      if (contactPhone.trim().length < 7) {
        toast.error('يرجى إدخال رقم هاتف صحيح للتواصل');
        return false;
      }
      return true;
    }
    return true;
  };

  const goNextStep = () => {
    if (validateStep(step)) {
      setStep((s) => Math.min(4, s + 1));
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (step !== 4) {
      goNextStep();
      return;
    }
    if (!user || !mainCategory) return;
    if (!validateStep(1) || !validateStep(2) || !validateStep(3)) return;

    const listingPayload: UpsertListingPayload = {
      store_id: selectedStoreId || null,
      category_id: mainCategory.id,
      subcategory_id: subcategoryId || null,
      region_id: regionId,
      section_type: sectionType,
      listing_type: listingType,
      title: title.trim(),
      description: description.trim(),
      price: price === '' ? 0 : Number(price),
      currency,
      is_negotiable: isNegotiable,
      condition: currentSectionMeta.hasCondition ? condition : null,
      contact_phone: contactPhone.trim(),
      contact_whatsapp: contactWhatsapp.trim() || contactPhone.trim(),
      address_text: addressText.trim() || null,
      latitude,
      longitude,
    };

    const propertyPayload: UpsertPropertyPayload | null = isProperty
      ? {
          property_type: propertyType,
          area_sqm: areaSqm ? Number(areaSqm) : null,
          rooms:
            sectionType !== 'lands' && rooms !== '' ? Number(rooms) : null,
          bathrooms:
            sectionType !== 'lands' && bathrooms !== ''
              ? Number(bathrooms)
              : null,
          furnishing_status:
            sectionType !== 'lands' && furnishingStatus
              ? furnishingStatus
              : null,
          usage_type: usageType,
          rent_period: sectionType === 'real_estate_rent' ? rentPeriod : null,
          ownership_doc_status:
            sectionType !== 'real_estate_rent' ? ownershipDocStatus : null,
          floor_number:
            sectionType !== 'lands' && floorNumber !== ''
              ? Number(floorNumber)
              : null,
          street_width_m: streetWidth ? Number(streetWidth) : null,
          facade: facade.trim() || null,
          has_water: hasWater,
          has_electricity: hasElectricity,
        }
      : null;

    setSubmitting(true);
    setUploadProgress(0);
    try {
      const filesToUpload = newFiles.map((f) => f.file);

      if (isEditMode && editId) {
        await updateListingWithMedia({
          listingId: editId,
          userId: user.id,
          listing: listingPayload,
          propertyDetails: propertyPayload,
          removedImageIds,
          removedStoragePaths,
          existingImages,
          newImageFiles: filesToUpload,
          primaryKey,
          onUploadProgress: setUploadProgress,
        });
        toast.success(
          'تم تحديث الإعلان بنجاح',
          'تم إرسال التعديلات للمراجعة الإدارية قبل النشر.'
        );
      } else {
        await createListingWithMedia({
          userId: user.id,
          listing: listingPayload,
          propertyDetails: propertyPayload,
          imageFiles: filesToUpload,
          primaryIndex: primaryKey.type === 'new' ? primaryKey.index : 0,
          onUploadProgress: setUploadProgress,
        });
        toast.success(
          'تم إرسال إعلانك للمراجعة بنجاح!',
          'سيظهر للزوار فور موافقة إدارة سوق سقطرى عليه.'
        );
      }

      navigate('/dashboard?tab=listings');
    } catch (err) {
      toast.error(
        'حدث خطأ أثناء حفظ الإعلان',
        err instanceof Error ? err.message : undefined
      );
    } finally {
      setSubmitting(false);
    }
  };

  if (loadingInit) {
    return (
      <div className="container-market py-10">
        <div className="mx-auto max-w-3xl space-y-4">
          <SkeletonBox className="h-14 w-full" />
          <SkeletonBox className="h-96 w-full" />
        </div>
      </div>
    );
  }

  return (
    <PageTransition className="container-market py-8">
      <div className="mx-auto max-w-3xl">
        {/* Header */}
        <div className="mb-6">
          <h1 className="text-2xl font-black text-[#123D32] sm:text-3xl">
            {isEditMode ? 'تعديل الإعلان' : 'إضافة إعلان جديد في سوق سقطرى'}
          </h1>
          <p className="mt-1 text-sm text-[#616E6A]">
            أكمل الخطوات التالية لإرسال إعلانك للمراجعة الإدارية ونشره في المنصة.
          </p>
        </div>

        {/* Multi-Step Progress Stepper */}
        <div className="mb-6 grid grid-cols-4 gap-2 rounded-2xl border border-[#DCE4DF] bg-white p-3 shadow-soft">
          {STEPS.map((item) => {
            const done = step > item.id;
            const current = step === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  if (item.id < step) setStep(item.id);
                }}
                className={cn(
                  'flex flex-col items-center gap-1.5 rounded-xl p-2 text-center transition-colors sm:flex-row sm:justify-center',
                  current && 'bg-[#E9F5F0] text-[#123D32]',
                  done && 'text-[#208568]',
                  !current && !done && 'text-[#7D8A86]'
                )}
              >
                <span
                  className={cn(
                    'flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-extrabold',
                    current && 'bg-[#123D32] text-white',
                    done && 'bg-[#208568] text-white',
                    !current && !done && 'bg-[#EEF3EF] text-[#616E6A]'
                  )}
                >
                  {done ? <Check className="h-4 w-4" /> : item.id}
                </span>
                <span className="text-[11px] font-bold sm:text-xs">
                  {item.title}
                </span>
              </button>
            );
          })}
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="surface-card p-6 sm:p-8">
          <AnimatePresence mode="wait">
            {/* STEP 1: Section & Subcategory */}
            {step === 1 && (
              <motion.div
                key="step-1"
                initial={{ opacity: 0, x: -12 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: 12 }}
                transition={{ duration: 0.22, ease: MARKET_EASE }}
                className="space-y-6"
              >
                <div>
                  <h2 className="text-lg font-extrabold text-[#123D32]">
                    1. اختر القسم الرئيسي
                  </h2>
                  <p className="mt-0.5 text-xs text-[#616E6A]">
                    تتغير حقول النموذج تلقائياً حسب نوع القسم الذي تختاره.
                  </p>
                  <div className="mt-3">
                    <input
                      type="search"
                      value={sectionSearch}
                      onChange={(e) => setSectionSearch(e.target.value)}
                      placeholder="ابحث سريعاً في الأقسام الـ 20 (مثال: أراضي، سياحة، وظائف، سيارات...)"
                      className="input-field py-2 text-xs"
                    />
                  </div>
                  <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2 max-h-[320px] overflow-y-auto pl-1">
                    {activeSections.map((sec) => {
                      const meta = SECTIONS_META[sec];
                      const Icon = SECTION_ICONS[sec];
                      const selected = sectionType === sec;
                      return (
                        <button
                          key={sec}
                          type="button"
                          onClick={() => handleSelectSection(sec)}
                          className={cn(
                            'flex items-start gap-3 rounded-2xl border-2 p-3.5 text-right transition-all',
                            selected
                              ? 'border-[#123D32] bg-[#E9F5F0]/60 shadow-soft'
                              : 'border-[#DCE4DF] bg-white hover:border-[#208568]/60'
                          )}
                        >
                          <div
                            className={cn(
                              'flex h-10 w-10 shrink-0 items-center justify-center rounded-xl',
                              selected
                                ? 'bg-[#123D32] text-white'
                                : 'bg-[#F6F7F5] text-[#208568]'
                            )}
                          >
                            <Icon className="h-5 w-5" />
                          </div>
                          <div className="min-w-0">
                            <p className="text-sm font-extrabold text-[#123D32]">
                              {meta.titleAr}
                            </p>
                            <p className="mt-0.5 line-clamp-2 text-[11px] text-[#616E6A]">
                              {meta.shortDesc}
                            </p>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div>
                  <label className="mb-1.5 block text-xs font-bold text-[#123D32]">
                    التصنيف الفرعي
                  </label>
                  <select
                    value={subcategoryId}
                    onChange={(e) => setSubcategoryId(e.target.value)}
                    className="input-field"
                  >
                    <option value="">اختر التصنيف الفرعي المناسب...</option>
                    {subcategories.map((cat) => (
                      <option key={cat.id} value={cat.id}>
                        {cat.name_ar}
                      </option>
                    ))}
                  </select>
                </div>

                {managedStores.length > 0 && (
                  <div className="rounded-2xl border border-[#C5E3D6] bg-[#E9F5F0]/60 p-4">
                    <label className="mb-1.5 block text-xs font-extrabold text-[#123D32]">
                      ربط الإعلان بمتجرك أو مكتبك العقاري (اختياري)
                    </label>
                    <select
                      value={selectedStoreId}
                      onChange={(e) => setSelectedStoreId(e.target.value)}
                      className="input-field"
                    >
                      <option value="">نشر باسم حسابي الشخصي فقط</option>
                      {managedStores.map((st) => (
                        <option key={st.id} value={st.id}>
                          نشر باسم: {st.name}
                        </option>
                      ))}
                    </select>
                  </div>
                )}
              </motion.div>
            )}

            {/* STEP 2: Dynamic Details & Specs */}
            {step === 2 && (
              <motion.div
                key="step-2"
                initial={{ opacity: 0, x: -12 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: 12 }}
                transition={{ duration: 0.22, ease: MARKET_EASE }}
                className="space-y-5"
              >
                <h2 className="text-lg font-extrabold text-[#123D32]">
                  2. تفاصيل {SECTIONS_META[sectionType].titleAr}
                </h2>

                <div>
                  <label className="mb-1.5 block text-xs font-bold text-[#123D32]">
                    عنوان الإعلان *
                  </label>
                  <input
                    type="text"
                    required
                    maxLength={160}
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder={
                      isProperty
                        ? 'مثال: أرض سكنية مساحة 400 متر في حديبو قريبة من الشارع العام'
                        : 'مثال: هاتف آيفون 15 برو بحالة ممتازة مع الكرتون'
                    }
                    className="input-field"
                  />
                </div>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                  <div className="sm:col-span-2">
                    <label className="mb-1.5 block text-xs font-bold text-[#123D32]">
                      {currentSectionMeta.priceLabelAr}{' '}
                      {!currentSectionMeta.optionalPrice && '*'}
                    </label>
                    <input
                      type="number"
                      required={!currentSectionMeta.optionalPrice}
                      min={0}
                      step="any"
                      value={price}
                      onChange={(e) => setPrice(e.target.value)}
                      placeholder={currentSectionMeta.optionalPrice ? '0 (اختياري / حسب الاتفاق)' : '0'}
                      className="input-field font-latin"
                    />
                  </div>
                  <div>
                    <label className="mb-1.5 block text-xs font-bold text-[#123D32]">
                      العملة *
                    </label>
                    <select
                      value={currency}
                      onChange={(e) => setCurrency(e.target.value as CurrencyType)}
                      className="input-field font-bold"
                    >
                      <option value="YER">ريال يمني (YER)</option>
                      <option value="SAR">ريال سعودي (SAR)</option>
                      <option value="AED">درهم إماراتي (AED)</option>
                      <option value="USD">دولار أمريكي (USD)</option>
                    </select>
                  </div>
                </div>

                <label className="inline-flex cursor-pointer items-center gap-2 text-sm font-semibold text-[#252B29]">
                  <input
                    type="checkbox"
                    checked={isNegotiable}
                    onChange={(e) => setIsNegotiable(e.target.checked)}
                    className="h-4 w-4 rounded accent-[#123D32]"
                  />
                  السعر قابل للتفاوض
                </label>

                {/* Condition Field (dynamic for physical goods sections) */}
                {currentSectionMeta.hasCondition && (
                  <div>
                    <label className="mb-1.5 block text-xs font-bold text-[#123D32]">
                      حالة المنتج *
                    </label>
                    <select
                      value={condition}
                      onChange={(e) => setCondition(e.target.value as ConditionType)}
                      className="input-field"
                    >
                      {(Object.keys(CONDITION_LABELS) as ConditionType[]).map(
                        (c) => (
                          <option key={c} value={c}>
                            {CONDITION_LABELS[c]}
                          </option>
                        )
                      )}
                    </select>
                  </div>
                )}

                {/* Real Estate & Lands Dynamic Fields */}
                {isProperty && (
                  <div className="space-y-4 rounded-2xl border border-[#DCE4DF] bg-[#F6F7F5] p-4 sm:p-5">
                    <p className="text-sm font-extrabold text-[#123D32]">
                      المواصفات العقارية المتخصصة
                    </p>

                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                      <div>
                        <label className="mb-1 block text-xs font-bold text-[#123D32]">
                          نوع العقار / الأرض *
                        </label>
                        <select
                          value={propertyType}
                          onChange={(e) =>
                            setPropertyType(e.target.value as PropertyType)
                          }
                          className="input-field"
                        >
                          {allowedPropertyTypes.map((pt) => (
                            <option key={pt} value={pt}>
                              {PROPERTY_TYPE_LABELS[pt]}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div>
                        <label className="mb-1 block text-xs font-bold text-[#123D32]">
                          المساحة بالمتر المربع (م²) *
                        </label>
                        <input
                          type="number"
                          min={1}
                          required
                          value={areaSqm}
                          onChange={(e) => setAreaSqm(e.target.value)}
                          placeholder="مثال: 350"
                          className="input-field font-latin"
                        />
                      </div>

                      <div>
                        <label className="mb-1 block text-xs font-bold text-[#123D32]">
                          نوع الاستخدام
                        </label>
                        <select
                          value={usageType}
                          onChange={(e) =>
                            setUsageType(e.target.value as UsageType)
                          }
                          className="input-field"
                        >
                          {(Object.keys(USAGE_TYPE_LABELS) as UsageType[]).map(
                            (u) => (
                              <option key={u} value={u}>
                                {USAGE_TYPE_LABELS[u]}
                              </option>
                            )
                          )}
                        </select>
                      </div>

                      {sectionType === 'real_estate_rent' ? (
                        <div>
                          <label className="mb-1 block text-xs font-bold text-[#123D32]">
                            نوع الإيجار *
                          </label>
                          <select
                            value={rentPeriod}
                            onChange={(e) =>
                              setRentPeriod(e.target.value as RentPeriod)
                            }
                            className="input-field"
                          >
                            {(
                              Object.keys(RENT_PERIOD_LABELS) as RentPeriod[]
                            ).map((rp) => (
                              <option key={rp} value={rp}>
                                {RENT_PERIOD_LABELS[rp]}
                              </option>
                            ))}
                          </select>
                        </div>
                      ) : (
                        <div>
                          <label className="mb-1 block text-xs font-bold text-[#123D32]">
                            حالة مستندات الملكية *
                          </label>
                          <select
                            value={ownershipDocStatus}
                            onChange={(e) =>
                              setOwnershipDocStatus(
                                e.target.value as OwnershipDocStatus
                              )
                            }
                            className="input-field"
                          >
                            {(
                              Object.keys(
                                OWNERSHIP_DOC_LABELS
                              ) as OwnershipDocStatus[]
                            ).map((doc) => (
                              <option key={doc} value={doc}>
                                {OWNERSHIP_DOC_LABELS[doc]}
                              </option>
                            ))}
                          </select>
                        </div>
                      )}

                      {sectionType !== 'lands' && (
                        <>
                          <div>
                            <label className="mb-1 block text-xs font-bold text-[#123D32]">
                              عدد الغرف
                            </label>
                            <input
                              type="number"
                              min={0}
                              value={rooms}
                              onChange={(e) => setRooms(e.target.value)}
                              placeholder="مثال: 3"
                              className="input-field font-latin"
                            />
                          </div>
                          <div>
                            <label className="mb-1 block text-xs font-bold text-[#123D32]">
                              عدد الحمامات
                            </label>
                            <input
                              type="number"
                              min={0}
                              value={bathrooms}
                              onChange={(e) => setBathrooms(e.target.value)}
                              placeholder="مثال: 2"
                              className="input-field font-latin"
                            />
                          </div>
                          <div>
                            <label className="mb-1 block text-xs font-bold text-[#123D32]">
                              حالة التأثيث
                            </label>
                            <select
                              value={furnishingStatus}
                              onChange={(e) =>
                                setFurnishingStatus(
                                  e.target.value as FurnishingStatus | ''
                                )
                              }
                              className="input-field"
                            >
                              <option value="">غير محدد</option>
                              {(
                                Object.keys(
                                  FURNISHING_LABELS
                                ) as FurnishingStatus[]
                              ).map((f) => (
                                <option key={f} value={f}>
                                  {FURNISHING_LABELS[f]}
                                </option>
                              ))}
                            </select>
                          </div>
                          <div>
                            <label className="mb-1 block text-xs font-bold text-[#123D32]">
                              رقم الدور (اختياري)
                            </label>
                            <input
                              type="number"
                              value={floorNumber}
                              onChange={(e) => setFloorNumber(e.target.value)}
                              placeholder="مثال: 1"
                              className="input-field font-latin"
                            />
                          </div>
                        </>
                      )}

                      <div>
                        <label className="mb-1 block text-xs font-bold text-[#123D32]">
                          عرض الشارع بالمتر (اختياري)
                        </label>
                        <input
                          type="number"
                          min={0}
                          step="any"
                          value={streetWidth}
                          onChange={(e) => setStreetWidth(e.target.value)}
                          placeholder="مثال: 12"
                          className="input-field font-latin"
                        />
                      </div>
                      <div>
                        <label className="mb-1 block text-xs font-bold text-[#123D32]">
                          الواجهة (اختياري)
                        </label>
                        <input
                          type="text"
                          value={facade}
                          onChange={(e) => setFacade(e.target.value)}
                          placeholder="مثال: شمالية / على شارعين"
                          className="input-field"
                        />
                      </div>
                    </div>

                    <div className="flex flex-wrap gap-5 pt-1">
                      <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-bold text-[#123D32]">
                        <input
                          type="checkbox"
                          checked={hasWater}
                          onChange={(e) => setHasWater(e.target.checked)}
                          className="h-4 w-4 accent-[#123D32]"
                        />
                        توفر المياه
                      </label>
                      <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-bold text-[#123D32]">
                        <input
                          type="checkbox"
                          checked={hasElectricity}
                          onChange={(e) => setHasElectricity(e.target.checked)}
                          className="h-4 w-4 accent-[#123D32]"
                        />
                        توفر الكهرباء / الطاقة
                      </label>
                    </div>
                  </div>
                )}

                <div>
                  <label className="mb-1.5 block text-xs font-bold text-[#123D32]">
                    الوصف التفصيلي *
                  </label>
                  <textarea
                    required
                    rows={5}
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    placeholder="اكتب كافة التفاصيل والمميزات والعيوب إن وجدت بوضوح..."
                    className="input-field"
                  />
                </div>
              </motion.div>
            )}

            {/* STEP 3: Region, Map Location & Contact */}
            {step === 3 && (
              <motion.div
                key="step-3"
                initial={{ opacity: 0, x: -12 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: 12 }}
                transition={{ duration: 0.22, ease: MARKET_EASE }}
                className="space-y-5"
              >
                <h2 className="text-lg font-extrabold text-[#123D32]">
                  3. الموقع الجغرافي وبيانات التواصل
                </h2>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div>
                    <label className="mb-1.5 block text-xs font-bold text-[#123D32]">
                      المنطقة في سقطرى *
                    </label>
                    <select
                      required
                      value={regionId}
                      onChange={(e) => handleRegionChange(e.target.value)}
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
                      الحي / المعلم القريب (اختياري)
                    </label>
                    <input
                      type="text"
                      value={addressText}
                      onChange={(e) => setAddressText(e.target.value)}
                      placeholder="مثال: بالقرب من الشارع العام"
                      className="input-field"
                    />
                  </div>
                </div>

                <div className="space-y-2.5 rounded-2xl border border-[#DCE4DF] bg-[#F6F7F5] p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <label className="block text-xs font-extrabold text-[#123D32]">
                        موقع الإعلان على خريطة سقطرى المباشرة
                      </label>
                      <p className="text-[11px] text-[#616E6A]">
                        اضغط «تحديد موقعي الآن» أو انقر على الخريطة الفضائية لتحديد الموقع الدقيق.
                      </p>
                    </div>
                    <Button
                      type="button"
                      variant="secondary"
                      size="sm"
                      onClick={handleLocateMe}
                      icon={<LocateFixed className="h-3.5 w-3.5" />}
                    >
                      تحديد موقعي الحالي (GPS)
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
                      ✓ الإحداثيات المختارة: {latitude}, {longitude}
                    </p>
                  )}
                </div>

                <div className="grid grid-cols-1 gap-4 border-t border-[#EDF2EE] pt-4 sm:grid-cols-2">
                  <div>
                    <label className="mb-1.5 block text-xs font-bold text-[#123D32]">
                      رقم الهاتف للاتصال *
                    </label>
                    <input
                      type="tel"
                      required
                      value={contactPhone}
                      onChange={(e) => setContactPhone(e.target.value)}
                      placeholder="77XXXXXXX"
                      dir="ltr"
                      className="input-field font-latin text-right"
                    />
                  </div>
                  <div>
                    <label className="mb-1.5 block text-xs font-bold text-[#123D32]">
                      رقم واتساب (اختياري)
                    </label>
                    <input
                      type="tel"
                      value={contactWhatsapp}
                      onChange={(e) => setContactWhatsapp(e.target.value)}
                      placeholder="اتركه فارغاً لاستخدام رقم الهاتف"
                      dir="ltr"
                      className="input-field font-latin text-right"
                    />
                  </div>
                </div>
              </motion.div>
            )}

            {/* STEP 4: Multi-Image Upload & Submit */}
            {step === 4 && (
              <motion.div
                key="step-4"
                initial={{ opacity: 0, x: -12 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: 12 }}
                transition={{ duration: 0.22, ease: MARKET_EASE }}
                className="space-y-5"
              >
                <div>
                  <h2 className="text-lg font-extrabold text-[#123D32]">
                    4. رفع الصور وتحديد الصورة الرئيسية
                  </h2>
                  <p className="mt-0.5 text-xs text-[#616E6A]">
                    يمكنك رفع حتى 8 صور دفعة واحدة (بحد أقصى 5 ميجابايت لكل صورة).
                    انقر على أيقونة النجمة لتعيين الصورة الرئيسية.
                  </p>
                </div>

                {/* Upload Dropzone with Drag & Drop support */}
                <label
                  onDragOver={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    setIsDraggingFiles(true);
                  }}
                  onDragLeave={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    setIsDraggingFiles(false);
                  }}
                  onDrop={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    setIsDraggingFiles(false);
                    handleAddFiles(e.dataTransfer.files);
                  }}
                  className={cn(
                    'flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed px-6 py-10 text-center transition-colors',
                    isDraggingFiles
                      ? 'border-[#208568] bg-[#E9F5F0]'
                      : 'border-[#B7C9C0] bg-[#F6F7F5] hover:border-[#208568] hover:bg-[#E9F5F0]/50'
                  )}
                >
                  <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-white text-[#208568] shadow-sm">
                    <ImagePlus className="h-6 w-6" />
                  </div>
                  <p className="text-sm font-extrabold text-[#123D32]">
                    اضغط لاختيار الصور أو اسحبها وأفلتها هنا
                  </p>
                  <p className="mt-1 text-xs text-[#616E6A]">
                    JPG, PNG, WebP • حتى 8 صور دفعة واحدة
                  </p>
                  <input
                    type="file"
                    accept="image/*"
                    multiple
                    onChange={(e) => {
                      handleAddFiles(e.target.files);
                      e.target.value = '';
                    }}
                    className="hidden"
                  />
                </label>

                {/* Previews Grid */}
                {(existingImages.length > 0 || newFiles.length > 0) && (
                  <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                    {existingImages.map((img) => {
                      const isPrimary =
                        primaryKey.type === 'existing' &&
                        primaryKey.id === img.id;
                      return (
                        <div
                          key={img.id}
                          className={cn(
                            'group relative aspect-[4/3] overflow-hidden rounded-xl border-2',
                            isPrimary ? 'border-[#E9A83A]' : 'border-[#DCE4DF]'
                          )}
                        >
                          <img
                            src={img.image_url}
                            alt="صورة حالية"
                            className="h-full w-full object-cover"
                          />
                          <div className="absolute inset-x-0 bottom-0 flex items-center justify-between bg-black/55 p-1.5">
                            <button
                              type="button"
                              onClick={() =>
                                setPrimaryKey({ type: 'existing', id: img.id })
                              }
                              className={cn(
                                'inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[11px] font-bold',
                                isPrimary
                                  ? 'bg-[#E9A83A] text-[#123D32]'
                                  : 'bg-white/20 text-white hover:bg-white/35'
                              )}
                            >
                              <Star
                                className={cn(
                                  'h-3 w-3',
                                  isPrimary && 'fill-current'
                                )}
                              />
                              {isPrimary ? 'رئيسية' : 'تعيين'}
                            </button>
                            <button
                              type="button"
                              onClick={() => handleRemoveExistingImage(img)}
                              aria-label="حذف الصورة"
                              className="rounded-md bg-red-600/85 p-1 text-white hover:bg-red-700"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </div>
                      );
                    })}

                    {newFiles.map((item, idx) => {
                      const isPrimary =
                        primaryKey.type === 'new' && primaryKey.index === idx;
                      return (
                        <div
                          key={item.previewUrl}
                          className={cn(
                            'group relative aspect-[4/3] overflow-hidden rounded-xl border-2',
                            isPrimary ? 'border-[#E9A83A]' : 'border-[#DCE4DF]'
                          )}
                        >
                          <img
                            src={item.previewUrl}
                            alt={`معاينة ${idx + 1}`}
                            className="h-full w-full object-cover"
                          />
                          <div className="absolute inset-x-0 bottom-0 flex items-center justify-between bg-black/55 p-1.5">
                            <button
                              type="button"
                              onClick={() =>
                                setPrimaryKey({ type: 'new', index: idx })
                              }
                              className={cn(
                                'inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[11px] font-bold',
                                isPrimary
                                  ? 'bg-[#E9A83A] text-[#123D32]'
                                  : 'bg-white/20 text-white hover:bg-white/35'
                              )}
                            >
                              <Star
                                className={cn(
                                  'h-3 w-3',
                                  isPrimary && 'fill-current'
                                )}
                              />
                              {isPrimary ? 'رئيسية' : 'تعيين'}
                            </button>
                            <button
                              type="button"
                              onClick={() => handleRemoveNewFile(idx)}
                              aria-label="حذف الصورة"
                              className="rounded-md bg-red-600/85 p-1 text-white hover:bg-red-700"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}

                {/* Upload Progress Indicator */}
                {submitting && newFiles.length > 0 && (
                  <div className="space-y-1.5 rounded-xl border border-[#DCE4DF] bg-[#F6F7F5] p-3">
                    <div className="flex items-center justify-between text-xs font-bold text-[#123D32]">
                      <span>جاري رفع الصور وحفظ الإعلان...</span>
                      <span className="font-latin">{uploadProgress}%</span>
                    </div>
                    <div className="h-2 overflow-hidden rounded-full bg-[#DCE4DF]">
                      <div
                        className="h-full rounded-full bg-[#208568] transition-all duration-200"
                        style={{ width: `${uploadProgress}%` }}
                      />
                    </div>
                  </div>
                )}

                <div className="rounded-2xl border border-[#C5E3D6] bg-[#E9F5F0] p-4 text-xs leading-relaxed text-[#123D32]">
                  <strong>ملاحظة المراجعة الإدارية:</strong> عند الإرسال سيتم
                  حفظ إعلانك بحالة <strong>«قيد المراجعة»</strong>، وبمجرد
                  اعتماده من قِبل إدارة سوق سقطرى سيظهر فوراً لجميع الزوار.
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          {/* Footer Navigation Controls */}
          <div className="mt-8 flex items-center justify-between gap-3 border-t border-[#EDF2EE] pt-5">
            {step > 1 ? (
              <Button
                variant="outline"
                onClick={() => setStep((s) => s - 1)}
                icon={<ArrowRight className="h-4 w-4" />}
              >
                السابق
              </Button>
            ) : (
              <div />
            )}

            {step < 4 ? (
              <Button
                key="wizard-next-btn"
                type="button"
                variant="primary"
                onClick={(e) => {
                  e.preventDefault();
                  goNextStep();
                }}
              >
                <span>التالي</span>
                <ArrowLeft className="h-4 w-4" />
              </Button>
            ) : (
              <Button
                key="wizard-submit-btn"
                type="submit"
                variant="accent"
                size="lg"
                loading={submitting}
                icon={<Send className="h-4 w-4" />}
              >
                {isEditMode ? 'حفظ وإرسال للمراجعة' : 'إرسال الإعلان للمراجعة'}
              </Button>
            )}
          </div>
        </form>
      </div>
    </PageTransition>
  );
};
