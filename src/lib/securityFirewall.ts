import type { SecurityEventType, SecuritySeverity } from '../types/database';
import { getPersistentVisitorHash } from '../services/analyticsService';

export interface ClientDeviceAndGeo {
  actorFingerprint: string;
  deviceType: string;
  osName: string;
  browserName: string;
  userAgent: string;
  screenResolution: string;
  timezone: string;
  language: string;
  ipAddress: string | null;
  country: string | null;
  countryCode: string | null;
  city: string | null;
  isp: string | null;
}

interface CachedGeo {
  ipAddress: string | null;
  country: string | null;
  countryCode: string | null;
  city: string | null;
  isp: string | null;
  fetchedAt: number;
}

const GEO_CACHE_KEY = 'socotra_sec_geo_cache';

export function parseDeviceMetadata() {
  const ua = typeof navigator !== 'undefined' ? navigator.userAgent : '';
  const width = typeof window !== 'undefined' ? window.innerWidth : 1280;

  let deviceType = 'كمبيوتر (Desktop)';
  if (/iPad|Tablet|PlayBook|Silk/i.test(ua) || (width >= 640 && width < 1024 && /Mobile|Android/i.test(ua))) {
    deviceType = 'جهاز لوحي (Tablet)';
  } else if (/Mobi|Android|iPhone|iPod|BlackBerry|IEMobile|Opera Mini/i.test(ua) || width < 640) {
    deviceType = 'هاتف ذكي (Mobile)';
  }

  let osName = 'غير معروف';
  if (/Windows NT 10\.0/i.test(ua)) osName = 'Windows 10/11';
  else if (/Windows/i.test(ua)) osName = 'Windows';
  else if (/iPhone|iPad|iPod/i.test(ua)) osName = 'iOS / iPadOS';
  else if (/Android/i.test(ua)) osName = 'Android';
  else if (/Mac OS X/i.test(ua)) osName = 'macOS';
  else if (/Linux/i.test(ua)) osName = 'Linux';

  let browserName = 'غير معروف';
  if (/Edg\//i.test(ua)) browserName = 'Microsoft Edge';
  else if (/OPR\/|Opera/i.test(ua)) browserName = 'Opera';
  else if (/Chrome\//i.test(ua) && !/Edg\//i.test(ua)) browserName = 'Google Chrome';
  else if (/Firefox\//i.test(ua)) browserName = 'Mozilla Firefox';
  else if (/Safari\//i.test(ua) && !/Chrome\//i.test(ua)) browserName = 'Safari';

  const screenResolution =
    typeof window !== 'undefined' && window.screen
      ? `${window.screen.width}x${window.screen.height}`
      : 'unknown';

  let timezone = 'UTC';
  try {
    timezone = Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
  } catch {
    timezone = 'UTC';
  }

  const language =
    typeof navigator !== 'undefined' ? navigator.language || 'ar' : 'ar';

  return {
    actorFingerprint: getPersistentVisitorHash(),
    deviceType,
    osName,
    browserName,
    userAgent: ua.slice(0, 300),
    screenResolution,
    timezone,
    language,
  };
}

export async function fetchGeoInfoCached(): Promise<Omit<CachedGeo, 'fetchedAt'>> {
  try {
    const raw = sessionStorage.getItem(GEO_CACHE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as CachedGeo;
      if (Date.now() - parsed.fetchedAt < 30 * 60 * 1000) {
        return {
          ipAddress: parsed.ipAddress,
          country: parsed.country,
          countryCode: parsed.countryCode,
          city: parsed.city,
          isp: parsed.isp,
        };
      }
    }
  } catch {
    // ignore storage errors
  }

  // Try HTTPS geolocation providers cleanly with short timeout
  const providers: {
    url: string;
    parse: (d: Record<string, unknown>) => Omit<CachedGeo, 'fetchedAt'>;
  }[] = [
    {
      url: 'https://ipwho.is/',
      parse: (d) => ({
        ipAddress: (d.ip as string) || null,
        country: (d.country as string) || null,
        countryCode: (d.country_code as string) || null,
        city: (d.city as string) || null,
        isp: ((d.connection as Record<string, unknown> | undefined)?.isp as string) || null,
      }),
    },
    {
      url: 'https://ipapi.co/json/',
      parse: (d) => ({
        ipAddress: (d.ip as string) || null,
        country: (d.country_name as string) || null,
        countryCode: (d.country_code as string) || null,
        city: (d.city as string) || null,
        isp: (d.org as string) || null,
      }),
    },
  ];

  for (const p of providers) {
    try {
      const controller = new AbortController();
      const timeout = window.setTimeout(() => controller.abort(), 3500);
      const res = await fetch(p.url, { signal: controller.signal });
      window.clearTimeout(timeout);
      if (!res.ok) continue;
      const json = (await res.json()) as Record<string, unknown>;
      const parsed = p.parse(json);
      if (parsed.ipAddress || parsed.country) {
        try {
          sessionStorage.setItem(
            GEO_CACHE_KEY,
            JSON.stringify({ ...parsed, fetchedAt: Date.now() })
          );
        } catch {
          // ignore
        }
        return parsed;
      }
    } catch {
      // try next provider
    }
  }

  return {
    ipAddress: null,
    country: null,
    countryCode: null,
    city: null,
    isp: null,
  };
}

export async function collectFullActorTelemetry(): Promise<ClientDeviceAndGeo> {
  const device = parseDeviceMetadata();
  const geo = await fetchGeoInfoCached();
  return { ...device, ...geo };
}

// =============================================================================
// Input Firewall: Real-time SQLi, XSS, and Path Traversal Threat Detection
// =============================================================================
const XSS_PATTERNS: RegExp[] = [
  /<\s*script\b/i,
  /javascript\s*:/i,
  /on(error|load|click|mouseover|focus|submit)\s*=/i,
  /<\s*(iframe|object|embed|svg\s+onload)/i,
  /document\s*\.\s*(cookie|write|location)/i,
];

const SQLI_PATTERNS: RegExp[] = [
  /(\bunion\b[\s\S]*\bselect\b)/i,
  /('\s*or\s*['"]?\d+['"]?\s*=\s*['"]?\d+|--\s*$|;\s*drop\s+table)/i,
  /(\bdrop\s+table\b|\btruncate\s+table\b|\bdelete\s+from\b\s+public\.)/i,
  /(sleep\s*\(\s*\d+\s*\)|pg_sleep\s*\(|benchmark\s*\()/i,
  /(\binformation_schema\b|\bpg_catalog\b)/i,
];

const PATH_TRAVERSAL_PATTERNS: RegExp[] = [
  /\.\.[/\\]\.\./,
  /(\/etc\/passwd|\/proc\/self|win\.ini|\.env\b)/i,
];

export interface ThreatDetectionResult {
  isThreat: boolean;
  eventType?: SecurityEventType;
  severity?: SecuritySeverity;
  matchedSample?: string;
}

export function inspectInputForThreats(input: string): ThreatDetectionResult {
  if (!input || input.length < 3) return { isThreat: false };

  for (const regex of XSS_PATTERNS) {
    if (regex.test(input)) {
      return {
        isThreat: true,
        eventType: 'xss_attempt',
        severity: 'high',
        matchedSample: input.slice(0, 180),
      };
    }
  }

  for (const regex of SQLI_PATTERNS) {
    if (regex.test(input)) {
      return {
        isThreat: true,
        eventType: 'sqli_probe',
        severity: 'critical',
        matchedSample: input.slice(0, 180),
      };
    }
  }

  for (const regex of PATH_TRAVERSAL_PATTERNS) {
    if (regex.test(input)) {
      return {
        isThreat: true,
        eventType: 'path_traversal',
        severity: 'high',
        matchedSample: input.slice(0, 180),
      };
    }
  }

  return { isThreat: false };
}

export const HONEYPOT_PATHS = [
  '/wp-admin',
  '/wp-login.php',
  '/phpmyadmin',
  '/pma',
  '/.env',
  '/config.php',
  '/administrator',
  '/admin.php',
  '/api/debug',
  '/shell.php',
];

export function isHoneypotPath(pathname: string): boolean {
  const lower = pathname.toLowerCase();
  return HONEYPOT_PATHS.some((p) => lower === p || lower.startsWith(`${p}/`));
}
