import React, { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import {
  Check,
  Copy,
  Download,
  MessageCircle,
  QrCode,
  Send,
  Share2,
  Smartphone,
} from 'lucide-react';
import { Modal } from './Modal';
import { Button } from './Button';
import { useToast } from '../../contexts/ToastContext';
import { usePlatformSettings } from '../../contexts/PlatformSettingsContext';

export interface SharePayload {
  title: string;
  description?: string;
  path: string;
  kind?: 'store' | 'listing' | 'product';
}

interface ShareModalProps {
  payload: SharePayload | null;
  onClose: () => void;
}

const PUBLIC_PRODUCTION_ORIGIN = 'https://socotra-markting.com';

export function buildPublicShareUrl(path: string): string {
  const cleanPath = path.startsWith('/') ? path : `/${path}`;
  if (typeof window === 'undefined') {
    return `${PUBLIC_PRODUCTION_ORIGIN}${cleanPath}`;
  }
  const host = window.location.hostname;
  const origin =
    host === 'localhost' || host === '127.0.0.1'
      ? PUBLIC_PRODUCTION_ORIGIN
      : window.location.origin;
  return `${origin}${cleanPath}`;
}

export const ShareModal: React.FC<ShareModalProps> = ({ payload, onClose }) => {
  const toast = useToast();
  const { identity } = usePlatformSettings();
  const [copied, setCopied] = useState(false);
  const [qrDataUrl, setQrDataUrl] = useState<string>('');
  const [downloadingPoster, setDownloadingPoster] = useState(false);

  const shareUrl = payload ? buildPublicShareUrl(payload.path) : '';

  useEffect(() => {
    if (!shareUrl) {
      setQrDataUrl('');
      return;
    }
    QRCode.toDataURL(shareUrl, {
      width: 320,
      margin: 2,
      color: { dark: '#123D32', light: '#FFFFFF' },
    })
      .then(setQrDataUrl)
      .catch(() => setQrDataUrl(''));
  }, [shareUrl]);

  if (!payload) return null;

  const handleDownloadQrPoster = async () => {
    if (!qrDataUrl) return;
    setDownloadingPoster(true);
    try {
      const canvas = document.createElement('canvas');
      canvas.width = 720;
      canvas.height = 960;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      // Background
      ctx.fillStyle = '#F6F7F5';
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      // Emerald Header Banner
      ctx.fillStyle = '#123D32';
      ctx.fillRect(0, 0, canvas.width, 210);

      // Gold Accent Line
      ctx.fillStyle = '#E9A83A';
      ctx.fillRect(0, 210, canvas.width, 10);

      // Brand Title
      ctx.fillStyle = '#FFFFFF';
      ctx.textAlign = 'center';
      ctx.font = '900 44px Tajawal, sans-serif';
      ctx.fillText(identity.name_ar || 'سوق سقطرى', canvas.width / 2, 105);
      ctx.fillStyle = '#E9A83A';
      ctx.font = '700 22px Inter, sans-serif';
      ctx.fillText(identity.name_en || 'SOCOTRA MARKET', canvas.width / 2, 152);

      // Store / Listing Title
      ctx.fillStyle = '#123D32';
      ctx.font = '800 32px Tajawal, sans-serif';
      const displayTitle =
        payload.title.length > 34
          ? `${payload.title.slice(0, 34)}...`
          : payload.title;
      ctx.fillText(displayTitle, canvas.width / 2, 290);

      // White QR Card Frame
      ctx.fillStyle = '#FFFFFF';
      ctx.strokeStyle = '#DCE4DF';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.roundRect(150, 330, 420, 420, 32);
      ctx.fill();
      ctx.stroke();

      // Draw Scannable QR Code
      const qrImg = new Image();
      await new Promise<void>((resolve, reject) => {
        qrImg.onload = () => resolve();
        qrImg.onerror = () => reject(new Error('QR load failed'));
        qrImg.src = qrDataUrl;
      });
      ctx.drawImage(qrImg, 185, 365, 350, 350);

      // Footer Call-to-Action
      ctx.fillStyle = '#123D32';
      ctx.font = '800 26px Tajawal, sans-serif';
      ctx.fillText(
        payload.kind === 'store'
          ? 'امسح الباركود بكاميرا جوالك لتصفح المتجر والطلب مباشرة'
          : 'امسح الباركود بكاميرا جوالك لعرض تفاصيل الإعلان',
        canvas.width / 2,
        820
      );
      ctx.fillStyle = '#208568';
      ctx.font = '700 22px Inter, sans-serif';
      ctx.fillText('socotra-markting.com', canvas.width / 2, 875);

      const link = document.createElement('a');
      link.download = `socotra-qr-${payload.kind || 'card'}.png`;
      link.href = canvas.toDataURL('image/png');
      link.click();
      toast.success(
        'تم تحميل بطاقة الـ QR الجاهزة للطباعة!',
        'يمكنك طباعتها ولصقها في المحل أو مشاركتها كصورة في واتساب.'
      );
    } catch {
      toast.error('تعذر إنشاء بطاقة الـ QR حالياً');
    } finally {
      setDownloadingPoster(false);
    }
  };
  const headingLabel =
    payload.kind === 'store'
      ? 'مشاركة رابط المتجر عبر التواصل الاجتماعي'
      : payload.kind === 'product'
      ? 'مشاركة رابط المنتج عبر التواصل الاجتماعي'
      : 'مشاركة رابط الإعلان عبر التواصل الاجتماعي';

  const shareText = payload.description
    ? `${payload.title}\n${payload.description}\nعبر منصة سوق سقطرى (Socotra Market):\n${shareUrl}`
    : `${payload.title} – عبر منصة سوق سقطرى (Socotra Market):\n${shareUrl}`;

  const encodedUrl = encodeURIComponent(shareUrl);
  const encodedText = encodeURIComponent(shareText);
  const encodedShortText = encodeURIComponent(
    `${payload.title} – سوق سقطرى (Socotra Market)`
  );

  const channels = [
    {
      name: 'واتساب',
      subtitle: 'إرسال فوري أو نشر كحالة',
      href: `https://wa.me/?text=${encodedText}`,
      bgClass: 'bg-[#25D366] hover:bg-[#1ebe5d] text-white',
      icon: <MessageCircle className="h-5 w-5" />,
    },
    {
      name: 'فيسبوك',
      subtitle: 'مشاركة على صفحتك أو المجموعات',
      href: `https://www.facebook.com/sharer/sharer.php?u=${encodedUrl}&quote=${encodedShortText}`,
      bgClass: 'bg-[#1877F2] hover:bg-[#1466d1] text-white',
      icon: (
        <svg viewBox="0 0 24 24" className="h-5 w-5 fill-current" aria-hidden="true">
          <path d="M22 12.07C22 6.51 17.52 2 12 2S2 6.51 2 12.07c0 5.02 3.66 9.18 8.44 9.93v-7.03H7.9v-2.9h2.54V9.85c0-2.52 1.49-3.91 3.78-3.91 1.09 0 2.24.2 2.24.2v2.47h-1.26c-1.24 0-1.63.78-1.63 1.57v1.89h2.78l-.44 2.9h-2.34V22c4.78-.75 8.43-4.91 8.43-9.93Z" />
        </svg>
      ),
    },
    {
      name: 'تيليجرام',
      subtitle: 'مشاركة في القنوات والمجموعات',
      href: `https://t.me/share/url?url=${encodedUrl}&text=${encodedShortText}`,
      bgClass: 'bg-[#229ED9] hover:bg-[#1b8bc0] text-white',
      icon: <Send className="h-5 w-5" />,
    },
    {
      name: 'إكس (تويتر)',
      subtitle: 'نشر تغريدة مع الرابط',
      href: `https://twitter.com/intent/tweet?url=${encodedUrl}&text=${encodedShortText}`,
      bgClass: 'bg-[#111827] hover:bg-[#1f2937] text-white',
      icon: (
        <svg viewBox="0 0 24 24" className="h-4 w-4 fill-current" aria-hidden="true">
          <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
        </svg>
      ),
    },
  ];

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      toast.success('تم نسخ الرابط بنجاح!', 'يمكنك لصقه الآن في أي تطبيق تواصل.');
      window.setTimeout(() => setCopied(false), 2500);
    } catch {
      toast.info('انسخ الرابط يدوياً من الخانة أدناه');
    }
  };

  const handleNativeShare = async () => {
    if (!navigator.share) return;
    try {
      await navigator.share({
        title: payload.title,
        text: payload.description || `${payload.title} – سوق سقطرى`,
        url: shareUrl,
      });
    } catch {
      // User cancelled native share sheet
    }
  };

  return (
    <Modal
      isOpen={Boolean(payload)}
      onClose={onClose}
      title={headingLabel}
      subtitle={payload.title}
      size="md"
    >
      <div className="space-y-5">
        {/* Direct Copy Link Box */}
        <div className="space-y-1.5">
          <label className="text-xs font-extrabold text-[#123D32]">
            الرابط المباشر الجاهز للمشاركة
          </label>
          <div className="flex items-center gap-2 rounded-2xl border border-[#DCE4DF] bg-[#F6F7F5] p-2">
            <input
              type="text"
              readOnly
              value={shareUrl}
              dir="ltr"
              onFocus={(e) => e.currentTarget.select()}
              className="min-w-0 flex-1 bg-transparent px-2 font-latin text-xs font-bold text-[#123D32] focus:outline-none"
            />
            <Button
              type="button"
              variant={copied ? 'secondary' : 'primary'}
              size="sm"
              onClick={handleCopy}
              icon={
                copied ? (
                  <Check className="h-4 w-4" />
                ) : (
                  <Copy className="h-4 w-4" />
                )
              }
            >
              {copied ? 'تم النسخ' : 'نسخ الرابط'}
            </Button>
          </div>
        </div>

        {/* Social Media Channels Grid */}
        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
          {channels.map((ch) => (
            <a
              key={ch.name}
              href={ch.href}
              target="_blank"
              rel="noopener noreferrer"
              className={`flex items-center gap-3 rounded-2xl px-4 py-3 shadow-sm transition-transform active:scale-[0.98] ${ch.bgClass}`}
            >
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-white/15">
                {ch.icon}
              </div>
              <div className="min-w-0">
                <p className="text-sm font-extrabold">{ch.name}</p>
                <p className="truncate text-[11px] opacity-90">{ch.subtitle}</p>
              </div>
            </a>
          ))}
        </div>

        {/* Branded Printable QR Code Card */}
        {qrDataUrl && (
          <div className="flex flex-col items-center gap-3 rounded-2xl border border-[#DCE4DF] bg-[#F8FAF8] p-4 sm:flex-row sm:items-center">
            <img
              src={qrDataUrl}
              alt="باركود QR للمشاركة والطباعة"
              className="h-28 w-28 shrink-0 rounded-xl border border-[#DCE4DF] bg-white p-1.5 shadow-sm"
            />
            <div className="flex-1 space-y-2 text-center sm:text-right">
              <p className="inline-flex items-center gap-1.5 text-xs font-black text-[#123D32]">
                <QrCode className="h-4 w-4 text-[#E9A83A]" />
                بطاقة باركود (QR Code) رسمية للطباعة
              </p>
              <p className="text-[11px] leading-relaxed text-[#616E6A]">
                {payload.kind === 'store'
                  ? 'حمّل البطاقة واطبعها على باب محلك في سقطرى — يمسحها الزبون بجواله ويدخل متجرك مباشرة!'
                  : 'باركود مباشر لصفحة الإعلان يمكنك مشاركته كصورة أو طباعته.'}
              </p>
              <Button
                type="button"
                variant="accent"
                size="sm"
                loading={downloadingPoster}
                onClick={handleDownloadQrPoster}
                icon={<Download className="h-3.5 w-3.5" />}
              >
                تحميل بطاقة QR للطباعة (PNG)
              </Button>
            </div>
          </div>
        )}

        {/* Mobile Native Share Sheet (Instagram / Snapchat / TikTok / SMS) */}
        {typeof navigator !== 'undefined' && 'share' in navigator && (
          <Button
            type="button"
            variant="outline"
            size="md"
            className="w-full"
            onClick={handleNativeShare}
            icon={<Smartphone className="h-4 w-4 text-[#208568]" />}
          >
            مشاركة عبر تطبيقات الهاتف الأخرى (إنستغرام، سناب شات، رسائل...)
          </Button>
        )}

        <div className="flex items-center justify-center gap-1.5 text-[11px] text-[#616E6A]">
          <Share2 className="h-3.5 w-3.5 text-[#208568]" />
          <span>يفتح الرابط مباشرة على موقعك الرسمي مع شعار وبيانات العرض</span>
        </div>
      </div>
    </Modal>
  );
};
