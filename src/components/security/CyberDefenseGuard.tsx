import React, { useEffect, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { ShieldAlert, ShieldOff } from 'lucide-react';
import {
  inspectInputForThreats,
  isHoneypotPath,
} from '../../lib/securityFirewall';
import {
  checkCurrentActorBlocked,
  reportSecurityThreat,
} from '../../services/securityService';
import { useAuth } from '../../contexts/AuthContext';
import { formatFullDate } from '../../lib/utils';

export const CyberDefenseGuard: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => {
  const location = useLocation();
  const { isSuperAdmin } = useAuth();

  const [blockState, setBlockState] = useState<{
    blocked: boolean;
    reason?: string;
    expiresAt?: string | null;
  }>({ blocked: false });

  const [threatBlockedMessage, setThreatBlockedMessage] = useState<string | null>(
    null
  );

  // Check database blocklist on mount / user change
  useEffect(() => {
    if (isSuperAdmin) {
      setBlockState({ blocked: false });
      return;
    }
    let active = true;
    checkCurrentActorBlocked().then((res) => {
      if (active && res.blocked) {
        setBlockState(res);
        reportSecurityThreat({
          eventType: 'blocked_actor_attempt',
          severity: 'high',
          targetPath: location.pathname,
          actionTaken: 'blocked',
        });
      }
    });
    return () => {
      active = false;
    };
  }, [isSuperAdmin]);

  // Inspect every route & query string for Honeypots, SQLi, XSS, Path Traversal
  useEffect(() => {
    setThreatBlockedMessage(null);
    const fullPath = `${location.pathname}${location.search}`;

    if (isHoneypotPath(location.pathname)) {
      reportSecurityThreat({
        eventType: 'honeypot_triggered',
        severity: 'critical',
        targetPath: fullPath,
        payloadSample: `Honeypot trap triggered: ${location.pathname}`,
        actionTaken: 'blocked',
      }).then((res) => {
        if (res.autoBlocked) {
          setBlockState({
            blocked: true,
            reason: 'تم حظرك تلقائياً بواسطة جدار الحماية السيبراني لسوق سقطرى.',
          });
        }
      });
      setThreatBlockedMessage(
        'تم رصد محاولة وصول غير مصرح بها إلى مسار محمي وتوثيق بيانات الجهاز والموقع لإدارة الأمن السيبراني.'
      );
      return;
    }

    let decoded = fullPath;
    try {
      decoded = decodeURIComponent(fullPath);
    } catch {
      decoded = fullPath;
    }
    const detection = inspectInputForThreats(decoded);
    if (detection.isThreat && detection.eventType && detection.severity) {
      reportSecurityThreat({
        eventType: detection.eventType,
        severity: detection.severity,
        targetPath: location.pathname,
        payloadSample: detection.matchedSample,
        actionTaken: 'blocked',
      }).then((res) => {
        if (res.autoBlocked) {
          setBlockState({
            blocked: true,
            reason: 'تم حظرك تلقائياً بسبب تكرار محاولات الاختراق.',
          });
        }
      });
      setThreatBlockedMessage(
        'تم إيقاف هذا الطلب تلقائياً بواسطة جدار الحماية السيبراني (SOCOTRA WAF) وتوثيق المحاولة في سجل الأمن.'
      );
    }
  }, [location.pathname, location.search]);

  if (blockState.blocked && !isSuperAdmin) {
    return (
      <div
        dir="rtl"
        className="flex min-h-screen items-center justify-center bg-[#0F2B23] p-6 text-white"
      >
        <div className="max-w-lg rounded-3xl border border-red-400/30 bg-[#123D32] p-8 text-center shadow-elevated">
          <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-2xl bg-red-500/20 text-red-300">
            <ShieldOff className="h-9 w-9" />
          </div>
          <h1 className="text-2xl font-black text-white">
            تم حظر الوصول بواسطة نظام الدفاع السيبراني
          </h1>
          <p className="mt-3 text-sm leading-relaxed text-white/80">
            {blockState.reason ||
              'تم تقييد وصول هذا الجهاز مؤقتاً بسبب نشاط مشبوه أو محاولة اختراق.'}
          </p>
          {blockState.expiresAt && (
            <p className="mt-3 rounded-xl bg-black/25 px-4 py-2 text-xs font-bold text-[#E9A83A]">
              ينتهي الحظر في: {formatFullDate(blockState.expiresAt)}
            </p>
          )}
        </div>
      </div>
    );
  }

  if (threatBlockedMessage && !isSuperAdmin) {
    return (
      <div
        dir="rtl"
        className="flex min-h-screen items-center justify-center bg-[#F6F7F5] p-6"
      >
        <div className="max-w-lg rounded-3xl border border-red-200 bg-white p-8 text-center shadow-elevated">
          <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-2xl bg-red-50 text-red-600">
            <ShieldAlert className="h-9 w-9" />
          </div>
          <h1 className="text-xl font-black text-[#123D32]">
            تم رصد وإيقاف محاولة مشبوهة
          </h1>
          <p className="mt-2 text-sm leading-relaxed text-[#616E6A]">
            {threatBlockedMessage}
          </p>
          <a
            href="/"
            className="mt-5 inline-flex items-center justify-center rounded-xl bg-[#123D32] px-5 py-2.5 text-sm font-bold text-white hover:bg-[#0D2E25]"
          >
            العودة للصفحة الرئيسية
          </a>
        </div>
      </div>
    );
  }

  return <>{children}</>;
};
