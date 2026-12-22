import { isSupabaseConfigured, supabase } from '../lib/supabase';
import { getPersistentVisitorHash } from './analyticsService';

export type AppDownloadPlatform =
  | 'android_apk'
  | 'android_play'
  | 'ios_appstore'
  | 'ios_pwa'
  | 'pwa_install';

export interface MobileAppReleaseConfig {
  app_version: string;
  apk_size_mb: string;
  android_apk_url: string;
  android_play_url: string;
  ios_appstore_url: string;
  release_notes: string;
  hosting_plan: 'free' | 'pro';
}

export const DEFAULT_APP_RELEASE_CONFIG: MobileAppReleaseConfig = {
  app_version: '1.0.0',
  apk_size_mb: '13.4',
  android_apk_url:
    'https://github.com/aljsfawy/socotramarkt/releases/latest/download/socotra-market.apk',
  android_play_url: '',
  ios_appstore_url: '',
  release_notes:
    'الإصدار الرسمي الأول من تطبيق سوق سقطرى للأندرويد والآيفون – تصفح سريع، خريطة سقطرى بالقمر الصناعي، ستوريات المتاجر، وأسعار الصرف والذهب لحظياً.',
  hosting_plan: 'free',
};

export interface TableStorageStat {
  table_name: string;
  total_bytes: number;
  row_estimate: number;
}

export interface AdminAppAndStorageStats {
  db_bytes: number;
  storage_bytes: number;
  storage_files: number;
  tables: TableStorageStat[];
  downloads: {
    total: number;
    today: number;
    last_7d: number;
    android: number;
    ios: number;
    pwa: number;
    daily: { date: string; android: number; ios: number; total: number }[];
  };
}

export async function fetchMobileAppReleaseConfig(): Promise<MobileAppReleaseConfig> {
  if (!isSupabaseConfigured) return DEFAULT_APP_RELEASE_CONFIG;
  const { data, error } = await supabase
    .from('platform_settings')
    .select('value')
    .eq('key', 'mobile_app_releases')
    .maybeSingle();

  if (error || !data?.value || typeof data.value !== 'object') {
    return DEFAULT_APP_RELEASE_CONFIG;
  }
  return {
    ...DEFAULT_APP_RELEASE_CONFIG,
    ...(data.value as Partial<MobileAppReleaseConfig>),
  };
}

export async function saveMobileAppReleaseConfigAdmin(
  config: MobileAppReleaseConfig,
  adminId: string
): Promise<void> {
  const { error } = await supabase.from('platform_settings').upsert(
    {
      key: 'mobile_app_releases',
      value: config,
      description: 'روابط تحميل تطبيق سوق سقطرى الرسمي وخطة الاستضافة',
      updated_by: adminId,
      updated_at: new Date().toISOString(),
    },
    { onConflict: 'key' }
  );
  if (error) throw error;
}

export async function recordAppDownload(
  platform: AppDownloadPlatform,
  appVersion = '1.0.0'
): Promise<number> {
  if (!isSupabaseConfigured) return 0;
  try {
    const ua = typeof navigator !== 'undefined' ? navigator.userAgent : '';
    const os = /Android/i.test(ua)
      ? 'Android'
      : /iPhone|iPad|iPod/i.test(ua)
      ? 'iOS'
      : /Windows/i.test(ua)
      ? 'Windows'
      : /Mac/i.test(ua)
      ? 'macOS'
      : 'Other';
    const { data } = await supabase.rpc('record_app_download', {
      p_platform: platform,
      p_app_version: appVersion,
      p_visitor_hash: getPersistentVisitorHash(),
      p_device_os: os,
      p_user_agent: ua.slice(0, 220),
    });
    return Number(data ?? 0);
  } catch {
    return 0;
  }
}

export async function fetchPublicAppDownloadsCount(): Promise<number> {
  if (!isSupabaseConfigured) return 0;
  try {
    const { data, error } = await supabase.rpc('get_public_app_downloads_count');
    if (error) return 0;
    return Number(data ?? 0);
  } catch {
    return 0;
  }
}

export async function fetchAdminAppAndStorageStats(): Promise<AdminAppAndStorageStats | null> {
  if (!isSupabaseConfigured) return null;
  const { data, error } = await supabase.rpc('admin_get_database_storage_stats');
  if (error || !data) return null;
  return data as AdminAppAndStorageStats;
}
