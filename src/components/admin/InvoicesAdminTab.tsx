import React, { useEffect, useMemo, useState } from 'react';
import {
  BadgeCheck,
  Camera,
  CheckCircle2,
  Clock,
  Eye,
  FileCheck2,
  FileText,
  RotateCcw,
  Save,
  Search,
  Sparkles,
  XCircle,
} from 'lucide-react';
import type { InvoiceStatus, Order } from '../../types/database';
import {
  DEFAULT_INVOICE_TEMPLATE,
  usePlatformSettings,
  type InvoiceTemplateSettings,
} from '../../contexts/PlatformSettingsContext';
import { useAuth } from '../../contexts/AuthContext';
import { useToast } from '../../contexts/ToastContext';
import { reviewInvoiceAdmin } from '../../services/ordersService';
import { updatePlatformSettingAdmin } from '../../services/adminService';
import {
  compressLogoImage,
  uploadStoreMediaFile,
} from '../../services/storesService';
import { cn, formatFullDate, formatPrice } from '../../lib/utils';
import { PAYMENT_METHOD_LABELS } from '../../lib/constants';
import { Button } from '../ui/Button';
import { Badge } from '../ui/Badge';
import { Modal } from '../ui/Modal';
import { InvoiceModal } from '../invoices/InvoiceModal';

interface InvoicesAdminTabProps {
  orders: Order[];
  onRefresh: () => Promise<void>;
}

const SAMPLE_PREVIEW_ORDER: Order = {
  id: 'preview-invoice-sample',
  order_number: 'SM-2026-0001',
  invoice_number: 'INV-2026-0001',
  invoice_status: 'approved',
  invoice_approved_by: null,
  invoice_approved_at: new Date().toISOString(),
  invoice_admin_notes: 'معاينة تجريبية لقالب الفاتورة الرسمي',
  customer_id: 'sample-customer',
  seller_id: 'sample-seller',
  store_id: null,
  status: 'confirmed_sold',
  total_amount: 125000,
  currency: 'YER',
  customer_name: 'عميل تجريبي – سقطرى',
  customer_phone: '+967 770 123 456',
  delivery_address: 'حديبو – الشارع العام – أرخبيل سقطرى',
  notes: 'التسليم والمعاينة في حديبو',
  confirmed_by: null,
  confirmed_at: new Date().toISOString(),
  created_at: new Date().toISOString(),
  updated_at: new Date().toISOString(),
  store: {
    id: 'sample-store',
    name: 'متجر سقطرى النموذجي',
    slug: 'socotra-sample',
  },
  items: [
    {
      id: 'item-1',
      order_id: 'preview-invoice-sample',
      item_type: 'store_product',
      listing_id: null,
      product_id: null,
      title: 'منتج نموذجي (معاينة قالب الفاتورة)',
      unit_price: 62500,
      currency: 'YER',
      quantity: 2,
      image_url: null,
      created_at: new Date().toISOString(),
    },
  ],
};

export const InvoicesAdminTab: React.FC<InvoicesAdminTabProps> = ({
  orders,
  onRefresh,
}) => {
  const { user } = useAuth();
  const { identity, invoiceTemplate, refreshSettings } = usePlatformSettings();
  const toast = useToast();

  const [subTab, setSubTab] = useState<'queue' | 'template'>('queue');
  const [statusFilter, setStatusFilter] = useState<'all' | InvoiceStatus>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [busyId, setBusyId] = useState<string | null>(null);

  // Invoice Preview Modal
  const [previewOrder, setPreviewOrder] = useState<Order | null>(null);
  const [useDraftTemplateInPreview, setUseDraftTemplateInPreview] =
    useState(false);

  // Review (Approve / Reject with notes) Modal
  const [reviewTarget, setReviewTarget] = useState<{
    order: Order;
    approved: boolean;
  } | null>(null);
  const [reviewNotes, setReviewNotes] = useState('');

  // Invoice Template Editor State
  const [draft, setDraft] = useState<InvoiceTemplateSettings>(invoiceTemplate);
  const [uploadingLogo, setUploadingLogo] = useState(false);
  const [savingTemplate, setSavingTemplate] = useState(false);

  useEffect(() => {
    setDraft(invoiceTemplate);
  }, [invoiceTemplate]);

  const confirmedOrders = useMemo(
    () => orders.filter((o) => o.status === 'confirmed_sold'),
    [orders]
  );

  const counts = useMemo(() => {
    const pending = confirmedOrders.filter(
      (o) =>
        o.invoice_status === 'pending_admin_approval' ||
        o.invoice_status === 'none'
    ).length;
    const approved = confirmedOrders.filter(
      (o) => o.invoice_status === 'approved'
    ).length;
    const rejected = confirmedOrders.filter(
      (o) => o.invoice_status === 'rejected'
    ).length;
    return { total: confirmedOrders.length, pending, approved, rejected };
  }, [confirmedOrders]);

  const filteredOrders = useMemo(() => {
    return confirmedOrders.filter((ord) => {
      if (statusFilter !== 'all') {
        if (
          statusFilter === 'pending_admin_approval' &&
          ord.invoice_status !== 'pending_admin_approval' &&
          ord.invoice_status !== 'none'
        ) {
          return false;
        }
        if (
          statusFilter !== 'pending_admin_approval' &&
          ord.invoice_status !== statusFilter
        ) {
          return false;
        }
      }
      if (searchQuery.trim()) {
        const q = searchQuery.trim().toLowerCase();
        return (
          (ord.invoice_number || '').toLowerCase().includes(q) ||
          ord.order_number.toLowerCase().includes(q) ||
          ord.customer_name.toLowerCase().includes(q) ||
          ord.customer_phone.toLowerCase().includes(q) ||
          (ord.store?.name || '').toLowerCase().includes(q) ||
          (ord.seller?.full_name || '').toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [confirmedOrders, statusFilter, searchQuery]);

  const handleConfirmReview = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!reviewTarget) return;
    setBusyId(reviewTarget.order.id);
    try {
      await reviewInvoiceAdmin({
        orderId: reviewTarget.order.id,
        approved: reviewTarget.approved,
        notes: reviewNotes.trim() || undefined,
      });
      toast.success(
        reviewTarget.approved
          ? '✓ تم اعتماد وصرف الفاتورة الرسمية بنجاح!'
          : 'تم رفض صرف الفاتورة وإشعار البائع',
        reviewTarget.approved
          ? 'أصبح بإمكان العميل الآن تحميل الفاتورة بصيغة PDF مع ختم وشعار المنصة.'
          : undefined
      );
      setReviewTarget(null);
      setReviewNotes('');
      await onRefresh();
    } catch (err) {
      toast.error(
        'تعذر تنفيذ الإجراء على الفاتورة',
        err instanceof Error ? err.message : undefined
      );
    } finally {
      setBusyId(null);
    }
  };

  const handleQuickApprove = async (ord: Order) => {
    setBusyId(ord.id);
    try {
      await reviewInvoiceAdmin({
        orderId: ord.id,
        approved: true,
      });
      toast.success(
        '✓ تم تأكيد صرف الفاتورة الرسمية!',
        `الفاتورة ${ord.invoice_number || ord.order_number} جاهزة الآن للتحميل PDF لدى العميل والبائع.`
      );
      await onRefresh();
    } catch (err) {
      toast.error(
        'تعذر تأكيد صرف الفاتورة',
        err instanceof Error ? err.message : undefined
      );
    } finally {
      setBusyId(null);
    }
  };

  const handleUploadInvoiceLogo = async (file: File | undefined) => {
    if (!file || !user?.id) return;
    if (
      !file.type.startsWith('image/') &&
      !/\.(png|jpe?g|webp|gif|svg)$/i.test(file.name)
    ) {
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
          'invoice-logo',
          optimizedFile
        );
        setDraft((prev) => ({ ...prev, logo_url: publicUrl }));
        toast.success(
          'تم رفع شعار الفاتورة بنجاح!',
          'اضغط «حفظ وتطبيق قالب الفاتورة» لحفظ التعديلات.'
        );
      } catch {
        setDraft((prev) => ({ ...prev, logo_url: dataUrl }));
        toast.success(
          'تم تجهيز شعار الفاتورة بنجاح!',
          'اضغط «حفظ وتطبيق قالب الفاتورة» لحفظ التعديلات.'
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

  const handleSaveTemplate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user?.id) return;
    setSavingTemplate(true);
    try {
      await updatePlatformSettingAdmin(
        'invoice_template',
        {
          header_title: draft.header_title.trim() || DEFAULT_INVOICE_TEMPLATE.header_title,
          subtitle: draft.subtitle.trim(),
          logo_url: draft.logo_url.trim(),
          stamp_text: draft.stamp_text.trim() || DEFAULT_INVOICE_TEMPLATE.stamp_text,
          company_address: draft.company_address.trim(),
          company_phone: draft.company_phone.trim(),
          company_email: draft.company_email.trim(),
          registration_no: draft.registration_no.trim(),
          agreement_title:
            draft.agreement_title.trim() || DEFAULT_INVOICE_TEMPLATE.agreement_title,
          agreement_terms: draft.agreement_terms.trim(),
          footer_note: draft.footer_note.trim(),
          show_stamp: Boolean(draft.show_stamp),
          show_signatures: Boolean(draft.show_signatures),
        },
        user.id
      );
      await refreshSettings();
      await onRefresh();
      toast.success(
        'تم حفظ وتطبيق قالب الفاتورة الرسمي بنجاح!',
        'سيظهر التصميم والشعار والاتفاقية الجديدة في جميع الفواتير الرسمية وملفات PDF.'
      );
    } catch (err) {
      toast.error(
        'تعذر حفظ قالب الفاتورة',
        err instanceof Error ? err.message : undefined
      );
    } finally {
      setSavingTemplate(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header & Sub-Tabs */}
      <div className="surface-card flex flex-wrap items-center justify-between gap-4 p-5">
        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[#123D32] text-[#E9A83A]">
            <FileCheck2 className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-lg font-black text-[#123D32]">
              الفواتير الرسمية وتخصيص قالب الفاتورة
            </h2>
            <p className="text-xs text-[#616E6A]">
              اعتماد صرف الفواتير بعد تأكيد البائعين للبيع، وتعديل الشعار والبيانات
              والاتفاقية الرسمية لفواتير PDF.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setSubTab('queue')}
            className={cn(
              'inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-extrabold transition',
              subTab === 'queue'
                ? 'bg-[#123D32] text-white shadow-sm'
                : 'border border-[#DCE4DF] bg-white text-[#252B29] hover:bg-[#F6F7F5]'
            )}
          >
            <FileCheck2 className="h-4 w-4" />
            صرف واعتماد الفواتير
            {counts.pending > 0 && (
              <span className="rounded-full bg-[#E9A83A] px-2 py-0.5 font-latin text-[10px] font-black text-[#123D32]">
                {counts.pending}
              </span>
            )}
          </button>
          <button
            type="button"
            onClick={() => setSubTab('template')}
            className={cn(
              'inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-extrabold transition',
              subTab === 'template'
                ? 'bg-[#123D32] text-white shadow-sm'
                : 'border border-[#DCE4DF] bg-white text-[#252B29] hover:bg-[#F6F7F5]'
            )}
          >
            <Sparkles className="h-4 w-4" />
            تعديل قالب الفاتورة الرسمي
          </button>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
        <div className="surface-card p-4">
          <p className="text-xs font-bold text-[#616E6A]">إجمالي المبيعات المؤكدة</p>
          <p className="mt-1 font-latin text-2xl font-black text-[#123D32]">
            {counts.total}
          </p>
        </div>
        <div className="surface-card border-amber-200 bg-amber-50/40 p-4">
          <p className="text-xs font-bold text-amber-800">بانتظار اعتماد الصرف</p>
          <p className="mt-1 font-latin text-2xl font-black text-amber-700">
            {counts.pending}
          </p>
        </div>
        <div className="surface-card border-emerald-200 bg-emerald-50/40 p-4">
          <p className="text-xs font-bold text-emerald-800">فواتير معتمدة ومصروفة</p>
          <p className="mt-1 font-latin text-2xl font-black text-emerald-700">
            {counts.approved}
          </p>
        </div>
        <div className="surface-card border-red-200 bg-red-50/30 p-4">
          <p className="text-xs font-bold text-red-700">فواتير مرفوضة</p>
          <p className="mt-1 font-latin text-2xl font-black text-red-700">
            {counts.rejected}
          </p>
        </div>
      </div>

      {/* TAB 1: INVOICE APPROVAL QUEUE */}
      {subTab === 'queue' && (
        <div className="surface-card overflow-hidden">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#DCE4DF] p-5">
            <div>
              <h3 className="text-base font-extrabold text-[#123D32]">
                سجل الفواتير وطلبات الصرف ({filteredOrders.length})
              </h3>
              <p className="text-xs text-[#616E6A]">
                فور تأكيدك لصرف الفاتورة يتم إشعار العميل والبائع وتُتاح الفاتورة
                الرسمية للتحميل بصيغة PDF.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="relative">
                <Search className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#616E6A]" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="بحث برقم الفاتورة أو العميل..."
                  className="input-field w-56 pr-9"
                />
              </div>
              <select
                value={statusFilter}
                onChange={(e) =>
                  setStatusFilter(e.target.value as 'all' | InvoiceStatus)
                }
                className="input-field w-44"
              >
                <option value="all">كل الحالات</option>
                <option value="pending_admin_approval">بانتظار اعتماد الصرف</option>
                <option value="approved">معتمدة ومصروفة</option>
                <option value="rejected">مرفوضة</option>
              </select>
            </div>
          </div>

          {filteredOrders.length === 0 ? (
            <div className="p-10 text-center">
              <FileText className="mx-auto mb-2 h-10 w-10 text-[#9AA8A3]" />
              <p className="text-sm font-bold text-[#123D32]">
                لا توجد فواتير مطابقة للبحث حالياً
              </p>
              <p className="mt-1 text-xs text-[#616E6A]">
                تظهر الفواتير هنا تلقائياً فور قيام صاحب المتجر أو البائع بالضغط على
                «تأكيد البيع».
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[820px] text-right text-sm">
                <thead className="bg-[#F6F7F5] text-xs font-bold text-[#616E6A]">
                  <tr>
                    <th className="px-4 py-3">رقم الفاتورة والطلب</th>
                    <th className="px-4 py-3">المتجر / البائع</th>
                    <th className="px-4 py-3">العميل</th>
                    <th className="px-4 py-3">الإجمالي</th>
                    <th className="px-4 py-3">حالة الصرف</th>
                    <th className="px-4 py-3">الإجراءات</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EDF2EE]">
                  {filteredOrders.map((ord) => {
                    const busy = busyId === ord.id;
                    const isApproved = ord.invoice_status === 'approved';
                    const isRejected = ord.invoice_status === 'rejected';
                    const isPending = !isApproved && !isRejected;

                    return (
                      <tr key={ord.id} className="hover:bg-[#F6F7F5]/60">
                        <td className="px-4 py-3">
                          <p className="font-latin text-xs font-black text-[#123D32]">
                            {ord.invoice_number || `INV-${ord.order_number}`}
                          </p>
                          <p className="font-latin text-[11px] text-[#616E6A]">
                            طلب #{ord.order_number}
                          </p>
                          <p className="text-[10px] text-[#616E6A]">
                            {formatFullDate(ord.confirmed_at || ord.created_at)}
                          </p>
                        </td>

                        <td className="px-4 py-3 text-xs">
                          <p className="font-bold text-[#123D32]">
                            {ord.store?.name || ord.seller?.full_name || 'سوق سقطرى'}
                          </p>
                          <p className="text-[11px] text-[#616E6A]">
                            {(ord.items ?? []).length} بند/منتج
                          </p>
                        </td>

                        <td className="px-4 py-3 text-xs">
                          <p className="font-bold text-[#252B29]">
                            {ord.customer_name}
                          </p>
                          <p className="font-latin text-[11px] text-[#208568]">
                            {ord.customer_phone}
                          </p>
                        </td>

                        <td className="px-4 py-3 font-latin text-xs font-black text-[#123D32]">
                          <p>{formatPrice(ord.total_amount, ord.currency)}</p>
                          {ord.payment_method && (
                            <p className="mt-0.5 font-sans text-[10px] font-bold text-[#616E6A]">
                              {PAYMENT_METHOD_LABELS[ord.payment_method]}
                            </p>
                          )}
                          {ord.payment_reference && (
                            <p className="text-[10px] font-bold text-[#208568]">
                              مرجع: {ord.payment_reference}
                            </p>
                          )}
                          {ord.payment_receipt_url && (
                            <a
                              href={ord.payment_receipt_url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="mt-0.5 inline-block font-sans text-[10px] font-extrabold text-[#B87A0B] underline"
                            >
                              معاينة سند التحويل ↗
                            </a>
                          )}
                        </td>

                        <td className="px-4 py-3">
                          {isApproved ? (
                            <div className="space-y-0.5">
                              <Badge variant="success">
                                <BadgeCheck className="h-3.5 w-3.5" />
                                معتمدة ومصروفة
                              </Badge>
                              {ord.invoice_approved_at && (
                                <p className="text-[10px] text-[#616E6A]">
                                  {formatFullDate(ord.invoice_approved_at)}
                                </p>
                              )}
                            </div>
                          ) : isRejected ? (
                            <div className="space-y-0.5">
                              <Badge variant="danger">مرفوضة</Badge>
                              {ord.invoice_admin_notes && (
                                <p className="max-w-[180px] truncate text-[10px] text-red-700">
                                  {ord.invoice_admin_notes}
                                </p>
                              )}
                            </div>
                          ) : (
                            <Badge variant="warning">
                              <Clock className="h-3.5 w-3.5" />
                              بانتظار اعتماد الصرف
                            </Badge>
                          )}
                        </td>

                        <td className="px-4 py-3">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => {
                                setUseDraftTemplateInPreview(false);
                                setPreviewOrder(ord);
                              }}
                              icon={<Eye className="h-3.5 w-3.5" />}
                            >
                              معاينة / PDF
                            </Button>

                            {isPending && (
                              <>
                                <Button
                                  variant="secondary"
                                  size="sm"
                                  loading={busy}
                                  onClick={() => handleQuickApprove(ord)}
                                  icon={<CheckCircle2 className="h-3.5 w-3.5" />}
                                >
                                  تأكيد صرف الفاتورة
                                </Button>
                                <Button
                                  variant="ghost"
                                  size="sm"
                                  disabled={busy}
                                  onClick={() => {
                                    setReviewTarget({ order: ord, approved: false });
                                    setReviewNotes('');
                                  }}
                                  icon={<XCircle className="h-3.5 w-3.5 text-red-600" />}
                                >
                                  رفض
                                </Button>
                              </>
                            )}

                            {isRejected && (
                              <Button
                                variant="secondary"
                                size="sm"
                                loading={busy}
                                onClick={() => handleQuickApprove(ord)}
                                icon={<CheckCircle2 className="h-3.5 w-3.5" />}
                              >
                                اعتماد الآن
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
        </div>
      )}

      {/* TAB 2: OFFICIAL INVOICE TEMPLATE CUSTOMIZER */}
      {subTab === 'template' && (
        <form onSubmit={handleSaveTemplate} className="space-y-6">
          <div className="surface-card space-y-5 p-6">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#EDF2EE] pb-4">
              <div>
                <h3 className="text-base font-extrabold text-[#123D32]">
                  تخصيص قالب الفاتورة الرسمية (الشعار، البيانات، والاتفاقية)
                </h3>
                <p className="text-xs text-[#616E6A]">
                  كل تعديل تحفظه هنا ينعكس تلقائياً في الفاتورة المعروضة وملفات PDF
                  التي يحمّلها المستخدمون.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    setUseDraftTemplateInPreview(true);
                    setPreviewOrder(SAMPLE_PREVIEW_ORDER);
                  }}
                  icon={<Eye className="h-4 w-4" />}
                >
                  معاينة شكل القالب (PDF)
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => {
                    setDraft(DEFAULT_INVOICE_TEMPLATE);
                    toast.info('تم استرجاع القيم الافتراضية في المسودة — اضغط حفظ لتطبيقها.');
                  }}
                  icon={<RotateCcw className="h-4 w-4" />}
                >
                  القالب الافتراضي
                </Button>
              </div>
            </div>

            {/* Invoice Logo Uploader */}
            <div className="rounded-2xl border border-[#DCE4DF] bg-[#F6F7F5] p-4">
              <div className="flex flex-wrap items-center gap-4">
                <div className="flex h-20 w-20 shrink-0 items-center justify-center overflow-hidden rounded-2xl border-2 border-dashed border-[#C5D5CD] bg-white">
                  {draft.logo_url || identity.logo_url ? (
                    <img
                      src={draft.logo_url || identity.logo_url}
                      alt="شعار الفاتورة"
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <FileCheck2 className="h-8 w-8 text-[#9AA8A3]" />
                  )}
                </div>
                <div className="min-w-0 flex-1 space-y-2">
                  <p className="text-sm font-extrabold text-[#123D32]">
                    شعار الفاتورة الرسمية
                  </p>
                  <p className="text-xs text-[#616E6A]">
                    اتركه فارغاً لاستخدام شعار المنصة الأساسي تلقائياً، أو ارفع شعاراً
                    مخصصاً للفواتير والوثائق الرسمية.
                  </p>
                  <div className="flex flex-wrap items-center gap-2">
                    <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl bg-[#123D32] px-3.5 py-2 text-xs font-bold text-white transition hover:bg-[#195344]">
                      <Camera className="h-4 w-4" />
                      {uploadingLogo ? 'جاري معالجة الشعار...' : 'رفع شعار للفاتورة'}
                      <input
                        type="file"
                        accept="image/*"
                        disabled={uploadingLogo}
                        className="hidden"
                        onChange={(e) => {
                          const file = e.target.files?.[0];
                          e.target.value = '';
                          handleUploadInvoiceLogo(file);
                        }}
                      />
                    </label>
                    {draft.logo_url && (
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => setDraft((prev) => ({ ...prev, logo_url: '' }))}
                      >
                        استخدام شعار المنصة الأساسي
                      </Button>
                    )}
                  </div>
                </div>
              </div>
            </div>

            {/* Header & Platform Details */}
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <div>
                <label className="label-field">عنوان الفاتورة الرئيسي</label>
                <input
                  type="text"
                  required
                  value={draft.header_title}
                  onChange={(e) =>
                    setDraft((p) => ({ ...p, header_title: e.target.value }))
                  }
                  className="input-field"
                  placeholder="فاتورة بيع رسمية معتمدة"
                />
              </div>
              <div>
                <label className="label-field">العنوان الفرعي أسفل الشعار</label>
                <input
                  type="text"
                  value={draft.subtitle}
                  onChange={(e) =>
                    setDraft((p) => ({ ...p, subtitle: e.target.value }))
                  }
                  className="input-field"
                  placeholder="منصة سوق سقطرى الإلكتروني – أرخبيل سقطرى، الجمهورية اليمنية"
                />
              </div>
              <div>
                <label className="label-field">نص الختم الرسمي للمنصة</label>
                <input
                  type="text"
                  value={draft.stamp_text}
                  onChange={(e) =>
                    setDraft((p) => ({ ...p, stamp_text: e.target.value }))
                  }
                  className="input-field"
                  placeholder="معتمدة ومصروفة رسمياً من إدارة سوق سقطرى"
                />
              </div>
              <div>
                <label className="label-field">رقم السجل / التوثيق الرسمي</label>
                <input
                  type="text"
                  value={draft.registration_no}
                  onChange={(e) =>
                    setDraft((p) => ({ ...p, registration_no: e.target.value }))
                  }
                  className="input-field font-latin"
                  placeholder="SOCOTRA-MKT-2026"
                />
              </div>
              <div>
                <label className="label-field">عنوان المنصة في الفاتورة</label>
                <input
                  type="text"
                  value={draft.company_address}
                  onChange={(e) =>
                    setDraft((p) => ({ ...p, company_address: e.target.value }))
                  }
                  className="input-field"
                />
              </div>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="label-field">هاتف الإدارة الرسمي</label>
                  <input
                    type="text"
                    value={draft.company_phone}
                    onChange={(e) =>
                      setDraft((p) => ({ ...p, company_phone: e.target.value }))
                    }
                    className="input-field font-latin"
                    dir="ltr"
                  />
                </div>
                <div>
                  <label className="label-field">البريد الرسمي</label>
                  <input
                    type="email"
                    value={draft.company_email}
                    onChange={(e) =>
                      setDraft((p) => ({ ...p, company_email: e.target.value }))
                    }
                    className="input-field font-latin"
                    dir="ltr"
                  />
                </div>
              </div>
            </div>

            {/* Official Agreement & Legal Terms */}
            <div className="space-y-3 rounded-2xl border border-[#E9A83A]/40 bg-[#FFFDF8] p-4">
              <h4 className="text-sm font-extrabold text-[#123D32]">
                بنود الاتفاقية والشروط الرسمية داخل الفاتورة
              </h4>
              <div>
                <label className="label-field">عنوان قسم الاتفاقية</label>
                <input
                  type="text"
                  value={draft.agreement_title}
                  onChange={(e) =>
                    setDraft((p) => ({ ...p, agreement_title: e.target.value }))
                  }
                  className="input-field"
                />
              </div>
              <div>
                <label className="label-field">
                  نص الاتفاقية والشروط (كل بند في سطر منفصل)
                </label>
                <textarea
                  rows={6}
                  value={draft.agreement_terms}
                  onChange={(e) =>
                    setDraft((p) => ({ ...p, agreement_terms: e.target.value }))
                  }
                  className="input-field leading-relaxed"
                />
              </div>
              <div>
                <label className="label-field">ملاحظة تذييل الفاتورة</label>
                <input
                  type="text"
                  value={draft.footer_note}
                  onChange={(e) =>
                    setDraft((p) => ({ ...p, footer_note: e.target.value }))
                  }
                  className="input-field"
                />
              </div>
            </div>

            {/* Display Toggles */}
            <div className="flex flex-wrap items-center gap-6">
              <label className="inline-flex cursor-pointer items-center gap-2 text-sm font-bold text-[#123D32]">
                <input
                  type="checkbox"
                  checked={draft.show_stamp}
                  onChange={(e) =>
                    setDraft((p) => ({ ...p, show_stamp: e.target.checked }))
                  }
                  className="h-4 w-4 rounded border-[#DCE4DF] text-[#123D32] focus:ring-[#208568]"
                />
                إظهار ختم الاعتماد الرسمي في الفاتورة
              </label>

              <label className="inline-flex cursor-pointer items-center gap-2 text-sm font-bold text-[#123D32]">
                <input
                  type="checkbox"
                  checked={draft.show_signatures}
                  onChange={(e) =>
                    setDraft((p) => ({ ...p, show_signatures: e.target.checked }))
                  }
                  className="h-4 w-4 rounded border-[#DCE4DF] text-[#123D32] focus:ring-[#208568]"
                />
                إظهار خانات التوقيع (إدارة المنصة، البائع، المشتري)
              </label>
            </div>

            <div className="flex flex-wrap items-center justify-end gap-3 border-t border-[#EDF2EE] pt-4">
              <Button
                type="button"
                variant="outline"
                onClick={() => {
                  setUseDraftTemplateInPreview(true);
                  setPreviewOrder(SAMPLE_PREVIEW_ORDER);
                }}
                icon={<Eye className="h-4 w-4" />}
              >
                معاينة قبل الحفظ
              </Button>
              <Button
                type="submit"
                variant="primary"
                loading={savingTemplate}
                icon={<Save className="h-4 w-4" />}
              >
                حفظ وتطبيق قالب الفاتورة الرسمي
              </Button>
            </div>
          </div>
        </form>
      )}

      {/* Reject / Review Notes Modal */}
      <Modal
        isOpen={Boolean(reviewTarget)}
        onClose={() => setReviewTarget(null)}
        title={
          reviewTarget?.approved
            ? 'تأكيد صرف الفاتورة الرسمية'
            : 'رفض صرف الفاتورة الرسمية'
        }
        size="sm"
      >
        <form onSubmit={handleConfirmReview} className="space-y-4">
          <p className="text-xs text-[#616E6A]">
            رقم الفاتورة:{' '}
            <strong className="font-latin text-[#123D32]">
              {reviewTarget?.order.invoice_number ||
                reviewTarget?.order.order_number}
            </strong>
          </p>
          <div>
            <label className="label-field">
              {reviewTarget?.approved
                ? 'ملاحظات إدارية (اختياري)'
                : 'سبب رفض صرف الفاتورة (مطلوب)'}
            </label>
            <textarea
              rows={3}
              required={!reviewTarget?.approved}
              value={reviewNotes}
              onChange={(e) => setReviewNotes(e.target.value)}
              placeholder={
                reviewTarget?.approved
                  ? 'مثال: تمت المطابقة والاعتماد...'
                  : 'اكتب سبب الرفض بوضوح للبائع...'
              }
              className="input-field"
            />
          </div>
          <div className="flex justify-end gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setReviewTarget(null)}
            >
              إلغاء
            </Button>
            <Button
              type="submit"
              variant={reviewTarget?.approved ? 'secondary' : 'danger'}
              loading={busyId === reviewTarget?.order.id}
            >
              {reviewTarget?.approved ? 'تأكيد الصرف' : 'تأكيد الرفض'}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Official Invoice Preview & PDF Modal */}
      <InvoiceModal
        order={previewOrder}
        onClose={() => setPreviewOrder(null)}
        templateOverride={useDraftTemplateInPreview ? draft : undefined}
      />
    </div>
  );
};
