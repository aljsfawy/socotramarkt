import React, { useMemo, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  AlertTriangle,
  Ban,
  CheckCircle2,
  Download,
  Globe2,
  Laptop,
  Lock,
  Search,
  ShieldAlert,
  ShieldCheck,
  Unlock,
} from 'lucide-react';
import type {
  SecurityEvent,
  SecurityEventType,
  SecuritySeverity,
} from '../../types/database';
import {
  blockActorFromEvent,
  exportSecurityReportCsv,
  markSecurityEventReviewed,
  unblockActorAdmin,
  type AdminSecurityDashboardData,
} from '../../services/securityService';
import { cn, formatFullDate } from '../../lib/utils';
import { useAuth } from '../../contexts/AuthContext';
import { useToast } from '../../contexts/ToastContext';
import { Button } from '../ui/Button';
import { Badge } from '../ui/Badge';
import { Modal } from '../ui/Modal';

const EVENT_TYPE_LABELS: Record<SecurityEventType, string> = {
  brute_force_login: 'هجوم تخمين كلمات المرور (Brute Force)',
  failed_login: 'محاولة دخول فاشلة',
  xss_attempt: 'محاولة حقن كود (XSS)',
  sqli_probe: 'محاولة اختراق قاعدة البيانات (SQLi)',
  path_traversal: 'محاولة اختراق ملفات النظام (Path Traversal)',
  unauthorized_admin_access: 'محاولة دخول غير مصرح للوحة الإدارة',
  honeypot_triggered: 'الوقوع في مصيدة المهاجمين (Honeypot)',
  rate_limit_exceeded: 'تجاوز الحد المسموح للطلبات (DDoS / Spam)',
  blocked_actor_attempt: 'محاولة دخول من جهاز/IP محظور',
  suspicious_activity: 'نشاط مشبوه',
};

const SEVERITY_META: Record<
  SecuritySeverity,
  { label: string; colorClass: string }
> = {
  critical: {
    label: 'حرج',
    colorClass: 'bg-red-100 text-red-800 border-red-300',
  },
  high: {
    label: 'عالي',
    colorClass: 'bg-orange-100 text-orange-800 border-orange-300',
  },
  medium: {
    label: 'متوسط',
    colorClass: 'bg-amber-50 text-amber-800 border-amber-200',
  },
  low: {
    label: 'منخفض',
    colorClass: 'bg-slate-100 text-slate-700 border-slate-200',
  },
};

const ACTION_LABELS: Record<SecurityEvent['action_taken'], string> = {
  logged: 'تم الرصد والتوثيق',
  blocked: 'تم الإيقاف الفوري',
  rate_limited: 'تم تقييد المعدل',
  auto_banned: 'حظر تلقائي 24 ساعة',
};

interface SecurityCenterTabProps {
  data: AdminSecurityDashboardData;
  onRefresh: () => Promise<void>;
}

export const SecurityCenterTab: React.FC<SecurityCenterTabProps> = ({
  data,
  onRefresh,
}) => {
  const { user } = useAuth();
  const toast = useToast();

  const [search, setSearch] = useState('');
  const [severityFilter, setSeverityFilter] = useState<'all' | SecuritySeverity>('all');
  const [busyId, setBusyId] = useState<string | null>(null);
  const [inspectEvent, setInspectEvent] = useState<SecurityEvent | null>(null);

  const filteredEvents = useMemo(() => {
    return data.events.filter((ev) => {
      if (severityFilter !== 'all' && ev.severity !== severityFilter) {
        return false;
      }
      if (search.trim()) {
        const q = search.trim().toLowerCase();
        return (
          (ev.country || '').toLowerCase().includes(q) ||
          (ev.city || '').toLowerCase().includes(q) ||
          (ev.ip_address || '').toLowerCase().includes(q) ||
          (ev.device_type || '').toLowerCase().includes(q) ||
          (ev.os_name || '').toLowerCase().includes(q) ||
          (ev.browser_name || '').toLowerCase().includes(q) ||
          (ev.attempted_email || '').toLowerCase().includes(q) ||
          (ev.target_path || '').toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [data.events, severityFilter, search]);

  const attackTypeChart = useMemo(
    () =>
      data.attacksByType.map((item) => ({
        name: EVENT_TYPE_LABELS[item.type].split('(')[0].trim(),
        count: item.count,
      })),
    [data.attacksByType]
  );

  const handleBlock = async (ev: SecurityEvent) => {
    if (!user?.id) return;
    if (!ev.ip_address && !ev.actor_fingerprint) {
      toast.error('لا يوجد معرف IP أو بصمة جهاز كافية للحظر');
      return;
    }
    setBusyId(ev.id);
    try {
      await blockActorFromEvent(ev, user.id, 72);
      toast.success('تم حظر الجهاز وعنوان IP لمدة 72 ساعة');
      await onRefresh();
    } catch (err) {
      toast.error(
        'تعذر حظر المهاجم',
        err instanceof Error ? err.message : undefined
      );
    } finally {
      setBusyId(null);
    }
  };

  const handleMarkReviewed = async (ev: SecurityEvent) => {
    if (!user?.id) return;
    setBusyId(ev.id);
    try {
      await markSecurityEventReviewed(ev.id, user.id);
      toast.success('تم تعليم التنبيه كمُراجَع');
      await onRefresh();
    } catch (err) {
      toast.error('تعذر تحديث الحالة', err instanceof Error ? err.message : undefined);
    } finally {
      setBusyId(null);
    }
  };

  const handleUnblock = async (blockId: string) => {
    if (!user?.id) return;
    setBusyId(blockId);
    try {
      await unblockActorAdmin(blockId, user.id);
      toast.success('تم فك الحظر بنجاح');
      await onRefresh();
    } catch (err) {
      toast.error('تعذر فك الحظر', err instanceof Error ? err.message : undefined);
    } finally {
      setBusyId(null);
    }
  };

  const threatLevel =
    data.criticalAndHighCount >= 5
      ? { label: 'تنبيه مرتفع', color: 'bg-red-500/20 text-red-200 border-red-400/40' }
      : data.criticalAndHighCount > 0
      ? { label: 'رصد محاولات متصدّى لها', color: 'bg-amber-500/20 text-amber-200 border-amber-400/40' }
      : { label: 'النظام آمن ومُحصّن', color: 'bg-emerald-500/20 text-emerald-200 border-emerald-400/40' };

  return (
    <div className="space-y-6">
      {/* Live Defense Shield Banner */}
      <div className="rounded-3xl bg-gradient-to-l from-[#0E2E26] via-[#123D32] to-[#1A5545] p-6 text-white shadow-card">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-start gap-3.5">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-white/15 text-[#E9A83A]">
              <ShieldCheck className="h-7 w-7" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-lg font-black sm:text-xl">
                  مركز الأمن السيبراني والدفاع النشط (SOCOTRA WAF)
                </h2>
                <span
                  className={cn(
                    'rounded-full border px-3 py-0.5 text-xs font-extrabold',
                    threatLevel.color
                  )}
                >
                  {threatLevel.label}
                </span>
              </div>
              <p className="mt-1 text-xs leading-relaxed text-white/80">
                حماية مفعّلة: جدار حماية ضد SQLi وXSS • حظر تلقائي لهجمات Brute-Force •
                مصائد اختراق (Honeypots) • سياسة CSP • صلاحيات RLS مشددة • حظر
                تلقائي بعد 5 محاولات خطرة.
              </p>
            </div>
          </div>

          <Button
            variant="accent"
            size="sm"
            onClick={() => exportSecurityReportCsv(filteredEvents)}
            icon={<Download className="h-4 w-4" />}
          >
            تصدير تقرير الاختراقات (CSV)
          </Button>
        </div>
      </div>

      {/* KPIs */}
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
        <SecKpi
          label="إجمالي المحاولات المرصودة"
          value={data.totalAttacks}
          icon={<ShieldAlert className="h-5 w-5 text-[#123D32]" />}
        />
        <SecKpi
          label="هجمات حرجة وعالية"
          value={data.criticalAndHighCount}
          danger={data.criticalAndHighCount > 0}
          icon={<AlertTriangle className="h-5 w-5 text-red-600" />}
        />
        <SecKpi
          label="تنبيهات بانتظار المراجعة"
          value={data.unreviewedCount}
          icon={<Lock className="h-5 w-5 text-amber-600" />}
        />
        <SecKpi
          label="أجهزة / IPs محظورة حالياً"
          value={data.activeBlocksCount}
          icon={<Ban className="h-5 w-5 text-[#208568]" />}
        />
      </div>

      {/* Charts: Attacks by Country & by Type */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
        <div className="surface-card p-6">
          <h3 className="mb-1 flex items-center gap-2 text-base font-extrabold text-[#123D32]">
            <Globe2 className="h-4 w-4 text-[#208568]" />
            مصادر المحاولات حسب الدولة
          </h3>
          <p className="mb-4 text-xs text-[#616E6A]">
            توزيع محاولات الاختراق المرصودة حسب الدولة
          </p>
          {data.attacksByCountry.length === 0 ? (
            <p className="py-12 text-center text-sm text-[#616E6A]">
              لا توجد محاولات اختراق مسجّلة حتى الآن.
            </p>
          ) : (
            <div className="h-60 w-full" dir="ltr">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={data.attacksByCountry}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E8EEEA" />
                  <XAxis dataKey="country" tick={{ fontSize: 11 }} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                  <Tooltip />
                  <Bar
                    dataKey="count"
                    name="عدد المحاولات"
                    fill="#B91C1C"
                    radius={[8, 8, 0, 0]}
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        <div className="surface-card p-6">
          <h3 className="mb-1 flex items-center gap-2 text-base font-extrabold text-[#123D32]">
            <ShieldAlert className="h-4 w-4 text-[#208568]" />
            أنواع الهجمات المتصدّى لها
          </h3>
          <p className="mb-4 text-xs text-[#616E6A]">
            تصنيف المحاولات بين حقن SQLi، وXSS، وتخمين الدخول، والمصائد
          </p>
          {attackTypeChart.length === 0 ? (
            <p className="py-12 text-center text-sm text-[#616E6A]">
              السجل نظيف تماماً حالياً.
            </p>
          ) : (
            <div className="h-60 w-full" dir="ltr">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={attackTypeChart}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E8EEEA" />
                  <XAxis dataKey="name" tick={{ fontSize: 10 }} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                  <Tooltip />
                  <Bar
                    dataKey="count"
                    name="العدد"
                    fill="#123D32"
                    radius={[8, 8, 0, 0]}
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>
      </div>

      {/* Full Forensic Intrusion Reports Table */}
      <div className="surface-card overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#DCE4DF] p-5">
          <div>
            <h3 className="text-lg font-extrabold text-[#123D32]">
              سجل وتقارير محاولات الاختراق ({filteredEvents.length})
            </h3>
            <p className="text-xs text-[#616E6A]">
              يتضمن نوع الجهاز، نظام التشغيل، المتصفح، الدولة، المدينة، عنوان IP،
              ومزود الخدمة
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#616E6A]" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="بحث بالدولة، IP، الجهاز..."
                className="input-field w-52 pr-9"
              />
            </div>
            <select
              value={severityFilter}
              onChange={(e) =>
                setSeverityFilter(e.target.value as 'all' | SecuritySeverity)
              }
              className="input-field w-36"
            >
              <option value="all">كل الخطورات</option>
              <option value="critical">حرج</option>
              <option value="high">عالي</option>
              <option value="medium">متوسط</option>
              <option value="low">منخفض</option>
            </select>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[900px] text-right text-sm">
            <thead className="bg-[#F6F7F5] text-xs font-bold text-[#616E6A]">
              <tr>
                <th className="px-4 py-3">نوع الهجوم والخطورة</th>
                <th className="px-4 py-3">الدولة والموقع والـ IP</th>
                <th className="px-4 py-3">نوع الجهاز والنظام والمتصفح</th>
                <th className="px-4 py-3">المسار والتفاصيل</th>
                <th className="px-4 py-3">التاريخ</th>
                <th className="px-4 py-3">إجراء دفاعي</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EDF2EE]">
              {filteredEvents.length === 0 ? (
                <tr>
                  <td
                    colSpan={6}
                    className="px-4 py-10 text-center text-sm text-[#616E6A]"
                  >
                    لا توجد محاولات اختراق مسجّلة مطابقة للفلتر الحالي.
                  </td>
                </tr>
              ) : (
                filteredEvents.map((ev) => {
                  const sev = SEVERITY_META[ev.severity];
                  const busy = busyId === ev.id;
                  return (
                    <tr
                      key={ev.id}
                      className={cn(
                        'hover:bg-[#F6F7F5]/60',
                        !ev.is_reviewed &&
                          (ev.severity === 'critical' || ev.severity === 'high') &&
                          'bg-red-50/30'
                      )}
                    >
                      <td className="px-4 py-3">
                        <div className="space-y-1">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span
                              className={cn(
                                'rounded-full border px-2 py-0.5 text-[10px] font-extrabold',
                                sev.colorClass
                              )}
                            >
                              {sev.label}
                            </span>
                            <Badge variant="default">
                              {ACTION_LABELS[ev.action_taken]}
                            </Badge>
                          </div>
                          <p className="text-xs font-extrabold text-[#123D32]">
                            {EVENT_TYPE_LABELS[ev.event_type]}
                          </p>
                        </div>
                      </td>

                      <td className="px-4 py-3 text-xs">
                        <p className="flex items-center gap-1 font-extrabold text-[#123D32]">
                          <Globe2 className="h-3.5 w-3.5 text-[#208568]" />
                          {ev.country || 'غير محدد'}
                          {ev.city ? ` - ${ev.city}` : ''}
                        </p>
                        <p className="font-latin text-[11px] font-semibold text-[#616E6A]">
                          IP: {ev.ip_address || 'محلي / غير متاح'}
                        </p>
                        {ev.isp && (
                          <p className="truncate text-[10px] text-[#7D8A86] max-w-[180px]">
                            {ev.isp}
                          </p>
                        )}
                      </td>

                      <td className="px-4 py-3 text-xs">
                        <p className="flex items-center gap-1 font-bold text-[#252B29]">
                          <Laptop className="h-3.5 w-3.5 text-[#208568]" />
                          {ev.device_type || 'غير معروف'}
                        </p>
                        <p className="text-[11px] text-[#616E6A]">
                          {ev.os_name || '—'} • {ev.browser_name || '—'}
                        </p>
                        {ev.screen_resolution && (
                          <p className="font-latin text-[10px] text-[#7D8A86]">
                            {ev.screen_resolution} • {ev.timezone}
                          </p>
                        )}
                      </td>

                      <td className="px-4 py-3 text-xs">
                        <p className="font-latin font-bold text-[#123D32]">
                          {ev.target_path || '/'}
                        </p>
                        {ev.attempted_email && (
                          <p className="font-latin text-[11px] text-amber-800">
                            Email: {ev.attempted_email}
                          </p>
                        )}
                        {ev.payload_sample && (
                          <p className="mt-0.5 max-w-[200px] truncate rounded bg-[#F6F7F5] px-1.5 py-0.5 font-latin text-[10px] text-red-700">
                            {ev.payload_sample}
                          </p>
                        )}
                      </td>

                      <td className="px-4 py-3 text-[11px] text-[#616E6A]">
                        {formatFullDate(ev.created_at)}
                      </td>

                      <td className="px-4 py-3">
                        <div className="flex flex-wrap gap-1.5">
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => setInspectEvent(ev)}
                          >
                            التقرير الكامل
                          </Button>
                          <Button
                            variant="danger"
                            size="sm"
                            loading={busy}
                            onClick={() => handleBlock(ev)}
                            icon={<Ban className="h-3.5 w-3.5" />}
                          >
                            حظر
                          </Button>
                          {!ev.is_reviewed && (
                            <Button
                              variant="ghost"
                              size="sm"
                              loading={busy}
                              onClick={() => handleMarkReviewed(ev)}
                              icon={<CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />}
                            />
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Active Blocked Actors Table */}
      <div className="surface-card overflow-x-auto">
        <div className="border-b border-[#DCE4DF] p-5">
          <h3 className="text-lg font-extrabold text-[#123D32]">
            قائمة الأجهزة وعناوين IP المحظورة ({data.blockedActors.length})
          </h3>
        </div>
        <table className="w-full min-w-[680px] text-right text-sm">
          <thead className="bg-[#F6F7F5] text-xs font-bold text-[#616E6A]">
            <tr>
              <th className="px-4 py-3">IP / بصمة الجهاز</th>
              <th className="px-4 py-3">الدولة والجهاز</th>
              <th className="px-4 py-3">سبب الحظر</th>
              <th className="px-4 py-3">الحالة والانتهاء</th>
              <th className="px-4 py-3">تحكم</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#EDF2EE]">
            {data.blockedActors.length === 0 ? (
              <tr>
                <td
                  colSpan={5}
                  className="px-4 py-8 text-center text-sm text-[#616E6A]"
                >
                  لا توجد أجهزة محظورة حالياً.
                </td>
              </tr>
            ) : (
              data.blockedActors.map((b) => {
                const activeNow =
                  b.is_active &&
                  (!b.expires_at || new Date(b.expires_at).getTime() > Date.now());
                return (
                  <tr key={b.id}>
                    <td className="px-4 py-3 font-latin text-xs">
                      <p className="font-bold text-[#123D32]">
                        {b.ip_address || '—'}
                      </p>
                      <p className="text-[10px] text-[#616E6A]">
                        {b.actor_fingerprint}
                      </p>
                    </td>
                    <td className="px-4 py-3 text-xs">
                      <p className="font-bold">{b.country || 'غير محدد'}</p>
                      <p className="text-[#616E6A]">{b.device_info || '—'}</p>
                    </td>
                    <td className="px-4 py-3 text-xs text-[#252B29]">
                      {b.reason}
                    </td>
                    <td className="px-4 py-3 text-xs">
                      <Badge variant={activeNow ? 'danger' : 'default'}>
                        {activeNow ? 'محظور نشط' : 'منتهي / مفكوك'}
                      </Badge>
                      {b.expires_at && (
                        <p className="mt-0.5 text-[10px] text-[#616E6A]">
                          حتى {formatFullDate(b.expires_at)}
                        </p>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      {activeNow && (
                        <Button
                          variant="outline"
                          size="sm"
                          loading={busyId === b.id}
                          onClick={() => handleUnblock(b.id)}
                          icon={<Unlock className="h-3.5 w-3.5" />}
                        >
                          فك الحظر
                        </Button>
                      )}
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {/* Detailed Forensic Report Modal */}
      <Modal
        isOpen={Boolean(inspectEvent)}
        onClose={() => setInspectEvent(null)}
        title="التقرير الأمني التفصيلي لمحاولة الاختراق"
        subtitle={
          inspectEvent ? EVENT_TYPE_LABELS[inspectEvent.event_type] : undefined
        }
        size="lg"
      >
        {inspectEvent && (
          <div className="space-y-4 text-xs">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <DetailRow label="الدولة" value={`${inspectEvent.country || 'غير محدد'} (${inspectEvent.country_code || '—'})`} />
              <DetailRow label="المدينة" value={inspectEvent.city || 'غير محدد'} />
              <DetailRow label="عنوان IP" value={inspectEvent.ip_address || 'غير متاح'} mono />
              <DetailRow label="مزود الإنترنت (ISP)" value={inspectEvent.isp || 'غير متاح'} />
              <DetailRow label="نوع الجهاز" value={inspectEvent.device_type || 'غير معروف'} />
              <DetailRow label="نظام التشغيل" value={inspectEvent.os_name || 'غير معروف'} />
              <DetailRow label="المتصفح" value={inspectEvent.browser_name || 'غير معروف'} />
              <DetailRow label="دقة الشاشة والمنطقة الزمنية" value={`${inspectEvent.screen_resolution || '—'} • ${inspectEvent.timezone || '—'}`} mono />
              <DetailRow label="المسار المستهدف" value={inspectEvent.target_path || '/'} mono />
              <DetailRow label="التاريخ والوقت" value={formatFullDate(inspectEvent.created_at)} />
              {inspectEvent.attempted_email && (
                <DetailRow label="البريد المستهدف" value={inspectEvent.attempted_email} mono />
              )}
              <DetailRow label="بصمة الجهاز" value={inspectEvent.actor_fingerprint || '—'} mono />
            </div>

            {inspectEvent.payload_sample && (
              <div className="rounded-xl border border-red-200 bg-red-50 p-3">
                <p className="mb-1 font-extrabold text-red-800">
                  عينة المحاولة / الكود المرصود:
                </p>
                <code className="block break-all font-latin text-[11px] text-red-900">
                  {inspectEvent.payload_sample}
                </code>
              </div>
            )}

            {inspectEvent.user_agent && (
              <div className="rounded-xl border border-[#DCE4DF] bg-[#F6F7F5] p-3">
                <p className="mb-1 font-bold text-[#123D32]">User-Agent الكامل:</p>
                <code className="block break-all font-latin text-[11px] text-[#616E6A]">
                  {inspectEvent.user_agent}
                </code>
              </div>
            )}

            <div className="flex justify-end gap-2 pt-2">
              <Button variant="outline" onClick={() => setInspectEvent(null)}>
                إغلاق
              </Button>
              <Button
                variant="danger"
                loading={busyId === inspectEvent.id}
                onClick={async () => {
                  await handleBlock(inspectEvent);
                  setInspectEvent(null);
                }}
                icon={<Ban className="h-4 w-4" />}
              >
                حظر هذا الجهاز والـ IP
              </Button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
};

const SecKpi: React.FC<{
  label: string;
  value: number;
  icon: React.ReactNode;
  danger?: boolean;
}> = ({ label, value, icon, danger }) => (
  <div
    className={cn(
      'surface-card flex flex-col items-start p-4',
      danger && 'border-red-300 bg-red-50/40'
    )}
  >
    <div className="mb-2 flex h-9 w-9 items-center justify-center rounded-xl bg-[#F6F7F5]">
      {icon}
    </div>
    <span className="font-latin text-2xl font-black text-[#123D32]">{value}</span>
    <span className="text-xs font-semibold text-[#616E6A]">{label}</span>
  </div>
);

const DetailRow: React.FC<{ label: string; value: string; mono?: boolean }> = ({
  label,
  value,
  mono,
}) => (
  <div className="rounded-xl border border-[#EDF2EE] bg-[#F6F7F5] p-3">
    <p className="text-[11px] font-semibold text-[#616E6A]">{label}</p>
    <p className={cn('mt-0.5 font-extrabold text-[#123D32]', mono && 'font-latin')}>
      {value}
    </p>
  </div>
);
