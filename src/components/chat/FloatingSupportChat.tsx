import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Link, useLocation } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import {
  ExternalLink,
  Headphones,
  MessageCircle,
  Send,
  ShieldCheck,
  X,
} from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { useToast } from '../../contexts/ToastContext';
import {
  fetchChatMessages,
  getOrCreateSupportConversation,
  markConversationRead,
  sendChatMessage,
  subscribeToConversationMessages,
} from '../../services/chatService';
import type { ChatConversation, ChatMessage } from '../../types/database';
import { cn, formatRelativeTime } from '../../lib/utils';
import { Button } from '../ui/Button';
import { MARKET_EASE } from '../motion/MotionPrimitives';
import { SOCOTRA_SECTIONS_BANNER } from '../../lib/sectionVisuals';

export const FloatingSupportChat: React.FC = () => {
  const { user, canModerate } = useAuth();
  const toast = useToast();
  const location = useLocation();

  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [conv, setConv] = useState<ChatConversation | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [draft, setDraft] = useState('');
  const [sending, setSending] = useState(false);
  const endRef = useRef<HTMLDivElement>(null);

  // Hide widget on full messages page and admin dashboard
  const hidden =
    location.pathname.startsWith('/messages') ||
    location.pathname.startsWith('/admin');

  useEffect(() => {
    if (!open || !user?.id || hidden) return;
    let active = true;
    let unsub: (() => void) | undefined;

    setLoading(true);
    getOrCreateSupportConversation(user.id)
      .then(async (c) => {
        if (!active) return;
        setConv(c);
        const msgs = await fetchChatMessages(c.id);
        if (!active) return;
        setMessages(msgs);
        markConversationRead(c.id, 'customer').catch(() => {});

        unsub = subscribeToConversationMessages(c.id, (newMsg) => {
          setMessages((prev) =>
            prev.some((m) => m.id === newMsg.id) ? prev : [...prev, newMsg]
          );
          markConversationRead(c.id, 'customer').catch(() => {});
        });
      })
      .catch((err) => {
        if (active) {
          toast.error(
            'تعذر فتح الدردشة مع الإدارة',
            err instanceof Error ? err.message : undefined
          );
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
      if (unsub) unsub();
    };
  }, [open, user?.id, hidden]);

  useEffect(() => {
    if (open) endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length, open]);

  if (hidden) return null;

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    const text = draft.trim();
    if (!text || !user?.id || sending) return;
    setSending(true);
    setDraft('');
    try {
      let activeConv = conv;
      if (!activeConv) {
        activeConv = await getOrCreateSupportConversation(user.id);
        setConv(activeConv);
      }
      const created = await sendChatMessage({
        conversationId: activeConv.id,
        senderId: user.id,
        senderRole: 'customer',
        body: text,
      });
      setMessages((prev) =>
        prev.some((m) => m.id === created.id) ? prev : [...prev, created]
      );
    } catch (err) {
      setDraft(text);
      toast.error(
        'تعذر إرسال الرسالة',
        err instanceof Error ? err.message : undefined
      );
    } finally {
      setSending(false);
    }
  };

  return (
    <>
      {/* Viewport-Safe Portaled Support Chat Popup (Never clipped at top on any phone!) */}
      {typeof document !== 'undefined' &&
        createPortal(
          <AnimatePresence>
            {open && (
              <div
                className="fixed inset-0 z-[85] flex items-end justify-center p-3 sm:pointer-events-none sm:items-end sm:justify-start sm:p-5 sm:pb-20"
                role="dialog"
                aria-modal="true"
                aria-label="دردشة إدارة سوق سقطرى"
              >
                {/* Mobile Backdrop */}
                <motion.div
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  onClick={() => setOpen(false)}
                  className="fixed inset-0 bg-[#0A2219]/55 backdrop-blur-sm sm:hidden"
                />

                <motion.div
                  initial={{ opacity: 0, y: 24, scale: 0.96 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: 18, scale: 0.96 }}
                  transition={{ duration: 0.22, ease: MARKET_EASE }}
                  className="pointer-events-auto relative z-10 flex h-[min(480px,calc(100dvh-5.5rem))] w-full max-w-[380px] flex-col overflow-hidden rounded-[28px] border border-white/90 bg-[#F7FAF8] shadow-[0_24px_60px_rgba(7,35,20,0.34)]"
                >
                  {/* Signature Scenic Top-Left Socotra Header */}
                  <div className="relative shrink-0 overflow-hidden bg-white px-4 pt-3.5 pb-3">
                    <div
                      aria-hidden="true"
                      className="pointer-events-none absolute left-0 top-0 h-full w-[44%] overflow-hidden"
                      style={{ borderBottomRightRadius: '52px' }}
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
                            'linear-gradient(90deg, rgba(255,255,255,0.05) 0%, rgba(255,255,255,0.35) 55%, #FFFFFF 96%)',
                        }}
                      />
                    </div>
                    <div className="relative z-10 flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2.5">
                        <button
                          type="button"
                          onClick={() => setOpen(false)}
                          aria-label="إغلاق الدردشة"
                          className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#0D4F28] text-white shadow-sm transition hover:bg-[#093A1D] active:scale-90"
                        >
                          <X className="h-4 w-4 stroke-[2.5]" />
                        </button>
                        <div>
                          <p className="text-sm font-black text-[#0D4F28]">
                            دردشة إدارة سوق سقطرى
                          </p>
                          <div className="mt-0.5 h-[2.5px] w-12 rounded-full bg-gradient-to-l from-[#1E9E46] to-[#6BC644]" />
                          <p className="mt-0.5 text-[10.5px] font-semibold text-[#5E7068]">
                            تواصل مباشر مع مدير المنصة
                          </p>
                        </div>
                      </div>
                      <Link
                        to="/messages"
                        onClick={() => setOpen(false)}
                        title="فتح مركز المحادثات الكامل"
                        className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-white/90 text-[#0D4F28] shadow-xs backdrop-blur-sm hover:bg-[#EEFAEF]"
                      >
                        <ExternalLink className="h-4 w-4" />
                      </Link>
                    </div>
                  </div>

                  {!user ? (
                    <div className="flex min-h-0 flex-1 flex-col items-center justify-center overflow-y-auto p-6 text-center">
                      <Headphones className="mb-3 h-10 w-10 text-[#16813B]" />
                      <p className="text-sm font-black text-[#0D5229]">
                        سجّل دخولك للتحدث مع الإدارة
                      </p>
                      <p className="mt-1 text-xs font-medium text-[#5E7068]">
                        تستطيع التواصل الفوري مع مدير المنصة أو أصحاب المتاجر بعد
                        تسجيل الدخول.
                      </p>
                      <Link
                        to="/auth"
                        onClick={() => setOpen(false)}
                        className="mt-4"
                      >
                        <Button variant="primary" size="md">
                          تسجيل الدخول الآن
                        </Button>
                      </Link>
                    </div>
                  ) : canModerate ? (
                    <div className="flex min-h-0 flex-1 flex-col items-center justify-center overflow-y-auto p-6 text-center">
                      <ShieldCheck className="mb-3 h-10 w-10 text-[#16813B]" />
                      <p className="text-sm font-black text-[#0D5229]">
                        أنت مسجّل كمدير / مشرف للمنصة
                      </p>
                      <p className="mt-1 text-xs font-medium text-[#5E7068]">
                        للرد على جميع محادثات الزبائن، افتح مركز المحادثات أو لوحة
                        الإدارة.
                      </p>
                      <div className="mt-4 flex gap-2">
                        <Link to="/messages" onClick={() => setOpen(false)}>
                          <Button variant="primary" size="sm">
                            مركز المحادثات
                          </Button>
                        </Link>
                        <Link to="/admin" onClick={() => setOpen(false)}>
                          <Button variant="outline" size="sm">
                            لوحة الإدارة
                          </Button>
                        </Link>
                      </div>
                    </div>
                  ) : (
                    <>
                      <div className="min-h-0 flex-1 space-y-2.5 overflow-y-auto overscroll-contain bg-[#F5F9F5] p-3.5">
                        {loading ? (
                          <p className="py-8 text-center text-xs font-semibold text-[#5E7068]">
                            جاري فتح المحادثة...
                          </p>
                        ) : messages.length === 0 ? (
                          <div className="rounded-2xl border border-[#DCECE0] bg-white p-3.5 text-xs leading-relaxed text-[#0D5229] shadow-xs">
                            أهلاً بك في <strong>سوق سقطرى</strong>! اكتب سؤالك أو
                            استفسارك وسيرد عليك مدير المنصة مباشرة هنا.
                          </div>
                        ) : (
                          messages.map((msg) => {
                            const mine = msg.sender_id === user.id;
                            return (
                              <div
                                key={msg.id}
                                className={cn(
                                  'flex flex-col',
                                  mine ? 'items-start' : 'items-end'
                                )}
                              >
                                <div
                                  className={cn(
                                    'max-w-[85%] rounded-2xl px-3.5 py-2 text-xs leading-relaxed',
                                    mine
                                      ? 'socotra-pill-green rounded-tr-sm text-white'
                                      : 'rounded-tl-sm border border-[#DCECE0] bg-white text-[#162720]'
                                  )}
                                >
                                  <p className="whitespace-pre-wrap">{msg.body}</p>
                                  <span
                                    className={cn(
                                      'mt-1 block text-[9px]',
                                      mine ? 'text-white/75' : 'text-[#7D8A86]'
                                    )}
                                  >
                                    {formatRelativeTime(msg.created_at)}
                                  </span>
                                </div>
                              </div>
                            );
                          })
                        )}
                        <div ref={endRef} />
                      </div>

                      <form
                        onSubmit={handleSend}
                        className="safe-bottom flex shrink-0 items-center gap-2 border-t border-[#DCECE0] bg-white p-2.5"
                      >
                        <input
                          type="text"
                          value={draft}
                          onChange={(e) => setDraft(e.target.value)}
                          placeholder="اكتب رسالتك للإدارة..."
                          className="input-field flex-1 py-2 text-xs"
                        />
                        <Button
                          type="submit"
                          variant="primary"
                          size="sm"
                          loading={sending}
                          disabled={!draft.trim()}
                          icon={<Send className="h-3.5 w-3.5" />}
                        />
                      </form>
                    </>
                  )}
                </motion.div>
              </div>
            )}
          </AnimatePresence>,
          document.body
        )}

      {/* Floating Toggle Button */}
      <div className="fixed right-3 bottom-20 z-40 lg:right-5 lg:bottom-5">
        <motion.button
          type="button"
          whileHover={{ scale: 1.04 }}
          whileTap={{ scale: 0.94 }}
          onClick={() => setOpen((v) => !v)}
          aria-label="محادثة إدارة المنصة"
          className="socotra-pill-green flex items-center gap-2 rounded-full px-4 py-3 text-sm font-black text-white ring-2 ring-white/80 transition hover:brightness-105"
        >
          {open ? (
            <X className="h-5 w-5 text-[#FFE066]" />
          ) : (
            <>
              <MessageCircle className="h-5 w-5 text-[#FFE066]" />
              <span className="hidden sm:inline">دردشة مع الإدارة</span>
            </>
          )}
        </motion.button>
      </div>
    </>
  );
};
