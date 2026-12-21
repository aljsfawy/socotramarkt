import React, { useEffect, useState } from 'react';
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
  Database,
  Download,
  HardDrive,
  RefreshCw,
  Save,
  Server,
  Smartphone,
  Upload,
} from 'lucide-react';
import {
  DEFAULT_APP_RELEASE_CONFIG,
  fetchAdminAppAndStorageStats,
  fetchMobileAppReleaseConfig,
  saveMobileAppReleaseConfigAdmin,
  type AdminAppAndStorageStats,
  type MobileAppReleaseConfig,
} from '../../services/appReleasesService';
import { uploadStoreMediaFile } from '../../services/storesService';
import { useAuth } from '../../contexts/AuthContext';
import { useToast } from '../../contexts/ToastContext';
import { Button } from '../ui/Button';

function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 KB';
  const mb = bytes / (1024 * 1024);
  if (mb >= 1024) return `${(mb / 1024).toFixed(2)} GB`;
  if (mb >= 1) return `${mb.toFixed(2)} MB`;
  return `${Math.max(1, Math.round(bytes / 1024))} KB`;
}

export const AppAndStorageAdminTab: React.FC = () => {
  const { user, isSuperAdmin } = useAuth();
  const toast = useToast();

  const [stats, setStats] = useState<AdminAppAndStorageStats | null>(null);
  const [config, setConfig] = useState<MobileAppReleaseConfig>(
    DEFAULT_APP_RELEASE_CONFIG
  );
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploadingApk, setUploadingApk] = useState(false);

  const loadAll = async () => {
    setLoading(true);
    try {
      const [s, c] = await Promise.all([
        fetchAdminAppAndStorageStats(),
        fetchMobileAppReleaseConfig(),
      ]);
      setStats(s);
      setConfig(c);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAll();
  }, []);

  const dbQuotaBytes =
    config.hosting_plan === 'pro'
      ? 8 * 1024 * 1024 * 1024 // 8 GB Pro
      : 500 * 1024 * 1024; // 500 MB Free

  const storageQuotaBytes =
    config.hosting_plan === 'pro'
      ? 100 * 1024 * 1024 * 1024 // 100 GB Pro
      : 1024 * 1024 * 1024; // 1 GB Free

  const dbUsedBytes = stats?.db_bytes ?? 0;
  const dbRemainBytes = Math.max(0, dbQuotaBytes - dbUsedBytes);
  const dbPct = Math.min(100, Number(((dbUsedBytes / dbQuotaBytes) * 100).toFixed(1)));

  const stUsedBytes = stats?.storage_bytes ?? 0;
  const stRemainBytes = Math.max(0, storageQuotaBytes - stUsedBytes);
  const stPct = Math.min(
    100,
    Number(((stUsedBytes / storageQuotaBytes) * 100).toFixed(1))
  );

  const barColor = (pct: number) =>
    pct >= 85 ? 'bg-red-600' : pct >= 65 ? 'bg-amber-500' : 'bg-[#208568]';

  const handleUploadApk = async (file: File | undefined) => {
    if (!file || !user?.id) return;
    if (!/\.apk$/i.test(file.name)) {
      toast.error('يرجى اختيار ملف تطبيق أندرويد بصيغة .apk');
      return;
    }
    if (file.size > 50 * 1024 * 1024) {
      toast.error(
        'حجم ملف الـ APK أكبر من 50 ميجابايت',
        'ارفعه على GitHub Releases أو Google Drive وضع الرابط المباشر في الخانة أدناه.'
      );
      return;
    }
    setUploadingApk(true);
    try {
      const { publicUrl } = await uploadStoreMediaFile(
        user.id,
        'app-releases',
        file
      );
      setConfig((prev) => ({
        ...prev,
        android_apk_url: publicUrl,
        apk_size_mb: (file.size / (1024 * 1024)).toFixed(1),
      }));
      toast.success(
        'تم رفع ملف الـ APK بنجاح!',
        'اضغط «حفظ روابط التطبيق» لتفعيله فوراً للزوار.'
      );
    } catch (err) {
      toast.error(
        'تعذر رفع ملف الـ APK إلى التخزين السحابي',
        err instanceof Error
          ? err.message
          : 'يمكنك وضع رابط التحميل المباشر من GitHub أو Google Drive أدناه.'
      );
    } finally {
      setUploadingApk(false);
    }
  };

  const handleSaveConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user?.id) return;
    setSaving(true);
    try {
      await saveMobileAppReleaseConfigAdmin(config, user.id);
      toast.success('تم حفظ إعدادات التطبيق وخطة الاستضافة وتطبيقها فوراً!');
    } catch (err) {
      toast.error(
        'تعذر حفظ الإعدادات',
        err instanceof Error ? err.message : undefined
      );
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="surface-card p-10 text-center text-xs text-[#616E6A]">
        جاري فحص مساحة قاعدة البيانات وإحصائيات تنزيلات التطبيق...
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* HEADER BAR */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-black text-[#123D32]">
            إحصائيات تحميل التطبيق ومساحة استضافة قاعدة البيانات
          </h2>
          <p className="text-xs text-[#616E6A]">
            قراءة حقيقية ومباشرة من خادم PostgreSQL و Supabase Storage وسجل تنزيلات التطبيق
          </p>
        </div>
        <Button
          variant="outline"
          size="sm"
          onClick={loadAll}
          icon={<RefreshCw className="h-4 w-4" />}
        >
          تحديث القراءات الحية
        </Button>
      </div>

      {/* 1. REAL DATABASE & STORAGE QUOTA MONITOR */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        {/* PostgreSQL Database Quota Card */}
        <div className="surface-card p-5 space-y-4">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[#123D32] text-[#E9A83A]">
                <Database className="h-5 w-5" />
              </div>
              <div>
                <h3 className="text-sm font-black text-[#123D32]">
                  تخزين قاعدة البيانات (PostgreSQL)
                </h3>
                <p className="text-[11px] font-semibold text-[#616E6A]">
                  خطة الاستضافة الحالية:{' '}
                  {config.hosting_plan === 'pro'
                    ? 'Pro (8 GB)'
                    : 'المجانية (500 MB)'}
                </p>
              </div>
            </div>
            <span className="rounded-full bg-[#E9F5F0] px-3 py-1 font-latin text-xs font-black text-[#123D32]">
              {dbPct}%
            </span>
          </div>

          {/* Progress Bar */}
          <div className="h-3.5 w-full overflow-hidden rounded-full bg-[#EDF2EE]">
            <div
              className={`h-full rounded-full transition-all duration-500 ${barColor(dbPct)}`}
              style={{ width: `${Math.max(2, dbPct)}%` }}
            />
          </div>

          <div className="grid grid-cols-3 gap-2 text-center">
            <div className="rounded-xl border border-[#EDF2EE] bg-[#F8FAF8] p-2.5">
              <p className="text-[10px] font-bold text-[#616E6A]">المستخدم فعلياً</p>
              <p className="mt-0.5 font-latin text-sm font-black text-[#123D32]">
                {formatBytes(dbUsedBytes)}
              </p>
            </div>
            <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-2.5">
              <p className="text-[10px] font-bold text-emerald-800">المساحة المتبقية</p>
              <p className="mt-0.5 font-latin text-sm font-black text-emerald-700">
                {formatBytes(dbRemainBytes)}
              </p>
            </div>
            <div className="rounded-xl border border-[#EDF2EE] bg-[#F8FAF8] p-2.5">
              <p className="text-[10px] font-bold text-[#616E6A]">السعة الكلية</p>
              <p className="mt-0.5 font-latin text-sm font-black text-[#123D32]">
                {formatBytes(dbQuotaBytes)}
              </p>
            </div>
          </div>
        </div>

        {/* Supabase Storage Files Quota Card */}
        <div className="surface-card p-5 space-y-4">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[#208568] text-white">
                <HardDrive className="h-5 w-5" />
              </div>
              <div>
                <h3 className="text-sm font-black text-[#123D32]">
                  تخزين الصور والملفات (Storage)
                </h3>
                <p className="text-[11px] font-semibold text-[#616E6A]">
                  عدد الملفات المرفوعة حالياً:{' '}
                  <strong className="font-latin text-[#123D32]">
                    {(stats?.storage_files ?? 0).toLocaleString('en-US')}
                  </strong>{' '}
                  ملف
                </p>
              </div>
            </div>
            <span className="rounded-full bg-[#FDF5E6] px-3 py-1 font-latin text-xs font-black text-[#9A6708]">
              {stPct}%
            </span>
          </div>

          <div className="h-3.5 w-full overflow-hidden rounded-full bg-[#EDF2EE]">
            <div
              className={`h-full rounded-full transition-all duration-500 ${barColor(stPct)}`}
              style={{ width: `${Math.max(2, stPct)}%` }}
            />
          </div>

          <div className="grid grid-cols-3 gap-2 text-center">
            <div className="rounded-xl border border-[#EDF2EE] bg-[#F8FAF8] p-2.5">
              <p className="text-[10px] font-bold text-[#616E6A]">المستخدم للصور</p>
              <p className="mt-0.5 font-latin text-sm font-black text-[#123D32]">
                {formatBytes(stUsedBytes)}
              </p>
            </div>
            <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-2.5">
              <p className="text-[10px] font-bold text-emerald-800">المساحة المتبقية</p>
              <p className="mt-0.5 font-latin text-sm font-black text-emerald-700">
                {formatBytes(stRemainBytes)}
              </p>
            </div>
            <div className="rounded-xl border border-[#EDF2EE] bg-[#F8FAF8] p-2.5">
              <p className="text-[10px] font-bold text-[#616E6A]">السعة الكلية</p>
              <p className="mt-0.5 font-latin text-sm font-black text-[#123D32]">
                {formatBytes(storageQuotaBytes)}
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* 2. APP DOWNLOADS KPIs + 14-DAY CHART */}
      <div className="surface-card p-5 space-y-5">
        <div className="flex items-center gap-2">
          <Smartphone className="h-5 w-5 text-[#E9A83A]" />
          <h3 className="text-base font-black text-[#123D32]">
            إحصائيات تنزيلات التطبيق الرسمي (أندرويد وآيفون)
          </h3>
        </div>

        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <div className="rounded-2xl border border-[#DCE4DF] bg-[#123D32] p-4 text-white">
            <p className="text-[11px] font-bold text-[#E9A83A]">إجمالي التنزيلات</p>
            <p className="mt-1 font-latin text-3xl font-black">
              {(stats?.downloads.total ?? 0).toLocaleString('en-US')}
            </p>
            <p className="mt-0.5 text-[10px] text-white/75">
              اليوم: {stats?.downloads.today ?? 0} • آخر 7 أيام:{' '}
              {stats?.downloads.last_7d ?? 0}
            </p>
          </div>
          <div className="rounded-2xl border border-[#DCE4DF] bg-[#F8FAF8] p-4">
            <p className="text-[11px] font-bold text-[#616E6A]">أندرويد (APK / Play)</p>
            <p className="mt-1 font-latin text-2xl font-black text-emerald-700">
              {(stats?.downloads.android ?? 0).toLocaleString('en-US')}
            </p>
          </div>
          <div className="rounded-2xl border border-[#DCE4DF] bg-[#F8FAF8] p-4">
            <p className="text-[11px] font-bold text-[#616E6A]">آيفون (iOS)</p>
            <p className="mt-1 font-latin text-2xl font-black text-[#123D32]">
              {(stats?.downloads.ios ?? 0).toLocaleString('en-US')}
            </p>
          </div>
          <div className="rounded-2xl border border-[#DCE4DF] bg-[#F8FAF8] p-4">
            <p className="text-[11px] font-bold text-[#616E6A]">تثبيت الويب (PWA)</p>
            <p className="mt-1 font-latin text-2xl font-black text-[#208568]">
              {(stats?.downloads.pwa ?? 0).toLocaleString('en-US')}
            </p>
          </div>
        </div>

        {stats?.downloads.daily && stats.downloads.daily.length > 0 && (
          <div className="h-56 w-full" dir="ltr">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={stats.downloads.daily}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E8EEEA" />
                <XAxis dataKey="date" tick={{ fontSize: 11 }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                <Tooltip />
                <Bar
                  dataKey="android"
                  name="Android"
                  fill="#208568"
                  radius={[6, 6, 0, 0]}
                />
                <Bar
                  dataKey="ios"
                  name="iOS"
                  fill="#E9A83A"
                  radius={[6, 6, 0, 0]}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}
      </div>

      {/* 3. LARGEST DATABASE TABLES BREAKDOWN */}
      {stats?.tables && stats.tables.length > 0 && (
        <div className="surface-card p-5">
          <div className="mb-3 flex items-center gap-2">
            <Server className="h-4 w-4 text-[#208568]" />
            <h3 className="text-sm font-black text-[#123D32]">
              تفصيل أكبر الجداول استهلاكاً للمساحة في قاعدة البيانات
            </h3>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-right text-xs">
              <thead>
                <tr className="border-b border-[#DCE4DF] bg-[#F8FAF8] text-[#123D32]">
                  <th className="px-3 py-2 font-extrabold">اسم الجدول</th>
                  <th className="px-3 py-2 font-extrabold">عدد السجلات</th>
                  <th className="px-3 py-2 font-extrabold">المساحة الفعلية</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EDF2EE]">
                {stats.tables.map((t) => (
                  <tr key={t.table_name}>
                    <td className="px-3 py-2.5 font-latin font-bold text-[#123D32]">
                      {t.table_name}
                    </td>
                    <td className="px-3 py-2.5 font-latin font-semibold text-[#616E6A]">
                      {t.row_estimate.toLocaleString('en-US')}
                    </td>
                    <td className="px-3 py-2.5 font-latin font-black text-[#208568]">
                      {formatBytes(t.total_bytes)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* 4. SUPER ADMIN APP RELEASE LINKS & HOSTING PLAN CONFIG */}
      {isSuperAdmin && (
        <form onSubmit={handleSaveConfig} className="surface-card space-y-4 p-5">
          <div className="flex items-center gap-2">
            <Download className="h-5 w-5 text-[#E9A83A]" />
            <div>
              <h3 className="text-base font-black text-[#123D32]">
                إعدادات روابط تحميل التطبيق (APK / Google Play / App Store) وخطة الاستضافة
              </h3>
              <p className="text-xs text-[#616E6A]">
                ارفع ملف الـ APK أو الصق روابط المتاجر الرسمية لتظهر فوراً في صفحة «حمّل التطبيق» (/app).
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div>
              <label className="label-field">رقم الإصدار</label>
              <input
                type="text"
                value={config.app_version}
                onChange={(e) =>
                  setConfig({ ...config, app_version: e.target.value })
                }
                placeholder="1.0.0"
                className="input-field font-latin"
              />
            </div>
            <div>
              <label className="label-field">حجم ملف الـ APK (MB)</label>
              <input
                type="text"
                value={config.apk_size_mb}
                onChange={(e) =>
                  setConfig({ ...config, apk_size_mb: e.target.value })
                }
                placeholder="9.2"
                className="input-field font-latin"
              />
            </div>
            <div>
              <label className="label-field">خطة استضافة Supabase</label>
              <select
                value={config.hosting_plan}
                onChange={(e) =>
                  setConfig({
                    ...config,
                    hosting_plan: e.target.value as 'free' | 'pro',
                  })
                }
                className="input-field text-xs font-bold"
              >
                <option value="free">الخطة المجانية (500 MB DB / 1 GB Storage)</option>
                <option value="pro">خطة Pro (8 GB DB / 100 GB Storage)</option>
              </select>
            </div>
          </div>

          <div className="space-y-3">
            <div>
              <label className="label-field">
                رابط تحميل ملف الأندرويد المباشر (Android APK URL)
              </label>
              <div className="flex flex-wrap gap-2">
                <input
                  type="url"
                  dir="ltr"
                  value={config.android_apk_url}
                  onChange={(e) =>
                    setConfig({ ...config, android_apk_url: e.target.value })
                  }
                  placeholder="https://.../socotra-market.apk"
                  className="input-field min-w-[240px] flex-1 font-latin text-xs"
                />
                <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-[#123D32] px-3.5 py-2 text-xs font-extrabold text-white transition hover:bg-[#195344]">
                  <Upload className="h-4 w-4 text-[#E9A83A]" />
                  {uploadingApk ? 'جاري رفع الـ APK...' : 'رفع ملف APK'}
                  <input
                    type="file"
                    accept=".apk,application/vnd.android.package-archive"
                    disabled={uploadingApk}
                    className="hidden"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      e.target.value = '';
                      handleUploadApk(f);
                    }}
                  />
                </label>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="label-field">رابط متجر Google Play (اختياري)</label>
                <input
                  type="url"
                  dir="ltr"
                  value={config.android_play_url}
                  onChange={(e) =>
                    setConfig({ ...config, android_play_url: e.target.value })
                  }
                  placeholder="https://play.google.com/store/apps/details?id=com.socotramarkting.app"
                  className="input-field font-latin text-xs"
                />
              </div>
              <div>
                <label className="label-field">رابط متجر Apple App Store (اختياري)</label>
                <input
                  type="url"
                  dir="ltr"
                  value={config.ios_appstore_url}
                  onChange={(e) =>
                    setConfig({ ...config, ios_appstore_url: e.target.value })
                  }
                  placeholder="https://apps.apple.com/app/..."
                  className="input-field font-latin text-xs"
                />
              </div>
            </div>

            <div>
              <label className="label-field">ملاحظات الإصدار للزوار</label>
              <textarea
                rows={2}
                value={config.release_notes}
                onChange={(e) =>
                  setConfig({ ...config, release_notes: e.target.value })
                }
                className="input-field text-xs"
              />
            </div>
          </div>

          <Button
            type="submit"
            variant="accent"
            loading={saving}
            icon={<Save className="h-4 w-4" />}
          >
            حفظ روابط التطبيق وإعدادات الاستضافة
          </Button>
        </form>
      )}
    </div>
  );
};
