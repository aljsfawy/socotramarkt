-- =============================================================================
-- Socotra Market (سوق سقطرى) - Profiles Column Privacy Hardening
-- Prevents anonymous attackers from scraping emails, phones, or admin roles
-- while keeping public seller display info (name, avatar, verified badge) working.
-- =============================================================================

-- Explicit least-privilege for anonymous role on profiles
REVOKE ALL ON public.profiles FROM anon;
GRANT SELECT (id, full_name, avatar_url, is_verified, account_type, region_id, created_at)
  ON public.profiles TO anon;

-- Ensure anon cannot write directly to any sensitive tables
REVOKE INSERT, UPDATE, DELETE ON public.listings FROM anon;
REVOKE INSERT, UPDATE, DELETE ON public.stores FROM anon;
REVOKE INSERT, UPDATE, DELETE ON public.store_products FROM anon;
REVOKE INSERT, UPDATE, DELETE ON public.admin_logs FROM anon;
REVOKE INSERT, UPDATE, DELETE ON public.security_events FROM anon;
REVOKE INSERT, UPDATE, DELETE ON public.blocked_actors FROM anon;
REVOKE INSERT, UPDATE, DELETE ON public.platform_settings FROM anon;
REVOKE INSERT, UPDATE, DELETE ON public.chat_conversations FROM anon;
REVOKE INSERT, UPDATE, DELETE ON public.chat_messages FROM anon;
