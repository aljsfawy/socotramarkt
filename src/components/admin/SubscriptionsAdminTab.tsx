import React, { useEffect, useState } from 'react';
import {
  BadgeCheck,
  Building2,
  CheckCircle2,
  Crown,
  ExternalLink,
  FileText,
  Plus,
  Save,
  Sparkles,
  Trash2,
  XCircle,
} from 'lucide-react';
import {
  createSubscriptionPlanAdmin,
  fetchAllSubscriptionsAdmin,
  fetchSubscriptionBanks,
  fetchSubscriptionPlans,
  reviewStoreSubscriptionAdmin,
  saveSubscriptionBanksAdmin,
  updateSubscriptionPlanAdmin,
} from '../../services/growthService';
import type {
  CurrencyType,
  PaymentMethod,
  PlanScope,
  StoreSubscription,
  SubscriptionBankAccount,
  SubscriptionPlan,
} from '../../types/database';
import { CURRENCY_OPTIONS, PAYMENT_METHOD_LABELS } from '../../lib/constants';
import { formatPrice } from '../../lib/utils';
import { useAuth } from '../../contexts/AuthContext';
import { useToast } from '../../contexts/ToastContext';
import { Button } from '../ui/Button';
import { SubscriptionInvoiceModal } from '../invoices/SubscriptionInvoiceModal';

interface PlanDraft {
  name_ar: string;
  price_monthly: string;
  currency: CurrencyType;
  duration_days: string;
  max_products: string;
  featured_slots: string;
  plan_scope: PlanScope;
  grants_featured_store: boolean;
  grants_verified_badge: boolean;
  is_active: boolean;
}

export const SubscriptionsAdminTab: React.FC = () => {
  const { user } = useAuth();
  const toast = useToast();

  const [subs, setSubs] = useState<StoreSubscription[]>([]);
  const [plans, setPlans] = useState<SubscriptionPlan[]>([]);
  const [banks, setBanks] = useState<SubscriptionBankAccount[]>([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [savingBanks, setSavingBanks] = useState(false);

  const [planDrafts, setPlanDrafts] = useState<Record<string, PlanDraft>>({});
  const [invoiceTarget, setInvoiceTarget] = useState<StoreSubscription | null>(null);

  // Add New Plan Form
  const [showNewPlan, setShowNewPlan] = useState(false);
  const [newPlanName, setNewPlanName] = useState('');
  const [newPlanBadge, setNewPlanBadge] = useState('');
  const [newPlanScope, setNewPlanScope] = useState<PlanScope>('store');
  const [newPlanPrice, setNewPlanPrice] = useState('25000');
  const [newPlanCurrency, setNewPlanCurrency] = useState<CurrencyType>('YER');
  const [newPlanDays, setNewPlanDays] = useState('30');
  const [newPlanFeaturedStore, setNewPlanFeaturedStore] = useState(true);
  const [newPlanVerified, setNewPlanVerified] = useState(false);

  const loadAll = async () => {
    setLoading(true);
    try {
      const [s, p, b] = await Promise.all([
        fetchAllSubscriptionsAdmin(),
        fetchSubscriptionPlans('all', true),
        fetchSubscriptionBanks(),
      ]);
      setSubs(s);
      setPlans(p);
      setBanks(b);
      const drafts: Record<string, PlanDraft> = {};
      p.forEach((plan) => {
        drafts[plan.id] = {
          name_ar: plan.name_ar,
          price_monthly: String(plan.price_monthly),
          currency: plan.currency,
          duration_days: String(plan.duration_days),
          max_products: String(plan.max_products),
          featured_slots: String(plan.featured_slots),
          plan_scope: plan.plan_scope || 'store',
          grants_featured_store: Boolean(plan.grants_featured_store),
          grants_verified_badge: Boolean(plan.grants_verified_badge),
          is_active: plan.is_active,
        };
      });
      setPlanDrafts(drafts);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAll();
  }, []);

  const handleReview = async (
    sub: StoreSubscription,
    action: 'approve' | 'reject'
  ) => {
    setBusyId(sub.id);
    try {
      await reviewStoreSubscriptionAdmin(
        sub.id,
        action,
        action === 'approve'
          ? 'تم تأكيد سند التحويل وتفعيل الباقة والتمييز بنجاح'
          : 'لم يتم مطابقة السند أو رقم الحوالة، يرجى المراجعة'
      );
      toast.success(
        action === 'approve'
          ? 'تم اعتماد السند وتفعيل التمييز وإشعار المشترك!'
          : 'تم رفض طلب الاشتراك'
      );
      await loadAll();
    } catch (err) {
      const msg =
        err instanceof Error
          ? err.message
          : typeof err === 'object' && err && 'message' in err
          ? String((err as { message?: unknown }).message)
          : undefined;
      toast.error('تعذر تحديث حالة الاشتراك', msg);
    } finally {
      setBusyId(null);
    }
  };

  const handleSavePlan = async (planId: string) => {
    const d = planDrafts[planId];
    if (!d) return;
    setBusyId(planId);
    try {
      await updateSubscriptionPlanAdmin(planId, {
        name_ar: d.name_ar.trim(),
        price_monthly: Math.max(0, Number(d.price_monthly) || 0),
        currency: d.currency,
        duration_days: Math.max(1, Number(d.duration_days) || 30),
        max_products: Math.max(1, Number(d.max_products) || 15),
        featured_slots: Math.max(0, Number(d.featured_slots) || 0),
        plan_scope: d.plan_scope,
        grants_featured_store: d.grants_featured_store,
        grants_verified_badge: d.grants_verified_badge,
        is_active: d.is_active,
      });
      toast.success(`تم تحديث إعدادات «${d.name_ar}» بنجاح!`);
      await loadAll();
    } catch (err) {
      toast.error(
        'تعذر حفظ تعديلات الباقة',
        err instanceof Error ? err.message : undefined
      );
    } finally {
      setBusyId(null);
    }
  };

  const handleCreatePlan = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newPlanName.trim()) return;
    setBusyId('new-plan');
    try {
      await createSubscriptionPlanAdmin({
        name_ar: newPlanName,
        badge_label: newPlanBadge || newPlanName,
        plan_scope: newPlanScope,
        price_monthly: Math.max(0, Number(newPlanPrice) || 0),
        currency: newPlanCurrency,
        duration_days: Math.max(1, Number(newPlanDays) || 30),
        max_products: newPlanScope === 'listing' ? 1 : 200,
        featured_slots: newPlanScope === 'listing' ? 1 : 5,
        grants_featured_store: newPlanScope === 'store' && newPlanFeaturedStore,
        grants_verified_badge: newPlanScope === 'store' && newPlanVerified,
        features: [
          `مدة الصلاحية: ${newPlanDays} يوماً`,
          newPlanScope === 'listing'
            ? 'تمييز الإعلان في صدارة سوق سقطرى'
            : 'تمييز المتجر في مقدمة دليل المتاجر',
          'فاتورة اشتراك رسمية فورية PDF',
        ],
      });
      setNewPlanName('');
      setNewPlanBadge('');
      setShowNewPlan(false);
      toast.success('تم إنشاء الباقة الجديدة بنجاح!');
      await loadAll();
    } catch (err) {
      toast.error(
        'تعذر إضافة الباقة',
        err instanceof Error ? err.message : undefined
      );
    } finally {
      setBusyId(null);
    }
  };

  const handleAddBank = () => {
    setBanks((prev) => [
      ...prev,
      {
        id: `bank-${Date.now().toString(36)}`,
        bank_name: '',
        account_name: 'إدارة منصة سوق سقطرى',
        account_number: '',
        currency: 'YER',
        payment_method: 'bank_transfer',
        notes: '',
        is_active: true,
      },
    ]);
  };

  const handleSaveBanks = async () => {
    if (!user?.id) return;
    const valid = banks.filter((b) => b.bank_name.trim());
    if (valid.length === 0) {
      toast.error('يرجى إضافة حساب بنك أو صرافة واحد على الأقل');
      return;
    }
    setSavingBanks(true);
    try {
      await saveSubscriptionBanksAdmin(valid, user.id);
      setBanks(valid);
      toast.success('تم حفظ حسابات البنوك والصرافات وتطبيقها فوراً للمشتركين!');
    } catch (err) {
      toast.error(
        'تعذر حفظ حسابات البنوك',
        err instanceof Error ? err.message : undefined
      );
    } finally {
      setSavingBanks(false);
    }
  };

  if (loading) {
    return (
      <div className="surface-card p-8 text-center text-xs text-[#616E6A]">
        جاري تحميل طلبات الاشتراكات، الباقات، وحسابات البنوك...
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* 1. SUBSCRIPTION REQUESTS & UPLOADED RECEIPTS REVIEW */}
      <div className="surface-card p-5">
        <div className="mb-4 flex items-center gap-2">
          <Crown className="h-5 w-5 text-[#E9A83A]" />
          <h3 className="text-base font-black text-[#123D32]">
            طلبات اشتراكات المتاجر وتمييز الإعلانات ({subs.length})
          </h3>
        </div>

        {subs.length === 0 ? (
          <p className="py-8 text-center text-xs font-semibold text-[#616E6A]">
            لا توجد طلبات اشتراك أو تمييز إعلانات حتى الآن.
          </p>
        ) : (
          <div className="space-y-3">
            {subs.map((sub) => {
              const isListing = sub.target_type === 'listing';
              return (
                <div
                  key={sub.id}
                  className="flex flex-wrap items-start justify-between gap-4 rounded-2xl border border-[#DCE4DF] bg-[#F8FAF8] p-4"
                >
                  <div className="flex flex-1 flex-wrap items-start gap-3">
                    {sub.payment_receipt_url && (
                      <a
                        href={sub.payment_receipt_url}
                        target="_blank"
                        rel="noopener noreferrer"
                        title="اضغط لفتح صورة السند بالحجم الكامل"
                        className="group relative h-20 w-20 shrink-0 overflow-hidden rounded-xl border-2 border-[#208568]/40 bg-white"
                      >
                        <img
                          src={sub.payment_receipt_url}
                          alt="سند التحويل"
                          className="h-full w-full object-cover transition group-hover:scale-105"
                        />
                        <span className="absolute inset-x-0 bottom-0 flex items-center justify-center gap-0.5 bg-[#123D32]/85 py-0.5 text-[9px] font-bold text-white">
                          <ExternalLink className="h-2.5 w-2.5" />
                          السند
                        </span>
                      </a>
                    )}

                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-latin text-xs font-black text-[#208568]">
                          #{sub.invoice_number || sub.id.slice(0, 6)}
                        </span>
                        <span
                          className={`rounded-full px-2 py-0.5 text-[10px] font-black ${
                            isListing
                              ? 'bg-[#FDF5E6] text-[#9A6708]'
                              : 'bg-[#123D32] text-[#E9A83A]'
                          }`}
                        >
                          {isListing ? 'تمييز إعلان' : 'باقة متجر'}
                        </span>
                        <span className="text-sm font-black text-[#123D32]">
                          {isListing
                            ? sub.listing?.title || 'إعلان'
                            : sub.store?.name || 'متجر'}
                        </span>
                        <span className="rounded-full bg-[#E9F5F0] px-2.5 py-0.5 text-[11px] font-extrabold text-[#123D32]">
                          {sub.plan?.name_ar || 'باقة'} ({sub.plan?.duration_days ?? 30} يوم)
                        </span>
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
                            ? 'بانتظار مراجعة السند'
                            : sub.status === 'rejected'
                            ? 'مرفوض'
                            : 'منتهي'}
                        </span>
                      </div>
                      <p className="text-xs text-[#616E6A]">
                        المبلغ:{' '}
                        <strong className="font-latin text-[#123D32]">
                          {formatPrice(sub.amount_paid, sub.currency)}
                        </strong>{' '}
                        • البنك/الوسيلة:{' '}
                        <strong className="text-[#123D32]">
                          {sub.bank_account_label ||
                            PAYMENT_METHOD_LABELS[sub.payment_method] ||
                            sub.payment_method}
                        </strong>
                        {sub.payment_reference ? (
                          <>
                            {' '}
                            • رقم الحوالة:{' '}
                            <strong className="font-latin text-[#123D32]">
                              {sub.payment_reference}
                            </strong>
                          </>
                        ) : null}
                      </p>
                      {sub.requester?.full_name && (
                        <p className="text-[11px] text-[#616E6A]">
                          المشترك: {sub.requester.full_name}{' '}
                          {sub.requester.phone ? `(${sub.requester.phone})` : ''}
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => setInvoiceTarget(sub)}
                      icon={<FileText className="h-3.5 w-3.5" />}
                    >
                      الفاتورة PDF
                    </Button>
                    {sub.status === 'pending' && (
                      <>
                        <Button
                          variant="primary"
                          size="sm"
                          loading={busyId === sub.id}
                          onClick={() => handleReview(sub, 'approve')}
                          icon={<CheckCircle2 className="h-4 w-4" />}
                        >
                          اعتماد وتمييز
                        </Button>
                        <Button
                          variant="outline"
                          size="sm"
                          loading={busyId === sub.id}
                          onClick={() => handleReview(sub, 'reject')}
                          icon={<XCircle className="h-4 w-4 text-red-600" />}
                        >
                          رفض
                        </Button>
                      </>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* 2. FULL PLAN CUSTOMIZATION (PRICE, CURRENCY, DURATION DAYS, FEATURED, VERIFIED) */}
      <div className="surface-card p-5">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-base font-black text-[#123D32]">
              التحكم الكامل في الباقات (السعر، العملة، المدة، التمييز والتوثيق)
            </h3>
            <p className="text-xs text-[#616E6A]">
              عدّل مدة أي باقة (بالأيام)، عملتها، سعرها، أو أضف باقة جديدة للمتاجر أو الإعلانات.
            </p>
          </div>
          <Button
            variant="accent"
            size="sm"
            onClick={() => setShowNewPlan((v) => !v)}
            icon={<Plus className="h-4 w-4" />}
          >
            {showNewPlan ? 'إغلاق النموذج' : 'إضافة باقة جديدة'}
          </Button>
        </div>

        {showNewPlan && (
          <form
            onSubmit={handleCreatePlan}
            className="mb-5 grid grid-cols-1 gap-3 rounded-2xl border-2 border-[#E9A83A] bg-[#FDF5E6]/40 p-4 sm:grid-cols-2 lg:grid-cols-4"
          >
            <div className="sm:col-span-2">
              <label className="label-field">اسم الباقة الجديدة *</label>
              <input
                type="text"
                required
                value={newPlanName}
                onChange={(e) => setNewPlanName(e.target.value)}
                placeholder="مثال: الباقة الماسية ربع السنوية"
                className="input-field"
              />
            </div>
            <div>
              <label className="label-field">الشارة</label>
              <input
                type="text"
                value={newPlanBadge}
                onChange={(e) => setNewPlanBadge(e.target.value)}
                placeholder="مثال: ماسي VIP"
                className="input-field"
              />
            </div>
            <div>
              <label className="label-field">نوع الباقة</label>
              <select
                value={newPlanScope}
                onChange={(e) => setNewPlanScope(e.target.value as PlanScope)}
                className="input-field"
              >
                <option value="both">للمتاجر والإعلانات معاً</option>
                <option value="store">باقة متجر / مكتب عقاري</option>
                <option value="listing">باقة تمييز إعلان</option>
              </select>
            </div>
            <div>
              <label className="label-field">السعر</label>
              <input
                type="number"
                min="0"
                value={newPlanPrice}
                onChange={(e) => setNewPlanPrice(e.target.value)}
                className="input-field font-latin"
              />
            </div>
            <div>
              <label className="label-field">العملة</label>
              <select
                value={newPlanCurrency}
                onChange={(e) => setNewPlanCurrency(e.target.value as CurrencyType)}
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
              <label className="label-field">المدة (بالأيام)</label>
              <input
                type="number"
                min="1"
                value={newPlanDays}
                onChange={(e) => setNewPlanDays(e.target.value)}
                className="input-field font-latin"
              />
            </div>
            <div className="flex flex-col justify-center gap-1.5 text-xs font-bold text-[#123D32]">
              {newPlanScope === 'store' && (
                <>
                  <label className="inline-flex items-center gap-1.5">
                    <input
                      type="checkbox"
                      checked={newPlanFeaturedStore}
                      onChange={(e) => setNewPlanFeaturedStore(e.target.checked)}
                    />
                    تمييز المتجر في الصدارة
                  </label>
                  <label className="inline-flex items-center gap-1.5">
                    <input
                      type="checkbox"
                      checked={newPlanVerified}
                      onChange={(e) => setNewPlanVerified(e.target.checked)}
                    />
                    منح شارة التوثيق الرسمية
                  </label>
                </>
              )}
            </div>
            <div className="sm:col-span-2 lg:col-span-4 flex justify-end">
              <Button
                type="submit"
                variant="primary"
                loading={busyId === 'new-plan'}
                icon={<Plus className="h-4 w-4" />}
              >
                إنشاء الباقة وحفظها
              </Button>
            </div>
          </form>
        )}

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {plans.map((plan) => {
            const d = planDrafts[plan.id];
            if (!d) return null;
            return (
              <div
                key={plan.id}
                className="space-y-3 rounded-2xl border border-[#DCE4DF] bg-[#F8FAF8] p-4"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1 rounded-full bg-[#123D32] px-2.5 py-0.5 text-[10px] font-extrabold text-[#E9A83A]">
                    {d.plan_scope === 'listing' ? (
                      <>
                        <Sparkles className="h-3 w-3" />
                        باقة إعلان
                      </>
                    ) : (
                      <>
                        <Crown className="h-3 w-3" />
                        باقة متجر
                      </>
                    )}
                  </span>
                  <label className="inline-flex cursor-pointer items-center gap-1.5 text-[11px] font-bold text-[#123D32]">
                    <input
                      type="checkbox"
                      checked={d.is_active}
                      onChange={(e) =>
                        setPlanDrafts((prev) => ({
                          ...prev,
                          [plan.id]: { ...d, is_active: e.target.checked },
                        }))
                      }
                    />
                    مفعّلة
                  </label>
                </div>

                <div>
                  <label className="label-field">اسم الباقة</label>
                  <input
                    type="text"
                    value={d.name_ar}
                    onChange={(e) =>
                      setPlanDrafts((prev) => ({
                        ...prev,
                        [plan.id]: { ...d, name_ar: e.target.value },
                      }))
                    }
                    className="input-field text-xs font-bold"
                  />
                </div>

                <div>
                  <label className="label-field">تظهر هذه الباقة في:</label>
                  <select
                    value={d.plan_scope}
                    onChange={(e) =>
                      setPlanDrafts((prev) => ({
                        ...prev,
                        [plan.id]: {
                          ...d,
                          plan_scope: e.target.value as PlanScope,
                        },
                      }))
                    }
                    className="input-field text-xs font-bold"
                  >
                    <option value="store">باقات المتاجر والمكاتب</option>
                    <option value="listing">باقات تمييز الإعلانات</option>
                    <option value="both">المتاجر والإعلانات معاً</option>
                  </select>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="label-field">السعر</label>
                    <input
                      type="number"
                      min="0"
                      value={d.price_monthly}
                      onChange={(e) =>
                        setPlanDrafts((prev) => ({
                          ...prev,
                          [plan.id]: { ...d, price_monthly: e.target.value },
                        }))
                      }
                      className="input-field font-latin text-xs"
                    />
                  </div>
                  <div>
                    <label className="label-field">العملة</label>
                    <select
                      value={d.currency}
                      onChange={(e) =>
                        setPlanDrafts((prev) => ({
                          ...prev,
                          [plan.id]: {
                            ...d,
                            currency: e.target.value as CurrencyType,
                          },
                        }))
                      }
                      className="input-field text-xs font-bold"
                    >
                      {CURRENCY_OPTIONS.map((c) => (
                        <option key={c.code} value={c.code}>
                          {c.shortLabel} ({c.code})
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="label-field">المدة (بالأيام)</label>
                    <input
                      type="number"
                      min="1"
                      value={d.duration_days}
                      onChange={(e) =>
                        setPlanDrafts((prev) => ({
                          ...prev,
                          [plan.id]: { ...d, duration_days: e.target.value },
                        }))
                      }
                      className="input-field font-latin text-xs"
                    />
                  </div>
                  <div>
                    <label className="label-field">إعلانات مميزة</label>
                    <input
                      type="number"
                      min="0"
                      value={d.featured_slots}
                      onChange={(e) =>
                        setPlanDrafts((prev) => ({
                          ...prev,
                          [plan.id]: { ...d, featured_slots: e.target.value },
                        }))
                      }
                      className="input-field font-latin text-xs"
                    />
                  </div>
                </div>

                {d.plan_scope !== 'listing' && (
                  <div className="flex flex-wrap gap-3 text-[11px] font-bold text-[#123D32]">
                    <label className="inline-flex cursor-pointer items-center gap-1.5">
                      <input
                        type="checkbox"
                        checked={d.grants_featured_store}
                        onChange={(e) =>
                          setPlanDrafts((prev) => ({
                            ...prev,
                            [plan.id]: {
                              ...d,
                              grants_featured_store: e.target.checked,
                            },
                          }))
                        }
                      />
                      متجر مميز
                    </label>
                    <label className="inline-flex cursor-pointer items-center gap-1.5">
                      <input
                        type="checkbox"
                        checked={d.grants_verified_badge}
                        onChange={(e) =>
                          setPlanDrafts((prev) => ({
                            ...prev,
                            [plan.id]: {
                              ...d,
                              grants_verified_badge: e.target.checked,
                            },
                          }))
                        }
                      />
                      <BadgeCheck className="h-3.5 w-3.5 text-[#E9A83A]" />
                      توثيق رسمي
                    </label>
                  </div>
                )}

                <Button
                  variant="primary"
                  size="sm"
                  className="w-full"
                  loading={busyId === plan.id}
                  onClick={() => handleSavePlan(plan.id)}
                  icon={<Save className="h-3.5 w-3.5" />}
                >
                  حفظ تعديلات الباقة
                </Button>
              </div>
            );
          })}
        </div>
      </div>

      {/* 3. PLATFORM BANK & EXCHANGE ACCOUNTS MANAGER */}
      <div className="surface-card p-5">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Building2 className="h-5 w-5 text-[#208568]" />
            <div>
              <h3 className="text-base font-black text-[#123D32]">
                إدارة حسابات البنوك والصرافات للتحويل ({banks.length})
              </h3>
              <p className="text-xs text-[#616E6A]">
                تظهر هذه الحسابات تلقائياً لأصحاب المتاجر والمعلنين عند اختيار البنك وإرفاق سند الاشتراك.
              </p>
            </div>
          </div>
          <Button
            variant="outline"
            size="sm"
            onClick={handleAddBank}
            icon={<Plus className="h-4 w-4" />}
          >
            إضافة بنك / صرافة
          </Button>
        </div>

        <div className="space-y-3">
          {banks.map((bank, idx) => (
            <div
              key={bank.id}
              className="grid grid-cols-1 gap-3 rounded-2xl border border-[#DCE4DF] bg-[#F8FAF8] p-4 sm:grid-cols-2 lg:grid-cols-6"
            >
              <div className="lg:col-span-2">
                <label className="label-field">اسم البنك أو شركة الصرافة</label>
                <input
                  type="text"
                  value={bank.bank_name}
                  onChange={(e) =>
                    setBanks((prev) =>
                      prev.map((b, i) =>
                        i === idx ? { ...b, bank_name: e.target.value } : b
                      )
                    )
                  }
                  placeholder="مثال: بنك الكريمي الإسلامي"
                  className="input-field text-xs font-bold"
                />
              </div>

              <div>
                <label className="label-field">اسم صاحب الحساب</label>
                <input
                  type="text"
                  value={bank.account_name}
                  onChange={(e) =>
                    setBanks((prev) =>
                      prev.map((b, i) =>
                        i === idx ? { ...b, account_name: e.target.value } : b
                      )
                    )
                  }
                  className="input-field text-xs"
                />
              </div>

              <div>
                <label className="label-field">رقم الحساب / التحويل</label>
                <input
                  type="text"
                  value={bank.account_number}
                  onChange={(e) =>
                    setBanks((prev) =>
                      prev.map((b, i) =>
                        i === idx ? { ...b, account_number: e.target.value } : b
                      )
                    )
                  }
                  placeholder="مثال: 3021456789"
                  className="input-field font-latin text-xs"
                />
              </div>

              <div>
                <label className="label-field">العملة</label>
                <select
                  value={bank.currency}
                  onChange={(e) =>
                    setBanks((prev) =>
                      prev.map((b, i) =>
                        i === idx
                          ? { ...b, currency: e.target.value as CurrencyType }
                          : b
                      )
                    )
                  }
                  className="input-field text-xs font-bold"
                >
                  {CURRENCY_OPTIONS.map((c) => (
                    <option key={c.code} value={c.code}>
                      {c.shortLabel} ({c.code})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="label-field">نوع التحويل</label>
                <select
                  value={bank.payment_method}
                  onChange={(e) =>
                    setBanks((prev) =>
                      prev.map((b, i) =>
                        i === idx
                          ? {
                              ...b,
                              payment_method: e.target.value as PaymentMethod,
                            }
                          : b
                      )
                    )
                  }
                  className="input-field text-xs font-bold"
                >
                  {(
                    Object.entries(PAYMENT_METHOD_LABELS) as [
                      PaymentMethod,
                      string,
                    ][]
                  ).map(([k, label]) => (
                    <option key={k} value={k}>
                      {label}
                    </option>
                  ))}
                </select>
              </div>

              <div className="sm:col-span-2 lg:col-span-4">
                <label className="label-field">ملاحظات للتحويل (اختياري)</label>
                <input
                  type="text"
                  value={bank.notes || ''}
                  onChange={(e) =>
                    setBanks((prev) =>
                      prev.map((b, i) =>
                        i === idx ? { ...b, notes: e.target.value } : b
                      )
                    )
                  }
                  placeholder="مثال: أرسل صورة السند بعد الإيداع مباشرة"
                  className="input-field text-xs"
                />
              </div>

              <div className="sm:col-span-2 lg:col-span-2 flex items-end justify-between gap-2">
                <label className="inline-flex cursor-pointer items-center gap-1.5 text-xs font-bold text-[#123D32]">
                  <input
                    type="checkbox"
                    checked={bank.is_active}
                    onChange={(e) =>
                      setBanks((prev) =>
                        prev.map((b, i) =>
                          i === idx ? { ...b, is_active: e.target.checked } : b
                        )
                      )
                    }
                  />
                  ظاهر للمشتركين
                </label>
                <button
                  type="button"
                  onClick={() =>
                    setBanks((prev) => prev.filter((_, i) => i !== idx))
                  }
                  className="inline-flex items-center gap-1 rounded-xl px-2.5 py-1.5 text-xs font-bold text-red-600 hover:bg-red-50"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  حذف
                </button>
              </div>
            </div>
          ))}
        </div>

        <div className="mt-4 flex justify-end">
          <Button
            variant="accent"
            loading={savingBanks}
            onClick={handleSaveBanks}
            icon={<Save className="h-4 w-4" />}
          >
            حفظ وتطبيق حسابات البنوك فوراً
          </Button>
        </div>
      </div>

      {/* Official Subscription Invoice Preview / PDF */}
      <SubscriptionInvoiceModal
        subscription={invoiceTarget}
        onClose={() => setInvoiceTarget(null)}
      />
    </div>
  );
};
