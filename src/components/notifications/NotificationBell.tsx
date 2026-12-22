import React, { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Bell,
  BellRing,
  CheckCheck,
  PackageCheck,
  ShoppingBag,
  Sparkles,
  Store,
} from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { useToast } from '../../contexts/ToastContext';
import { SOCOTRA_SECTIONS_BANNER } from '../../lib/sectionVisuals';
import {
  fetchMyNotifications,
  markAllNotificationsRead,
  markNotificationRead,
  requestDevicePushPermission,
  subscribeToMyNotifications,
} from '../../services/notificationsService';
import type { AppNotification } from '../../types/database';
import { cn, formatRelativeTime } from '../../lib/utils';
import { MARKET_EASE } from '../motion/MotionPrimitives';

export const NotificationBell: React.FC = () => {
  const { user } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();

  const [open, setOpen] = useState(false);
  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  const [pushPerm, setPushPerm] = useState<string>(() =>
    typeof window !== 'undefined' && 'Notification' in window
      ? Notification.permission
      : 'unsupported'
  );
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!user?.id) {
      setNotifications([]);
      return;
    }

    fetchMyNotifications(user.id)
      .then(setNotifications)
      .catch(() => {});

    const unsub = subscribeToMyNotifications(user.id, (incoming) => {
      setNotifications((prev) =>
        prev.some((n) => n.id === incoming.id) ? prev : [incoming, ...prev]
      );
      toast.info(incoming.title, incoming.body);
    });

    return unsub;
  }, [user?.id, toast]);

  useEffect(() => {
    const onOutside = (e: MouseEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(e.target as Node)
      ) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', onOutside);
    return () => document.removeEventListener('mousedown', onOutside);
  }, []);

  if (!user) return null;

  const unreadCount = notifications.filter((n) => !n.is_read).length;

  const handleEnablePush = async () => {
    const res = await requestDevicePushPermission(user?.id);
    setPushPerm(res);
    if (res === 'granted') {
      toast.success(
        'تم تفعيل إشعارات الجوال والمتصفح وحفظ جهازك بنجاح!',
        'ستصلك تنبيهات فورية عند وصول رسائل أو طلبات أو موافقات جديدة.'
      );
    } else if (res === 'denied') {
      toast.error('تم رفض الإشعارات من إعدادات المتصفح');
    } else {
      toast.info('المتصفح الحالي لا يدعم إشعارات الدفع المباشر');
    }
  };

  const handleClickNotif = async (n: AppNotification) => {
    if (!n.is_read) {
      setNotifications((prev) =>
        prev.map((x) => (x.id === n.id ? { ...x, is_read: true } : x))
      );
      markNotificationRead(n.id).catch(() => {});
    }
    setOpen(false);
    if (n.link_url) navigate(n.link_url);
  };

  const handleMarkAllRead = async () => {
    setNotifications((prev) => prev.map((x) => ({ ...x, is_read: true })));
    await markAllNotificationsRead(user.id);
  };

  return (
    <div className="relative" ref={containerRef}>
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-label="الإشعارات"
        title="الإشعارات"
        className="relative flex h-10 w-10 items-center justify-center rounded-xl border border-[#DCE4DF] bg-white text-[#252B29] transition-colors hover:border-[#208568] hover:text-[#123D32]"
      >
        <Bell className="h-4 w-4" />
        {unreadCount > 0 && (
          <span className="absolute -top-1 -left-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-red-600 px-1 font-latin text-[10px] font-extrabold text-white">
            {unreadCount > 9 ? '9+' : unreadCount}
          </span>
        )}
      </button>

      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, y: 12, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 8, scale: 0.96 }}
            transition={{ duration: 0.2, ease: MARKET_EASE }}
            className="absolute left-0 top-12 z-[90] max-h-[75dvh] w-[min(360px,calc(100vw-1.5rem))] overflow-hidden rounded-[28px] border border-white/90 bg-[#F7FAF8] shadow-[0_24px_56px_rgba(7,35,20,0.28)] sm:mt-1 sm:w-96"
          >
            {/* Signature Scenic Socotra Top-Left Popup Header */}
            <div className="relative overflow-hidden bg-white px-4 pt-3.5 pb-3">
              <div
                aria-hidden="true"
                className="pointer-events-none absolute left-0 top-0 h-full w-[44%] overflow-hidden"
                style={{ borderBottomRightRadius: '48px' }}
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
                      'linear-gradient(90deg, rgba(255,255,255,0.06) 0%, rgba(255,255,255,0.35) 55%, #FFFFFF 98%)',
                  }}
                />
              </div>
              <div className="relative z-10 flex items-center justify-between">
                <div>
                  <p className="text-[15px] font-black text-[#0D4F28]">
                    الإشعارات ({unreadCount})
                  </p>
                  <div className="mt-1 h-[3px] w-12 rounded-full bg-gradient-to-l from-[#1E9E46] to-[#6BC644]" />
                </div>
                {unreadCount > 0 && (
                  <button
                    type="button"
                    onClick={handleMarkAllRead}
                    className="inline-flex items-center gap-1 rounded-full bg-white/90 px-2.5 py-1 text-[11px] font-extrabold text-[#0E6A30] shadow-xs backdrop-blur-sm hover:bg-[#EEFAEF]"
                  >
                    <CheckCheck className="h-3.5 w-3.5" />
                    تحديد الكل كمقروء
                  </button>
                )}
              </div>
            </div>

            {pushPerm === 'default' && (
              <div className="flex items-center justify-between gap-2 border-b border-[#DCE4DF] bg-[#FDF5E6] px-4 py-2.5 text-xs">
                <span className="font-bold text-[#9A6708]">
                  فعّل تنبيهات الجوال الفورية للطلبات والتحديثات
                </span>
                <button
                  type="button"
                  onClick={handleEnablePush}
                  className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-[#123D32] px-2.5 py-1 text-[11px] font-bold text-white"
                >
                  <BellRing className="h-3 w-3 text-[#E9A83A]" />
                  تفعيل
                </button>
              </div>
            )}

            <div className="max-h-96 divide-y divide-[#EDF2EE] overflow-y-auto">
              {notifications.length === 0 ? (
                <p className="px-4 py-10 text-center text-xs text-[#616E6A]">
                  لا توجد إشعارات حالياً.
                </p>
              ) : (
                notifications.map((n) => {
                  const Icon =
                    n.type === 'new_order'
                      ? ShoppingBag
                      : n.type === 'order_confirmed'
                      ? PackageCheck
                      : n.type === 'store_approved'
                      ? Store
                      : Sparkles;
                  return (
                    <button
                      key={n.id}
                      type="button"
                      onClick={() => handleClickNotif(n)}
                      className={cn(
                        'flex w-full items-start gap-3 px-4 py-3 text-right transition-colors hover:bg-[#F6F7F5]',
                        !n.is_read && 'bg-[#E9F5F0]/50'
                      )}
                    >
                      <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#E9F5F0] text-[#123D32]">
                        <Icon className="h-4 w-4 text-[#208568]" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="text-xs font-extrabold text-[#123D32]">
                          {n.title}
                        </p>
                        <p className="mt-0.5 line-clamp-2 text-[11px] leading-relaxed text-[#616E6A]">
                          {n.body}
                        </p>
                        <p className="mt-1 text-[10px] font-semibold text-[#8DA098]">
                          {formatRelativeTime(n.created_at)}
                        </p>
                      </div>
                      {!n.is_read && (
                        <span className="mt-2 h-2 w-2 shrink-0 rounded-full bg-[#208568]" />
                      )}
                    </button>
                  );
                })
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};
