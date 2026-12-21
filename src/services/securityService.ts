import { isSupabaseConfigured, supabase } from '../lib/supabase';
import {
  collectFullActorTelemetry,
  fetchGeoInfoCached,
  parseDeviceMetadata,
} from '../lib/securityFirewall';
import type {
  BlockedActor,
  SecurityEvent,
  SecurityEventType,
  SecuritySeverity,
} from '../types/database';
import { logAdminAction } from './adminService';

export async function reportSecurityThreat(params: {
  eventType: SecurityEventType;
  severity: SecuritySeverity;
  targetPath?: string;
  payloadSample?: string;
  attemptedEmail?: string;
  actionTaken?: 'logged' | 'blocked' | 'rate_limited' | 'auto_banned';
}): Promise<{ autoBlocked: boolean }> {
  if (!isSupabaseConfigured) return { autoBlocked: false };
  try {
    const telemetry = await collectFullActorTelemetry();
    const { data } = await supabase.rpc('log_security_event', {
      p_event_type: params.eventType,
      p_severity: params.severity,
      p_actor_fingerprint: telemetry.actorFingerprint,
      p_attempted_email: params.attemptedEmail ?? null,
      p_ip_address: telemetry.ipAddress,
      p_country: telemetry.country,
      p_country_code: telemetry.countryCode,
      p_city: telemetry.city,
      p_isp: telemetry.isp,
      p_device_type: telemetry.deviceType,
      p_os_name: telemetry.osName,
      p_browser_name: telemetry.browserName,
      p_user_agent: telemetry.userAgent,
      p_screen_resolution: telemetry.screenResolution,
      p_timezone: telemetry.timezone,
      p_language: telemetry.language,
      p_target_path:
        params.targetPath ??
        (typeof window !== 'undefined' ? window.location.pathname : '/'),
      p_payload_sample: params.payloadSample ?? null,
      p_action_taken: params.actionTaken ?? 'logged',
    });

    const parsed = data as { auto_blocked?: boolean } | null;
    return { autoBlocked: Boolean(parsed?.auto_blocked) };
  } catch {
    return { autoBlocked: false };
  }
}

export async function checkCurrentActorBlocked(): Promise<{
  blocked: boolean;
  reason?: string;
  expiresAt?: string | null;
}> {
  if (!isSupabaseConfigured) return { blocked: false };
  try {
    const device = parseDeviceMetadata();
    const geo = await fetchGeoInfoCached();
    const { data, error } = await supabase.rpc('check_actor_blocked', {
      p_actor_fingerprint: device.actorFingerprint,
      p_ip_address: geo.ipAddress,
    });
    if (error || !data) return { blocked: false };
    const result = data as {
      blocked?: boolean;
      reason?: string;
      expires_at?: string | null;
    };
    return {
      blocked: Boolean(result.blocked),
      reason: result.reason,
      expiresAt: result.expires_at ?? null,
    };
  } catch {
    return { blocked: false };
  }
}

export async function checkLoginRateLimit(email?: string): Promise<{
  attempts: number;
  locked: boolean;
  remaining: number;
}> {
  if (!isSupabaseConfigured) return { attempts: 0, locked: false, remaining: 5 };
  try {
    const device = parseDeviceMetadata();
    const { data, error } = await supabase.rpc('check_login_rate_limit', {
      p_actor_fingerprint: device.actorFingerprint,
      p_email: email || null,
    });
    if (error || !data) return { attempts: 0, locked: false, remaining: 5 };
    const res = data as { attempts?: number; locked?: boolean; remaining?: number };
    return {
      attempts: Number(res.attempts ?? 0),
      locked: Boolean(res.locked),
      remaining: Number(res.remaining ?? 5),
    };
  } catch {
    return { attempts: 0, locked: false, remaining: 5 };
  }
}

export interface AdminSecurityDashboardData {
  events: SecurityEvent[];
  blockedActors: BlockedActor[];
  totalAttacks: number;
  criticalAndHighCount: number;
  unreviewedCount: number;
  activeBlocksCount: number;
  attacksByCountry: { country: string; count: number }[];
  attacksByType: { type: SecurityEventType; count: number }[];
}

export async function fetchAdminSecurityData(): Promise<AdminSecurityDashboardData> {
  if (!isSupabaseConfigured) {
    return {
      events: [],
      blockedActors: [],
      totalAttacks: 0,
      criticalAndHighCount: 0,
      unreviewedCount: 0,
      activeBlocksCount: 0,
      attacksByCountry: [],
      attacksByType: [],
    };
  }

  const [eventsRes, blocksRes] = await Promise.all([
    supabase
      .from('security_events')
      .select('*')
      .order('created_at', { ascending: false })
      .limit(200),
    supabase
      .from('blocked_actors')
      .select('*')
      .order('created_at', { ascending: false })
      .limit(100),
  ]);

  if (eventsRes.error) throw eventsRes.error;
  if (blocksRes.error) throw blocksRes.error;

  const events = (eventsRes.data ?? []) as SecurityEvent[];
  const blockedActors = (blocksRes.data ?? []) as BlockedActor[];

  const countryMap = new Map<string, number>();
  const typeMap = new Map<SecurityEventType, number>();
  let criticalAndHighCount = 0;
  let unreviewedCount = 0;

  for (const ev of events) {
    if (ev.severity === 'critical' || ev.severity === 'high') {
      criticalAndHighCount++;
    }
    if (!ev.is_reviewed) unreviewedCount++;

    const country = ev.country || 'غير محدد';
    countryMap.set(country, (countryMap.get(country) ?? 0) + 1);
    typeMap.set(ev.event_type, (typeMap.get(ev.event_type) ?? 0) + 1);
  }

  const activeBlocksCount = blockedActors.filter(
    (b) =>
      b.is_active &&
      (!b.expires_at || new Date(b.expires_at).getTime() > Date.now())
  ).length;

  return {
    events,
    blockedActors,
    totalAttacks: events.length,
    criticalAndHighCount,
    unreviewedCount,
    activeBlocksCount,
    attacksByCountry: Array.from(countryMap.entries())
      .map(([country, count]) => ({ country, count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 8),
    attacksByType: Array.from(typeMap.entries())
      .map(([type, count]) => ({ type, count }))
      .sort((a, b) => b.count - a.count),
  };
}

export async function markSecurityEventReviewed(
  eventId: string,
  adminId: string
): Promise<void> {
  const { error } = await supabase
    .from('security_events')
    .update({
      is_reviewed: true,
      reviewed_by: adminId,
      reviewed_at: new Date().toISOString(),
    })
    .eq('id', eventId);
  if (error) throw error;
}

export async function blockActorFromEvent(
  event: SecurityEvent,
  adminId: string,
  durationHours: number | null = 72
): Promise<void> {
  const expiresAt = durationHours
    ? new Date(Date.now() + durationHours * 3600000).toISOString()
    : null;

  const { error } = await supabase.from('blocked_actors').insert({
    ip_address: event.ip_address || null,
    actor_fingerprint: event.actor_fingerprint || null,
    country: event.country || null,
    device_info: [event.device_type, event.os_name, event.browser_name]
      .filter(Boolean)
      .join(' • '),
    reason: `حظر يدوي بواسطة مدير المنصة بسبب: ${event.event_type}`,
    blocked_by: adminId,
    expires_at: expiresAt,
    is_active: true,
  });

  if (error) throw error;
  await markSecurityEventReviewed(event.id, adminId);
  await logAdminAction(adminId, 'block_attacker', 'security_event', event.id, {
    ip: event.ip_address,
    country: event.country,
  });
}

export async function unblockActorAdmin(
  blockId: string,
  adminId: string
): Promise<void> {
  const { error } = await supabase
    .from('blocked_actors')
    .update({ is_active: false })
    .eq('id', blockId);
  if (error) throw error;
  await logAdminAction(adminId, 'unblock_attacker', 'blocked_actors', blockId);
}

export function exportSecurityReportCsv(events: SecurityEvent[]): void {
  const headers = [
    'التاريخ',
    'نوع الهجوم',
    'الخطورة',
    'الدولة',
    'المدينة',
    'عنوان IP',
    'مزود الخدمة ISP',
    'نوع الجهاز',
    'نظام التشغيل',
    'المتصفح',
    'دقة الشاشة',
    'المسار المستهدف',
    'عينة المحاولة',
    'الإجراء المتخذ',
  ];

  const escapeCsv = (val: unknown) =>
    `"${String(val ?? '').replace(/"/g, '""')}"`;

  const rows = events.map((e) =>
    [
      e.created_at,
      e.event_type,
      e.severity,
      e.country || 'غير محدد',
      e.city || '',
      e.ip_address || '',
      e.isp || '',
      e.device_type || '',
      e.os_name || '',
      e.browser_name || '',
      e.screen_resolution || '',
      e.target_path || '',
      e.payload_sample || '',
      e.action_taken,
    ]
      .map(escapeCsv)
      .join(',')
  );

  const csvContent = '\uFEFF' + [headers.map(escapeCsv).join(','), ...rows].join('\n');
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `socotra-security-report-${new Date().toISOString().slice(0, 10)}.csv`;
  a.click();
  URL.revokeObjectURL(url);
}
