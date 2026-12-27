import { isSupabaseConfigured, supabase } from '../lib/supabase';
import { registerDevicePushSubscription } from './growthService';
import type { AppNotification, NotificationOutboxRow } from '../types/database';

export async function fetchMyNotifications(
  userId: string
): Promise<AppNotification[]> {
  if (!isSupabaseConfigured) return [];
  const { data, error } = await supabase
    .from('notifications')
    .select('*')
    .eq('user_id', userId)
    .order('created_at', { ascending: false })
    .limit(40);
  if (error) throw error;
  return (data ?? []) as AppNotification[];
}

export async function markNotificationRead(id: string): Promise<void> {
  await supabase.from('notifications').update({ is_read: true }).eq('id', id);
}

export async function markAllNotificationsRead(userId: string): Promise<void> {
  await supabase
    .from('notifications')
    .update({ is_read: true })
    .eq('user_id', userId)
    .eq('is_read', false);
}

export function triggerDevicePushNotification(
  title: string,
  body: string,
  linkUrl = '/'
) {
  if (typeof window === 'undefined' || !('Notification' in window)) return;
  if (Notification.permission !== 'granted') return;

  const options: NotificationOptions = {
    body,
    icon: '/app-icon-192.png',
    badge: '/app-icon-192.png',
    dir: 'rtl',
    lang: 'ar',
    data: { url: linkUrl },
  };

  // Prefer ServiceWorkerRegistration.showNotification (works on Android Chrome & PWA!)
  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.ready
      .then((reg) => reg.showNotification(title, options))
      .catch(() => {
        try {
          new Notification(title, options);
        } catch {
          // ignore
        }
      });
    return;
  }

  try {
    new Notification(title, options);
  } catch {
    // ignore
  }
}

export async function requestDevicePushPermission(
  userId?: string
): Promise<'granted' | 'denied' | 'default' | 'unsupported'> {
  if (typeof window === 'undefined' || !('Notification' in window)) {
    return 'unsupported';
  }
  const perm = await Notification.requestPermission();
  if (perm === 'granted' && userId) {
    const ua = navigator.userAgent || '';
    const platform: 'web' | 'android' | 'ios' = /Android/i.test(ua)
      ? 'android'
      : /iPhone|iPad|iPod/i.test(ua)
      ? 'ios'
      : 'web';
    const deviceToken = `webpush:${platform}:${window.location.origin}:${ua.slice(0, 48)}`;
    registerDevicePushSubscription({
      userId,
      platform,
      endpointOrToken: deviceToken,
      deviceLabel: `${platform.toUpperCase()} – ${navigator.platform || 'Browser'}`,
    }).catch(() => {});
  }
  return perm;
}

export function subscribeToMyNotifications(
  userId: string,
  onNewNotification: (notif: AppNotification) => void
): () => void {
  if (!isSupabaseConfigured) return () => {};

  const uniqueSuffix = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  const channel = supabase
    .channel(`user-notifications-${userId}-${uniqueSuffix}`)
    .on(
      'postgres_changes',
      {
        event: 'INSERT',
        schema: 'public',
        table: 'notifications',
        filter: `user_id=eq.${userId}`,
      },
      (payload) => {
        const notif = payload.new as AppNotification;
        if (notif?.id) {
          onNewNotification(notif);
          triggerDevicePushNotification(
            notif.title,
            notif.body,
            notif.link_url || '/'
          );
        }
      }
    )
    .subscribe();

  return () => {
    supabase.removeChannel(channel);
  };
}

export async function triggerEmailOutboxDispatch(): Promise<{
  sentCount: number;
  failedCount: number;
  error?: string;
}> {
  if (!isSupabaseConfigured) {
    return { sentCount: 0, failedCount: 0, error: 'Supabase غير متصل' };
  }
  const { data, error } = await supabase.functions.invoke(
    'send-email-notifications',
    { method: 'POST' }
  );
  if (error) {
    return { sentCount: 0, failedCount: 0, error: error.message };
  }
  return {
    sentCount: Number(data?.sentCount ?? 0),
    failedCount: Number(data?.failedCount ?? 0),
    error: data?.error ? String(data.error) : undefined,
  };
}

export async function broadcastPlatformNotificationAdmin(params: {
  title: string;
  body: string;
  audience: 'all' | 'stores';
  linkUrl?: string;
}): Promise<number> {
  const { data, error } = await supabase.rpc('admin_broadcast_notification', {
    p_title: params.title,
    p_body: params.body,
    p_audience: params.audience,
    p_link_url: params.linkUrl || '/',
  });
  if (error) throw error;

  // Best-effort trigger of Resend Edge Function so emails dispatch immediately if configured
  triggerEmailOutboxDispatch().catch(() => {});

  return Number(data ?? 0);
}

export async function fetchNotificationOutboxAdmin(): Promise<
  NotificationOutboxRow[]
> {
  if (!isSupabaseConfigured) return [];
  const { data, error } = await supabase
    .from('notification_outbox')
    .select('*')
    .order('created_at', { ascending: false })
    .limit(100);
  if (error) throw error;
  return (data ?? []) as NotificationOutboxRow[];
}
