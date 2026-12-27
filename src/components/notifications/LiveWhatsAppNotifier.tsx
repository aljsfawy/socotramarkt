import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useLocation, useNavigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { BellRing, ChevronLeft, MessageCircle, X } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { isSupabaseConfigured, supabase } from '../../lib/supabase';
import {
  requestDevicePushPermission,
  subscribeToMyNotifications,
  triggerDevicePushNotification,
} from '../../services/notificationsService';
import { playWhatsAppStyleChime } from '../../lib/notificationSound';
import { MARKET_EASE } from '../motion/MotionPrimitives';

interface IncomingAlert {
  id: string;
  title: string;
  body: string;
  linkUrl: string;
  kind: 'chat' | 'notification';
}

const PUSH_PROMPT_DISMISSED_KEY = 'socotra_push_prompt_dismissed_v1';

/**
 * Global WhatsApp-Style Live Notification Engine:
 * - Works on EVERY screen (including Mobile Home where desktop Header is hidden)
 * - Listens in real time to BOTH `notifications` AND incoming `chat_messages`
 * - Plays a crisp WhatsApp-style chime + phone vibration
 * - Drops a sleek top emerald WhatsApp-style banner with 1-tap jump
 * - Fires real OS/Android notification shade alerts when permission is granted
 */
export const LiveWhatsAppNotifier: React.FC = () => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [activeAlert, setActiveAlert] = useState<IncomingAlert | null>(null);
  const [showEnableBar, setShowEnableBar] = useState(false);
  const timerRef = useRef<number | null>(null);
  const seenIdsRef = useRef<Set<string>>(new Set());
  const pathnameRef = useRef(location.pathname);
  pathnameRef.current = location.pathname;

  const showIncomingAlert = (alert: IncomingAlert) => {
    if (seenIdsRef.current.has(alert.id)) return;
    seenIdsRef.current.add(alert.id);
    if (seenIdsRef.current.size > 60) {
      seenIdsRef.current.clear();
      seenIdsRef.current.add(alert.id);
    }

    playWhatsAppStyleChime();
    setActiveAlert(alert);

    if (timerRef.current) window.clearTimeout(timerRef.current);
    timerRef.current = window.setTimeout(() => {
      setActiveAlert((curr) => (curr?.id === alert.id ? null : curr));
    }, 5500);
  };

  // Show a subtle one-tap "Enable WhatsApp-style alerts" prompt once for logged-in users
  useEffect(() => {
    if (!user?.id || typeof window === 'undefined' || !('Notification' in window)) {
      setShowEnableBar(false);
      return;
    }
    if (Notification.permission !== 'default') {
      setShowEnableBar(false);
      return;
    }
    try {
      if (window.sessionStorage.getItem(PUSH_PROMPT_DISMISSED_KEY)) return;
    } catch {
      // ignore
    }
    const id = window.setTimeout(() => setShowEnableBar(true), 4500);
    return () => window.clearTimeout(id);
  }, [user?.id]);

  // 1. Subscribe globally to user notifications (orders, approvals, platform updates, broadcasts)
  useEffect(() => {
    if (!user?.id) return;
    const unsub = subscribeToMyNotifications(user.id, (notif) => {
      showIncomingAlert({
        id: `notif:${notif.id}`,
        title: notif.title,
        body: notif.body,
        linkUrl: notif.link_url || '/',
        kind: notif.type === 'chat_message' ? 'chat' : 'notification',
      });
    });
    return unsub;
  }, [user?.id]);

  // 2. Subscribe globally to incoming chat_messages (RLS scopes to user's own conversations!)
  useEffect(() => {
    if (!user?.id || !isSupabaseConfigured) return;

    const uniqueSuffix = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
    const channel = supabase
      .channel(`global-wa-chat-${user.id}-${uniqueSuffix}`)
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'chat_messages',
        },
        (payload) => {
          const msg = payload.new as {
            id?: string;
            conversation_id?: string;
            sender_id?: string;
            body?: string;
          };
          if (!msg?.id || !msg.sender_id || msg.sender_id === user.id) return;

          // If user is already inside /messages viewing that exact chat, still chime softly
          const onMessagesPage = pathnameRef.current.startsWith('/messages');
          const title = 'رسالة جديدة في سوق سقطرى';
          const body = (msg.body || 'وصلتك رسالة جديدة').slice(0, 120);
          const linkUrl = msg.conversation_id
            ? `/messages?conv=${msg.conversation_id}`
            : '/messages';

          if (!onMessagesPage) {
            showIncomingAlert({
              id: `chat:${msg.id}`,
              title,
              body,
              linkUrl,
              kind: 'chat',
            });
          } else {
            playWhatsAppStyleChime();
          }

          triggerDevicePushNotification(title, body, linkUrl);
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [user?.id]);

  const handleEnablePush = async () => {
    const res = await requestDevicePushPermission(user?.id);
    setShowEnableBar(false);
    if (res === 'granted') {
      playWhatsAppStyleChime();
      setActiveAlert({
        id: `enabled:${Date.now()}`,
        title: 'تم تفعيل الإشعارات الفورية بنجاح!',
        body: 'ستصلك تنبيهات مثل الواتس بالصوت فور وصول أي رسالة أو طلب أو جديد في سوق سقطرى.',
        linkUrl: '/',
        kind: 'notification',
      });
      if (timerRef.current) window.clearTimeout(timerRef.current);
      timerRef.current = window.setTimeout(() => setActiveAlert(null), 4500);
    }
  };

  const handleDismissPrompt = () => {
    setShowEnableBar(false);
    try {
      window.sessionStorage.setItem(PUSH_PROMPT_DISMISSED_KEY, '1');
    } catch {
      // ignore
    }
  };

  if (typeof document === 'undefined') return null;

  return createPortal(
    <>
      {/* WHATSAPP-STYLE TOP FLOATING NOTIFICATION BANNER */}
      <div className="pointer-events-none fixed inset-x-3 top-3 z-[110] flex justify-center sm:inset-x-auto sm:right-5 sm:top-4 sm:w-[390px]">
        <AnimatePresence>
          {activeAlert && (
            <motion.div
              key={activeAlert.id}
              initial={{ opacity: 0, y: -36, scale: 0.94 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -28, scale: 0.94 }}
              transition={{ duration: 0.25, ease: MARKET_EASE }}
              className="pointer-events-auto flex w-full max-w-md cursor-pointer items-center gap-3 overflow-hidden rounded-[22px] border-2 border-[#35A645] bg-white/98 p-3 shadow-[0_18px_44px_rgba(8,66,30,0.28)] backdrop-blur-xl"
              onClick={() => {
                const target = activeAlert.linkUrl;
                setActiveAlert(null);
                if (target) navigate(target);
              }}
            >
              <div className="relative shrink-0">
                <img
                  src="/app-icon-192.png"
                  alt="سوق سقطرى"
                  className="h-11 w-11 rounded-2xl object-cover shadow-sm ring-2 ring-[#E5FAD2]"
                />
                <span className="absolute -bottom-0.5 -left-0.5 flex h-5 w-5 items-center justify-center rounded-full bg-[#199D42] text-white ring-2 ring-white">
                  {activeAlert.kind === 'chat' ? (
                    <MessageCircle className="h-3 w-3" />
                  ) : (
                    <BellRing className="h-3 w-3" />
                  )}
                </span>
              </div>

              <div className="min-w-0 flex-1 text-right">
                <div className="flex items-center justify-between gap-2">
                  <p className="truncate text-[13px] font-black text-[#0D5229]">
                    {activeAlert.title}
                  </p>
                  <span className="shrink-0 rounded-full bg-[#E5FAD2] px-2 py-0.5 text-[10px] font-black text-[#0E6A30]">
                    الآن
                  </span>
                </div>
                <p className="mt-0.5 line-clamp-2 text-[11.5px] font-semibold leading-snug text-[#495C54]">
                  {activeAlert.body}
                </p>
              </div>

              <div className="flex shrink-0 items-center gap-1">
                <ChevronLeft className="h-4 w-4 text-[#16813B]" />
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setActiveAlert(null);
                  }}
                  aria-label="إغلاق التنبيه"
                  className="flex h-7 w-7 items-center justify-center rounded-full bg-[#F1F7F3] text-[#5E7068] hover:bg-[#E5FAD2] hover:text-[#0D5229]"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* ONE-TAP WHATSAPP-STYLE PUSH PERMISSION PILL */}
      <AnimatePresence>
        {showEnableBar && !activeAlert && (
          <motion.div
            initial={{ opacity: 0, y: 24 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 20 }}
            transition={{ duration: 0.24, ease: MARKET_EASE }}
            className="fixed inset-x-3 bottom-[84px] z-[80] mx-auto flex max-w-md items-center justify-between gap-2.5 rounded-full border border-[#6BC644] bg-white/98 px-3.5 py-2 shadow-[0_14px_34px_rgba(12,68,34,0.22)] backdrop-blur-md lg:inset-x-auto lg:left-5 lg:bottom-5"
          >
            <div className="flex min-w-0 items-center gap-2">
              <span className="socotra-pill-green flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-white">
                <BellRing className="h-4 w-4 animate-bounce" />
              </span>
              <span className="truncate text-xs font-extrabold text-[#0D5229]">
                فعّل إشعارات الجوال الفورية (مثل الواتس)
              </span>
            </div>
            <div className="flex shrink-0 items-center gap-1.5">
              <button
                type="button"
                onClick={handleEnablePush}
                className="socotra-pill-green rounded-full px-3 py-1.5 text-[11px] font-black text-white transition hover:brightness-105 active:scale-95"
              >
                تفعيل الآن
              </button>
              <button
                type="button"
                onClick={handleDismissPrompt}
                aria-label="تجاهل"
                className="flex h-7 w-7 items-center justify-center rounded-full text-[#5E7068] hover:bg-[#F1F7F3]"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </>,
    document.body
  );
};
