import React, { useEffect, useRef, useState } from 'react';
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
    <div className="fixed right-3 bottom-20 z-40 lg:right-5 lg:bottom-5">
      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, y: 16, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 12, scale: 0.96 }}
            transition={{ duration: 0.22, ease: MARKET_EASE }}
            className="mb-3 flex h-[min(440px,70dvh)] w-[min(350px,calc(100vw-1.5rem))] flex-col overflow-hidden rounded-3xl border border-[#DCE4DF] bg-white shadow-elevated"
          >
            {/* Header */}
            <div className="flex items-center justify-between bg-[#123D32] px-4 py-3.5 text-white">
              <div className="flex items-center gap-2.5">
                <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-white/15 text-[#E9A83A]">
                  <ShieldCheck className="h-5 w-5" />
                </div>
                <div>
                  <p className="text-sm font-extrabold">دردشة إدارة سوق سقطرى</p>
                  <p className="text-[11px] text-white/75">
                    تواصل مباشر مع مدير المنصة
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-1">
                <Link
                  to="/messages"
                  onClick={() => setOpen(false)}
                  title="فتح مركز المحادثات الكامل"
                  className="rounded-lg p-1.5 text-white/80 hover:bg-white/15 hover:text-white"
                >
                  <ExternalLink className="h-4 w-4" />
                </Link>
                <button
                  type="button"
                  onClick={() => setOpen(false)}
                  aria-label="إغلاق الدردشة"
                  className="rounded-lg p-1.5 text-white/80 hover:bg-white/15 hover:text-white"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>

            {!user ? (
              <div className="flex flex-1 flex-col items-center justify-center p-6 text-center">
                <Headphones className="mb-3 h-10 w-10 text-[#208568]" />
                <p className="text-sm font-extrabold text-[#123D32]">
                  سجّل دخولك للتحدث مع الإدارة
                </p>
                <p className="mt-1 text-xs text-[#616E6A]">
                  تستطيع التواصل الفوري مع مدير المنصة أو أصحاب المتاجر بعد
                  تسجيل الدخول.
                </p>
                <Link
                  to="/auth"
                  onClick={() => setOpen(false)}
                  className="mt-4"
                >
                  <Button variant="primary" size="sm">
                    تسجيل الدخول الآن
                  </Button>
                </Link>
              </div>
            ) : canModerate ? (
              <div className="flex flex-1 flex-col items-center justify-center p-6 text-center">
                <ShieldCheck className="mb-3 h-10 w-10 text-[#E9A83A]" />
                <p className="text-sm font-extrabold text-[#123D32]">
                  أنت مسجّل كمدير / مشرف للمنصة
                </p>
                <p className="mt-1 text-xs text-[#616E6A]">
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
                <div className="flex-1 space-y-2.5 overflow-y-auto bg-[#F6F7F5] p-3.5">
                  {loading ? (
                    <p className="py-8 text-center text-xs text-[#616E6A]">
                      جاري فتح المحادثة...
                    </p>
                  ) : messages.length === 0 ? (
                    <div className="rounded-2xl border border-[#DCE4DF] bg-white p-3.5 text-xs leading-relaxed text-[#123D32]">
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
                                ? 'rounded-tr-sm bg-[#123D32] text-white'
                                : 'rounded-tl-sm border border-[#DCE4DF] bg-white text-[#252B29]'
                            )}
                          >
                            <p className="whitespace-pre-wrap">{msg.body}</p>
                            <span
                              className={cn(
                                'mt-1 block text-[9px]',
                                mine ? 'text-white/65' : 'text-[#7D8A86]'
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
                  className="flex items-center gap-2 border-t border-[#DCE4DF] bg-white p-2.5"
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
        )}
      </AnimatePresence>

      {/* Floating Toggle Button */}
      <motion.button
        type="button"
        whileHover={{ scale: 1.04 }}
        whileTap={{ scale: 0.94 }}
        onClick={() => setOpen((v) => !v)}
        aria-label="محادثة إدارة المنصة"
        className="flex items-center gap-2 rounded-full bg-[#123D32] px-4 py-3 text-sm font-extrabold text-white shadow-elevated ring-2 ring-[#E9A83A]/60 transition-colors hover:bg-[#0D2E25]"
      >
        {open ? (
          <X className="h-5 w-5 text-[#E9A83A]" />
        ) : (
          <>
            <MessageCircle className="h-5 w-5 text-[#E9A83A]" />
            <span className="hidden sm:inline">دردشة مع الإدارة</span>
          </>
        )}
      </motion.button>
    </div>
  );
};
