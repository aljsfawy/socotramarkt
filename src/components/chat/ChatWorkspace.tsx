import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  BadgeCheck,
  Check,
  CheckCheck,
  Headphones,
  MessageSquare,
  Send,
  ShieldCheck,
  Store as StoreIcon,
} from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { useToast } from '../../contexts/ToastContext';
import { inspectInputForThreats } from '../../lib/securityFirewall';
import { reportSecurityThreat } from '../../services/securityService';
import {
  fetchChatMessages,
  fetchCustomerConversations,
  fetchStoreConversations,
  fetchSupportConversationsAdmin,
  getOrCreateSupportConversation,
  markConversationRead,
  sendChatMessage,
  subscribeToConversationMessages,
  subscribeToConversationsUpdates,
} from '../../services/chatService';
import type {
  ChatConversation,
  ChatMessage,
  ChatSenderRole,
} from '../../types/database';
import { cn, formatRelativeTime } from '../../lib/utils';
import { Button } from '../ui/Button';
import { SkeletonBox } from '../ui/Skeleton';

interface ChatWorkspaceProps {
  mode: 'customer' | 'store' | 'admin';
  storeId?: string;
  initialConversationId?: string | null;
  heightClass?: string;
}

export const ChatWorkspace: React.FC<ChatWorkspaceProps> = ({
  mode,
  storeId,
  initialConversationId = null,
  heightClass = 'h-[620px]',
}) => {
  const { user } = useAuth();
  const toast = useToast();

  const [loadingConvs, setLoadingConvs] = useState(true);
  const [conversations, setConversations] = useState<ChatConversation[]>([]);
  const [activeConvId, setActiveConvId] = useState<string | null>(
    initialConversationId
  );
  const [mobileShowChat, setMobileShowChat] = useState(
    Boolean(initialConversationId)
  );

  const [loadingMsgs, setLoadingMsgs] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [draft, setDraft] = useState('');
  const [sending, setSending] = useState(false);
  const [startingSupport, setStartingSupport] = useState(false);

  const messagesEndRef = useRef<HTMLDivElement>(null);

  const loadConversations = useCallback(async () => {
    if (!user?.id) return;
    try {
      let data: ChatConversation[] = [];
      if (mode === 'customer') {
        data = await fetchCustomerConversations(user.id);
      } else if (mode === 'store' && storeId) {
        data = await fetchStoreConversations(storeId);
      } else if (mode === 'admin') {
        data = await fetchSupportConversationsAdmin();
      }
      setConversations(data);
      setActiveConvId((prev) => {
        if (prev && data.some((c) => c.id === prev)) return prev;
        if (initialConversationId && data.some((c) => c.id === initialConversationId)) {
          return initialConversationId;
        }
        return data[0]?.id ?? null;
      });
    } catch {
      // ignore transient errors
    } finally {
      setLoadingConvs(false);
    }
  }, [user?.id, mode, storeId, initialConversationId]);

  useEffect(() => {
    setLoadingConvs(true);
    loadConversations();
    const unsub = subscribeToConversationsUpdates(
      `${mode}-${storeId || user?.id || 'all'}`,
      loadConversations
    );
    return unsub;
  }, [loadConversations, mode, storeId, user?.id]);

  // Load messages & subscribe to Realtime for active conversation
  useEffect(() => {
    if (!activeConvId) {
      setMessages([]);
      return;
    }

    let active = true;
    setLoadingMsgs(true);

    fetchChatMessages(activeConvId)
      .then((msgs) => {
        if (active) setMessages(msgs);
      })
      .finally(() => {
        if (active) setLoadingMsgs(false);
      });

    const readerSide = mode === 'customer' ? 'customer' : 'staff';
    markConversationRead(activeConvId, readerSide).catch(() => {});

    const unsub = subscribeToConversationMessages(activeConvId, (newMsg) => {
      setMessages((prev) => {
        if (prev.some((m) => m.id === newMsg.id)) return prev;
        return [...prev, newMsg];
      });
      markConversationRead(activeConvId, readerSide).catch(() => {});
    });

    return () => {
      active = false;
      unsub();
    };
  }, [activeConvId, mode]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length, activeConvId]);

  const activeConv = conversations.find((c) => c.id === activeConvId) ?? null;

  const handleStartSupportChat = async () => {
    if (!user?.id) return;
    setStartingSupport(true);
    try {
      const conv = await getOrCreateSupportConversation(user.id);
      setConversations((prev) =>
        prev.some((c) => c.id === conv.id) ? prev : [conv, ...prev]
      );
      setActiveConvId(conv.id);
      setMobileShowChat(true);
    } catch (err) {
      toast.error(
        'تعذر فتح محادثة الدعم',
        err instanceof Error ? err.message : undefined
      );
    } finally {
      setStartingSupport(false);
    }
  };

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    const text = draft.trim();
    if (!text || !activeConv || !user?.id || sending) return;

    const threat = inspectInputForThreats(text);
    if (threat.isThreat && threat.eventType && threat.severity) {
      reportSecurityThreat({
        eventType: threat.eventType,
        severity: threat.severity,
        targetPath: '/messages',
        payloadSample: threat.matchedSample,
        actionTaken: 'blocked',
      });
      toast.error(
        'تم حظر الرسالة بواسطة نظام الدفاع السيبراني',
        'تحتوي الرسالة على كود أو نمط غير آمن وتم توثيق المحاولة.'
      );
      return;
    }

    const senderRole: ChatSenderRole =
      mode === 'admin' ? 'admin' : mode === 'store' ? 'store' : 'customer';

    setSending(true);
    setDraft('');
    try {
      const created = await sendChatMessage({
        conversationId: activeConv.id,
        senderId: user.id,
        senderRole,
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

  const getConversationTitle = (conv: ChatConversation) => {
    if (mode === 'customer') {
      if (conv.conversation_type === 'support') return 'مدير منصة سوق سقطرى';
      return conv.store?.name || 'متجر في سوق سقطرى';
    }
    return conv.customer?.full_name || conv.customer?.email || 'زبون';
  };

  const getUnreadCount = (conv: ChatConversation) =>
    mode === 'customer' ? conv.customer_unread_count : conv.staff_unread_count;

  return (
    <div
      className={cn(
        'surface-card flex overflow-hidden border border-[#DCE4DF] bg-white',
        heightClass
      )}
    >
      {/* Conversations List Pane */}
      <div
        className={cn(
          'flex w-full flex-col border-l border-[#DCE4DF] bg-[#F9FAF9] md:w-80 lg:w-96',
          mobileShowChat ? 'hidden md:flex' : 'flex'
        )}
      >
        <div className="flex items-center justify-between gap-2 border-b border-[#DCE4DF] bg-white px-4 py-3.5">
          <h2 className="flex items-center gap-2 text-sm font-extrabold text-[#123D32]">
            <MessageSquare className="h-4 w-4 text-[#208568]" />
            {mode === 'admin'
              ? 'محادثات الزبائن (الدعم)'
              : mode === 'store'
              ? 'دردشات زبائن المتجر'
              : 'محادثاتي'}
          </h2>
          {mode === 'customer' && (
            <Button
              variant="accent"
              size="sm"
              loading={startingSupport}
              onClick={handleStartSupportChat}
              icon={<Headphones className="h-3.5 w-3.5" />}
            >
              مدير المنصة
            </Button>
          )}
        </div>

        <div className="flex-1 overflow-y-auto divide-y divide-[#EDF2EE]">
          {loadingConvs ? (
            <div className="space-y-3 p-4">
              <SkeletonBox className="h-16 w-full" />
              <SkeletonBox className="h-16 w-full" />
              <SkeletonBox className="h-16 w-full" />
            </div>
          ) : conversations.length === 0 ? (
            <div className="flex h-full flex-col items-center justify-center p-6 text-center">
              <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-[#E9F5F0] text-[#208568]">
                <MessageSquare className="h-6 w-6" />
              </div>
              <p className="text-sm font-extrabold text-[#123D32]">
                لا توجد محادثات بعد
              </p>
              <p className="mt-1 text-xs text-[#616E6A]">
                {mode === 'customer'
                  ? 'ابدأ محادثة مباشرة مع مدير المنصة أو مع أي متجر أو مكتب عقاري.'
                  : 'ستظهر هنا رسائل الزبائن فور تواصلهم معك.'}
              </p>
              {mode === 'customer' && (
                <Button
                  variant="primary"
                  size="sm"
                  className="mt-4"
                  loading={startingSupport}
                  onClick={handleStartSupportChat}
                  icon={<Headphones className="h-4 w-4" />}
                >
                  تحدث مع مدير المنصة
                </Button>
              )}
            </div>
          ) : (
            conversations.map((conv) => {
              const selected = conv.id === activeConvId;
              const unread = getUnreadCount(conv);
              const isSupport = conv.conversation_type === 'support';

              return (
                <button
                  key={conv.id}
                  type="button"
                  onClick={() => {
                    setActiveConvId(conv.id);
                    setMobileShowChat(true);
                  }}
                  className={cn(
                    'flex w-full items-start gap-3 px-4 py-3.5 text-right transition-colors',
                    selected ? 'bg-[#E9F5F0]' : 'hover:bg-white'
                  )}
                >
                  <div
                    className={cn(
                      'flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-2xl text-sm font-black text-white shadow-sm',
                      isSupport && mode === 'customer'
                        ? 'bg-[#123D32] text-[#E9A83A]'
                        : 'bg-[#208568]'
                    )}
                  >
                    {mode === 'customer' ? (
                      isSupport ? (
                        <ShieldCheck className="h-5 w-5" />
                      ) : conv.store?.logo_url ? (
                        <img
                          src={conv.store.logo_url}
                          alt={conv.store.name}
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        <StoreIcon className="h-5 w-5" />
                      )
                    ) : (
                      (conv.customer?.full_name?.[0] || 'ز').toUpperCase()
                    )}
                  </div>

                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <p className="truncate text-sm font-extrabold text-[#123D32]">
                        {getConversationTitle(conv)}
                      </p>
                      <span className="shrink-0 text-[10px] font-semibold text-[#616E6A]">
                        {formatRelativeTime(conv.last_message_at)}
                      </span>
                    </div>
                    <div className="mt-1 flex items-center justify-between gap-2">
                      <p className="truncate text-xs text-[#616E6A]">
                        {conv.last_message_preview ||
                          conv.subject ||
                          'ابدأ المحادثة الآن...'}
                      </p>
                      {unread > 0 && (
                        <span className="flex h-5 min-w-[20px] shrink-0 items-center justify-center rounded-full bg-[#E9A83A] px-1.5 font-latin text-[10px] font-black text-[#123D32]">
                          {unread}
                        </span>
                      )}
                    </div>
                  </div>
                </button>
              );
            })
          )}
        </div>
      </div>

      {/* Active Chat Thread Pane */}
      <div
        className={cn(
          'flex min-w-0 flex-1 flex-col bg-[#F6F7F5]',
          mobileShowChat ? 'flex' : 'hidden md:flex'
        )}
      >
        {!activeConv ? (
          <div className="flex h-full flex-col items-center justify-center p-8 text-center">
            <div className="mb-3 flex h-16 w-16 items-center justify-center rounded-3xl bg-white text-[#208568] shadow-soft">
              <MessageSquare className="h-8 w-8" />
            </div>
            <h3 className="text-base font-extrabold text-[#123D32]">
              اختر محادثة للبدء
            </h3>
            <p className="mt-1 max-w-sm text-xs text-[#616E6A]">
              يمكنك التواصل الفوري مع مدير منصة سوق سقطرى أو أصحاب المتاجر
              والمكاتب العقارية مباشرة من داخل المنصة.
            </p>
          </div>
        ) : (
          <>
            {/* Thread Header */}
            <div className="flex items-center justify-between gap-3 border-b border-[#DCE4DF] bg-white px-4 py-3">
              <div className="flex items-center gap-2.5 min-w-0">
                <button
                  type="button"
                  onClick={() => setMobileShowChat(false)}
                  aria-label="الرجوع لقائمة المحادثات"
                  className="rounded-lg p-1.5 text-[#123D32] hover:bg-[#F6F7F5] md:hidden"
                >
                  <ArrowRight className="h-5 w-5" />
                </button>
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <h3 className="truncate text-sm font-extrabold text-[#123D32]">
                      {getConversationTitle(activeConv)}
                    </h3>
                    {mode === 'customer' &&
                      activeConv.conversation_type === 'support' && (
                        <ShieldCheck className="h-4 w-4 shrink-0 text-[#E9A83A]" />
                      )}
                    {mode === 'customer' && activeConv.store?.is_verified && (
                      <BadgeCheck className="h-4 w-4 shrink-0 text-[#208568]" />
                    )}
                  </div>
                  <p className="truncate text-[11px] text-[#616E6A]">
                    {mode === 'customer'
                      ? activeConv.conversation_type === 'support'
                        ? 'دعم وإدارة سوق سقطرى المباشر'
                        : activeConv.subject || 'تواصل مباشر مع المتجر'
                      : activeConv.customer?.phone ||
                        activeConv.customer?.email ||
                        'زبون في سوق سقطرى'}
                  </p>
                </div>
              </div>

              {mode === 'customer' && activeConv.store?.slug && (
                <Link to={`/store/${activeConv.store.slug}`}>
                  <Button variant="outline" size="sm">
                    زيارة المتجر
                  </Button>
                </Link>
              )}
            </div>

            {/* Messages Stream */}
            <div className="flex-1 space-y-3 overflow-y-auto p-4 sm:p-5">
              {loadingMsgs ? (
                <div className="space-y-3">
                  <SkeletonBox className="h-12 w-2/3" />
                  <SkeletonBox className="mr-auto h-12 w-1/2" />
                </div>
              ) : messages.length === 0 ? (
                <div className="flex h-full flex-col items-center justify-center text-center text-xs text-[#616E6A]">
                  <p className="rounded-2xl border border-[#DCE4DF] bg-white px-4 py-3 font-semibold text-[#123D32]">
                    مرحباً بك! اكتب رسالتك الأولى بالأسفل وسيرد عليك الطرف الآخر
                    مباشرة هنا.
                  </p>
                </div>
              ) : (
                messages.map((msg) => {
                  const isMine = msg.sender_id === user?.id;
                  const roleTag =
                    msg.sender_role === 'admin'
                      ? 'إدارة المنصة'
                      : msg.sender_role === 'store'
                      ? 'المتجر'
                      : 'زبون';

                  return (
                    <div
                      key={msg.id}
                      className={cn(
                        'flex flex-col',
                        isMine ? 'items-start' : 'items-end'
                      )}
                    >
                      <div
                        className={cn(
                          'max-w-[82%] rounded-2xl px-4 py-2.5 text-sm shadow-soft sm:max-w-[70%]',
                          isMine
                            ? 'rounded-tr-sm bg-[#123D32] text-white'
                            : 'rounded-tl-sm border border-[#DCE4DF] bg-white text-[#252B29]'
                        )}
                      >
                        {!isMine && (
                          <p className="mb-1 text-[10px] font-extrabold text-[#208568]">
                            {msg.sender?.full_name || roleTag} • {roleTag}
                          </p>
                        )}
                        <p className="whitespace-pre-wrap leading-relaxed">
                          {msg.body}
                        </p>
                        <div
                          className={cn(
                            'mt-1 flex items-center justify-end gap-1 text-[10px]',
                            isMine ? 'text-white/70' : 'text-[#7D8A86]'
                          )}
                        >
                          <span>{formatRelativeTime(msg.created_at)}</span>
                          {isMine &&
                            (msg.is_read ? (
                              <CheckCheck className="h-3 w-3 text-[#E9A83A]" />
                            ) : (
                              <Check className="h-3 w-3" />
                            ))}
                        </div>
                      </div>
                    </div>
                  );
                })
              )}
              <div ref={messagesEndRef} />
            </div>

            {/* Message Input Bar */}
            <form
              onSubmit={handleSend}
              className="flex items-center gap-2 border-t border-[#DCE4DF] bg-white p-3"
            >
              <input
                type="text"
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                placeholder="اكتب رسالتك هنا..."
                maxLength={2000}
                className="input-field flex-1"
              />
              <Button
                type="submit"
                variant="primary"
                loading={sending}
                disabled={!draft.trim()}
                icon={<Send className="h-4 w-4" />}
              >
                إرسال
              </Button>
            </form>
          </>
        )}
      </div>
    </div>
  );
};
