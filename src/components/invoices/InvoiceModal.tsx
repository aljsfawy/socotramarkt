import React from 'react';
import { BadgeCheck, Download, FileCheck2, Printer } from 'lucide-react';
import type { Order } from '../../types/database';
import {
  usePlatformSettings,
  type InvoiceTemplateSettings,
  type SiteIdentitySettings,
} from '../../contexts/PlatformSettingsContext';
import { formatFullDate, formatPrice } from '../../lib/utils';
import { PAYMENT_METHOD_LABELS } from '../../lib/constants';
import { Modal } from '../ui/Modal';
import { Button } from '../ui/Button';

interface InvoiceModalProps {
  order: Order | null;
  onClose: () => void;
  templateOverride?: InvoiceTemplateSettings;
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function buildPrintableInvoiceHtml(
  order: Order,
  identity: SiteIdentitySettings,
  tpl: InvoiceTemplateSettings
): string {
  const rawLogoSrc = tpl.logo_url || identity.logo_url || '/socotra-logo.jpg';
  const logoSrc =
    rawLogoSrc.startsWith('/') && typeof window !== 'undefined'
      ? `${window.location.origin}${rawLogoSrc}`
      : rawLogoSrc;
  const invNo = order.invoice_number || `INV-${order.order_number}`;
  const isApproved = order.invoice_status === 'approved';
  const sellerName =
    order.store?.name || order.seller?.full_name || identity.name_ar;

  const itemsRows = (order.items ?? [])
    .map(
      (it, idx) => `
      <tr>
        <td style="padding:10px 12px;border-bottom:1px solid #DCE4DF;text-align:center;">${idx + 1}</td>
        <td style="padding:10px 12px;border-bottom:1px solid #DCE4DF;font-weight:700;color:#123D32;">${escapeHtml(it.title)}</td>
        <td style="padding:10px 12px;border-bottom:1px solid #DCE4DF;text-align:center;font-family:Inter,sans-serif;">${it.quantity}</td>
        <td style="padding:10px 12px;border-bottom:1px solid #DCE4DF;text-align:left;font-family:Inter,sans-serif;">${escapeHtml(formatPrice(it.unit_price, it.currency))}</td>
        <td style="padding:10px 12px;border-bottom:1px solid #DCE4DF;text-align:left;font-weight:800;font-family:Inter,sans-serif;color:#123D32;">${escapeHtml(formatPrice(it.unit_price * it.quantity, it.currency))}</td>
      </tr>`
    )
    .join('');

  const logoHtml = logoSrc
    ? `<img src="${escapeHtml(logoSrc)}" alt="${escapeHtml(identity.name_ar)}" style="width:78px;height:62px;object-fit:contain;border-radius:14px;border:2px solid rgba(233,168,58,0.55);background:#06120E;padding:3px;" />`
    : `<div style="width:62px;height:62px;border-radius:14px;background:rgba(255,255,255,0.14);border:2px solid #E9A83A;display:flex;align-items:center;justify-content:center;color:#E9A83A;font-size:24px;font-weight:900;">س</div>`;

  const agreementHtml = escapeHtml(tpl.agreement_terms).replace(/\n/g, '<br/>');

  return `<!doctype html>
<html lang="ar" dir="rtl">
<head>
  <meta charset="UTF-8" />
  <title>${escapeHtml(tpl.header_title)} - ${escapeHtml(invNo)}</title>
  <link href="https://fonts.googleapis.com/css2?family=Inter:wght@600;700;800&family=Tajawal:wght@400;500;700;800;900&display=swap" rel="stylesheet" />
  <style>
    * { box-sizing: border-box; }
    body {
      margin: 0;
      padding: 20px;
      background: #F6F7F5;
      color: #252B29;
      font-family: 'Tajawal', 'Inter', sans-serif;
      -webkit-print-color-adjust: exact !important;
      print-color-adjust: exact !important;
    }
    .sheet {
      max-width: 820px;
      margin: 0 auto;
      background: #FFFFFF;
      border: 1px solid #DCE4DF;
      border-radius: 18px;
      overflow: hidden;
    }
    .header {
      background: linear-gradient(135deg, #123D32, #208568);
      color: #FFFFFF;
      padding: 24px 28px;
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 16px;
    }
    .content { padding: 24px 28px; }
    .meta-grid {
      display: grid;
      grid-template-columns: repeat(4, 1fr);
      gap: 10px;
      background: #F6F7F5;
      border: 1px solid #DCE4DF;
      border-radius: 12px;
      padding: 12px 14px;
      margin-bottom: 18px;
    }
    .parties {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 14px;
      margin-bottom: 20px;
    }
    .party-box {
      border: 1px solid #DCE4DF;
      border-radius: 12px;
      padding: 14px;
      background: #FFFFFF;
    }
    table { width: 100%; border-collapse: collapse; margin-bottom: 18px; font-size: 13px; }
    th {
      background: #123D32;
      color: #FFFFFF;
      padding: 10px 12px;
      font-weight: 800;
    }
    .total-box {
      display: flex;
      justify-content: space-between;
      align-items: center;
      background: #E9F5F0;
      border: 2px solid #208568;
      border-radius: 14px;
      padding: 14px 18px;
      margin-bottom: 20px;
    }
    .agreement {
      background: #F9FAF9;
      border: 1px solid #DCE4DF;
      border-right: 4px solid #E9A83A;
      border-radius: 12px;
      padding: 14px 16px;
      font-size: 12px;
      line-height: 1.85;
      margin-bottom: 20px;
    }
    .stamp {
      display: inline-flex;
      align-items: center;
      gap: 8px;
      border: 2px dashed ${isApproved ? '#208568' : '#D97706'};
      background: ${isApproved ? '#E9F5F0' : '#FEF3C7'};
      color: ${isApproved ? '#123D32' : '#92400E'};
      border-radius: 14px;
      padding: 10px 16px;
      font-weight: 800;
      font-size: 13px;
    }
    .sigs {
      display: grid;
      grid-template-columns: repeat(3, 1fr);
      gap: 16px;
      margin-top: 22px;
      padding-top: 16px;
      border-top: 1px dashed #C5D2CC;
      text-align: center;
      font-size: 12px;
    }
    .sig-line { margin-top: 32px; border-top: 1px solid #8DA098; padding-top: 6px; font-weight: 700; color: #123D32; }
    .footer {
      background: #F6F7F5;
      border-top: 1px solid #DCE4DF;
      padding: 12px 24px;
      text-align: center;
      font-size: 11px;
      color: #616E6A;
    }
    @page { size: A4; margin: 10mm; }
    @media print {
      body { background: #FFFFFF; padding: 0; }
      .sheet { border: none; border-radius: 0; }
      .no-print { display: none !important; }
    }
  </style>
</head>
<body>
  <div class="no-print" style="max-width:820px;margin:0 auto 14px;display:flex;justify-content:flex-end;gap:10px;">
    <button onclick="window.print()" style="background:#123D32;color:#fff;border:none;padding:10px 20px;border-radius:10px;font-family:Tajawal,sans-serif;font-weight:800;cursor:pointer;">
      حفظ / طباعة الفاتورة (PDF)
    </button>
  </div>

  <div class="sheet">
    <div class="header">
      <div style="display:flex;align-items:center;gap:14px;">
        ${logoHtml}
        <div>
          <div style="font-size:22px;font-weight:900;">${escapeHtml(identity.name_ar)}</div>
          <div style="font-family:Inter,sans-serif;font-size:12px;color:#E9A83A;font-weight:700;letter-spacing:1px;">${escapeHtml(identity.name_en)}</div>
          <div style="font-size:11px;opacity:0.85;margin-top:3px;">${escapeHtml(tpl.subtitle)}</div>
        </div>
      </div>
      <div style="text-align:left;">
        <div style="font-size:18px;font-weight:900;color:#E9A83A;">${escapeHtml(tpl.header_title)}</div>
        <div style="font-family:Inter,sans-serif;font-size:12px;margin-top:4px;">${escapeHtml(invNo)}</div>
        ${tpl.registration_no ? `<div style="font-family:Inter,sans-serif;font-size:10px;opacity:0.8;">Ref: ${escapeHtml(tpl.registration_no)}</div>` : ''}
      </div>
    </div>

    <div class="content">
      <div class="meta-grid">
        <div>
          <div style="font-size:10px;color:#616E6A;font-weight:700;">رقم الفاتورة</div>
          <div style="font-family:Inter,sans-serif;font-size:12px;font-weight:800;color:#123D32;">${escapeHtml(invNo)}</div>
        </div>
        <div>
          <div style="font-size:10px;color:#616E6A;font-weight:700;">رقم الطلب</div>
          <div style="font-family:Inter,sans-serif;font-size:12px;font-weight:800;color:#123D32;">#${escapeHtml(order.order_number)}</div>
        </div>
        <div>
          <div style="font-size:10px;color:#616E6A;font-weight:700;">تاريخ البيع</div>
          <div style="font-size:11px;font-weight:700;color:#252B29;">${escapeHtml(formatFullDate(order.confirmed_at || order.created_at))}</div>
        </div>
        <div>
          <div style="font-size:10px;color:#616E6A;font-weight:700;">حالة الفاتورة</div>
          <div style="font-size:12px;font-weight:900;color:${isApproved ? '#15803D' : '#B45309'};">${isApproved ? '✓ معتمدة ومصروفة' : 'بانتظار اعتماد المدير'}</div>
        </div>
      </div>

      <div class="parties">
        <div class="party-box">
          <div style="font-size:11px;color:#208568;font-weight:800;margin-bottom:6px;">بيانات المنصة والبائع</div>
          <div style="font-size:14px;font-weight:800;color:#123D32;">${escapeHtml(sellerName)}</div>
          <div style="font-size:12px;color:#616E6A;margin-top:4px;">${escapeHtml(tpl.company_address)}</div>
          <div style="font-size:11px;color:#616E6A;margin-top:3px;font-family:Inter,sans-serif;">${escapeHtml(tpl.company_phone || identity.support_phone)} • ${escapeHtml(tpl.company_email || identity.support_email)}</div>
        </div>
        <div class="party-box">
          <div style="font-size:11px;color:#208568;font-weight:800;margin-bottom:6px;">بيانات المشتري</div>
          <div style="font-size:14px;font-weight:800;color:#123D32;">${escapeHtml(order.customer_name)}</div>
          <div style="font-size:12px;color:#616E6A;margin-top:4px;font-family:Inter,sans-serif;">هاتف: ${escapeHtml(order.customer_phone)}</div>
          ${order.delivery_address ? `<div style="font-size:12px;color:#616E6A;margin-top:3px;">العنوان: ${escapeHtml(order.delivery_address)}</div>` : ''}
          ${order.payment_method ? `<div style="font-size:11px;color:#123D32;font-weight:700;margin-top:4px;">الدفع: ${escapeHtml(PAYMENT_METHOD_LABELS[order.payment_method])}${order.payment_reference ? ` (${escapeHtml(order.payment_reference)})` : ''}</div>` : ''}
        </div>
      </div>

      <table>
        <thead>
          <tr>
            <th style="width:45px;text-align:center;">#</th>
            <th style="text-align:right;">البيان / المنتج</th>
            <th style="width:70px;text-align:center;">الكمية</th>
            <th style="width:120px;text-align:left;">سعر الوحدة</th>
            <th style="width:130px;text-align:left;">الإجمالي</th>
          </tr>
        </thead>
        <tbody>
          ${itemsRows}
        </tbody>
      </table>

      <div class="total-box">
        <div>
          <div style="font-size:13px;font-weight:800;color:#123D32;">الإجمالي النهائي المدفوع / المتفق عليه (تم البيع)</div>
          ${order.invoice_admin_notes ? `<div style="font-size:11px;color:#616E6A;margin-top:2px;">ملاحظة الإدارة: ${escapeHtml(order.invoice_admin_notes)}</div>` : ''}
        </div>
        <div style="font-family:Inter,sans-serif;font-size:22px;font-weight:900;color:#123D32;">
          ${escapeHtml(formatPrice(order.total_amount, order.currency))}
        </div>
      </div>

      <div class="agreement">
        <div style="font-size:13px;font-weight:900;color:#123D32;margin-bottom:6px;">${escapeHtml(tpl.agreement_title)}</div>
        <div>${agreementHtml}</div>
      </div>

      ${
        tpl.show_stamp
          ? `<div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:12px;">
              <div class="stamp">
                <span>${isApproved ? '✔' : '⏳'}</span>
                <span>${isApproved ? escapeHtml(tpl.stamp_text) : 'مسودة فاتورة – بانتظار اعتماد مدير المنصة'}</span>
              </div>
              ${order.invoice_approved_at ? `<div style="font-size:11px;color:#616E6A;">تاريخ اعتماد الصرف: <strong>${escapeHtml(formatFullDate(order.invoice_approved_at))}</strong></div>` : ''}
            </div>`
          : ''
      }

      ${
        tpl.show_signatures
          ? `<div class="sigs">
              <div><div class="sig-line">اعتماد مدير منصة ${escapeHtml(identity.name_ar)}</div></div>
              <div><div class="sig-line">توقيع البائع / المتجر</div></div>
              <div><div class="sig-line">توقيع المشتري</div></div>
            </div>`
          : ''
      }
    </div>

    <div class="footer">${escapeHtml(tpl.footer_note)}</div>
  </div>

  <script>
    window.onload = function() {
      setTimeout(function() { window.print(); }, 450);
    };
  </script>
</body>
</html>`;
}

export const InvoiceModal: React.FC<InvoiceModalProps> = ({
  order,
  onClose,
  templateOverride,
}) => {
  const { identity, invoiceTemplate } = usePlatformSettings();
  const tpl = templateOverride || invoiceTemplate;

  if (!order) return null;

  const rawLogoSrc = tpl.logo_url || identity.logo_url || '/socotra-logo.jpg';
  const logoSrc =
    rawLogoSrc.startsWith('/') && typeof window !== 'undefined'
      ? `${window.location.origin}${rawLogoSrc}`
      : rawLogoSrc;
  const invNo = order.invoice_number || `INV-${order.order_number}`;
  const isApproved = order.invoice_status === 'approved';
  const sellerName =
    order.store?.name || order.seller?.full_name || identity.name_ar;

  const handleDownloadPdf = () => {
    const html = buildPrintableInvoiceHtml(order, identity, tpl);
    const win = window.open('', '_blank', 'width=900,height=950');
    if (!win) {
      window.alert('يرجى السماح بالنوافذ المنبثقة لطباعة وتحميل الفاتورة PDF');
      return;
    }
    win.document.open();
    win.document.write(html);
    win.document.close();
  };

  return (
    <Modal
      isOpen={Boolean(order)}
      onClose={onClose}
      title={`معاينة الفاتورة الرسمية (${invNo})`}
      subtitle={
        isApproved
          ? 'معتمدة ومصروفة رسمياً من إدارة المنصة وجاهزة للتحميل PDF'
          : 'معاينة مسودة الفاتورة (بانتظار اعتماد صرفها من مدير المنصة)'
      }
      size="xl"
    >
      <div className="space-y-5">
        {/* Action Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#C5E3D6] bg-[#E9F5F0] p-3.5">
          <div className="flex items-center gap-2 text-xs font-extrabold text-[#123D32]">
            <FileCheck2 className="h-5 w-5 text-[#208568]" />
            <span>
              {isApproved
                ? 'هذه الفاتورة معتمدة رسمياً ومختومة من مدير المنصة.'
                : 'ملاحظة: هذه المعاينة ستُختم رسمياً فور تأكيد صرفها من مدير المنصة.'}
            </span>
          </div>
          <Button
            variant="primary"
            size="sm"
            onClick={handleDownloadPdf}
            icon={<Download className="h-4 w-4" />}
          >
            تحميل / طباعة PDF
          </Button>
        </div>

        {/* Live Official Invoice Preview */}
        <div className="overflow-hidden rounded-2xl border border-[#DCE4DF] bg-white shadow-soft">
          {/* Header */}
          <div className="flex flex-wrap items-center justify-between gap-4 bg-gradient-to-l from-[#123D32] to-[#208568] p-6 text-white">
            <div className="flex items-center gap-3.5">
              <div className="flex h-14 w-20 shrink-0 items-center justify-center overflow-hidden rounded-2xl border-2 border-[#E9A83A]/50 bg-[#06120E] p-1">
                {logoSrc ? (
                  <img
                    src={logoSrc}
                    alt={identity.name_ar}
                    className="h-full w-full object-contain"
                  />
                ) : (
                  <span className="text-xl font-black text-[#E9A83A]">س</span>
                )}
              </div>
              <div>
                <h3 className="text-xl font-black">{identity.name_ar}</h3>
                <p className="font-latin text-xs font-bold text-[#E9A83A]">
                  {identity.name_en}
                </p>
                <p className="mt-0.5 text-[11px] text-white/80">{tpl.subtitle}</p>
              </div>
            </div>
            <div className="text-left">
              <p className="text-base font-black text-[#E9A83A]">
                {tpl.header_title}
              </p>
              <p className="font-latin text-xs font-bold">{invNo}</p>
              {tpl.registration_no && (
                <p className="font-latin text-[10px] text-white/75">
                  Ref: {tpl.registration_no}
                </p>
              )}
            </div>
          </div>

          <div className="space-y-5 p-6">
            {/* Parties */}
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="rounded-xl border border-[#DCE4DF] p-4 text-xs">
                <p className="font-extrabold text-[#208568]">
                  بيانات البائع والمنصة
                </p>
                <p className="mt-1 text-sm font-black text-[#123D32]">
                  {sellerName}
                </p>
                <p className="mt-1 text-[#616E6A]">{tpl.company_address}</p>
                <p className="mt-1 font-latin text-[#616E6A]">
                  {tpl.company_phone || identity.support_phone} •{' '}
                  {tpl.company_email || identity.support_email}
                </p>
              </div>

              <div className="rounded-xl border border-[#DCE4DF] p-4 text-xs">
                <p className="font-extrabold text-[#208568]">بيانات المشتري</p>
                <p className="mt-1 text-sm font-black text-[#123D32]">
                  {order.customer_name}
                </p>
                <p className="mt-1 font-latin text-[#616E6A]">
                  الهاتف: {order.customer_phone}
                </p>
                {order.delivery_address && (
                  <p className="mt-1 text-[#616E6A]">
                    العنوان: {order.delivery_address}
                  </p>
                )}
                {order.payment_method && (
                  <p className="mt-1 font-bold text-[#123D32]">
                    طريقة الدفع: {PAYMENT_METHOD_LABELS[order.payment_method]}
                    {order.payment_reference ? (
                      <span className="mr-1 font-latin text-[#208568]">
                        ({order.payment_reference})
                      </span>
                    ) : null}
                  </p>
                )}
              </div>
            </div>

            {/* Items Table */}
            <div className="overflow-x-auto rounded-xl border border-[#DCE4DF]">
              <table className="w-full text-right text-xs">
                <thead className="bg-[#123D32] text-white">
                  <tr>
                    <th className="px-3 py-2.5">#</th>
                    <th className="px-3 py-2.5">البيان / المنتج</th>
                    <th className="px-3 py-2.5 text-center">الكمية</th>
                    <th className="px-3 py-2.5 text-left">سعر الوحدة</th>
                    <th className="px-3 py-2.5 text-left">الإجمالي</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EDF2EE]">
                  {(order.items ?? []).map((it, idx) => (
                    <tr key={it.id}>
                      <td className="px-3 py-2.5 font-latin">{idx + 1}</td>
                      <td className="px-3 py-2.5 font-bold text-[#123D32]">
                        {it.title}
                      </td>
                      <td className="px-3 py-2.5 text-center font-latin">
                        {it.quantity}
                      </td>
                      <td className="px-3 py-2.5 text-left font-latin">
                        {formatPrice(it.unit_price, it.currency)}
                      </td>
                      <td className="px-3 py-2.5 text-left font-latin font-extrabold text-[#123D32]">
                        {formatPrice(it.unit_price * it.quantity, it.currency)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Total */}
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border-2 border-[#208568] bg-[#E9F5F0] px-4 py-3">
              <span className="text-sm font-extrabold text-[#123D32]">
                الإجمالي النهائي (تم البيع)
              </span>
              <span className="font-latin text-xl font-black text-[#123D32]">
                {formatPrice(order.total_amount, order.currency)}
              </span>
            </div>

            {/* Official Agreement */}
            <div className="rounded-xl border border-[#DCE4DF] border-r-4 border-r-[#E9A83A] bg-[#F9FAF9] p-4 text-xs">
              <p className="mb-1.5 font-black text-[#123D32]">
                {tpl.agreement_title}
              </p>
              <p className="whitespace-pre-line leading-7 text-[#252B29]">
                {tpl.agreement_terms}
              </p>
            </div>

            {/* Stamp */}
            {tpl.show_stamp && (
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div
                  className={`inline-flex items-center gap-2 rounded-xl border-2 border-dashed px-4 py-2 text-xs font-extrabold ${
                    isApproved
                      ? 'border-[#208568] bg-[#E9F5F0] text-[#123D32]'
                      : 'border-amber-400 bg-amber-50 text-amber-800'
                  }`}
                >
                  <BadgeCheck className="h-4 w-4 text-[#208568]" />
                  <span>
                    {isApproved
                      ? tpl.stamp_text
                      : 'مسودة فاتورة – بانتظار اعتماد مدير المنصة'}
                  </span>
                </div>
                {order.invoice_approved_at && (
                  <span className="text-[11px] text-[#616E6A]">
                    تاريخ اعتماد الصرف:{' '}
                    <strong>{formatFullDate(order.invoice_approved_at)}</strong>
                  </span>
                )}
              </div>
            )}

            {/* Signatures */}
            {tpl.show_signatures && (
              <div className="grid grid-cols-3 gap-4 border-t border-dashed border-[#C5D2CC] pt-4 text-center text-xs font-bold text-[#123D32]">
                <div className="pt-5 border-b border-[#8DA098] pb-1">
                  اعتماد مدير المنصة
                </div>
                <div className="pt-5 border-b border-[#8DA098] pb-1">
                  توقيع البائع / المتجر
                </div>
                <div className="pt-5 border-b border-[#8DA098] pb-1">
                  توقيع المشتري
                </div>
              </div>
            )}
          </div>

          <div className="border-t border-[#DCE4DF] bg-[#F6F7F5] px-5 py-3 text-center text-[11px] text-[#616E6A]">
            {tpl.footer_note}
          </div>
        </div>

        <div className="flex justify-end gap-2">
          <Button variant="outline" onClick={onClose}>
            إغلاق
          </Button>
          <Button
            variant="accent"
            onClick={handleDownloadPdf}
            icon={<Printer className="h-4 w-4" />}
          >
            تحميل وحفظ الفاتورة PDF
          </Button>
        </div>
      </div>
    </Modal>
  );
};
