import React, { useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import {
  Bell,
  CheckCircle2,
  Eye,
  EyeOff,
  Lock,
  Mail,
  MailCheck,
  Phone,
  RefreshCw,
  User,
} from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { useToast } from '../contexts/ToastContext';
import { inspectInputForThreats } from '../lib/securityFirewall';
import {
  checkLoginRateLimit,
  reportSecurityThreat,
} from '../services/securityService';
import { BrandLogo } from '../components/ui/BrandLogo';
import { Button } from '../components/ui/Button';
import { AnimatedTabs } from '../components/ui/AnimatedTabs';
import { PageTransition } from '../components/motion/MotionPrimitives';

const BLOCKED_DISPOSABLE_DOMAINS = new Set([
  'example.com',
  'test.com',
  'fake.com',
  'mailinator.com',
  'tempmail.com',
  'temp-mail.org',
  '10minutemail.com',
  'guerrillamail.com',
  'sharklasers.com',
  'yopmail.com',
  'trashmail.com',
  'dispostable.com',
  'maildrop.cc',
  'getnada.com',
  'mohmal.com',
]);

function validateRealEmail(raw: string): string | null {
  const email = raw.trim().toLowerCase();
  const emailRegex = /^[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}$/;
  if (!emailRegex.test(email)) {
    return 'يرجى إدخال صيغة بريد إلكتروني حقيقية وصحيحة (مثال: name@gmail.com).';
  }
  const domain = email.split('@')[1] || '';
  if (
    BLOCKED_DISPOSABLE_DOMAINS.has(domain) ||
    domain.includes('tempmail') ||
    domain.includes('throwaway') ||
    domain.includes('mailinator')
  ) {
    return 'لا يُسمح بالبريد المؤقت أو الوهمي. يرجى استخدام بريد إلكتروني حقيقي (مثل Gmail أو Outlook أو Yahoo) لتصلك رسالة التأكيد وتحديثات المنصة.';
  }
  return null;
}

const GoogleIcon: React.FC<{ className?: string }> = ({ className = 'h-5 w-5' }) => (
  <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
    <path
      fill="#4285F4"
      d="M23.49 12.27c0-.79-.07-1.54-.2-2.27H12v4.3h6.44a5.51 5.51 0 0 1-2.39 3.61v3h3.87c2.26-2.08 3.57-5.15 3.57-8.64Z"
    />
    <path
      fill="#34A853"
      d="M12 24c3.24 0 5.95-1.07 7.93-2.9l-3.87-3c-1.07.72-2.45 1.15-4.06 1.15-3.12 0-5.77-2.11-6.71-4.95H1.29v3.1A12 12 0 0 0 12 24Z"
    />
    <path
      fill="#FBBC05"
      d="M5.29 14.3A7.22 7.22 0 0 1 4.91 12c0-.8.14-1.57.38-2.3V6.6H1.29A12 12 0 0 0 0 12c0 1.94.46 3.77 1.29 5.4l4-3.1Z"
    />
    <path
      fill="#EA4335"
      d="M12 4.75c1.76 0 3.34.61 4.59 1.8l3.44-3.44C17.95 1.19 15.24 0 12 0A12 12 0 0 0 1.29 6.6l4 3.1c.94-2.84 3.59-4.95 6.71-4.95Z"
    />
  </svg>
);

export const AuthPage: React.FC = () => {
  const {
    user,
    profile,
    canModerate,
    loading: authLoading,
    signIn,
    signInWithGoogle,
    signUp,
    resendVerificationEmail,
    resetPassword,
  } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams] = useSearchParams();
  const queryNext = searchParams.get('next');
  const redirectTo =
    (queryNext && queryNext.startsWith('/') ? queryNext : null) ||
    (location.state as { from?: string } | null)?.from ||
    '/dashboard';

  const justVerified = searchParams.get('verified') === '1';
  const fromOAuth = searchParams.get('oauth') === '1';

  const [mode, setMode] = useState<'login' | 'register' | 'reset'>('login');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [googleBusy, setGoogleBusy] = useState(false);

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [whatsapp, setWhatsapp] = useState('');
  const [emailUpdatesEnabled, setEmailUpdatesEnabled] = useState(true);

  // Email Confirmation State
  const [pendingVerificationEmail, setPendingVerificationEmail] = useState<
    string | null
  >(null);
  const [unconfirmedLoginEmail, setUnconfirmedLoginEmail] = useState<string | null>(
    null
  );
  const [resending, setResending] = useState(false);
  const [resendCooldown, setResendCooldown] = useState(0);

  const handledAutoRedirectRef = useRef(false);

  // Auto-route logged-in users (especially after Google OAuth or email verification):
  // Platform Manager / Moderator -> /admin automatically; regular users -> redirectTo (/dashboard)
  useEffect(() => {
    if (authLoading || !user || !profile || handledAutoRedirectRef.current) return;
    handledAutoRedirectRef.current = true;
    if (justVerified) {
      toast.success(
        'تم تأكيد بريدك الإلكتروني بنجاح!',
        'مرحباً بك في سوق سقطرى — ستصلك أحدث تحديثات المنصة على بريدك الإلكتروني.'
      );
    } else if (fromOAuth) {
      toast.success(
        canModerate
          ? 'مرحباً بمدير منصة سوق سقطرى'
          : 'تم تسجيل دخولك عبر حساب جوجل بنجاح'
      );
    }
    const target = canModerate ? '/admin' : redirectTo;
    navigate(target, { replace: true });
  }, [authLoading, user, profile, canModerate, justVerified, fromOAuth, navigate, redirectTo, toast]);

  useEffect(() => {
    if (resendCooldown <= 0) return;
    const id = window.setInterval(() => {
      setResendCooldown((c) => Math.max(0, c - 1));
    }, 1000);
    return () => window.clearInterval(id);
  }, [resendCooldown]);

  const handleGoogleContinue = async () => {
    setGoogleBusy(true);
    try {
      const { error } = await signInWithGoogle(redirectTo);
      if (error) {
        toast.error(
          'تعذر تسجيل الدخول عبر جوجل حالياً',
          error.includes('provider is not enabled')
            ? 'يرجى تفعيل خيار Google من لوحة Supabase Auth → Providers → Google.'
            : error
        );
        setGoogleBusy(false);
      }
      // On success, browser redirects directly to Google OAuth consent screen
    } catch (err) {
      toast.error(
        'تعذر الاتصال بحساب جوجل',
        err instanceof Error ? err.message : undefined
      );
      setGoogleBusy(false);
    }
  };

  const handleResendConfirmation = async (targetEmail: string) => {
    if (!targetEmail || resendCooldown > 0) return;
    setResending(true);
    try {
      const { error } = await resendVerificationEmail(targetEmail);
      if (error) {
        toast.error('تعذر إعادة إرسال رسالة التأكيد', error);
      } else {
        setResendCooldown(60);
        toast.success(
          'تم إرسال رسالة التأكيد مجدداً!',
          `تحقق من صندوق الوارد (أو الرسائل غير المرغوب فيها Spam) في ${targetEmail}`
        );
      }
    } finally {
      setResending(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setUnconfirmedLoginEmail(null);

    if (mode === 'reset') {
      const emailErr = validateRealEmail(email);
      if (emailErr) {
        toast.error(emailErr);
        return;
      }
      setSubmitting(true);
      try {
        const { error } = await resetPassword(email.trim());
        if (error) toast.error('تعذر إرسال رابط الاستعادة', error);
        else {
          toast.success(
            'تم إرسال رابط استعادة كلمة المرور',
            'تحقق من بريدك الإلكتروني لإعادة تعيين كلمة المرور.'
          );
          setMode('login');
        }
      } finally {
        setSubmitting(false);
      }
      return;
    }

    if (!email.trim() || !password) {
      toast.error('يرجى إدخال البريد الإلكتروني وكلمة المرور');
      return;
    }

    // Input Firewall Check (SQLi / XSS protection)
    const threatCheck = inspectInputForThreats(`${email} ${fullName}`);
    if (threatCheck.isThreat && threatCheck.eventType && threatCheck.severity) {
      await reportSecurityThreat({
        eventType: threatCheck.eventType,
        severity: threatCheck.severity,
        targetPath: '/auth',
        attemptedEmail: email.trim(),
        payloadSample: threatCheck.matchedSample,
        actionTaken: 'blocked',
      });
      toast.error(
        'تم حظر الإدخال بواسطة جدار الحماية السيبراني',
        'تم رصد محاولة حقن غير آمنة وتوثيقها في سجل الأمن.'
      );
      return;
    }

    setSubmitting(true);
    try {
      if (mode === 'login') {
        // Brute-Force Rate Limit Defense
        const rate = await checkLoginRateLimit(email.trim());
        if (rate.locked) {
          await reportSecurityThreat({
            eventType: 'brute_force_login',
            severity: 'critical',
            targetPath: '/auth',
            attemptedEmail: email.trim(),
            payloadSample: `Locked after ${rate.attempts} failed attempts`,
            actionTaken: 'rate_limited',
          });
          toast.error(
            'تم إيقاف محاولات الدخول مؤقتاً (حماية Brute-Force)',
            'تجاوزت الحد المسموح من المحاولات الفاشلة. يرجى المحاولة بعد 15 دقيقة.'
          );
          setSubmitting(false);
          return;
        }

        const { error, isStaff } = await signIn(email.trim(), password);
        if (error) {
          if (/email not confirmed/i.test(error)) {
            setUnconfirmedLoginEmail(email.trim());
            toast.info(
              'بريدك الإلكتروني غير مؤكد بعد',
              'يرجى فتح رسالة التأكيد المرسلة إلى بريدك الإلكتروني أو الضغط على زر إعادة الإرسال أدناه.'
            );
          } else {
            const isBrute = rate.attempts >= 3;
            await reportSecurityThreat({
              eventType: isBrute ? 'brute_force_login' : 'failed_login',
              severity: isBrute ? 'high' : 'low',
              targetPath: '/auth',
              attemptedEmail: email.trim(),
              payloadSample: `Failed login attempt #${rate.attempts + 1}`,
              actionTaken: isBrute ? 'rate_limited' : 'logged',
            });
            toast.error('تعذر تسجيل الدخول', error);
          }
        } else {
          toast.success(
            isStaff ? 'مرحباً بمدير منصة سوق سقطرى' : 'مرحباً بك في سوق سقطرى'
          );
          navigate(isStaff ? '/admin' : redirectTo, { replace: true });
        }
      } else {
        // Strict real email check for new accounts
        const emailErr = validateRealEmail(email);
        if (emailErr) {
          toast.error('بريد إلكتروني غير صالح', emailErr);
          setSubmitting(false);
          return;
        }
        if (fullName.trim().length < 2) {
          toast.error('يرجى إدخال الاسم الكامل');
          setSubmitting(false);
          return;
        }
        if (phone.trim().length < 7) {
          toast.error('يرجى إدخال رقم هاتف صحيح للتواصل');
          setSubmitting(false);
          return;
        }
        if (password.length < 6) {
          toast.error('كلمة المرور يجب أن تكون 6 أحرف على الأقل');
          setSubmitting(false);
          return;
        }

        const { error, needsConfirmation } = await signUp({
          email: email.trim(),
          password,
          fullName: fullName.trim(),
          phone: phone.trim(),
          whatsapp: whatsapp.trim() || phone.trim(),
          emailUpdatesEnabled,
        });

        if (error) {
          toast.error('تعذر إنشاء الحساب', error);
        } else if (needsConfirmation) {
          setPendingVerificationEmail(email.trim());
          setResendCooldown(60);
          toast.success(
            'أرسلنا رسالة تأكيد إلى بريدك الإلكتروني!',
            'افتح بريدك واضغط رابط التفعيل لتسجيل الدخول واستلام تحديثات المنصة.'
          );
        } else {
          toast.success(
            'تم إنشاء حسابك وتسجيل دخولك بنجاح!',
            'ستصلك أحدث تحديثات وإشعارات سوق سقطرى على بريدك الإلكتروني.'
          );
          navigate(redirectTo, { replace: true });
        }
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <PageTransition className="container-market py-10 sm:py-14">
      <div className="mx-auto max-w-md">
        <div className="relative overflow-hidden rounded-[30px] border border-[#DFECE2] bg-white shadow-[0_18px_48px_rgba(12,68,34,0.12)]">
          {/* Signature Scenic Socotra Top Banner inside Auth Card */}
          <div className="relative h-28 w-full overflow-hidden bg-[#0B5D28]">
            <img
              src="/sections/socotra-banner.jpg"
              alt="سوق سقطرى"
              className="h-full w-full object-cover object-[18%_30%] opacity-85"
            />
            <div
              className="absolute inset-0"
              style={{
                background:
                  'linear-gradient(180deg, rgba(11,93,40,0.35) 0%, rgba(11,93,40,0.72) 100%)',
              }}
            />
            <svg
              viewBox="0 0 430 34"
              preserveAspectRatio="none"
              className="pointer-events-none absolute -bottom-[1px] left-0 h-6 w-full"
              aria-hidden="true"
            >
              <path d="M0,34 L0,18 Q215,-12 430,18 L430,34 Z" fill="#FFFFFF" />
            </svg>
          </div>

          <div className="relative -mt-6 px-5 pb-7 sm:px-8 sm:pb-8">
            <div className="mb-6 flex flex-col items-center text-center">
              <div className="rounded-2xl bg-white p-1.5 shadow-md ring-2 ring-[#E5FAD2]">
                <BrandLogo />
              </div>
              <h1 className="mt-3.5 text-xl font-black text-[#0D5229]">
                {pendingVerificationEmail
                  ? 'تأكيد البريد الإلكتروني'
                  : mode === 'login'
                  ? 'تسجيل الدخول إلى حسابك'
                  : mode === 'register'
                  ? 'إنشاء حساب جديد ببريد حقيقي'
                  : 'استعادة الحساب'}
              </h1>
              <div className="mt-1.5 h-[3.5px] w-14 rounded-full bg-gradient-to-l from-[#1E9E46] to-[#6BC644]" />
              <p className="mt-2 text-xs font-medium text-[#5E7068]">
                {pendingVerificationEmail
                  ? 'خطوة أخيرة لتفعيل حسابك واستلام إشعارات وتحديثات منصة سوق سقطرى'
                  : mode === 'login'
                  ? 'انضم بسرعة عبر حساب جوجل أو سجّل دخولك ببريدك الإلكتروني'
                  : mode === 'register'
                  ? 'سجّل بحساب جوجل أو ببريد إلكتروني حقيقي لتصلك رسالة التأكيد وتحديثات المنصة'
                  : 'أدخل بريدك الإلكتروني وسنرسل لك رابطاً لإعادة تعيين كلمة المرور'}
              </p>
            </div>

          {/* Verified Email Success Banner */}
          {justVerified && !pendingVerificationEmail && (
            <div className="mb-5 flex items-start gap-2.5 rounded-2xl border border-emerald-200 bg-emerald-50 p-3.5 text-xs text-emerald-900">
              <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600" />
              <div>
                <p className="font-extrabold">
                  ✓ تم تأكيد بريدك الإلكتروني بنجاح!
                </p>
                <p className="mt-0.5 text-emerald-800">
                  يمكنك تسجيل الدخول الآن، وستصلك إشعارات وتحديثات منصة سوق سقطرى
                  على بريدك الإلكتروني.
                </p>
              </div>
            </div>
          )}

          {/* Dedicated Email Verification Pending Screen */}
          {pendingVerificationEmail ? (
            <div className="space-y-5 text-center">
              <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-3xl bg-[#E9F5F0] text-[#208568]">
                <MailCheck className="h-9 w-9" />
              </div>

              <div className="space-y-2">
                <h2 className="text-base font-black text-[#123D32]">
                  أرسلنا رسالة تأكيد إلى بريدك الإلكتروني
                </h2>
                <p
                  className="inline-block rounded-xl bg-[#F6F7F5] px-3 py-1.5 font-latin text-xs font-extrabold text-[#123D32]"
                  dir="ltr"
                >
                  {pendingVerificationEmail}
                </p>
                <p className="text-xs leading-6 text-[#616E6A]">
                  افتح بريدك الإلكتروني (تحقق من <strong>البريد الوارد</strong> أو{' '}
                  <strong>الرسائل غير المرغوب فيها Spam</strong>) واضغط على رابط
                  التأكيد لتفعيل حسابك وتلقي رسائل تحديثات منصة سوق سقطرى.
                </p>
              </div>

              <div className="space-y-2.5 pt-2">
                <Button
                  type="button"
                  variant="outline"
                  size="md"
                  className="w-full"
                  loading={resending}
                  disabled={resendCooldown > 0}
                  onClick={() =>
                    handleResendConfirmation(pendingVerificationEmail)
                  }
                  icon={<RefreshCw className="h-4 w-4" />}
                >
                  {resendCooldown > 0
                    ? `إعادة إرسال الرسالة بعد (${resendCooldown} ثانية)`
                    : 'إعادة إرسال رسالة التأكيد'}
                </Button>

                <Button
                  type="button"
                  variant="primary"
                  size="md"
                  className="w-full"
                  onClick={() => {
                    setPendingVerificationEmail(null);
                    setMode('login');
                  }}
                >
                  أكدت البريد — الانتقال لتسجيل الدخول
                </Button>
              </div>
            </div>
          ) : (
            <>
              <div className="mb-5 flex justify-center">
                <AnimatedTabs
                  layoutId="auth-mode-tab"
                  activeTab={mode === 'reset' ? 'login' : mode}
                  onChange={(m) => {
                    setMode(m);
                    setUnconfirmedLoginEmail(null);
                  }}
                  tabs={[
                    { id: 'login', label: 'تسجيل الدخول' },
                    { id: 'register', label: 'حساب جديد' },
                  ]}
                />
              </div>

              {/* Continue with Google OAuth Button */}
              {mode !== 'reset' && (
                <div className="mb-5 space-y-4">
                  <button
                    type="button"
                    disabled={googleBusy || submitting}
                    onClick={handleGoogleContinue}
                    className="flex w-full items-center justify-center gap-3 rounded-xl border border-[#DCE4DF] bg-white px-4 py-3 text-sm font-extrabold text-[#123D32] shadow-sm transition-all hover:border-[#208568] hover:bg-[#F6F7F5] active:scale-[0.99] disabled:opacity-60"
                  >
                    <GoogleIcon className="h-5 w-5" />
                    <span>
                      {googleBusy
                        ? 'جاري التحويل إلى حساب جوجل...'
                        : mode === 'register'
                        ? 'الانضمام السريع عبر حساب جوجل (Google)'
                        : 'تسجيل الدخول عبر حساب جوجل (Google)'}
                    </span>
                  </button>

                  <div className="relative flex items-center">
                    <div className="flex-1 border-t border-[#DCE4DF]" />
                    <span className="px-3 text-[11px] font-bold text-[#616E6A]">
                      أو عبر البريد الإلكتروني الحقيقي
                    </span>
                    <div className="flex-1 border-t border-[#DCE4DF]" />
                  </div>
                </div>
              )}

              {/* Inline Unconfirmed Email Alert on Login */}
              {unconfirmedLoginEmail && mode === 'login' && (
                <div className="mb-4 space-y-2 rounded-2xl border border-amber-200 bg-amber-50 p-3.5 text-xs text-amber-900">
                  <p className="font-extrabold">
                    يجب تأكيد بريدك الإلكتروني قبل تسجيل الدخول:
                  </p>
                  <p className="text-[11px]">
                    أرسلنا رابط التفعيل إلى{' '}
                    <span className="font-latin font-bold">
                      {unconfirmedLoginEmail}
                    </span>
                    .
                  </p>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    loading={resending}
                    disabled={resendCooldown > 0}
                    onClick={() =>
                      handleResendConfirmation(unconfirmedLoginEmail)
                    }
                    icon={<RefreshCw className="h-3.5 w-3.5" />}
                  >
                    {resendCooldown > 0
                      ? `انتظر ${resendCooldown} ثانية`
                      : 'إعادة إرسال رسالة التأكيد الآن'}
                  </Button>
                </div>
              )}

              <form onSubmit={handleSubmit} className="space-y-4">
                {mode === 'register' && (
                  <>
                    <div>
                      <label className="mb-1.5 block text-xs font-bold text-[#123D32]">
                        الاسم الكامل *
                      </label>
                      <div className="relative">
                        <User className="pointer-events-none absolute right-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#616E6A]" />
                        <input
                          type="text"
                          required
                          value={fullName}
                          onChange={(e) => setFullName(e.target.value)}
                          placeholder="مثال: سالم السقطري"
                          className="input-field pr-10"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                      <div>
                        <label className="mb-1.5 block text-xs font-bold text-[#123D32]">
                          رقم الهاتف *
                        </label>
                        <div className="relative">
                          <Phone className="pointer-events-none absolute right-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#616E6A]" />
                          <input
                            type="tel"
                            required
                            value={phone}
                            onChange={(e) => setPhone(e.target.value)}
                            placeholder="77XXXXXXX"
                            dir="ltr"
                            className="input-field font-latin pr-10 text-right"
                          />
                        </div>
                      </div>
                      <div>
                        <label className="mb-1.5 block text-xs font-bold text-[#123D32]">
                          رقم واتساب (اختياري)
                        </label>
                        <input
                          type="tel"
                          value={whatsapp}
                          onChange={(e) => setWhatsapp(e.target.value)}
                          placeholder="نفس رقم الهاتف"
                          dir="ltr"
                          className="input-field font-latin text-right"
                        />
                      </div>
                    </div>
                  </>
                )}

                <div>
                  <label className="mb-1.5 block text-xs font-bold text-[#123D32]">
                    البريد الإلكتروني الحقيقي *
                  </label>
                  <div className="relative">
                    <Mail className="pointer-events-none absolute right-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#616E6A]" />
                    <input
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="name@gmail.com"
                      dir="ltr"
                      className="input-field font-latin pr-10 text-right"
                    />
                  </div>
                  {mode === 'register' && (
                    <p className="mt-1 text-[11px] text-[#616E6A]">
                      سنرسل لك رسالة تأكيد فورية على هذا البريد لتفعيل حسابك
                      واستلام تحديثات المنصة.
                    </p>
                  )}
                </div>

                {mode !== 'reset' && (
                  <div>
                    <div className="mb-1.5 flex items-center justify-between">
                      <label className="text-xs font-bold text-[#123D32]">
                        كلمة المرور *
                      </label>
                      {mode === 'login' && (
                        <button
                          type="button"
                          onClick={() => setMode('reset')}
                          className="text-xs font-bold text-[#208568] hover:underline"
                        >
                          نسيت كلمة المرور؟
                        </button>
                      )}
                    </div>
                    <div className="relative">
                      <Lock className="pointer-events-none absolute right-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#616E6A]" />
                      <input
                        type={showPassword ? 'text' : 'password'}
                        required
                        minLength={6}
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder="••••••••"
                        dir="ltr"
                        className="input-field font-latin pr-10 pl-10 text-right"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword((s) => !s)}
                        aria-label={
                          showPassword
                            ? 'إخفاء كلمة المرور'
                            : 'إظهار كلمة المرور'
                        }
                        className="absolute left-3 top-1/2 -translate-y-1/2 text-[#616E6A] hover:text-[#123D32]"
                      >
                        {showPassword ? (
                          <EyeOff className="h-4 w-4" />
                        ) : (
                          <Eye className="h-4 w-4" />
                        )}
                      </button>
                    </div>
                  </div>
                )}

                {mode === 'register' && (
                  <label className="flex cursor-pointer items-start gap-2.5 rounded-xl border border-[#DCE4DF] bg-[#F6F7F5] p-3 text-xs text-[#252B29]">
                    <input
                      type="checkbox"
                      checked={emailUpdatesEnabled}
                      onChange={(e) => setEmailUpdatesEnabled(e.target.checked)}
                      className="mt-0.5 h-4 w-4 shrink-0 rounded border-[#C5D5CD] text-[#123D32] focus:ring-[#208568]"
                    />
                    <span className="flex items-center gap-1.5 leading-relaxed">
                      <Bell className="h-3.5 w-3.5 shrink-0 text-[#208568]" />
                      <span>
                        أرغب في استلام إشعارات وتحديثات{' '}
                        <strong>منصة سوق سقطرى</strong> والطلبات عبر بريدي
                        الإلكتروني.
                      </span>
                    </span>
                  </label>
                )}

                <Button
                  type="submit"
                  variant="primary"
                  size="lg"
                  loading={submitting}
                  className="mt-2 w-full"
                >
                  {mode === 'login'
                    ? 'تسجيل الدخول'
                    : mode === 'register'
                    ? 'إنشاء الحساب وإرسال رسالة التأكيد'
                    : 'إرسال رابط استعادة الحساب'}
                </Button>

                {mode === 'reset' && (
                  <button
                    type="button"
                    onClick={() => setMode('login')}
                    className="block w-full text-center text-xs font-bold text-[#208568] hover:underline"
                  >
                    العودة لتسجيل الدخول
                  </button>
                )}
              </form>
            </>
          )}
          </div>
          {/* Bottom Flowing Emerald Wave Accent */}
          <svg
            viewBox="0 0 430 28"
            preserveAspectRatio="none"
            aria-hidden="true"
            className="pointer-events-none block h-5 w-full"
          >
            <path
              d="M0,6 C80,24 150,28 215,28 C280,28 350,24 430,6 L430,28 L0,28 Z"
              fill="#D7F4DF"
            />
          </svg>
        </div>
      </div>
    </PageTransition>
  );
};
