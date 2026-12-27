-- =============================================================================
-- Socotra Market (سوق سقطرى) - Migration 024
-- SOQOTRA AI – مساعد سوق سقطرى الذكي
-- Usage Logs, Rate Limiting, Quotas, FAQs & Admin Governance Settings
-- =============================================================================

-- 1. AI Usage & Audit Logs Table (Strictly Admin-Readable Only!)
CREATE TABLE IF NOT EXISTS public.ai_usage_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  session_key TEXT NOT NULL,
  mode TEXT NOT NULL DEFAULT 'buyer' CHECK (mode IN ('buyer', 'seller')),
  provider TEXT NOT NULL DEFAULT 'cloudflare_workers_ai',
  model_name TEXT,
  user_message TEXT NOT NULL,
  assistant_reply TEXT,
  matched_items_count INTEGER NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'success'
    CHECK (status IN ('success', 'rate_limited', 'quota_exceeded', 'error', 'disabled')),
  error_message TEXT,
  latency_ms INTEGER,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_ai_usage_logs_created_at
  ON public.ai_usage_logs (created_at DESC);

CREATE INDEX IF NOT EXISTS idx_ai_usage_logs_session_recent
  ON public.ai_usage_logs (session_key, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_ai_usage_logs_user_recent
  ON public.ai_usage_logs (user_id, created_at DESC)
  WHERE user_id IS NOT NULL;

-- Strict Row Level Security: Never leak other users' AI queries!
ALTER TABLE public.ai_usage_logs ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Admins can read all AI usage logs" ON public.ai_usage_logs;
CREATE POLICY "Admins can read all AI usage logs"
  ON public.ai_usage_logs
  FOR SELECT
  TO authenticated
  USING (public.is_admin_or_moderator());

DROP POLICY IF EXISTS "Users can insert own AI fallback logs" ON public.ai_usage_logs;
CREATE POLICY "Users can insert own AI fallback logs"
  ON public.ai_usage_logs
  FOR INSERT
  TO authenticated
  WITH CHECK (user_id = auth.uid());

-- 2. Default SOQOTRA AI Governance Settings in platform_settings
INSERT INTO public.platform_settings (key, value)
VALUES (
  'soqotra_ai_settings',
  jsonb_build_object(
    'enabled', TRUE,
    'provider', 'cloudflare_workers_ai',
    'model', '@cf/meta/llama-3.1-8b-instruct',
    'max_messages_per_user_daily', 20,
    'max_global_daily_requests', 500,
    'max_requests_per_minute', 5,
    'allow_guests', TRUE,
    'system_instructions', 'أنت SOQOTRA AI – مساعد سوق سقطرى الذكي (Socotra Market). أجب بدقة واختصار واحترافية بنفس لغة المستخدم (العربية أو الإنجليزية). اعتمد فقط على المنتجات والمتاجر والإعلانات والأسعار الفعلية الموجودة في سياق قاعدة البيانات المزوّد لك ولا تخترع أي سعر أو منتج أو متجر غير موجود.',
    'faqs', jsonb_build_array(
      jsonb_build_object(
        'q', 'كيف أشتري منتجاً من متجر في سوق سقطرى؟',
        'a', 'ادخل لأي متجر ثلاثي الأبعاد من صفحة المتاجر، اضغط على الرف أو المنتج لمعاينته 360°، ثم اضغط شراء الآن أو إضافة إلى السلة وأكمل بيانات التوصيل. تُحجز الكمية باسمك فوراً.'
      ),
      jsonb_build_object(
        'q', 'كيف أفتح متجراً خاصاً بي أو مكتباً عقارياً؟',
        'a', 'سجّل دخولك ثم انتقل إلى صفحة المتاجر واضغط "افتح متجرك الآن"، ارفع الشعار والغلاف وصورة البائع، وأضف منتجاتك ليتم اعتمادها وعرضها في متجرك الـ 3D.'
      ),
      jsonb_build_object(
        'q', 'ما طرق الدفع المتوفرة في سوق سقطرى؟',
        'a', 'يدعم سوق سقطرى الدفع عند الاستلام، بنك الكريمي، العمقي للصرافة، النجم، والتحويل البنكي المباشر.'
      )
    )
  )
)
ON CONFLICT (key) DO NOTHING;
