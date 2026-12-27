import { isSupabaseConfigured, supabase } from '../lib/supabase';
import type {
  ChatConversation,
  ChatMessage,
  ChatSenderRole,
} from '../types/database';

const CONVERSATION_SELECT = `
  *,
  customer:profiles!chat_conversations_customer_id_fkey(id, full_name, email, phone, avatar_url),
  store:stores(id, name, slug, logo_url, is_verified, store_kind)
`;

const MESSAGE_SELECT = `
  *,
  sender:profiles!chat_messages_sender_id_fkey(id, full_name, avatar_url, role)
`;

export async function fetchCustomerConversations(
  customerId: string
): Promise<ChatConversation[]> {
  if (!isSupabaseConfigured) return [];
  const { data, error } = await supabase
    .from('chat_conversations')
    .select(CONVERSATION_SELECT)
    .eq('customer_id', customerId)
    .order('last_message_at', { ascending: false });

  if (error) throw error;
  return (data ?? []) as ChatConversation[];
}

export async function fetchStoreConversations(
  storeId: string
): Promise<ChatConversation[]> {
  if (!isSupabaseConfigured) return [];
  const { data, error } = await supabase
    .from('chat_conversations')
    .select(CONVERSATION_SELECT)
    .eq('conversation_type', 'store')
    .eq('store_id', storeId)
    .order('last_message_at', { ascending: false });

  if (error) throw error;
  return (data ?? []) as ChatConversation[];
}

export async function fetchSupportConversationsAdmin(): Promise<
  ChatConversation[]
> {
  if (!isSupabaseConfigured) return [];
  const { data, error } = await supabase
    .from('chat_conversations')
    .select(CONVERSATION_SELECT)
    .eq('conversation_type', 'support')
    .order('last_message_at', { ascending: false });

  if (error) throw error;
  return (data ?? []) as ChatConversation[];
}

export async function getOrCreateSupportConversation(
  customerId: string,
  subject = 'تواصل مع إدارة سوق سقطرى'
): Promise<ChatConversation> {
  const { data: existing, error: selErr } = await supabase
    .from('chat_conversations')
    .select(CONVERSATION_SELECT)
    .eq('customer_id', customerId)
    .eq('conversation_type', 'support')
    .maybeSingle();

  if (selErr) throw selErr;
  if (existing) return existing as ChatConversation;

  const { data: created, error: insErr } = await supabase
    .from('chat_conversations')
    .insert({
      conversation_type: 'support',
      customer_id: customerId,
      store_id: null,
      subject,
    })
    .select(CONVERSATION_SELECT)
    .single();

  if (insErr) throw insErr;
  return created as ChatConversation;
}

export async function getOrCreateStoreConversation(
  customerId: string,
  storeId: string,
  subject?: string
): Promise<ChatConversation> {
  const { data: existing, error: selErr } = await supabase
    .from('chat_conversations')
    .select(CONVERSATION_SELECT)
    .eq('customer_id', customerId)
    .eq('conversation_type', 'store')
    .eq('store_id', storeId)
    .maybeSingle();

  if (selErr) throw selErr;
  if (existing) return existing as ChatConversation;

  const { data: created, error: insErr } = await supabase
    .from('chat_conversations')
    .insert({
      conversation_type: 'store',
      customer_id: customerId,
      store_id: storeId,
      subject: subject || null,
    })
    .select(CONVERSATION_SELECT)
    .single();

  if (insErr) throw insErr;
  return created as ChatConversation;
}

export async function fetchChatMessages(
  conversationId: string
): Promise<ChatMessage[]> {
  if (!isSupabaseConfigured) return [];
  const { data, error } = await supabase
    .from('chat_messages')
    .select(MESSAGE_SELECT)
    .eq('conversation_id', conversationId)
    .order('created_at', { ascending: true });

  if (error) throw error;
  return (data ?? []) as ChatMessage[];
}

export async function sendChatMessage(params: {
  conversationId: string;
  senderId: string;
  senderRole: ChatSenderRole;
  body: string;
}): Promise<ChatMessage> {
  const { data, error } = await supabase
    .from('chat_messages')
    .insert({
      conversation_id: params.conversationId,
      sender_id: params.senderId,
      sender_role: params.senderRole,
      body: params.body.trim(),
    })
    .select(MESSAGE_SELECT)
    .single();

  if (error) throw error;
  return data as ChatMessage;
}

export async function markConversationRead(
  conversationId: string,
  readerSide: 'customer' | 'staff'
): Promise<void> {
  if (!isSupabaseConfigured) return;
  await supabase.rpc('mark_chat_conversation_read', {
    p_conversation_id: conversationId,
    p_reader_side: readerSide,
  });
}

export function subscribeToConversationMessages(
  conversationId: string,
  onNewMessage: (msg: ChatMessage) => void
): () => void {
  if (!isSupabaseConfigured) return () => {};

  const uniqueSuffix = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  const channel = supabase
    .channel(`chat-messages-${conversationId}-${uniqueSuffix}`)
    .on(
      'postgres_changes',
      {
        event: 'INSERT',
        schema: 'public',
        table: 'chat_messages',
        filter: `conversation_id=eq.${conversationId}`,
      },
      async (payload) => {
        const id = (payload.new as { id?: string })?.id;
        if (!id) return;
        const { data } = await supabase
          .from('chat_messages')
          .select(MESSAGE_SELECT)
          .eq('id', id)
          .maybeSingle();
        if (data) onNewMessage(data as ChatMessage);
      }
    )
    .subscribe();

  return () => {
    supabase.removeChannel(channel);
  };
}

export function subscribeToConversationsUpdates(
  channelKey: string,
  onUpdate: () => void
): () => void {
  if (!isSupabaseConfigured) return () => {};

  const uniqueSuffix = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  const channel = supabase
    .channel(`chat-convs-${channelKey}-${uniqueSuffix}`)
    .on(
      'postgres_changes',
      {
        event: '*',
        schema: 'public',
        table: 'chat_conversations',
      },
      () => onUpdate()
    )
    .subscribe();

  return () => {
    supabase.removeChannel(channel);
  };
}
