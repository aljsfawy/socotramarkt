import React, { useRef } from 'react';
import {
  BadgeCheck,
  Building2,
  CheckCircle2,
  Clock,
  Download,
  FileText,
  Printer,
  XCircle,
} from 'lucide-react';
import { usePlatformSettings } from '../../contexts/PlatformSettingsContext';
import type { StoreSubscription } from '../../types/database';
import { PAYMENT_METHOD_LABELS } from '../../lib/constants';
import { formatPrice } from '../../lib/utils';
import { Modal } from '../ui/Modal';
import { Button } from '../ui/Button';

interface SubscriptionInvoiceModalProps {
  subscription: StoreSubscription | null;
  subscriberName?: string;
  onClose: () => void;
}

export const SubscriptionInvoiceModal: React.FC<SubscriptionInvoiceModalProps> = ({
  subscription,
  subscriberName,
  onClose,
}) => {
  const { identity } = usePlatformSettings();
  const printRef = useRef<HTMLDivElement>(null);

  if (!subscription) return null;

  const invoiceNo =
    subscription.invoice_number ||
    `SUB-${subscription.id.slice(0, 8).toUpperCase()}`;
  const issuedDate = new Date(
    subscription.invoice_issued_at || subscription.created_at
  ).toLocaleDateString('ar-YE', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  });
  const endsDate = subscription.ends_at
    ? new Date(subscription.ends_at).toLocaleDateString('ar-YE', {
        year: 'numeric',
        month: 'long',
        day: 'numeric',
      })
    : `لمدة ${subscription.plan?.duration_days ?? 30} يوماً بعد الاعتماد`;

  const isListing = subscription.target_type === 'listing';
  const targetTitle = isListing
    ? subscription.listing?.title || 'إعلان مميز في سوق سقطرى'
    : subscription.store?.name || 'متجر / مكتب في سوق سقطرى';
  const customerDisplay =
    subscriberName ||
    subscription.requester?.full_name ||
    subscription.store?.name ||
    'مشترك سوق سقطرى';

  const escapeHtml = (s: string) =>
    s
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');

  const handlePrintPdf = () => {
    const content = printRef.current?.innerHTML;
    if (!content) return;
    const win = window.open('', '_blank', 'width=860,height=920');
    if (!win) {
      window.print();
      return;
    }
    const safeTitle = escapeHtml(`فاتورة اشتراك رسمية ${invoiceNo} – ${identity.name_ar}`);
    win.document.write(`<!doctype html>
<html lang="ar" dir="rtl">
<head>
  <meta charset="utf-8" />
  <title>${safeTitle}</title>
  <link href="https://fonts.googleapis.com/css2?family=Tajawal:wght@400;500;700;800;900&display=swap" rel="stylesheet" />
  <style>
    * { box-sizing: border-box; font-family: 'Tajawal', system-ui, sans-serif; }
    body { margin: 0; padding: 24px; background: #fff; color: #1f2937; direction: rtl; }
    .inv-wrap { max-width: 760px; margin: 0 auto; border: 2px solid #123D32; border-radius: 18px; padding: 28px; }
    .inv-head { display: flex; justify-content: space-between; align-items: center; border-bottom: 2px solid #DCE4DF; padding-bottom: 16px; margin-bottom: 20px; }
    .inv-logo { width: 64px; height: 64px; object-fit: contain; border-radius: 14px; border: 1px solid #DCE4DF; }
    .inv-badge { display: inline-block; padding: 4px 12px; border-radius: 999px; font-size: 12px; font-weight: 800; background: #E9F5F0; color: #123D32; }
    table { width: 100%; border-collapse: collapse; margin: 18px 0; }
    th, td { border: 1px solid #DCE4DF; padding: 10px 12px; text-align: right; font-size: 13px; }
    th { background: #123D32; color: #fff; }
    .inv-total { background: #FDF5E6; border: 1px solid #E9A83A; border-radius: 12px; padding: 14px 18px; display: flex; justify-content: space-between; align-items: center; font-weight: 900; font-size: 17px; color: #123D32; }
    .inv-foot { margin-top: 22px; padding-top: 14px; border-top: 1px dashed #CBD5D1; font-size: 11px; color: #616E6A; display: flex; justify-content: space-between; }
    .receipt-img { max-height: 220px; border-radius: 10px; border: 1px solid #DCE4DF; margin-top: 10px; }
    @media print { body { padding: 0; } .no-print { display: none !important; } }
  </style>
</head>
<body>
  <div class="inv-wrap">${content}</div>
  <script>window.onload = function(){ setTimeout(function(){ window.print(); }, 350); };</script>
</body>
</html>`);
    win.document.close();
  };

  return (
    <Modal
      isOpen={Boolean(subscription)}
      onClose={onClose}
      title={`فاتورة اشتراك رسمية #${invoiceNo}`}
      subtitle="فاتورة صادرة إلكترونياً من منصة سوق سقطرى – Socotra Market"
      size="lg"
    >
      <div className="space-y-4">
        <div
          ref={printRef}
          className="rounded-2xl border border-[#DCE4DF] bg-white p-5 text-[#252B29]"
        >
          {/* Header */}
          <div className="inv-head flex flex-wrap items-center justify-between gap-4 border-b border-[#DCE4DF] pb-4">
            <div className="flex items-center gap-3">
              <img
                src={identity.logo_url || '/socotra-logo.jpg'}
                alt={identity.name_ar}
                className="inv-logo h-14 w-14 rounded-2xl border border-[#DCE4DF] object-cover"
              />
              <div>
                <h3 className="text-lg font-black text-[#123D32]">
                  {identity.name_ar}
                </h3>
                <p className="font-latin text-xs font-bold text-[#208568]">
                  {identity.name_en}
                </p>
                <p className="text-[11px] text-[#616E6A]">
                  {identity.location_label}
                </p>
              </div>
            </div>

            <div className="text-left">
              <span className="inv-badge inline-flex items-center gap-1 rounded-full bg-[#123D32] px-3 py-1 text-xs font-extrabold text-[#E9A83A]">
                <FileText className="h-3.5 w-3.5" />
                فاتورة اشتراك {isListing ? 'تمييز إعلان' : 'باقة متجر'}
              </span>
              <p className="mt-1.5 font-latin text-xs font-black text-[#123D32]">
                #{invoiceNo}
              </p>
              <p className="text-[11px] text-[#616E6A]">تاريخ الإصدار: {issuedDate}</p>
            </div>
          </div>

          {/* Status Strip */}
          <div
            className={`mt-4 flex flex-wrap items-center justify-between gap-2 rounded-xl px-4 py-2.5 text-xs font-extrabold ${
              subscription.status === 'active'
                ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                : subscription.status === 'pending'
                ? 'bg-amber-50 text-amber-800 border border-amber-200'
                : 'bg-red-50 text-red-700 border border-red-200'
            }`}
          >
            <span className="inline-flex items-center gap-1.5">
              {subscription.status === 'active' ? (
                <CheckCircle2 className="h-4 w-4 text-emerald-600" />
              ) : subscription.status === 'pending' ? (
                <Clock className="h-4 w-4 text-amber-600" />
              ) : (
                <XCircle className="h-4 w-4 text-red-600" />
              )}
              حالة الفاتورة:{' '}
              {subscription.status === 'active'
                ? 'معتمدة ومدفوعة – الاشتراك نشط'
                : subscription.status === 'pending'
                ? 'صادرة بانتظار مطابقة سند التحويل من الإدارة'
                : subscription.status === 'rejected'
                ? 'مرفوضة – يرجى مراجعة بيانات الحوالة'
                : 'منتهية الصلاحية'}
            </span>
            {subscription.status === 'active' && (
              <span className="inline-flex items-center gap-1 text-emerald-700">
                <BadgeCheck className="h-4 w-4" />
                مختومة إلكترونياً
              </span>
            )}
          </div>

          {/* Subscriber & Bank Details */}
          <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="rounded-xl border border-[#EDF2EE] bg-[#F8FAF8] p-3 text-xs">
              <p className="font-extrabold text-[#123D32]">بيانات المشترك:</p>
              <p className="mt-1 font-bold">{customerDisplay}</p>
              <p className="mt-0.5 text-[#616E6A]">
                {isListing ? 'الإعلان المشمول:' : 'المتجر / المكتب:'}{' '}
                <strong className="text-[#123D32]">{targetTitle}</strong>
              </p>
              {subscription.requester?.phone && (
                <p className="mt-0.5 font-latin text-[#616E6A]">
                  هاتف: {subscription.requester.phone}
                </p>
              )}
            </div>

            <div className="rounded-xl border border-[#EDF2EE] bg-[#F8FAF8] p-3 text-xs">
              <p className="inline-flex items-center gap-1 font-extrabold text-[#123D32]">
                <Building2 className="h-3.5 w-3.5 text-[#208568]" />
                بيانات التحويل والسند:
              </p>
              <p className="mt-1 text-[#616E6A]">
                الوسيلة:{' '}
                <strong className="text-[#123D32]">
                  {subscription.bank_account_label ||
                    PAYMENT_METHOD_LABELS[subscription.payment_method] ||
                    subscription.payment_method}
                </strong>
              </p>
              <p className="mt-0.5 text-[#616E6A]">
                رقم الحوالة / الإيداع:{' '}
                <strong className="font-latin text-[#123D32]">
                  {subscription.payment_reference || 'غير مرفق'}
                </strong>
              </p>
              <p className="mt-0.5 text-[#616E6A]">
                الصلاحية: <strong className="text-[#123D32]">{endsDate}</strong>
              </p>
            </div>
          </div>

          {/* Plan Table */}
          <div className="mt-4 overflow-x-auto">
            <table className="w-full border-collapse text-xs">
              <thead>
                <tr className="bg-[#123D32] text-white">
                  <th className="rounded-tr-xl px-3 py-2.5 text-right">الباقة والوصف</th>
                  <th className="px-3 py-2.5 text-center">المدة</th>
                  <th className="px-3 py-2.5 text-center">المميزات</th>
                  <th className="rounded-tl-xl px-3 py-2.5 text-left">المبلغ</th>
                </tr>
              </thead>
              <tbody>
                <tr className="border-b border-[#DCE4DF]">
                  <td className="px-3 py-3 font-extrabold text-[#123D32]">
                    {subscription.plan?.name_ar || 'باقة اشتراك سوق سقطرى'}
                  </td>
                  <td className="px-3 py-3 text-center font-bold">
                    {subscription.plan?.duration_days ?? 30} يوماً
                  </td>
                  <td className="px-3 py-3 text-center text-[#616E6A]">
                    {isListing
                      ? 'تمييز الإعلان في الصدارة'
                      : [
                          subscription.plan?.grants_featured_store ? 'متجر مميز' : null,
                          subscription.plan?.grants_verified_badge ? 'توثيق رسمي' : null,
                          `${subscription.plan?.featured_slots ?? 0} إعلانات مميزة`,
                        ]
                          .filter(Boolean)
                          .join(' + ')}
                  </td>
                  <td className="px-3 py-3 text-left font-latin font-black text-[#123D32]">
                    {formatPrice(subscription.amount_paid, subscription.currency)}
                  </td>
                </tr>
              </tbody>
            </table>
          </div>

          {/* Total Box */}
          <div className="inv-total mt-4 flex items-center justify-between rounded-2xl border border-[#E9A83A] bg-[#FDF5E6] px-4 py-3">
            <span className="text-sm font-black text-[#123D32]">
              الإجمالي المستحق للاشتراك:
            </span>
            <span className="font-latin text-lg font-black text-[#123D32]">
              {formatPrice(subscription.amount_paid, subscription.currency)}
            </span>
          </div>

          {/* Receipt Preview if uploaded */}
          {subscription.payment_receipt_url && (
            <div className="mt-4 rounded-xl border border-[#DCE4DF] bg-[#F8FAF8] p-3">
              <p className="mb-2 text-xs font-extrabold text-[#123D32]">
                صورة سند الاشتراك / ورقة الإيداع المرفقة:
              </p>
              <a
                href={subscription.payment_receipt_url}
                target="_blank"
                rel="noopener noreferrer"
              >
                <img
                  src={subscription.payment_receipt_url}
                  alt="سند الاشتراك"
                  className="receipt-img max-h-48 rounded-xl border border-[#DCE4DF] object-contain"
                />
              </a>
            </div>
          )}

          {/* Footer Note */}
          <div className="inv-foot mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-dashed border-[#DCE4DF] pt-3 text-[11px] text-[#616E6A]">
            <span>
              {identity.name_ar} • {identity.support_phone || 'سوق سقطرى الرسمي'}
            </span>
            <span className="font-latin">https://socotra-markting.com</span>
          </div>
        </div>

        {/* Actions */}
        <div className="flex flex-wrap items-center justify-end gap-2">
          <Button variant="outline" size="sm" onClick={onClose}>
            إغلاق
          </Button>
          <Button
            variant="primary"
            size="sm"
            onClick={handlePrintPdf}
            icon={<Printer className="h-4 w-4" />}
          >
            طباعة الفاتورة
          </Button>
          <Button
            variant="accent"
            size="sm"
            onClick={handlePrintPdf}
            icon={<Download className="h-4 w-4" />}
          >
            حفظ / تنزيل PDF
          </Button>
        </div>
      </div>
    </Modal>
  );
};
