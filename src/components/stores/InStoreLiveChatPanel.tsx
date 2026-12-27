import React, { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ExternalLink,
  LogIn,
  MessageCircle,
  Send,
  Sparkles,
  Store as StoreIcon,
  X,
} from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { useToast } from '../../contexts/ToastContext';
import {
  fetchChatMessages,
  getOrCreateStoreConversation,
  markConversationRead,
  sendChatMessage,
  subscribeToConversationMessages,
} from '../../services/chatService';
import { playWhatsAppStyleChime } from '../../lib/notificationSound';
import { buildWhatsAppLink, formatRelativeTime } from '../../lib/utils';
import type { ChatMessage, Store, StoreProduct } from '../../types/database';

interface InStoreLiveChatPanelProps {
  store: Store;
  ownerAvatarUrl: string | null;
  ownerDisplayName: string;
  ownerGreeting: string;
  contextProduct?: StoreProduct | null;
  onClose: () => void;
}

const QUICK_BUYER_PROMPTS = [
  'السلام عليكم، هل البضاعة متوفرة حالياً؟',
  'كم السعر النهائي وهل يوجد خصم؟',
  'هل يتوفر توصيل داخل حديبو / سقطرى؟',
];

export const InStoreLiveChatPanel: React.FC<InStoreLiveChatPanelProps> = ({
  store,
  ownerAvatarUrl,
  ownerDisplayName,
  ownerGreeting,
  contextProduct,
  onClose,
}) => {
  const { user } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();

  const [loading, setLoading] = useState(false);
  const [conversationId, setConversationId] = useState<string | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [draft, setDraft] = useState(
    contextProduct ? `السلام عليكم، أستفسر عن "${contextProduct.title}"` : ''
  );
  const [sending, setSending] = useState(false);
  const bottomRef = useRef<HTMLDivElement>(null);

  const isOwner = Boolean(user?.id && user.id === store.owner_id);
  const whatsappNumber = store.whatsapp || store.phone;

  useEffect(() => {
    if (!user?.id || isOwner) return;
    let active = true;
    let unsub: (() => void) | undefined;

    setLoading(true);
    getOrCreateStoreConversation(
      user.id,
      store.id,
      `محادثة داخل محل ${store.name}`
    )
      .then(async (conv) => {
        if (!active) return;
        setConversationId(conv.id);
        const list = await fetchChatMessages(conv.id);
        if (!active) return;
        setMessages(list);
        markConversationRead(conv.id, 'customer').catch(() => {});

        unsub = subscribeToConversationMessages(conv.id, (incoming) => {
          setMessages((prev) => {
            if (prev.some((m) => m.id === incoming.id)) return prev;
            if (incoming.sender_id !== user.id) {
              playWhatsAppStyleChime();
            }
            return [...prev, incoming];
          });
        });
      })
      .catch((err) => {
        toast.error(
          'تعذر فتح الدردشة داخل المحل',
          err instanceof Error ? err.message : undefined
        );
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
      unsub?.();
    };
  }, [user?.id, store.id, store.name, isOwner, toast]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length, loading]);

  const handleSend = async (textToSend?: string) => {
    const body = (textToSend ?? draft).trim();
    if (!body || !conversationId || !user?.id || sending) return;
    setSending(true);
    try {
      const sent = await sendChatMessage({
        conversationId,
        senderId: user.id,
        senderRole: 'customer',
        body,
      });
      setMessages((prev) =>
        prev.some((m) => m.id === sent.id) ? prev : [...prev, sent]
      );
      if (!textToSend) setDraft('');
    } catch (err) {
      toast.error(
        'تعذر إرسال الرسالة',
        err instanceof Error ? err.message : undefined
      );
    } finally {
      setSending(false);
    }
  };

  return (
    <div
      dir="rtl"
      className="absolute inset-x-2.5 bottom-2.5 z-30 mx-auto flex max-h-[82%] w-[calc(100%-20px)] max-w-md flex-col overflow-hidden rounded-[24px] border-2 border-[#35A645] bg-white/98 shadow-[0_24px_60px_rgba(7,43,21,0.38)] backdrop-blur-md sm:inset-x-auto sm:left-3 sm:mx-0 sm:w-[375px]"
    >
      {/* Shopkeeper Live Header */}
      <div className="flex items-center justify-between gap-2.5 bg-gradient-to-l from-[#0B5D28] via-[#137A37] to-[#239C45] px-3.5 py-3 text-white">
        <div className="flex min-w-0 items-center gap-2.5">
          <div className="relative h-11 w-11 shrink-0">
            {ownerAvatarUrl ? (
              <img
                src={ownerAvatarUrl}
                alt={ownerDisplayName}
                className="h-11 w-11 rounded-full border-2 border-[#FFE066] object-cover bg-white"
              />
            ) : (
              <div className="flex h-11 w-11 items-center justify-center rounded-full border-2 border-[#FFE066] bg-[#094720] text-[#FFE066]">
                <StoreIcon className="h-5 w-5" />
              </div>
            )}
            <span className="absolute right-0 bottom-0 h-3 w-3 rounded-full border-2 border-[#0B5D28] bg-[#4ADE80]" />
          </div>
          <div className="min-w-0 text-right">
            <p className="truncate text-xs font-black text-white">
              {ownerDisplayName}
            </p>
            <p className="truncate text-[10px] font-semibold text-[#D9FCE3]">
              بائع داخل {store.name} • متصل الآن
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1">
          {conversationId && (
            <Link
              to={`/messages?conv=${conversationId}`}
              title="فتح في صفحة المحادثات الكاملة"
              className="flex h-7 w-7 items-center justify-center rounded-full bg-white/15 text-white hover:bg-white/25"
            >
              <ExternalLink className="h-3.5 w-3.5" />
            </Link>
          )}
          <button
            type="button"
            onClick={onClose}
            aria-label="إغلاق الدردشة"
            className="flex h-7 w-7 items-center justify-center rounded-full bg-white/15 text-white hover:bg-white/25"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Body */}
      {!user ? (
        <div className="space-y-3 p-4 text-right">
          <div className="rounded-2xl rounded-tr-sm border border-[#DCF1E1] bg-[#F3FBF5] p-3 text-xs font-semibold leading-relaxed text-[#143726]">
            👋 {ownerGreeting}
          </div>
          <p className="text-[11px] text-[#5E7068]">
            سجّل دخولك خلال ثوانٍ لتتحدث مباشرة مع <strong>{ownerDisplayName}</strong> داخل المحل وتصلك الردود فوراً.
          </p>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() =>
                navigate('/auth', { state: { from: `/store/${store.slug}` } })
              }
              className="socotra-pill-green inline-flex flex-1 items-center justify-center gap-1.5 rounded-full px-4 py-2 text-xs font-black text-white"
            >
              <LogIn className="h-3.5 w-3.5" />
              دخول وبدء الدردشة
            </button>
            {whatsappNumber && (
              <a
                href={buildWhatsAppLink(
                  whatsappNumber,
                  store.name,
                  window.location.href
                )}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center justify-center gap-1 rounded-full border border-[#CBE6D2] bg-[#EFFAF2] px-3.5 py-2 text-xs font-extrabold text-[#0D5B2B]"
              >
                <MessageCircle className="h-3.5 w-3.5" />
                واتساب
              </a>
            )}
          </div>
        </div>
      ) : isOwner ? (
        <div className="space-y-3 p-4 text-right">
          <div className="rounded-2xl border border-[#F5DFA4] bg-[#FFFBEB] p-3 text-xs font-bold leading-relaxed text-[#7A5106]">
            <Sparkles className="mb-1 inline h-4 w-4 text-[#D99116]" /> مرحباً بك في
            محلك يا <strong>{ownerDisplayName}</strong>! هذا هو مجسمك التفاعلي الذي
            يضغط عليه الزبائن للتحدث معك مباشرة داخل المحل.
          </div>
          <Link
            to="/store-dashboard"
            className="socotra-pill-green inline-flex w-full items-center justify-center gap-1.5 rounded-full px-4 py-2.5 text-xs font-black text-white"
          >
            الانتقال لرسائل الزبائن في لوحة المتجر
          </Link>
        </div>
      ) : (
        <>
          <div className="max-h-56 flex-1 space-y-2.5 overflow-y-auto bg-[#F5F9F5] p-3">
            {/* Shopkeeper automatic welcome bubble */}
            <div className="flex items-start gap-2">
              <div className="max-w-[86%] rounded-2xl rounded-tr-sm border border-[#DCF1E1] bg-white px-3 py-2 text-xs font-semibold leading-relaxed text-[#163628] shadow-xs">
                👋 {ownerGreeting}
              </div>
            </div>

            {loading ? (
              <p className="py-4 text-center text-[11px] font-bold text-[#61756B]">
                جاري فتح المحادثة مع البائع...
              </p>
            ) : (
              messages.map((msg) => {
                const mine = msg.sender_id === user.id;
                return (
                  <div
                    key={msg.id}
                    className={`flex ${mine ? 'justify-start' : 'justify-end'}`}
                  >
                    <div
                      className={`max-w-[85%] rounded-2xl px-3 py-2 text-xs leading-relaxed shadow-xs ${
                        mine
                          ? 'rounded-tl-sm bg-[#0D622F] text-white'
                          : 'rounded-tr-sm border border-[#DCF1E1] bg-white text-[#14261E]'
                      }`}
                    >
                      <p className="whitespace-pre-wrap font-semibold">{msg.body}</p>
                      <p
                        className={`mt-1 text-[9px] ${
                          mine ? 'text-white/70' : 'text-[#778B81]'
                        }`}
                      >
                        {formatRelativeTime(msg.created_at)}
                      </p>
                    </div>
                  </div>
                );
              })
            )}
            <div ref={bottomRef} />
          </div>

          {/* Quick 1-Tap Buyer Prompts */}
          <div className="no-scrollbar flex gap-1.5 overflow-x-auto border-t border-[#E6F2E9] bg-[#FAFDFB] px-3 py-2">
            {QUICK_BUYER_PROMPTS.map((q) => (
              <button
                key={q}
                type="button"
                disabled={sending || !conversationId}
                onClick={() => handleSend(q)}
                className="shrink-0 rounded-full border border-[#D4E9DA] bg-white px-2.5 py-1 text-[10px] font-bold text-[#0D5229] hover:bg-[#EEFAEF] disabled:opacity-50"
              >
                {q}
              </button>
            ))}
          </div>

          {/* Live Input Bar */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleSend();
            }}
            className="flex items-center gap-2 border-t border-[#E5F1E9] bg-white p-2.5"
          >
            <input
              type="text"
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              placeholder={`اكتب رسالتك لـ ${ownerDisplayName}...`}
              className="flex-1 rounded-full border border-[#D6E7DC] bg-[#F6FAF7] px-3.5 py-2 text-xs font-semibold text-[#14261E] focus:border-[#14813B] focus:bg-white focus:outline-none"
            />
            <button
              type="submit"
              disabled={!draft.trim() || sending || !conversationId}
              className="socotra-pill-green flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-white disabled:opacity-45"
              aria-label="إرسال"
            >
              <Send className="h-4 w-4" />
            </button>
          </form>
        </>
      )}
    </div>
  );
};
