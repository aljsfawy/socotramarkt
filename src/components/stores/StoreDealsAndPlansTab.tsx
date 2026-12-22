import React, { useEffect, useState } from 'react';
import {
  BadgeCheck,
  Building2,
  Camera,
  CheckCircle2,
  Copy,
  Crown,
  FileText,
  Flame,
  PauseCircle,
  PlayCircle,
  Plus,
  Sparkles,
  Tag,
  Trash2,
} from 'lucide-react';
import {
  createStoreDeal,
  deleteStoreDeal,
  fetchStoreDeals,
  fetchStoreSubscriptions,
  fetchSubscriptionBanks,
  fetchSubscriptionPlans,
  requestStoreSubscription,
  toggleStoreDealActive,
} from '../../services/growthService';
import {
  compressLogoImage,
  uploadStoreMediaFile,
} from '../../services/storesService';
import type {
  CurrencyType,
  StoreDeal,
  StoreProduct,
  StoreSubscription,
  SubscriptionBankAccount,
  SubscriptionPlan,
} from '../../types/database';
import { CURRENCY_OPTIONS } from '../../lib/constants';
import { formatPrice } from '../../lib/utils';
import { useToast } from '../../contexts/ToastContext';
import { Button } from '../ui/Button';
import { Modal } from '../ui/Modal';
import { SubscriptionInvoiceModal } from '../invoices/SubscriptionInvoiceModal';

function extractErrMsg(err: unknown): string {
  if (!err) return 'حدث خطأ غير متوقع، يرجى المحاولة مرة أخرى.';
  if (typeof err === 'string') return err;
  if (err instanceof Error && err.message) return err.message;
  if (typeof err === 'object' && 'message' in err) {
    const msg = String((err as { message?: unknown }).message || '');
    const details =
      'details' in err && (err as { details?: unknown }).details
        ? ` — ${String((err as { details?: unknown }).details)}`
        : '';
    if (msg) return `${msg}${details}`;
  }
  return 'تعذر إتمام الطلب، يرجى التحقق من الاتصال والمحاولة مجدداً.';
}

export const StoreDealsManager: React.FC<{
  storeId: string;
  products: StoreProduct[];
}> = ({ storeId, products }) => {
  const toast = useToast();
  const [deals, setDeals] = useState<StoreDeal[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [title, setTitle] = useState('');
  const [productId, setProductId] = useState('');
  const [originalPrice, setOriginalPrice] = useState('');
  const [dealPrice, setDealPrice] = useState('');
  const [currency, setCurrency] = useState<CurrencyType>('YER');
  const [couponCode, setCouponCode] = useState('');
  const [durationDays, setDurationDays] = useState('7');

  const loadDeals = async () => {
    setLoading(true);
    try {
      const list = await fetchStoreDeals(storeId);
      setDeals(list);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadDeals();
  }, [storeId]);

  const handleSelectProduct = (pid: string) => {
    setProductId(pid);
    const prod = products.find((p) => p.id === pid);
    if (prod) {
      setTitle(`عرض خاص على ${prod.title}`);
      setOriginalPrice(String(prod.price));
      setDealPrice(String(Math.round(prod.price * 0.85)));
      setCurrency(prod.currency);
    }
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    const orig = Number(originalPrice);
    const disc = Number(dealPrice);
    if (!title.trim() || orig <= 0 || disc <= 0 || disc >= orig) {
      toast.error('يرجى إدخال عنوان العرض وسعر العرض بحيث يكون أقل من السعر الأصلي');
      return;
    }
    setSaving(true);
    try {
      const created = await createStoreDeal({
        store_id: storeId,
        product_id: productId || null,
        title,
        original_price: orig,
        deal_price: disc,
        currency,
        coupon_code: couponCode || null,
        duration_days: Number(durationDays) || 7,
      });
      setDeals((prev) => [created, ...prev]);
      setTitle('');
      setProductId('');
      setOriginalPrice('');
      setDealPrice('');
      setCouponCode('');
      toast.success('تم نشر العرض بنجاح! سيظهر الآن في شريط «عروض اليوم» بالصفحة الرئيسية.');
    } catch (err) {
      toast.error(
        'تعذر حفظ العرض',
        err instanceof Error ? err.message : 'تأكد من تشغيل ملف التحديث 015 في Supabase'
      );
    } finally {
      setSaving(false);
    }
  };

  const handleToggle = async (deal: StoreDeal) => {
    try {
      await toggleStoreDealActive(deal.id, !deal.is_active);
      setDeals((prev) =>
        prev.map((d) => (d.id === deal.id ? { ...d, is_active: !d.is_active } : d))
      );
    } catch {
      toast.error('تعذر تحديث حالة العرض');
    }
  };

  const handleDelete = async (dealId: string) => {
    try {
      await deleteStoreDeal(dealId);
      setDeals((prev) => prev.filter((d) => d.id !== dealId));
      toast.success('تم حذف العرض');
    } catch {
      toast.error('تعذر حذف العرض');
    }
  };

  return (
    <div className="space-y-6">
      <div className="surface-card p-5">
        <div className="mb-4 flex items-center gap-2">
          <Flame className="h-5 w-5 text-[#E9A83A]" />
          <h3 className="text-base font-black text-[#123D32]">
            إضافة عرض يومي أو كوبون خصم لمتجرك
          </h3>
        </div>

        <form onSubmit={handleCreate} className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          <div>
            <label className="label-field">ربط بمنتج (اختياري)</label>
            <select
              value={productId}
              onChange={(e) => handleSelectProduct(e.target.value)}
              className="input-field"
            >
              <option value="">عرض عام للمتجر</option>
              {products.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.title} ({formatPrice(p.price, p.currency)})
                </option>
              ))}
            </select>
          </div>

          <div className="sm:col-span-2">
            <label className="label-field">عنوان العرض *</label>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="مثال: تخفيض نهاية الأسبوع على الهواتف والإكسسوارات"
              className="input-field"
            />
          </div>

          <div>
            <label className="label-field">السعر الأصلي *</label>
            <input
              type="number"
              required
              min="1"
              value={originalPrice}
              onChange={(e) => setOriginalPrice(e.target.value)}
              placeholder="50000"
              className="input-field font-latin"
            />
          </div>

          <div>
            <label className="label-field">السعر بعد الخصم *</label>
            <input
              type="number"
              required
              min="1"
              value={dealPrice}
              onChange={(e) => setDealPrice(e.target.value)}
              placeholder="39000"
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
            <label className="label-field">كود الكوبون (اختياري)</label>
            <input
              type="text"
              value={couponCode}
              onChange={(e) => setCouponCode(e.target.value.toUpperCase())}
              placeholder="مثال: SOCOTRA20"
              dir="ltr"
              className="input-field font-latin uppercase"
            />
          </div>

          <div>
            <label className="label-field">مدة العرض (بالأيام)</label>
            <select
              value={durationDays}
              onChange={(e) => setDurationDays(e.target.value)}
              className="input-field"
            >
              <option value="1">24 ساعة (عرض اليوم)</option>
              <option value="3">3 أيام</option>
              <option value="7">7 أيام</option>
              <option value="14">14 يوماً</option>
              <option value="30">30 يوماً</option>
            </select>
          </div>

          <div className="flex items-end">
            <Button
              type="submit"
              variant="accent"
              loading={saving}
              className="w-full"
              icon={<Plus className="h-4 w-4" />}
            >
              نشر العرض الآن
            </Button>
          </div>
        </form>
      </div>

      {/* Active & Past Deals */}
      <div className="surface-card p-5">
        <h4 className="mb-3 text-sm font-extrabold text-[#123D32]">
          عروض وكوبونات متجرك ({deals.length})
        </h4>
        {loading ? (
          <p className="py-6 text-center text-xs text-[#616E6A]">جاري التحميل...</p>
        ) : deals.length === 0 ? (
          <p className="py-8 text-center text-xs font-semibold text-[#616E6A]">
            لم تقم بإنشاء أي عروض أو كوبونات بعد. أنشئ عرضك الأول لجذب زوار الصفحة الرئيسية!
          </p>
        ) : (
          <div className="space-y-2.5">
            {deals.map((deal) => (
              <div
                key={deal.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#DCE4DF] bg-[#F8FAF8] p-3.5"
              >
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="rounded-full bg-red-600 px-2 py-0.5 font-latin text-[11px] font-black text-white">
                      -{deal.discount_percent}%
                    </span>
                    <p className="text-sm font-extrabold text-[#123D32]">{deal.title}</p>
                    {deal.coupon_code && (
                      <span className="inline-flex items-center gap-1 rounded-lg bg-[#E9F5F0] px-2 py-0.5 font-latin text-[11px] font-black text-[#123D32]">
                        <Tag className="h-3 w-3" />
                        {deal.coupon_code}
                      </span>
                    )}
                  </div>
                  <p className="mt-1 text-xs text-[#616E6A]">
                    <span className="font-latin font-extrabold text-[#123D32]">
                      {formatPrice(deal.deal_price, deal.currency)}
                    </span>{' '}
                    بدلاً من{' '}
                    <span className="font-latin line-through">
                      {formatPrice(deal.original_price, deal.currency)}
                    </span>{' '}
                    • ينتهي: {new Date(deal.ends_at).toLocaleDateString('ar-YE')}
                  </p>
                </div>

                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => handleToggle(deal)}
                    className="inline-flex items-center gap-1 rounded-xl border border-[#DCE4DF] bg-white px-2.5 py-1.5 text-xs font-bold text-[#123D32] hover:bg-[#E9F5F0]"
                  >
                    {deal.is_active ? (
                      <>
                        <PauseCircle className="h-3.5 w-3.5 text-amber-600" />
                        إيقاف مؤقت
                      </>
                    ) : (
                      <>
                        <PlayCircle className="h-3.5 w-3.5 text-emerald-600" />
                        تفعيل
                      </>
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDelete(deal.id)}
                    aria-label="حذف العرض"
                    className="rounded-xl p-2 text-red-600 hover:bg-red-50"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

export const StorePlansManager: React.FC<{
  storeId: string;
  userId: string;
}> = ({ storeId, userId }) => {
  const toast = useToast();
  const [plans, setPlans] = useState<SubscriptionPlan[]>([]);
  const [banks, setBanks] = useState<SubscriptionBankAccount[]>([]);
  const [subs, setSubs] = useState<StoreSubscription[]>([]);
  const [loading, setLoading] = useState(true);

  const [selectedPlan, setSelectedPlan] = useState<SubscriptionPlan | null>(null);
  const [selectedBankId, setSelectedBankId] = useState('');
  const [paymentRef, setPaymentRef] = useState('');
  const [receiptUrl, setReceiptUrl] = useState('');
  const [uploadingReceipt, setUploadingReceipt] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [showAllScopes, setShowAllScopes] = useState(false);
  const [invoiceSub, setInvoiceSub] = useState<StoreSubscription | null>(null);

  useEffect(() => {
    setLoading(true);
    Promise.all([
      fetchSubscriptionPlans('all'),
      fetchStoreSubscriptions(storeId),
      fetchSubscriptionBanks(),
    ])
      .then(([p, s, b]) => {
        const activeBanks = b.filter((x) => x.is_active);
        setPlans(p);
        setSubs(s);
        setBanks(activeBanks);
        if (activeBanks[0]) setSelectedBankId(activeBanks[0].id);
      })
      .finally(() => setLoading(false));
  }, [storeId]);

  const visiblePlans = showAllScopes
    ? plans
    : plans.filter((p) => p.plan_scope === 'store' || p.plan_scope === 'both');

  const activeSub = subs.find(
    (s) => s.status === 'active' && (!s.ends_at || new Date(s.ends_at) > new Date())
  );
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
      toast.success('تم رفع صورة سند الاشتراك / ورقة الإيداع بنجاح!');
    } catch {
      toast.error('تعذر قراءة صورة السند');
    } finally {
      setUploadingReceipt(false);
    }
  };

  const handleRequestUpgrade = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    if (!selectedPlan) return;
    if (selectedPlan.price_monthly > 0 && !paymentRef.trim() && !receiptUrl) {
      const msg = 'يرجى كتابة رقم الحوالة أو رفع صورة سند الإيداع لتسريع التفعيل.';
      setFormError(msg);
      toast.error(msg);
      return;
    }
    setSubmitting(true);
    try {
      const created = await requestStoreSubscription({
        target_type: 'store',
        store_id: storeId,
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
      setSubs((prev) => [created, ...prev]);
      setSelectedPlan(null);
      setPaymentRef('');
      setReceiptUrl('');
      setFormError(null);
      setInvoiceSub(created);
      toast.success(
        `تم إرسال طلب الاشتراك وإصدار فاتورتك #${created.invoice_number || ''} فوراً!`,
        'بمجرد مطابقة السند يصبح متجرك مميزاً في صدارة سوق سقطرى.'
      );
    } catch (err) {
      const errText = extractErrMsg(err);
      setFormError(errText);
      toast.error('تعذر إرسال طلب الترقية', errText);
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="surface-card p-8 text-center text-xs text-[#616E6A]">
        جاري تحميل باقات المتاجر وحسابات التحويل...
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Current Active Plan Banner */}
      <div className="rounded-3xl bg-gradient-to-l from-[#123D32] to-[#208568] p-5 text-white shadow-card">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-white/15 text-[#E9A83A]">
              <Crown className="h-6 w-6" />
            </div>
            <div>
              <p className="text-xs font-bold text-[#E9A83A]">باقة متجرك الحالية</p>
              <h3 className="text-lg font-black">
                {activeSub?.plan?.name_ar || 'الباقة المجانية'}
              </h3>
              {activeSub?.ends_at && (
                <p className="text-xs text-white/80">
                  صالحة حتى: {new Date(activeSub.ends_at).toLocaleDateString('ar-YE')}
                </p>
              )}
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {activeSub?.plan?.grants_featured_store && (
              <span className="inline-flex items-center gap-1 rounded-full bg-[#E9A83A] px-3 py-1 text-xs font-black text-[#123D32]">
                <Sparkles className="h-3.5 w-3.5" />
                متجر مميز في الصدارة
              </span>
            )}
            {activeSub?.plan?.grants_verified_badge && (
              <span className="inline-flex items-center gap-1 rounded-full bg-white/15 px-3 py-1 text-xs font-black text-[#E9A83A]">
                <BadgeCheck className="h-4 w-4" />
                موثق رسمياً
              </span>
            )}
          </div>
        </div>
      </div>

      {/* Scope Filter Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs font-extrabold text-[#123D32]">
          الباقات المتاحة ({visiblePlans.length})
        </p>
        <div className="inline-flex rounded-xl border border-[#DCE4DF] bg-white p-1 text-xs">
          <button
            type="button"
            onClick={() => setShowAllScopes(false)}
            className={`rounded-lg px-3 py-1 font-extrabold transition ${
              !showAllScopes
                ? 'bg-[#123D32] text-white'
                : 'text-[#616E6A] hover:text-[#123D32]'
            }`}
          >
            باقات المتاجر
          </button>
          <button
            type="button"
            onClick={() => setShowAllScopes(true)}
            className={`rounded-lg px-3 py-1 font-extrabold transition ${
              showAllScopes
                ? 'bg-[#123D32] text-white'
                : 'text-[#616E6A] hover:text-[#123D32]'
            }`}
          >
            عرض كل الباقات ({plans.length})
          </button>
        </div>
      </div>

      {/* Plans Comparison Grid */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        {visiblePlans.map((plan) => {
          const isCurrent = activeSub?.plan_id === plan.id || (!activeSub && plan.slug === 'free');
          const isGold = plan.slug === 'gold' || plan.grants_verified_badge;

          return (
            <div
              key={plan.id}
              className={`flex flex-col justify-between rounded-3xl border p-5 shadow-soft transition ${
                isGold
                  ? 'border-[#E9A83A] bg-gradient-to-b from-[#FDF5E6]/70 to-white'
                  : 'border-[#DCE4DF] bg-white'
              }`}
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-[11px] font-black ${
                      isGold
                        ? 'bg-[#E9A83A] text-[#123D32]'
                        : 'bg-[#E9F5F0] text-[#123D32]'
                    }`}
                  >
                    {plan.badge_label}
                  </span>
                  {isCurrent && (
                    <span className="text-[11px] font-extrabold text-emerald-700">
                      ✓ باقتك الحالية
                    </span>
                  )}
                </div>

                <h4 className="mt-3 text-lg font-black text-[#123D32]">{plan.name_ar}</h4>
                <div className="mt-2 flex items-baseline gap-1">
                  <span className="font-latin text-2xl font-black text-[#123D32]">
                    {plan.price_monthly === 0
                      ? 'مجاناً'
                      : formatPrice(plan.price_monthly, plan.currency)}
                  </span>
                  {plan.price_monthly > 0 && (
                    <span className="text-xs font-semibold text-[#616E6A]">
                      / {plan.duration_days} يوماً
                    </span>
                  )}
                </div>

                {plan.grants_featured_store && (
                  <p className="mt-2 inline-flex items-center gap-1 rounded-lg bg-[#FDF5E6] px-2.5 py-1 text-[11px] font-extrabold text-[#9A6708]">
                    <Crown className="h-3.5 w-3.5 text-[#E9A83A]" />
                    يميز متجرك في مقدمة دليل المتاجر
                  </p>
                )}

                <ul className="mt-4 space-y-2 text-xs font-semibold text-[#252B29]">
                  {plan.features.map((feat, idx) => (
                    <li key={idx} className="flex items-start gap-2">
                      <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#208568]" />
                      <span>{feat}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="mt-5">
                {plan.price_monthly === 0 ? (
                  <Button variant="outline" size="sm" className="w-full" disabled>
                    مفعّلة افتراضياً
                  </Button>
                ) : (
                  <Button
                    variant={isGold ? 'accent' : 'primary'}
                    size="sm"
                    className="w-full"
                    onClick={() => {
                      setFormError(null);
                      setSelectedPlan(plan);
                    }}
                  >
                    {isCurrent ? 'تجديد الاشتراك' : `اشترك في ${plan.badge_label}`}
                  </Button>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* Upgrade Payment Modal (Opens Right In Front of the User!) */}
      <Modal
        isOpen={Boolean(selectedPlan)}
        onClose={() => {
          setSelectedPlan(null);
          setFormError(null);
        }}
        title={
          selectedPlan
            ? `إتمام اشتراك: ${selectedPlan.name_ar}`
            : 'إتمام الاشتراك'
        }
        subtitle={
          selectedPlan
            ? `${formatPrice(selectedPlan.price_monthly, selectedPlan.currency)} / ${selectedPlan.duration_days} يوماً`
            : undefined
        }
        size="lg"
      >
        {selectedPlan && (
          <form onSubmit={handleRequestUpgrade} className="space-y-4">
            <p className="text-xs text-[#616E6A]">
              حوّل المبلغ لأحد الحسابات أدناه ثم أدخل رقم الحوالة وارفع صورة السند لإصدار فاتورة الاشتراك الرسمية فوراً.
            </p>

            {formError && (
              <div className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-bold text-red-700">
                ⚠️ {formError}
              </div>
            )}

            {/* Bank Account Selector & Live Details */}
            <div className="rounded-2xl border border-[#DCE4DF] bg-[#F8FAF8] p-3.5 space-y-2.5">
              <label className="flex items-center gap-1.5 text-xs font-black text-[#123D32]">
                <Building2 className="h-4 w-4 text-[#208568]" />
                اختر البنك أو الصرافة للتحويل:
              </label>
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
                    رقم الحساب:{' '}
                    <strong className="font-latin text-[#123D32]">
                      {selectedBank.account_number}
                    </strong>
                  </p>
                  {selectedBank.notes && (
                    <p className="text-[11px] text-[#208568]">{selectedBank.notes}</p>
                  )}
                </div>
              )}
            </div>

            {/* Transfer Reference & Receipt Image Upload */}
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="label-field">رقم الحوالة / المرجع / الإيداع *</label>
                <input
                  type="text"
                  required
                  value={paymentRef}
                  onChange={(e) => setPaymentRef(e.target.value)}
                  placeholder="مثال: رقم حوالة الكريمي أو العمقي"
                  className="input-field font-latin"
                />
              </div>

              <div>
                <label className="label-field">رفع صورة سند الاشتراك / ورقة الإيداع</label>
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
                      اختر صورة سند التحويل أو الإيداع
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
                  <p className="font-extrabold text-emerald-700">✓ تم إرفاق صورة السند</p>
                  <p className="text-[11px] text-[#616E6A]">
                    ستُرفق الصورة مباشرة بفاتورة اشتراكك الشهرية الرسمية.
                  </p>
                </div>
              </div>
            )}

            <div className="flex justify-end gap-2 border-t border-[#EDF2EE] pt-3">
              <Button
                type="button"
                variant="outline"
                onClick={() => setSelectedPlan(null)}
              >
                إلغاء
              </Button>
              <Button
                type="submit"
                variant="accent"
                loading={submitting}
                icon={<FileText className="h-4 w-4" />}
              >
                إرسال السند وإصدار فاتورة الاشتراك فوراً
              </Button>
            </div>
          </form>
        )}
      </Modal>

      {/* Subscriptions & Monthly Invoices History */}
      {subs.length > 0 && (
        <div className="surface-card p-5">
          <h4 className="mb-3 text-sm font-extrabold text-[#123D32]">
            سجل الاشتراكات والفواتير الشهرية ({subs.length})
          </h4>
          <div className="space-y-2.5">
            {subs.map((s) => (
              <div
                key={s.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#DCE4DF] bg-[#F8FAF8] px-3.5 py-2.5 text-xs"
              >
                <div className="space-y-0.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-latin font-black text-[#123D32]">
                      #{s.invoice_number || s.id.slice(0, 6)}
                    </span>
                    <span className="font-extrabold text-[#123D32]">
                      {s.plan?.name_ar || 'باقة اشتراك'}
                    </span>
                    <span className="font-latin font-bold text-[#208568]">
                      {formatPrice(s.amount_paid, s.currency)}
                    </span>
                  </div>
                  <p className="text-[11px] text-[#616E6A]">
                    {s.bank_account_label ? `${s.bank_account_label} • ` : ''}
                    {s.payment_reference ? `رقم الحوالة: ${s.payment_reference}` : ''}
                    {s.payment_receipt_url ? ' • ✓ مرفق سند' : ''}
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-[11px] font-extrabold ${
                      s.status === 'active'
                        ? 'bg-emerald-100 text-emerald-800'
                        : s.status === 'pending'
                        ? 'bg-amber-100 text-amber-800'
                        : s.status === 'rejected'
                        ? 'bg-red-100 text-red-700'
                        : 'bg-gray-100 text-gray-600'
                    }`}
                  >
                    {s.status === 'active'
                      ? 'نشطة ومعتمدة'
                      : s.status === 'pending'
                      ? 'قيد مراجعة السند'
                      : s.status === 'rejected'
                      ? 'مرفوضة'
                      : 'منتهية'}
                  </span>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setInvoiceSub(s)}
                    icon={<FileText className="h-3.5 w-3.5" />}
                  >
                    الفاتورة PDF
                  </Button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Official Monthly Subscription Invoice Modal */}
      <SubscriptionInvoiceModal
        subscription={invoiceSub}
        onClose={() => setInvoiceSub(null)}
      />
    </div>
  );
};
