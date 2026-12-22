import React, { useEffect, useState } from 'react';
import {
  Building2,
  Camera,
  CheckCircle2,
  Copy,
  Sparkles,
  Upload,
} from 'lucide-react';
import {
  fetchSubscriptionBanks,
  fetchSubscriptionPlans,
  requestStoreSubscription,
} from '../../services/growthService';
import {
  compressLogoImage,
  uploadStoreMediaFile,
} from '../../services/storesService';
import type {
  Listing,
  StoreSubscription,
  SubscriptionBankAccount,
  SubscriptionPlan,
} from '../../types/database';
import { formatPrice } from '../../lib/utils';
import { useToast } from '../../contexts/ToastContext';
import { Modal } from '../ui/Modal';
import { Button } from '../ui/Button';

interface ListingSubscriptionModalProps {
  listing: Listing | null;
  userId: string;
  onClose: () => void;
  onCreated: (sub: StoreSubscription) => void;
}

export const ListingSubscriptionModal: React.FC<ListingSubscriptionModalProps> = ({
  listing,
  userId,
  onClose,
  onCreated,
}) => {
  const toast = useToast();
  const [plans, setPlans] = useState<SubscriptionPlan[]>([]);
  const [banks, setBanks] = useState<SubscriptionBankAccount[]>([]);
  const [loading, setLoading] = useState(true);

  const [selectedPlanId, setSelectedPlanId] = useState('');
  const [selectedBankId, setSelectedBankId] = useState('');
  const [paymentRef, setPaymentRef] = useState('');
  const [receiptUrl, setReceiptUrl] = useState('');
  const [uploadingReceipt, setUploadingReceipt] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  useEffect(() => {
    if (!listing) return;
    setLoading(true);
    Promise.all([fetchSubscriptionPlans('listing'), fetchSubscriptionBanks()])
      .then(([p, b]) => {
        const activeBanks = b.filter((x) => x.is_active);
        setPlans(p);
        setBanks(activeBanks);
        if (p[0]) setSelectedPlanId(p[0].id);
        if (activeBanks[0]) setSelectedBankId(activeBanks[0].id);
      })
      .finally(() => setLoading(false));
  }, [listing]);

  if (!listing) return null;

  const selectedPlan = plans.find((p) => p.id === selectedPlanId) || plans[0] || null;
  const selectedBank = banks.find((b) => b.id === selectedBankId) || banks[0] || null;

  const handleUploadReceipt = async (file: File | undefined) => {
    if (!file) return;
    if (!file.type.startsWith('image/') && !/\.(png|jpe?g|webp)$/i.test(file.name)) {
      toast.error('يرجى اختيار صورة واضحة لسند التحويل أو ورقة الإيداع');
      return;
    }
    setUploadingReceipt(true);
    try {
      const { file: optimized, dataUrl } = await compressLogoImage(file, 900);
      try {
        const { publicUrl } = await uploadStoreMediaFile(
          userId,
          'subscription-receipts',
          optimized
        );
        setReceiptUrl(publicUrl);
      } catch {
        setReceiptUrl(dataUrl);
      }
      toast.success('تم رفع صورة سند التحويل / ورقة الإيداع بنجاح!');
    } catch {
      toast.error('تعذر قراءة صورة السند');
    } finally {
      setUploadingReceipt(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    if (!selectedPlan) {
      const msg = 'لا توجد باقات تمييز إعلانات مفعّلة حالياً';
      setFormError(msg);
      toast.error(msg);
      return;
    }
    if (selectedPlan.price_monthly > 0 && !paymentRef.trim() && !receiptUrl) {
      const msg = 'يرجى إدخال رقم الحوالة أو رفع صورة سند الإيداع لتأكيد الاشتراك';
      setFormError(msg);
      toast.error(msg);
      return;
    }

    setSubmitting(true);
    try {
      const created = await requestStoreSubscription({
        target_type: 'listing',
        listing_id: listing.id,
        plan_id: selectedPlan.id,
        requested_by: userId,
        payment_method: selectedBank?.payment_method || 'kuraimi',
        bank_account_label: selectedBank
          ? `${selectedBank.bank_name} (${selectedBank.account_number})`
          : null,
        payment_reference: paymentRef || null,
        payment_receipt_url: receiptUrl || null,
        amount_paid: selectedPlan.price_monthly,
        currency: selectedPlan.currency,
      });

      toast.success(
        `تم إرسال طلب التمييز وإصدار الفاتورة #${created.invoice_number || ''} فوراً!`,
        'يمكنك الآن طباعة أو تنزيل فاتورة الاشتراك الرسمية PDF.'
      );
      setPaymentRef('');
      setReceiptUrl('');
      setFormError(null);
      onCreated(created);
    } catch (err) {
      const msg =
        err instanceof Error
          ? err.message
          : typeof err === 'object' && err && 'message' in err
          ? String((err as { message?: unknown }).message)
          : 'تعذر إتمام الاشتراك، يرجى التحقق من تشغيل التحديث 019 في Supabase';
      setFormError(msg);
      toast.error('تعذر إتمام الاشتراك', msg);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      isOpen={Boolean(listing)}
      onClose={onClose}
      title="اشتراك تمييز الإعلان في صدارة سوق سقطرى"
      subtitle={listing.title}
      size="lg"
    >
      {loading ? (
        <p className="py-8 text-center text-xs text-[#616E6A]">
          جاري تحميل باقات تمييز الإعلانات وحسابات التحويل...
        </p>
      ) : plans.length === 0 ? (
        <p className="py-8 text-center text-xs font-bold text-[#616E6A]">
          يرجى تشغيل ملف التحديث 016 في Supabase لإظهار باقات تمييز الإعلانات.
        </p>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-4">
          {formError && (
            <div className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-bold text-red-700">
              ⚠️ {formError}
            </div>
          )}
          {/* Step 1: Choose Listing Promotion Plan */}
          <div>
            <p className="mb-2 text-xs font-black text-[#123D32]">
              1. اختر باقة تمييز الإعلان:
            </p>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              {plans.map((plan) => {
                const active = selectedPlan?.id === plan.id;
                return (
                  <button
                    key={plan.id}
                    type="button"
                    onClick={() => setSelectedPlanId(plan.id)}
                    className={`rounded-2xl border p-3.5 text-right transition ${
                      active
                        ? 'border-[#E9A83A] bg-[#FDF5E6]/80 ring-2 ring-[#E9A83A]/30'
                        : 'border-[#DCE4DF] bg-white hover:border-[#208568]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1 rounded-full bg-[#123D32] px-2.5 py-0.5 text-[10px] font-extrabold text-[#E9A83A]">
                        <Sparkles className="h-3 w-3" />
                        {plan.badge_label}
                      </span>
                      <span className="font-latin text-sm font-black text-[#123D32]">
                        {formatPrice(plan.price_monthly, plan.currency)}
                      </span>
                    </div>
                    <p className="mt-2 text-sm font-black text-[#123D32]">{plan.name_ar}</p>
                    <p className="mt-0.5 text-[11px] text-[#616E6A]">
                      المدة: {plan.duration_days} يوماً • فاتورة PDF فورية
                    </p>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Step 2: Select Bank / Exchange & Copy Account Details */}
          <div className="rounded-2xl border border-[#DCE4DF] bg-[#F8FAF8] p-3.5 space-y-2.5">
            <p className="inline-flex items-center gap-1.5 text-xs font-black text-[#123D32]">
              <Building2 className="h-4 w-4 text-[#208568]" />
              2. اختر البنك أو الصرافة للتحويل:
            </p>
            <select
              value={selectedBank?.id || ''}
              onChange={(e) => setSelectedBankId(e.target.value)}
              className="input-field bg-white text-xs font-bold"
            >
              {banks.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.bank_name} ({b.currency})
                </option>
              ))}
            </select>

            {selectedBank && (
              <div className="rounded-xl border border-[#DCE4DF] bg-white p-3 text-xs space-y-1">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-extrabold text-[#123D32]">
                    {selectedBank.bank_name}
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      navigator.clipboard?.writeText(selectedBank.account_number);
                      toast.success('تم نسخ رقم الحساب');
                    }}
                    className="inline-flex items-center gap-1 rounded-lg bg-[#E9F5F0] px-2 py-0.5 text-[10px] font-extrabold text-[#123D32]"
                  >
                    <Copy className="h-3 w-3" />
                    نسخ الرقم
                  </button>
                </div>
                <p className="text-[#616E6A]">
                  اسم الحساب: <strong className="text-[#123D32]">{selectedBank.account_name}</strong>
                </p>
                <p className="text-[#616E6A]">
                  رقم الحساب / التحويل:{' '}
                  <strong className="font-latin text-[#123D32]">{selectedBank.account_number}</strong>
                </p>
                {selectedBank.notes && (
                  <p className="text-[11px] text-[#208568]">{selectedBank.notes}</p>
                )}
              </div>
            )}
          </div>

          {/* Step 3: Transfer Number & Receipt Upload */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="label-field">3. رقم الحوالة / الإيداع *</label>
              <input
                type="text"
                required
                value={paymentRef}
                onChange={(e) => setPaymentRef(e.target.value)}
                placeholder="مثال: 73849201 أو رقم السند"
                className="input-field font-latin"
              />
            </div>

            <div>
              <label className="label-field">رفع صورة سند الاشتراك / ورقة الإيداع *</label>
              <label className="flex h-[42px] cursor-pointer items-center justify-center gap-2 rounded-xl border-2 border-dashed border-[#208568]/50 bg-[#E9F5F0]/50 px-3 text-xs font-extrabold text-[#123D32] transition hover:bg-[#E9F5F0]">
                {uploadingReceipt ? (
                  <span>جاري رفع السند...</span>
                ) : receiptUrl ? (
                  <>
                    <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                    تم إرفاق السند (اضغط للتغيير)
                  </>
                ) : (
                  <>
                    <Camera className="h-4 w-4 text-[#208568]" />
                    اختر صورة السند / ورقة الإيداع
                  </>
                )}
                <input
                  type="file"
                  accept="image/*"
                  disabled={uploadingReceipt}
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    e.target.value = '';
                    handleUploadReceipt(f);
                  }}
                />
              </label>
            </div>
          </div>

          {receiptUrl && (
            <div className="flex items-center gap-3 rounded-xl border border-[#DCE4DF] bg-[#F8FAF8] p-2.5">
              <img
                src={receiptUrl}
                alt="معاينة سند الاشتراك"
                className="h-16 w-16 rounded-lg border border-[#DCE4DF] object-cover"
              />
              <div className="text-xs">
                <p className="font-extrabold text-emerald-700">✓ السند جاهز للإرسال</p>
                <p className="text-[11px] text-[#616E6A]">
                  سيتم إرفاق السند في الفاتورة وإرساله مباشرة لمدير المنصة.
                </p>
              </div>
            </div>
          )}

          <div className="flex justify-end gap-2 border-t border-[#EDF2EE] pt-3">
            <Button type="button" variant="outline" onClick={onClose}>
              إلغاء
            </Button>
            <Button
              type="submit"
              variant="accent"
              loading={submitting}
              icon={<Upload className="h-4 w-4" />}
            >
              تأكيد الاشتراك وإصدار الفاتورة فوراً
            </Button>
          </div>
        </form>
      )}
    </Modal>
  );
};
