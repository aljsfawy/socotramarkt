import React, { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { useNavigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Camera,
  CheckCircle2,
  CreditCard,
  Minus,
  Plus,
  ShoppingCart,
  Tag,
  Trash2,
  X,
} from 'lucide-react';
import { useCart } from '../../contexts/CartContext';
import { useAuth } from '../../contexts/AuthContext';
import { useToast } from '../../contexts/ToastContext';
import { createOrdersFromCart } from '../../services/ordersService';
import { validateCouponCode } from '../../services/growthService';
import {
  compressLogoImage,
  uploadStoreMediaFile,
} from '../../services/storesService';
import type { CurrencyType, PaymentMethod, StoreDeal } from '../../types/database';
import { PAYMENT_METHOD_LABELS } from '../../lib/constants';
import { formatPrice } from '../../lib/utils';
import { Button } from '../ui/Button';
import { MARKET_EASE } from '../motion/MotionPrimitives';
import { SOCOTRA_SECTIONS_BANNER } from '../../lib/sectionVisuals';

export const CartDrawer: React.FC = () => {
  const {
    items,
    totalCount,
    drawerOpen,
    closeDrawer,
    updateQuantity,
    removeFromCart,
    clearCart,
  } = useCart();
  const { user, profile } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();

  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [deliveryAddress, setDeliveryAddress] = useState('');
  const [notes, setNotes] = useState('');
  const [paymentMethod, setPaymentMethod] =
    useState<PaymentMethod>('cash_on_delivery');
  const [paymentReference, setPaymentReference] = useState('');
  const [paymentReceiptUrl, setPaymentReceiptUrl] = useState('');
  const [uploadingReceipt, setUploadingReceipt] = useState(false);
  const [couponInput, setCouponInput] = useState('');
  const [appliedCoupon, setAppliedCoupon] = useState<StoreDeal | null>(null);
  const [checkingCoupon, setCheckingCoupon] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (profile) {
      setCustomerName((v) => v || profile.full_name || '');
      setCustomerPhone((v) => v || profile.phone || '');
    }
  }, [profile]);

  const totalsByCurrency = useMemo(() => {
    const map = new Map<CurrencyType, number>();
    for (const item of items) {
      const unitMultiplier =
        appliedCoupon &&
        appliedCoupon.discount_percent > 0 &&
        item.storeId === appliedCoupon.store_id
          ? 1 - appliedCoupon.discount_percent / 100
          : 1;
      map.set(
        item.currency,
        (map.get(item.currency) ?? 0) +
          Math.round(item.unitPrice * unitMultiplier) * item.quantity
      );
    }
    return Array.from(map.entries());
  }, [items, appliedCoupon]);

  const handleApplyCoupon = async () => {
    if (!couponInput.trim()) return;
    setCheckingCoupon(true);
    try {
      const deal = await validateCouponCode(couponInput);
      if (!deal) {
        toast.error('كود الخصم غير صالح أو منتهي الصلاحية');
        setAppliedCoupon(null);
      } else {
        setAppliedCoupon(deal);
        toast.success(
          `تم تطبيق كود ${deal.coupon_code} (خصم ${deal.discount_percent}%)`
        );
      }
    } finally {
      setCheckingCoupon(false);
    }
  };

  const handleUploadReceipt = async (file: File | undefined) => {
    if (!file || !user?.id) return;
    if (!file.type.startsWith('image/') && !/\.(png|jpe?g|webp)$/i.test(file.name)) {
      toast.error('يرجى اختيار صورة سند صالحة (JPG / PNG / WebP)');
      return;
    }
    setUploadingReceipt(true);
    try {
      const { file: optimized, dataUrl } = await compressLogoImage(file, 720);
      try {
        const { publicUrl } = await uploadStoreMediaFile(
          user.id,
          'payment-receipt',
          optimized
        );
        setPaymentReceiptUrl(publicUrl);
      } catch {
        setPaymentReceiptUrl(dataUrl);
      }
      toast.success('تم إرفاق صورة سند التحويل بنجاح');
    } catch {
      toast.error('تعذر قراءة صورة سند التحويل');
    } finally {
      setUploadingReceipt(false);
    }
  };

  const handleCheckout = async (e: React.FormEvent) => {
    e.preventDefault();
    if (items.length === 0) return;

    if (!user?.id) {
      closeDrawer();
      toast.info('سجّل دخولك أولاً لإتمام الطلب');
      navigate('/auth', { state: { from: window.location.pathname } });
      return;
    }

    if (customerName.trim().length < 2 || customerPhone.trim().length < 7) {
      toast.error('يرجى إدخال اسمك ورقم هاتفك الصحيح للتواصل والتوصيل');
      return;
    }

    setSubmitting(true);
    try {
      const effectiveItems = items.map((item) => {
        if (
          appliedCoupon &&
          appliedCoupon.discount_percent > 0 &&
          item.storeId === appliedCoupon.store_id
        ) {
          return {
            ...item,
            unitPrice: Math.round(
              item.unitPrice * (1 - appliedCoupon.discount_percent / 100)
            ),
          };
        }
        return item;
      });
      const couponNote = appliedCoupon?.coupon_code
        ? `[كود خصم: ${appliedCoupon.coupon_code} -${appliedCoupon.discount_percent}%] `
        : '';
      const orders = await createOrdersFromCart({
        customerId: user.id,
        customerName,
        customerPhone,
        deliveryAddress,
        notes: `${couponNote}${notes}`.trim(),
        paymentMethod,
        paymentReference:
          paymentMethod === 'cash_on_delivery' ? undefined : paymentReference,
        paymentReceiptUrl:
          paymentMethod === 'cash_on_delivery' ? undefined : paymentReceiptUrl,
        items: effectiveItems,
      });
      clearCart();
      setNotes('');
      setCouponInput('');
      setAppliedCoupon(null);
      setPaymentMethod('cash_on_delivery');
      setPaymentReference('');
      setPaymentReceiptUrl('');
      closeDrawer();
      toast.success(
        `تم إرسال ${orders.length > 1 ? `${orders.length} طلبات` : 'طلبك'} وحجز الكمية بنجاح!`,
        'تم حجز الكمية باسمك فوراً وإشعار صاحب المتجر لتأكيد البيع، ولن يتمكن عميل آخر من طلب نفس الكمية المحجوزة.'
      );
      navigate('/dashboard?tab=orders');
    } catch (err) {
      toast.error(
        'تعذر إرسال الطلب',
        err instanceof Error ? err.message : undefined
      );
    } finally {
      setSubmitting(false);
    }
  };

  if (typeof document === 'undefined') return null;

  return createPortal(
    <AnimatePresence>
      {drawerOpen && (
        <div className="fixed inset-0 z-[90] flex items-end sm:items-stretch">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={closeDrawer}
            className="fixed inset-0 bg-[#071D17]/65 backdrop-blur-md"
          />

          <motion.aside
            initial={{ opacity: 0, y: 40 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 40 }}
            transition={{ duration: 0.28, ease: MARKET_EASE }}
            className="relative z-10 flex max-h-[92dvh] w-full flex-col overflow-hidden rounded-t-[30px] border border-white/90 bg-[#F7FAF8] shadow-[0_24px_64px_rgba(7,35,20,0.36)] sm:mr-auto sm:h-full sm:max-h-none sm:max-w-md sm:rounded-none sm:rounded-r-[32px]"
          >
            {/* Signature Scenic Top-Left Socotra Header */}
            <div className="relative shrink-0 overflow-hidden bg-white px-5 pt-4 pb-3.5 sm:pt-5 sm:pb-4">
              <div
                aria-hidden="true"
                className="pointer-events-none absolute left-0 top-0 h-full w-[48%] overflow-hidden"
                style={{ borderBottomRightRadius: '60px' }}
              >
                <img
                  src={SOCOTRA_SECTIONS_BANNER}
                  alt=""
                  className="h-full w-full object-cover object-[18%_30%]"
                />
                <div
                  className="absolute inset-0"
                  style={{
                    background:
                      'linear-gradient(90deg, rgba(255,255,255,0.04) 0%, rgba(255,255,255,0.22) 55%, rgba(255,255,255,0.96) 96%, #FFFFFF 100%)',
                  }}
                />
                <div
                  className="absolute inset-0"
                  style={{
                    background:
                      'linear-gradient(180deg, rgba(255,255,255,0) 65%, rgba(255,255,255,0.94) 100%)',
                  }}
                />
              </div>

              <div className="relative z-10 flex items-start justify-between gap-3">
                <div className="flex items-start gap-2.5">
                  <button
                    type="button"
                    onClick={closeDrawer}
                    aria-label="إغلاق السلة"
                    className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#0D4F28] text-white shadow-md transition hover:bg-[#093A1D] active:scale-90"
                  >
                    <X className="h-4.5 w-4.5 stroke-[2.5]" />
                  </button>
                  <div className="pt-0.5">
                    <h2 className="flex items-center gap-1.5 text-[18px] font-black text-[#0D4F28]">
                      <ShoppingCart className="h-4.5 w-4.5 text-[#14813B]" />
                      سلة المشتريات ({totalCount})
                    </h2>
                    <div className="mt-1 h-[3px] w-14 rounded-full bg-gradient-to-l from-[#1E9E46] to-[#6BC644]" />
                    <p className="mt-1 text-[11px] font-semibold text-[#5E7068]">
                      اطلب مباشرة من المتاجر الموثقة في سقطرى
                    </p>
                  </div>
                </div>
              </div>
            </div>

            {/* Body */}
            <div className="flex-1 overflow-y-auto p-5">
              {items.length === 0 ? (
                <div className="flex h-full flex-col items-center justify-center text-center">
                  <div className="mb-3 flex h-16 w-16 items-center justify-center rounded-3xl bg-[#E9F5F0] text-[#208568]">
                    <ShoppingCart className="h-8 w-8" />
                  </div>
                  <p className="text-base font-extrabold text-[#123D32]">
                    سلة المشتريات فارغة
                  </p>
                  <p className="mt-1 max-w-xs text-xs text-[#616E6A]">
                    أضف المنتجات من المتاجر أو من إعلانات السوق الرئيسية لإرسال
                    طلبك بسهولة.
                  </p>
                </div>
              ) : (
                <div className="space-y-4">
                  {items.map((item) => (
                    <div
                      key={item.key}
                      className="flex gap-3 rounded-2xl border border-[#DCE4DF] bg-[#F9FAF9] p-3"
                    >
                      <div className="h-16 w-16 shrink-0 overflow-hidden rounded-xl bg-[#EEF3EF]">
                        {item.imageUrl ? (
                          <img
                            src={item.imageUrl}
                            alt={item.title}
                            className="h-full w-full object-cover"
                          />
                        ) : (
                          <div className="flex h-full items-center justify-center text-[10px] text-[#7D8A86]">
                            بدون صورة
                          </div>
                        )}
                      </div>

                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-extrabold text-[#123D32]">
                          {item.title}
                        </p>
                        <p className="text-[11px] font-semibold text-[#208568]">
                          {item.storeName}
                        </p>
                        <div className="mt-2 flex items-center justify-between gap-2">
                          <span className="font-latin text-xs font-black text-[#123D32]">
                            {formatPrice(
                              item.unitPrice * item.quantity,
                              item.currency
                            )}
                          </span>

                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() =>
                                updateQuantity(item.key, item.quantity - 1)
                              }
                              className="flex h-6 w-6 items-center justify-center rounded-lg border border-[#DCE4DF] bg-white text-[#123D32] hover:bg-[#E9F5F0]"
                            >
                              <Minus className="h-3 w-3" />
                            </button>
                            <span className="w-6 text-center font-latin text-xs font-bold">
                              {item.quantity}
                            </span>
                            <button
                              type="button"
                              disabled={item.quantity >= item.maxQuantity}
                              onClick={() =>
                                updateQuantity(item.key, item.quantity + 1)
                              }
                              className="flex h-6 w-6 items-center justify-center rounded-lg border border-[#DCE4DF] bg-white text-[#123D32] hover:bg-[#E9F5F0] disabled:opacity-40"
                            >
                              <Plus className="h-3 w-3" />
                            </button>
                            <button
                              type="button"
                              onClick={() => removeFromCart(item.key)}
                              aria-label="حذف من السلة"
                              className="mr-1 rounded-lg p-1 text-red-600 hover:bg-red-50"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </div>
                      </div>
                    </div>
                  ))}

                  {/* Checkout Form */}
                  <form
                    id="cart-checkout-form"
                    onSubmit={handleCheckout}
                    className="space-y-3 border-t border-[#DCE4DF] pt-4"
                  >
                    <p className="text-xs font-extrabold text-[#123D32]">
                      بيانات إتمام الطلب والتواصل
                    </p>
                    <input
                      type="text"
                      required
                      value={customerName}
                      onChange={(e) => setCustomerName(e.target.value)}
                      placeholder="اسمك الكامل *"
                      className="input-field"
                    />
                    <input
                      type="tel"
                      required
                      value={customerPhone}
                      onChange={(e) => setCustomerPhone(e.target.value)}
                      placeholder="رقم الجوال للتواصل *"
                      dir="ltr"
                      className="input-field font-latin text-right"
                    />
                    <input
                      type="text"
                      value={deliveryAddress}
                      onChange={(e) => setDeliveryAddress(e.target.value)}
                      placeholder="المنطقة / العنوان في سقطرى (اختياري)"
                      className="input-field"
                    />
                    <textarea
                      rows={2}
                      value={notes}
                      onChange={(e) => setNotes(e.target.value)}
                      placeholder="ملاحظات إضافية للبائع (اختياري)"
                      className="input-field"
                    />

                    {/* Coupon Code Input */}
                    <div className="rounded-2xl border border-dashed border-[#208568]/50 bg-[#E9F5F0]/50 p-3">
                      <label className="mb-1.5 flex items-center gap-1.5 text-xs font-extrabold text-[#123D32]">
                        <Tag className="h-3.5 w-3.5 text-[#E9A83A]" />
                        هل لديك كود خصم من عروض اليوم؟
                      </label>
                      <div className="flex gap-2">
                        <input
                          type="text"
                          value={couponInput}
                          onChange={(e) => setCouponInput(e.target.value.toUpperCase())}
                          placeholder="مثال: SOCOTRA20"
                          dir="ltr"
                          className="input-field bg-white font-latin text-xs uppercase"
                        />
                        <Button
                          type="button"
                          variant="primary"
                          size="sm"
                          loading={checkingCoupon}
                          onClick={handleApplyCoupon}
                        >
                          تطبيق
                        </Button>
                      </div>
                      {appliedCoupon && (
                        <div className="mt-2 flex items-center justify-between text-[11px] font-extrabold text-emerald-700">
                          <span>
                            ✓ تم تفعيل {appliedCoupon.coupon_code} (-{appliedCoupon.discount_percent}%)
                          </span>
                          <button
                            type="button"
                            onClick={() => {
                              setAppliedCoupon(null);
                              setCouponInput('');
                            }}
                            className="text-red-600 hover:underline"
                          >
                            إزالة
                          </button>
                        </div>
                      )}
                    </div>

                    {/* Local Yemen / Socotra Payment Method & Transfer Receipt */}
                    <div className="space-y-2.5 rounded-2xl border border-[#DCE4DF] bg-[#F6F7F5] p-3.5">
                      <label className="flex items-center gap-1.5 text-xs font-extrabold text-[#123D32]">
                        <CreditCard className="h-4 w-4 text-[#208568]" />
                        طريقة الدفع / الحوالة المحلية
                      </label>
                      <select
                        value={paymentMethod}
                        onChange={(e) =>
                          setPaymentMethod(e.target.value as PaymentMethod)
                        }
                        className="input-field bg-white text-xs font-bold"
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

                      {paymentMethod !== 'cash_on_delivery' && (
                        <div className="space-y-2 pt-1">
                          <input
                            type="text"
                            value={paymentReference}
                            onChange={(e) => setPaymentReference(e.target.value)}
                            placeholder="رقم الحوالة / المرجع (مثال: 73849201)"
                            className="input-field bg-white font-latin text-xs"
                          />
                          <div className="flex flex-wrap items-center gap-2">
                            <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-[#123D32] px-3 py-1.5 text-[11px] font-bold text-white hover:bg-[#195344]">
                              <Camera className="h-3.5 w-3.5 text-[#E9A83A]" />
                              {uploadingReceipt
                                ? 'جاري إرفاق السند...'
                                : paymentReceiptUrl
                                ? 'تغيير صورة السند'
                                : 'إرفاق صورة سند التحويل (اختياري)'}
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
                            {paymentReceiptUrl && (
                              <span className="text-[11px] font-bold text-emerald-700">
                                ✓ تم إرفاق السند
                              </span>
                            )}
                          </div>
                        </div>
                      )}
                    </div>
                  </form>
                </div>
              )}
            </div>

            {/* Footer Totals & Submit */}
            {items.length > 0 && (
              <div className="space-y-3 border-t border-[#DCE4DF] bg-[#F6F7F5] p-5">
                <div className="space-y-1">
                  <p className="text-xs font-bold text-[#616E6A]">
                    الإجمالي المطلوب:
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {totalsByCurrency.map(([cur, sum]) => (
                      <span
                        key={cur}
                        className="rounded-xl bg-white px-3 py-1 font-latin text-base font-black text-[#123D32] shadow-sm"
                      >
                        {formatPrice(sum, cur)}
                      </span>
                    ))}
                  </div>
                </div>

                <Button
                  type="submit"
                  form="cart-checkout-form"
                  variant="accent"
                  size="lg"
                  loading={submitting}
                  className="w-full"
                  icon={<CheckCircle2 className="h-4 w-4" />}
                >
                  إرسال الطلب وإشعار البائع الآن
                </Button>
              </div>
            )}
          </motion.aside>
        </div>
      )}
    </AnimatePresence>,
    document.body
  );
};
