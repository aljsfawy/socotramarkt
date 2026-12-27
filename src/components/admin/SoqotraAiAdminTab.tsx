import React, { useEffect, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  Bot,
  CheckCircle2,
  Plus,
  RefreshCw,
  Save,
  ShieldCheck,
  Sparkles,
  Trash2,
} from 'lucide-react';
import type { SoqotraAiSettings } from '../../types/database';
import {
  DEFAULT_SOQOTRA_AI_SETTINGS,
  fetchAiUsageAnalyticsAdmin,
  fetchSoqotraAiSettings,
  type AdminAiAnalytics,
} from '../../services/soqotraAiService';
import { updatePlatformSettingAdmin } from '../../services/adminService';
import { useToast } from '../../contexts/ToastContext';
import { formatRelativeTime } from '../../lib/utils';
import { Button } from '../ui/Button';

interface SoqotraAiAdminTabProps {
  adminId: string;
}

export const SoqotraAiAdminTab: React.FC<SoqotraAiAdminTabProps> = ({
  adminId,
}) => {
  const toast = useToast();
  const [settings, setSettings] = useState<SoqotraAiSettings>(
    DEFAULT_SOQOTRA_AI_SETTINGS
  );
  const [analytics, setAnalytics] = useState<AdminAiAnalytics | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  // Add FAQ state
  const [newFaqQ, setNewFaqQ] = useState('');
  const [newFaqA, setNewFaqA] = useState('');

  const loadAll = async () => {
    setLoading(true);
    try {
      const [s, a] = await Promise.all([
        fetchSoqotraAiSettings(),
        fetchAiUsageAnalyticsAdmin(),
      ]);
      setSettings(s);
      setAnalytics(a);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAll();
  }, []);

  const handleSave = async () => {
    setSaving(true);
    try {
      await updatePlatformSettingAdmin(
        'soqotra_ai_settings',
        settings as unknown as Record<string, unknown>,
        adminId
      );
      toast.success(
        'تم حفظ إعدادات SOQOTRA AI بنجاح',
        settings.enabled
          ? 'المساعد مفعّل ويعمل بالحدود اليومية المحددة.'
          : 'تم إيقاف المساعد مؤقتاً عن جميع الزوار.'
      );
    } catch (err) {
      toast.error(
        'تعذر حفظ إعدادات الذكاء الاصطناعي',
        err instanceof Error ? err.message : undefined
      );
    } finally {
      setSaving(false);
    }
  };

  const handleAddFaq = () => {
    if (newFaqQ.trim().length < 4 || newFaqA.trim().length < 4) {
      toast.error('يرجى كتابة السؤال والإجابة بشكل واضح');
      return;
    }
    setSettings((prev) => ({
      ...prev,
      faqs: [...prev.faqs, { q: newFaqQ.trim(), a: newFaqA.trim() }],
    }));
    setNewFaqQ('');
    setNewFaqA('');
  };

  const usagePercent = Math.min(
    100,
    Math.round(
      ((analytics?.todayRequests ?? 0) /
        Math.max(1, settings.max_global_daily_requests)) *
        100
    )
  );

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="surface-card flex flex-wrap items-center justify-between gap-4 border-2 border-[#6BC644]/50 bg-gradient-to-l from-[#EEFBF1] via-white to-[#FFFDF7] p-5">
        <div className="flex items-center gap-3">
          <span className="socotra-pill-green flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl text-white">
            <Bot className="h-6 w-6 text-[#FFE066]" />
          </span>
          <div>
            <h2 className="text-lg font-black text-[#0D5229]">
              إدارة مساعد الذكاء الاصطناعي – SOQOTRA AI
            </h2>
            <p className="text-xs font-semibold text-[#5E7068]">
              تحكم كامل في التشغيل، الحصة المجانية، الحدود اليومية، تعليمات المساعد، الأسئلة الشائعة، ومراقبة استهلاك API والأخطاء.
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={loadAll}
            loading={loading}
            icon={<RefreshCw className="h-3.5 w-3.5" />}
          >
            تحديث الإحصائيات
          </Button>
          <Button
            variant="primary"
            size="sm"
            loading={saving}
            onClick={handleSave}
            icon={<Save className="h-4 w-4 text-[#FFE066]" />}
          >
            حفظ إعدادات SOQOTRA AI
          </Button>
        </div>
      </div>

      {/* Live API Consumption KPIs */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div className="surface-card p-4">
          <p className="text-[11px] font-bold text-[#5E7068]">طلبات اليوم / الحد</p>
          <p className="mt-1 font-latin text-2xl font-black text-[#0D5229]">
            {analytics?.todayRequests ?? 0}{' '}
            <span className="text-sm font-bold text-[#6B7E74]">
              / {settings.max_global_daily_requests}
            </span>
          </p>
          <div className="mt-2 h-2 overflow-hidden rounded-full bg-[#E8F2EB]">
            <div
              className="h-full rounded-full bg-gradient-to-l from-[#0E6431] to-[#35A645]"
              style={{ width: `${usagePercent}%` }}
            />
          </div>
        </div>

        <div className="surface-card p-4">
          <p className="text-[11px] font-bold text-[#5E7068]">إجمالي الاستعلامات</p>
          <p className="mt-1 font-latin text-2xl font-black text-[#123D32]">
            {analytics?.totalRequests ?? 0}
          </p>
          <p className="mt-1 text-[10px] font-semibold text-[#208568]">
            مشتري: {analytics?.buyerRequests ?? 0} • بائع:{' '}
            {analytics?.sellerRequests ?? 0}
          </p>
        </div>

        <div className="surface-card p-4">
          <p className="text-[11px] font-bold text-[#5E7068]">
            استهلاك Cloudflare AI
          </p>
          <p className="mt-1 font-latin text-2xl font-black text-[#0E6431]">
            {analytics?.cloudflareCalls ?? 0}
          </p>
          <p className="mt-1 text-[10px] font-semibold text-[#5E7068]">
            نجاح إجمالي: {analytics?.successCount ?? 0}
          </p>
        </div>

        <div className="surface-card p-4">
          <p className="text-[11px] font-bold text-[#5E7068]">
            أخطاء / تجاوز حدود
          </p>
          <p className="mt-1 font-latin text-2xl font-black text-amber-600">
            {(analytics?.errorCount ?? 0) +
              (analytics?.rateLimitedCount ?? 0) +
              (analytics?.quotaExceededCount ?? 0)}
          </p>
          <p className="mt-1 text-[10px] font-semibold text-[#5E7068]">
            أخطاء: {analytics?.errorCount ?? 0} • حصة:{' '}
            {analytics?.quotaExceededCount ?? 0}
          </p>
        </div>
      </div>

      {/* Controls & Limits Grid */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        <div className="surface-card space-y-4 p-5">
          <h3 className="flex items-center gap-2 text-sm font-black text-[#123D32]">
            <ShieldCheck className="h-4 w-4 text-[#0E6431]" />
            التشغيل، المزود، وحدود الاستخدام (حماية الحصة المجانية)
          </h3>

          <div className="flex flex-wrap gap-4 rounded-2xl bg-[#F4FBF6] p-3.5">
            <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-black text-[#0D5229]">
              <input
                type="checkbox"
                checked={settings.enabled}
                onChange={(e) =>
                  setSettings((p) => ({ ...p, enabled: e.target.checked }))
                }
                className="h-4 w-4 accent-[#0E6431]"
              />
              تشغيل SOQOTRA AI في جميع صفحات المنصة
            </label>
            <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-bold text-[#123D32]">
              <input
                type="checkbox"
                checked={settings.allow_guests}
                onChange={(e) =>
                  setSettings((p) => ({ ...p, allow_guests: e.target.checked }))
                }
                className="h-4 w-4 accent-[#0E6431]"
              />
              السماح للزوار (بدون تسجيل دخول)
            </label>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-bold text-[#123D32]">
                مزود الذكاء الاصطناعي (قابل للتبديل مستقبلاً)
              </label>
              <select
                value={settings.provider}
                onChange={(e) =>
                  setSettings((p) => ({
                    ...p,
                    provider: e.target.value as
                      | 'cloudflare_workers_ai'
                      | 'custom_backend',
                  }))
                }
                className="input-field text-xs"
              >
                <option value="cloudflare_workers_ai">
                  Cloudflare Workers AI (الحصة المجانية)
                </option>
                <option value="custom_backend">مزود مخصص (Backend مستقبلي)</option>
              </select>
            </div>

            <div>
              <label className="mb-1 block text-xs font-bold text-[#123D32]">
                نموذج Cloudflare Workers AI
              </label>
              <select
                value={settings.model}
                onChange={(e) =>
                  setSettings((p) => ({ ...p, model: e.target.value }))
                }
                className="input-field font-latin text-xs"
              >
                <option value="@cf/meta/llama-3.1-8b-instruct">
                  @cf/meta/llama-3.1-8b-instruct (مجاني متوازن)
                </option>
                <option value="@cf/meta/llama-3.2-3b-instruct">
                  @cf/meta/llama-3.2-3b-instruct (أسرع وأخف)
                </option>
                <option value="@cf/qwen/qwen1.5-7b-chat-awq">
                  @cf/qwen/qwen1.5-7b-chat-awq (دعم عربي ممتاز)
                </option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-2.5">
            <div>
              <label className="mb-1 block text-[11px] font-bold text-[#123D32]">
                رسائل المستخدم/يوم
              </label>
              <input
                type="number"
                min={1}
                max={200}
                value={settings.max_messages_per_user_daily}
                onChange={(e) =>
                  setSettings((p) => ({
                    ...p,
                    max_messages_per_user_daily: Math.max(
                      1,
                      Number(e.target.value) || 20
                    ),
                  }))
                }
                className="input-field font-latin text-xs"
              />
            </div>
            <div>
              <label className="mb-1 block text-[11px] font-bold text-[#123D32]">
                الحد اليومي العام
              </label>
              <input
                type="number"
                min={10}
                max={10000}
                value={settings.max_global_daily_requests}
                onChange={(e) =>
                  setSettings((p) => ({
                    ...p,
                    max_global_daily_requests: Math.max(
                      10,
                      Number(e.target.value) || 500
                    ),
                  }))
                }
                className="input-field font-latin text-xs"
              />
            </div>
            <div>
              <label className="mb-1 block text-[11px] font-bold text-[#123D32]">
                حد الرسائل/دقيقة
              </label>
              <input
                type="number"
                min={1}
                max={30}
                value={settings.max_requests_per_minute}
                onChange={(e) =>
                  setSettings((p) => ({
                    ...p,
                    max_requests_per_minute: Math.max(
                      1,
                      Number(e.target.value) || 5
                    ),
                  }))
                }
                className="input-field font-latin text-xs"
              />
            </div>
          </div>

          <div className="rounded-xl border border-amber-200 bg-amber-50/70 p-3 text-[11px] leading-relaxed text-amber-900">
            <strong>🔐 ربط مفاتيح Cloudflare Workers AI المجانية (آمن في السيرفر فقط):</strong>
            <br />
            انشر دالة <code className="font-latin font-bold">soqotra-ai-assistant</code> ثم أضف في{' '}
            <strong>Supabase → Edge Functions → Secrets</strong>:
            <br />
            <code className="font-latin">CF_ACCOUNT_ID</code> و{' '}
            <code className="font-latin">CF_API_TOKEN</code> (صلاحية Workers AI Read فقط).
            لا توضع أي مفاتيح في كود الواجهة أبداً.
          </div>
        </div>

        {/* System Instructions */}
        <div className="surface-card space-y-3 p-5">
          <h3 className="flex items-center gap-2 text-sm font-black text-[#123D32]">
            <Sparkles className="h-4 w-4 text-[#E9A83A]" />
            تعليمات وسلوك المساعد (System Instructions)
          </h3>
          <p className="text-[11px] text-[#5E7068]">
            وجّه أسلوب رد المساعد، اللهجة، وقواعد الالتزام بالبيانات الحقيقية فقط.
          </p>
          <textarea
            rows={8}
            value={settings.system_instructions}
            onChange={(e) =>
              setSettings((p) => ({
                ...p,
                system_instructions: e.target.value,
              }))
            }
            className="input-field text-xs leading-relaxed"
          />
          <div className="flex items-center gap-2 text-[11px] font-bold text-[#0E6431]">
            <CheckCircle2 className="h-4 w-4 shrink-0" />
            <span>
              المساعد محمي برمجياً ضد تنفيذ أي عمليات إدارية أو كشف بيانات مستخدمين آخرين.
            </span>
          </div>
        </div>
      </div>

      {/* FAQs Manager */}
      <div className="surface-card space-y-4 p-5">
        <h3 className="text-sm font-black text-[#123D32]">
          إدارة الأسئلة الشائعة للمساعد ({settings.faqs.length})
        </h3>

        <div className="grid grid-cols-1 gap-2 sm:grid-cols-12">
          <input
            type="text"
            value={newFaqQ}
            onChange={(e) => setNewFaqQ(e.target.value)}
            placeholder="اكتب سؤالاً شائعاً..."
            className="input-field text-xs sm:col-span-4"
          />
          <input
            type="text"
            value={newFaqA}
            onChange={(e) => setNewFaqA(e.target.value)}
            placeholder="اكتب الإجابة المعتمدة..."
            className="input-field text-xs sm:col-span-6"
          />
          <Button
            variant="accent"
            size="sm"
            onClick={handleAddFaq}
            className="sm:col-span-2"
            icon={<Plus className="h-4 w-4" />}
          >
            إضافة
          </Button>
        </div>

        <div className="space-y-2">
          {settings.faqs.map((faq, idx) => (
            <div
              key={`${faq.q}-${idx}`}
              className="flex items-start justify-between gap-3 rounded-2xl border border-[#DCE8DF] bg-[#FAFDFB] p-3"
            >
              <div className="space-y-0.5 text-xs">
                <p className="font-black text-[#0D5229]">س: {faq.q}</p>
                <p className="text-[#4A6155]">ج: {faq.a}</p>
              </div>
              <button
                type="button"
                onClick={() =>
                  setSettings((p) => ({
                    ...p,
                    faqs: p.faqs.filter((_, i) => i !== idx),
                  }))
                }
                className="rounded-lg p-1.5 text-red-600 hover:bg-red-50"
                title="حذف"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            </div>
          ))}
        </div>
      </div>

      {/* Recent Errors & Usage Logs */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        <div className="surface-card overflow-hidden">
          <div className="flex items-center gap-2 border-b border-[#E5EFE8] p-4">
            <AlertTriangle className="h-4 w-4 text-amber-600" />
            <h3 className="text-sm font-black text-[#123D32]">
              مراجعة الأخطاء وتجاوز الحدود ({analytics?.recentErrors.length ?? 0})
            </h3>
          </div>
          <div className="max-h-64 divide-y divide-[#EDF3EE] overflow-y-auto p-3 text-xs">
            {!analytics || analytics.recentErrors.length === 0 ? (
              <p className="py-6 text-center font-semibold text-[#6B7E74]">
                لا توجد أخطاء مسجلة حالياً ✓
              </p>
            ) : (
              analytics.recentErrors.map((log) => (
                <div key={log.id} className="py-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="rounded-full bg-amber-100 px-2 py-0.5 font-latin text-[10px] font-black text-amber-800">
                      {log.status}
                    </span>
                    <span className="text-[10px] text-[#7A8C82]">
                      {formatRelativeTime(log.created_at)}
                    </span>
                  </div>
                  <p className="mt-1 font-bold text-[#123D32]">
                    {log.error_message || log.user_message}
                  </p>
                </div>
              ))
            )}
          </div>
        </div>

        <div className="surface-card overflow-hidden">
          <div className="flex items-center gap-2 border-b border-[#E5EFE8] p-4">
            <Activity className="h-4 w-4 text-[#0E6431]" />
            <h3 className="text-sm font-black text-[#123D32]">
              آخر استعلامات SOQOTRA AI ({analytics?.recentLogs.length ?? 0})
            </h3>
          </div>
          <div className="max-h-64 divide-y divide-[#EDF3EE] overflow-y-auto p-3 text-xs">
            {!analytics || analytics.recentLogs.length === 0 ? (
              <p className="py-6 text-center font-semibold text-[#6B7E74]">
                لا توجد استعلامات مسجلة بعد.
              </p>
            ) : (
              analytics.recentLogs.map((log) => (
                <div key={log.id} className="py-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="rounded-full bg-[#EEF9F1] px-2 py-0.5 text-[10px] font-black text-[#0D5229]">
                      {log.mode === 'seller' ? '🏪 بائع' : '🛒 مشتري'} •{' '}
                      {log.provider}
                    </span>
                    <span className="text-[10px] text-[#7A8C82]">
                      {formatRelativeTime(log.created_at)}
                    </span>
                  </div>
                  <p className="mt-1 line-clamp-2 font-semibold text-[#24382F]">
                    {log.user_message}
                  </p>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
