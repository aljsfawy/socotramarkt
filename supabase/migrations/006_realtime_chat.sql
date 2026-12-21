-- =============================================================================
-- Socotra Market (سوق سقطرى) - Real-time In-Platform Chat Module
-- Supports:
--   1) Customer <-> Platform Manager / Support ('support')
--   2) Customer <-> Store Owner / Real Estate Office ('store')
-- =============================================================================

-- -----------------------------------------------------------------------------
-- 1. Chat Conversations Table
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.chat_conversations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  conversation_type TEXT NOT NULL CHECK (conversation_type IN ('support', 'store')),
  customer_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  store_id UUID REFERENCES public.stores(id) ON DELETE CASCADE,
  subject TEXT,
  last_message_preview TEXT,
  last_message_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  customer_unread_count INTEGER NOT NULL DEFAULT 0 CHECK (customer_unread_count >= 0),
  staff_unread_count INTEGER NOT NULL DEFAULT 0 CHECK (staff_unread_count >= 0),
  status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'closed')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT chat_conv_store_required CHECK (
    (conversation_type = 'support' AND store_id IS NULL)
    OR (conversation_type = 'store' AND store_id IS NOT NULL)
  )
);

-- One continuous support chat per customer
CREATE UNIQUE INDEX IF NOT EXISTS idx_chat_unique_support_per_customer
  ON public.chat_conversations(customer_id)
  WHERE conversation_type = 'support';

-- One continuous chat per (customer, store)
CREATE UNIQUE INDEX IF NOT EXISTS idx_chat_unique_store_per_customer
  ON public.chat_conversations(customer_id, store_id)
  WHERE conversation_type = 'store' AND store_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_chat_conv_customer ON public.chat_conversations(customer_id, last_message_at DESC);
CREATE INDEX IF NOT EXISTS idx_chat_conv_store ON public.chat_conversations(store_id, last_message_at DESC) WHERE store_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_chat_conv_type ON public.chat_conversations(conversation_type, last_message_at DESC);

-- -----------------------------------------------------------------------------
-- 2. Chat Messages Table
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.chat_messages (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  conversation_id UUID NOT NULL REFERENCES public.chat_conversations(id) ON DELETE CASCADE,
  sender_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  sender_role TEXT NOT NULL CHECK (sender_role IN ('customer', 'store', 'admin')),
  body TEXT NOT NULL CHECK (char_length(trim(body)) >= 1 AND char_length(body) <= 2000),
  is_read BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_chat_messages_conv ON public.chat_messages(conversation_id, created_at ASC);

-- -----------------------------------------------------------------------------
-- 3. Access Control Helper & Auto-Update Trigger
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.can_access_chat_conversation(p_conv_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
VOLATILE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.chat_conversations c
    WHERE c.id = p_conv_id
      AND (
        c.customer_id = auth.uid()
        OR (c.conversation_type = 'support' AND public.is_moderator_or_admin())
        OR (
          c.conversation_type = 'store'
          AND c.store_id IS NOT NULL
          AND (public.can_manage_store(c.store_id) OR public.is_super_admin())
        )
      )
  );
$$;

CREATE OR REPLACE FUNCTION public.handle_new_chat_message()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  UPDATE public.chat_conversations
  SET
    last_message_preview = left(trim(NEW.body), 120),
    last_message_at = NEW.created_at,
    staff_unread_count = CASE
      WHEN NEW.sender_role = 'customer' THEN staff_unread_count + 1
      ELSE staff_unread_count
    END,
    customer_unread_count = CASE
      WHEN NEW.sender_role IN ('store', 'admin') THEN customer_unread_count + 1
      ELSE customer_unread_count
    END
  WHERE id = NEW.conversation_id;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_handle_new_chat_message ON public.chat_messages;
CREATE TRIGGER trg_handle_new_chat_message
  AFTER INSERT ON public.chat_messages
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_chat_message();

-- Safe RPC to reset unread count for current reader
CREATE OR REPLACE FUNCTION public.mark_chat_conversation_read(
  p_conversation_id UUID,
  p_reader_side TEXT
)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NOT public.can_access_chat_conversation(p_conversation_id) THEN
    RETURN;
  END IF;

  IF p_reader_side = 'customer' THEN
    UPDATE public.chat_conversations
    SET customer_unread_count = 0
    WHERE id = p_conversation_id AND customer_id = auth.uid();

    UPDATE public.chat_messages
    SET is_read = TRUE
    WHERE conversation_id = p_conversation_id
      AND sender_role IN ('store', 'admin')
      AND is_read = FALSE;
  ELSIF p_reader_side = 'staff' THEN
    UPDATE public.chat_conversations
    SET staff_unread_count = 0
    WHERE id = p_conversation_id;

    UPDATE public.chat_messages
    SET is_read = TRUE
    WHERE conversation_id = p_conversation_id
      AND sender_role = 'customer'
      AND is_read = FALSE;
  END IF;
END;
$$;

GRANT EXECUTE ON FUNCTION public.mark_chat_conversation_read(UUID, TEXT) TO authenticated;

-- -----------------------------------------------------------------------------
-- 4. Row Level Security Policies
-- -----------------------------------------------------------------------------
ALTER TABLE public.chat_conversations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.chat_messages ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Participants view own chat conversations" ON public.chat_conversations;
CREATE POLICY "Participants view own chat conversations"
  ON public.chat_conversations FOR SELECT
  USING (
    customer_id = auth.uid()
    OR (conversation_type = 'support' AND public.is_moderator_or_admin())
    OR (
      conversation_type = 'store'
      AND store_id IS NOT NULL
      AND (public.can_manage_store(store_id) OR public.is_super_admin())
    )
  );

DROP POLICY IF EXISTS "Authenticated users start chat conversations" ON public.chat_conversations;
CREATE POLICY "Authenticated users start chat conversations"
  ON public.chat_conversations FOR INSERT
  WITH CHECK (
    auth.uid() = customer_id
    AND EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid() AND is_banned = FALSE)
  );

DROP POLICY IF EXISTS "Participants update chat conversation status" ON public.chat_conversations;
CREATE POLICY "Participants update chat conversation status"
  ON public.chat_conversations FOR UPDATE
  USING (
    customer_id = auth.uid()
    OR (conversation_type = 'support' AND public.is_moderator_or_admin())
    OR (
      conversation_type = 'store'
      AND store_id IS NOT NULL
      AND (public.can_manage_store(store_id) OR public.is_super_admin())
    )
  )
  WITH CHECK (
    customer_id = auth.uid()
    OR (conversation_type = 'support' AND public.is_moderator_or_admin())
    OR (
      conversation_type = 'store'
      AND store_id IS NOT NULL
      AND (public.can_manage_store(store_id) OR public.is_super_admin())
    )
  );

DROP POLICY IF EXISTS "Participants view chat messages" ON public.chat_messages;
CREATE POLICY "Participants view chat messages"
  ON public.chat_messages FOR SELECT
  USING (public.can_access_chat_conversation(conversation_id));

DROP POLICY IF EXISTS "Participants send chat messages" ON public.chat_messages;
CREATE POLICY "Participants send chat messages"
  ON public.chat_messages FOR INSERT
  WITH CHECK (
    auth.uid() = sender_id
    AND public.can_access_chat_conversation(conversation_id)
  );

-- -----------------------------------------------------------------------------
-- 5. Enable Supabase Realtime for Live Messaging
-- -----------------------------------------------------------------------------
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_publication WHERE pubname = 'supabase_realtime') THEN
    IF NOT EXISTS (
      SELECT 1 FROM pg_publication_tables
      WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = 'chat_messages'
    ) THEN
      ALTER PUBLICATION supabase_realtime ADD TABLE public.chat_messages;
    END IF;
    IF NOT EXISTS (
      SELECT 1 FROM pg_publication_tables
      WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = 'chat_conversations'
    ) THEN
      ALTER PUBLICATION supabase_realtime ADD TABLE public.chat_conversations;
    END IF;
  END IF;
END $$;
