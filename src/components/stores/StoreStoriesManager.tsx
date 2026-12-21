import React, { useEffect, useState } from 'react';
import {
  Camera,
  CheckCircle2,
  Clock,
  Eye,
  Plus,
  Sparkles,
  Trash2,
  XCircle,
} from 'lucide-react';
import {
  createStoreStory,
  deleteStoreStory,
  fetchStoreStoriesForOwner,
} from '../../services/growthService';
import {
  compressLogoImage,
  uploadStoreMediaFile,
} from '../../services/storesService';
import type { CurrencyType, StoreStory } from '../../types/database';
import { CURRENCY_OPTIONS } from '../../lib/constants';
import { formatPrice, formatRelativeTime } from '../../lib/utils';
import { useToast } from '../../contexts/ToastContext';
import { Button } from '../ui/Button';

export const StoreStoriesManager: React.FC<{
  storeId: string;
  storeName: string;
  userId: string;
}> = ({ storeId, storeName, userId }) => {
  const toast = useToast();
  const [stories, setStories] = useState<StoreStory[]>([]);
  const [loading, setLoading] = useState(true);

  const [title, setTitle] = useState('');
  const [caption, setCaption] = useState('');
  const [mediaUrl, setMediaUrl] = useState('');
  const [price, setPrice] = useState('');
  const [currency, setCurrency] = useState<CurrencyType>('YER');
  const [durationHours, setDurationHours] = useState('24');
  const [ctaLabel, setCtaLabel] = useState('زيارة المتجر');
  const [uploading, setUploading] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const loadStories = async () => {
    setLoading(true);
    try {
      const list = await fetchStoreStoriesForOwner(storeId);
      setStories(list);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadStories();
  }, [storeId]);

  const handleUploadImage = async (file: File | undefined) => {
    if (!file) return;
    if (!file.type.startsWith('image/') && !/\.(png|jpe?g|webp)$/i.test(file.name)) {
      toast.error('يرجى اختيار صورة صالحة للستوري (JPG / PNG / WebP)');
      return;
    }
    setUploading(true);
    try {
      const { file: optimized, dataUrl } = await compressLogoImage(file, 1080);
      try {
        const { publicUrl } = await uploadStoreMediaFile(
          userId,
          'store-stories',
          optimized
        );
        setMediaUrl(publicUrl);
      } catch {
        setMediaUrl(dataUrl);
      }
      toast.success('تم تجهيز صورة الستوري بنجاح!');
    } catch {
      toast.error('تعذر قراءة الصورة');
    } finally {
      setUploading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !mediaUrl) {
      toast.error('يرجى رفع صورة الستوري وكتابة العنوان');
      return;
    }
    setSubmitting(true);
    try {
      const created = await createStoreStory({
        store_id: storeId,
        created_by: userId,
        title,
        caption,
        media_url: mediaUrl,
        price: price ? Number(price) : null,
        currency,
        cta_label: ctaLabel,
        duration_hours: Number(durationHours) || 24,
      });
      setStories((prev) => [created, ...prev]);
      setTitle('');
      setCaption('');
      setMediaUrl('');
      setPrice('');
      toast.success(
        'تم إرسال ستوري متجرك لمدير المنصة للمراجعة!',
        'سيظهر في أعلى الصفحة الرئيسية لجميع الزوار فور اعتماده.'
      );
    } catch (err) {
      toast.error(
        'تعذر نشر الستوري',
        err instanceof Error
          ? err.message
          : 'تأكد من تشغيل ملف التحديث 017 في Supabase'
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (id: string) => {
    try {
      await deleteStoreStory(id);
      setStories((prev) => prev.filter((s) => s.id !== id));
      toast.success('تم حذف الستوري');
    } catch {
      toast.error('تعذر حذف الستوري');
    }
  };

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        {/* Story Creator Form */}
        <form
          onSubmit={handleSubmit}
          className="surface-card space-y-4 p-5 xl:col-span-8"
        >
          <div className="flex items-center gap-2">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-[#E9A83A] to-[#D48E1D] text-[#123D32]">
              <Sparkles className="h-5 w-5" />
            </div>
            <div>
              <h3 className="text-base font-black text-[#123D32]">
                إضافة ستوري جديد لمتجرك ({storeName})
              </h3>
              <p className="text-xs text-[#616E6A]">
                يظهر الستوري في شريط الحالات أعلى الصفحة الرئيسية بعد موافقة مدير المنصة مباشرة.
              </p>
            </div>
          </div>

          {/* Image Upload */}
          <div>
            <label className="label-field">صورة الستوري (عمودية أو مربعة) *</label>
            <label className="flex cursor-pointer flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-[#208568]/50 bg-[#E9F5F0]/50 p-5 text-center transition hover:bg-[#E9F5F0]">
              <Camera className="h-7 w-7 text-[#208568]" />
              <span className="text-xs font-extrabold text-[#123D32]">
                {uploading
                  ? 'جاري رفع وتجهيز صورة الستوري...'
                  : mediaUrl
                  ? '✓ تم رفع صورة الستوري (اضغط لتغييرها)'
                  : 'اضغط لرفع صورة عرض، منتج جديد، أو إعلان خاص لمتجرك'}
              </span>
              <input
                type="file"
                accept="image/*"
                disabled={uploading}
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  e.target.value = '';
                  handleUploadImage(f);
                }}
              />
            </label>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <label className="label-field">عنوان الستوري *</label>
              <input
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="مثال: وصلت تشكيلة هواتف وألواح شمسية جديدة بخصم خاص!"
                className="input-field"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="label-field">وصف قصير يظهر على الحالة</label>
              <textarea
                rows={2}
                value={caption}
                onChange={(e) => setCaption(e.target.value)}
                placeholder="تفاصيل سريعة عن العرض أو التوصيل داخل حديبو ومناطق سقطرى..."
                className="input-field"
              />
            </div>

            <div>
              <label className="label-field">السعر (اختياري)</label>
              <input
                type="number"
                min="0"
                step="any"
                value={price}
                onChange={(e) => setPrice(e.target.value)}
                placeholder="اتركه فارغاً إن لم يوجد سعر محدد"
                className="input-field font-latin"
              />
            </div>

            <div>
              <label className="label-field">العملة</label>
              <select
                value={currency}
                onChange={(e) => setCurrency(e.target.value as CurrencyType)}
                className="input-field"
              >
                {CURRENCY_OPTIONS.map((c) => (
                  <option key={c.code} value={c.code}>
                    {c.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="label-field">مدة ظهور الستوري</label>
              <select
                value={durationHours}
                onChange={(e) => setDurationHours(e.target.value)}
                className="input-field"
              >
                <option value="24">24 ساعة (يوم كامل)</option>
                <option value="48">48 ساعة (يومان)</option>
                <option value="72">72 ساعة (3 أيام)</option>
                <option value="168">أسبوع كامل (7 أيام)</option>
              </select>
            </div>

            <div>
              <label className="label-field">نص زر الإجراء</label>
              <input
                type="text"
                value={ctaLabel}
                onChange={(e) => setCtaLabel(e.target.value)}
                placeholder="زيارة المتجر / اطلب الآن"
                className="input-field"
              />
            </div>
          </div>

          <Button
            type="submit"
            variant="accent"
            loading={submitting}
            disabled={!mediaUrl}
            icon={<Plus className="h-4 w-4" />}
          >
            إرسال الستوري لمدير المنصة للموافقة
          </Button>
        </form>

        {/* Live Mobile Story Preview */}
        <div className="surface-card flex flex-col items-center justify-center p-5 xl:col-span-4">
          <p className="mb-3 text-xs font-extrabold text-[#123D32]">
            معاينة مباشرة لشكل الستوري على الجوال
          </p>
          <div className="relative h-[380px] w-[220px] overflow-hidden rounded-[28px] border-4 border-[#123D32] bg-gradient-to-b from-[#123D32] to-[#0B231D] text-white shadow-elevated">
            {mediaUrl ? (
              <img
                src={mediaUrl}
                alt="معاينة الستوري"
                className="h-full w-full object-cover"
              />
            ) : (
              <div className="flex h-full flex-col items-center justify-center p-4 text-center text-white/60">
                <Sparkles className="mb-2 h-8 w-8 text-[#E9A83A]/60" />
                <span className="text-[11px]">ارفع صورة لمشاهدة المعاينة الحية</span>
              </div>
            )}
            <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/85 via-black/15 to-black/45" />

            <div className="absolute inset-x-3 top-3 flex gap-1">
              <div className="h-1 flex-1 rounded-full bg-[#E9A83A]" />
            </div>
            <div className="absolute top-6 right-3 left-3 flex items-center gap-2">
              <div className="flex h-7 w-7 items-center justify-center rounded-full border border-[#E9A83A] bg-[#123D32] text-[10px] font-black">
                {storeName[0]}
              </div>
              <span className="truncate text-[11px] font-black">{storeName}</span>
            </div>

            <div className="absolute inset-x-3 bottom-3 space-y-1.5">
              {price && Number(price) > 0 && (
                <span className="inline-block rounded-lg bg-[#E9A83A] px-2 py-0.5 font-latin text-xs font-black text-[#123D32]">
                  {formatPrice(Number(price), currency)}
                </span>
              )}
              <p className="line-clamp-2 text-xs font-black">
                {title || 'عنوان الستوري الخاص بمتجرك'}
              </p>
              <div className="rounded-xl bg-white py-1.5 text-center text-[10px] font-black text-[#123D32]">
                {ctaLabel || 'زيارة المتجر'}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Store's Published & Pending Stories List */}
      <div className="surface-card p-5">
        <h4 className="mb-3 text-sm font-extrabold text-[#123D32]">
          ستوريات متجرك ({stories.length})
        </h4>
        {loading ? (
          <p className="py-6 text-center text-xs text-[#616E6A]">جاري التحميل...</p>
        ) : stories.length === 0 ? (
          <p className="py-8 text-center text-xs font-semibold text-[#616E6A]">
            لم تقم برفع أي ستوري لمتجرك بعد. أضف أول ستوري لجذب الزوار فوراً!
          </p>
        ) : (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {stories.map((st) => (
              <div
                key={st.id}
                className="flex gap-3 rounded-2xl border border-[#DCE4DF] bg-[#F8FAF8] p-3"
              >
                <img
                  src={st.media_url}
                  alt={st.title}
                  className="h-24 w-16 shrink-0 rounded-xl border border-[#DCE4DF] object-cover"
                />
                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex items-start justify-between gap-1">
                    <p className="line-clamp-1 text-xs font-black text-[#123D32]">
                      {st.title}
                    </p>
                    <button
                      type="button"
                      onClick={() => handleDelete(st.id)}
                      aria-label="حذف الستوري"
                      className="rounded-lg p-1 text-red-600 hover:bg-red-50"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>

                  <span
                    className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-extrabold ${
                      st.status === 'approved'
                        ? 'bg-emerald-100 text-emerald-800'
                        : st.status === 'pending'
                        ? 'bg-amber-100 text-amber-800'
                        : 'bg-red-100 text-red-700'
                    }`}
                  >
                    {st.status === 'approved' ? (
                      <>
                        <CheckCircle2 className="h-3 w-3" />
                        منشور ومباشر
                      </>
                    ) : st.status === 'pending' ? (
                      <>
                        <Clock className="h-3 w-3" />
                        بانتظار موافقة المدير
                      </>
                    ) : (
                      <>
                        <XCircle className="h-3 w-3" />
                        مرفوض
                      </>
                    )}
                  </span>

                  <div className="flex items-center gap-3 text-[10px] font-bold text-[#616E6A]">
                    <span className="inline-flex items-center gap-1">
                      <Eye className="h-3 w-3 text-[#208568]" />
                      {st.views_count} مشاهدة
                    </span>
                    <span>{formatRelativeTime(st.created_at)}</span>
                  </div>

                  {st.status === 'rejected' && st.rejection_reason && (
                    <p className="text-[10px] font-semibold text-red-600">
                      السبب: {st.rejection_reason}
                    </p>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
