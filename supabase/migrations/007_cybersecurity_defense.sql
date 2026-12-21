-- =============================================================================
-- Socotra Market (سوق سقطرى) - Cybersecurity Defense & Intrusion Reporting Module
-- Tables: security_events, blocked_actors
-- RPCs: log_security_event, check_actor_blocked, check_login_rate_limit
-- =============================================================================

-- -----------------------------------------------------------------------------
-- 1. Security & Intrusion Events Table (تقارير محاولات الاختراق والهجمات)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.security_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  event_type TEXT NOT NULL CHECK (
    event_type IN (
      'brute_force_login',
      'failed_login',
      'xss_attempt',
      'sqli_probe',
      'path_traversal',
      'unauthorized_admin_access',
      'honeypot_triggered',
      'rate_limit_exceeded',
      'blocked_actor_attempt',
      'suspicious_activity'
    )
  ),
  severity TEXT NOT NULL DEFAULT 'medium' CHECK (
    severity IN ('low', 'medium', 'high', 'critical')
  ),
  actor_fingerprint TEXT,
  user_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  attempted_email TEXT,
  ip_address TEXT,
  country TEXT,
  country_code TEXT,
  city TEXT,
  isp TEXT,
  device_type TEXT,
  os_name TEXT,
  browser_name TEXT,
  user_agent TEXT,
  screen_resolution TEXT,
  timezone TEXT,
  language TEXT,
  target_path TEXT,
  payload_sample TEXT,
  action_taken TEXT NOT NULL DEFAULT 'logged' CHECK (
    action_taken IN ('logged', 'blocked', 'rate_limited', 'auto_banned')
  ),
  is_reviewed BOOLEAN NOT NULL DEFAULT FALSE,
  reviewed_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  reviewed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_security_events_created ON public.security_events(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_security_events_type ON public.security_events(event_type, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_security_events_severity ON public.security_events(severity, is_reviewed, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_security_events_ip ON public.security_events(ip_address, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_security_events_fp ON public.security_events(actor_fingerprint, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_security_events_country ON public.security_events(country);

-- -----------------------------------------------------------------------------
-- 2. Blocked Actors / IPs / Fingerprints Table (قائمة الحظر السيبراني)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.blocked_actors (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  ip_address TEXT,
  actor_fingerprint TEXT,
  country TEXT,
  device_info TEXT,
  reason TEXT NOT NULL,
  blocked_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  expires_at TIMESTAMPTZ,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT blocked_actor_identifier_required CHECK (
    ip_address IS NOT NULL OR actor_fingerprint IS NOT NULL
  )
);

CREATE INDEX IF NOT EXISTS idx_blocked_actors_active_ip
  ON public.blocked_actors(ip_address)
  WHERE is_active = TRUE AND ip_address IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_blocked_actors_active_fp
  ON public.blocked_actors(actor_fingerprint)
  WHERE is_active = TRUE AND actor_fingerprint IS NOT NULL;

-- -----------------------------------------------------------------------------
-- 3. Row Level Security (Strictly Super Admin visibility)
-- -----------------------------------------------------------------------------
ALTER TABLE public.security_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.blocked_actors ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Only super admins read security events" ON public.security_events;
CREATE POLICY "Only super admins read security events"
  ON public.security_events FOR SELECT
  USING (public.is_super_admin());

DROP POLICY IF EXISTS "Only super admins update security events" ON public.security_events;
CREATE POLICY "Only super admins update security events"
  ON public.security_events FOR UPDATE
  USING (public.is_super_admin())
  WITH CHECK (public.is_super_admin());

DROP POLICY IF EXISTS "Only super admins delete security events" ON public.security_events;
CREATE POLICY "Only super admins delete security events"
  ON public.security_events FOR DELETE
  USING (public.is_super_admin());

DROP POLICY IF EXISTS "Only super admins manage blocked actors" ON public.blocked_actors;
CREATE POLICY "Only super admins manage blocked actors"
  ON public.blocked_actors FOR ALL
  USING (public.is_super_admin())
  WITH CHECK (public.is_super_admin());

-- -----------------------------------------------------------------------------
-- 4. Safe Security RPCs (Log Intrusion + Auto-Defense + Blocklist Check)
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.log_security_event(
  p_event_type TEXT,
  p_severity TEXT DEFAULT 'medium',
  p_actor_fingerprint TEXT DEFAULT NULL,
  p_attempted_email TEXT DEFAULT NULL,
  p_ip_address TEXT DEFAULT NULL,
  p_country TEXT DEFAULT NULL,
  p_country_code TEXT DEFAULT NULL,
  p_city TEXT DEFAULT NULL,
  p_isp TEXT DEFAULT NULL,
  p_device_type TEXT DEFAULT NULL,
  p_os_name TEXT DEFAULT NULL,
  p_browser_name TEXT DEFAULT NULL,
  p_user_agent TEXT DEFAULT NULL,
  p_screen_resolution TEXT DEFAULT NULL,
  p_timezone TEXT DEFAULT NULL,
  p_language TEXT DEFAULT NULL,
  p_target_path TEXT DEFAULT NULL,
  p_payload_sample TEXT DEFAULT NULL,
  p_action_taken TEXT DEFAULT 'logged'
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_event_id UUID;
  v_recent_critical INTEGER := 0;
  v_auto_blocked BOOLEAN := FALSE;
  v_clean_type TEXT;
  v_clean_severity TEXT;
  v_clean_action TEXT;
BEGIN
  v_clean_type := CASE
    WHEN p_event_type IN (
      'brute_force_login', 'failed_login', 'xss_attempt', 'sqli_probe',
      'path_traversal', 'unauthorized_admin_access', 'honeypot_triggered',
      'rate_limit_exceeded', 'blocked_actor_attempt', 'suspicious_activity'
    ) THEN p_event_type
    ELSE 'suspicious_activity'
  END;

  v_clean_severity := CASE
    WHEN p_severity IN ('low', 'medium', 'high', 'critical') THEN p_severity
    ELSE 'medium'
  END;

  v_clean_action := CASE
    WHEN p_action_taken IN ('logged', 'blocked', 'rate_limited', 'auto_banned') THEN p_action_taken
    ELSE 'logged'
  END;

  INSERT INTO public.security_events (
    event_type, severity, actor_fingerprint, user_id, attempted_email,
    ip_address, country, country_code, city, isp,
    device_type, os_name, browser_name, user_agent,
    screen_resolution, timezone, language,
    target_path, payload_sample, action_taken
  )
  VALUES (
    v_clean_type,
    v_clean_severity,
    left(p_actor_fingerprint, 120),
    auth.uid(),
    left(p_attempted_email, 160),
    left(p_ip_address, 64),
    left(p_country, 80),
    left(p_country_code, 8),
    left(p_city, 80),
    left(p_isp, 120),
    left(p_device_type, 40),
    left(p_os_name, 60),
    left(p_browser_name, 60),
    left(p_user_agent, 300),
    left(p_screen_resolution, 40),
    left(p_timezone, 80),
    left(p_language, 40),
    left(p_target_path, 220),
    left(p_payload_sample, 240),
    v_clean_action
  )
  RETURNING id INTO v_event_id;

  -- Active Cyber Defense: Auto-block attacker after 5+ high/critical attacks within 15 minutes
  IF v_clean_severity IN ('high', 'critical')
     AND (p_actor_fingerprint IS NOT NULL OR p_ip_address IS NOT NULL)
     AND NOT public.is_super_admin() THEN

    SELECT COUNT(*) INTO v_recent_critical
    FROM public.security_events
    WHERE severity IN ('high', 'critical')
      AND created_at > NOW() - INTERVAL '15 minutes'
      AND (
        (p_actor_fingerprint IS NOT NULL AND actor_fingerprint = p_actor_fingerprint)
        OR (p_ip_address IS NOT NULL AND ip_address = p_ip_address)
      );

    IF v_recent_critical >= 5 THEN
      IF NOT EXISTS (
        SELECT 1 FROM public.blocked_actors
        WHERE is_active = TRUE
          AND (expires_at IS NULL OR expires_at > NOW())
          AND (
            (p_actor_fingerprint IS NOT NULL AND actor_fingerprint = p_actor_fingerprint)
            OR (p_ip_address IS NOT NULL AND ip_address = p_ip_address)
          )
      ) THEN
        INSERT INTO public.blocked_actors (
          ip_address, actor_fingerprint, country, device_info, reason, expires_at
        )
        VALUES (
          left(p_ip_address, 64),
          left(p_actor_fingerprint, 120),
          left(p_country, 80),
          left(coalesce(p_device_type, '') || ' • ' || coalesce(p_os_name, '') || ' • ' || coalesce(p_browser_name, ''), 160),
          'حظر تلقائي من نظام الدفاع السيبراني بسبب تكرار محاولات الاختراق (' || v_clean_type || ')',
          NOW() + INTERVAL '24 hours'
        );
        v_auto_blocked := TRUE;
      END IF;
    END IF;
  END IF;

  RETURN jsonb_build_object(
    'event_id', v_event_id,
    'auto_blocked', v_auto_blocked
  );
END;
$$;

GRANT EXECUTE ON FUNCTION public.log_security_event(
  TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT,
  TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT
) TO anon, authenticated;

-- RPC: Check if current IP or device fingerprint is blocked by Cyber Defense
CREATE OR REPLACE FUNCTION public.check_actor_blocked(
  p_actor_fingerprint TEXT DEFAULT NULL,
  p_ip_address TEXT DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_block RECORD;
BEGIN
  -- Never lock out an authenticated Super Admin
  IF public.is_super_admin() THEN
    RETURN jsonb_build_object('blocked', FALSE);
  END IF;

  SELECT reason, expires_at INTO v_block
  FROM public.blocked_actors
  WHERE is_active = TRUE
    AND (expires_at IS NULL OR expires_at > NOW())
    AND (
      (p_actor_fingerprint IS NOT NULL AND actor_fingerprint = p_actor_fingerprint)
      OR (p_ip_address IS NOT NULL AND ip_address = p_ip_address)
    )
  ORDER BY created_at DESC
  LIMIT 1;

  IF FOUND THEN
    RETURN jsonb_build_object(
      'blocked', TRUE,
      'reason', v_block.reason,
      'expires_at', v_block.expires_at
    );
  END IF;

  RETURN jsonb_build_object('blocked', FALSE);
END;
$$;

GRANT EXECUTE ON FUNCTION public.check_actor_blocked(TEXT, TEXT) TO anon, authenticated;

-- RPC: Check login brute-force rate limit (max 5 failed attempts per 15 min)
CREATE OR REPLACE FUNCTION public.check_login_rate_limit(
  p_actor_fingerprint TEXT,
  p_email TEXT DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_attempts INTEGER := 0;
BEGIN
  SELECT COUNT(*) INTO v_attempts
  FROM public.security_events
  WHERE event_type IN ('failed_login', 'brute_force_login')
    AND created_at > NOW() - INTERVAL '15 minutes'
    AND (
      actor_fingerprint = p_actor_fingerprint
      OR (p_email IS NOT NULL AND lower(attempted_email) = lower(trim(p_email)))
    );

  RETURN jsonb_build_object(
    'attempts', v_attempts,
    'locked', v_attempts >= 5,
    'remaining', GREATEST(0, 5 - v_attempts)
  );
END;
$$;

GRANT EXECUTE ON FUNCTION public.check_login_rate_limit(TEXT, TEXT) TO anon, authenticated;
