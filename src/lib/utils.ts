import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';
import type { CurrencyType, Listing, ListingImage } from '../types/database';

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function formatPrice(price: number, currency: CurrencyType): string {
  const formatted = new Intl.NumberFormat('en-US', {
    maximumFractionDigits: currency === 'YER' ? 0 : 2,
  }).format(price);
  switch (currency) {
    case 'USD':
      return `$${formatted}`;
    case 'SAR':
      return `${formatted} ر.س`;
    case 'AED':
      return `${formatted} د.إ`;
    case 'YER':
    default:
      return `${formatted} ر.ي`;
  }
}

export function formatRelativeTime(dateString: string): string {
  const date = new Date(dateString);
  const now = new Date();
  const diffSeconds = Math.floor((now.getTime() - date.getTime()) / 1000);

  if (diffSeconds < 60) return 'الآن';
  const diffMinutes = Math.floor(diffSeconds / 60);
  if (diffMinutes < 60) return `منذ ${diffMinutes} دقيقة`;
  const diffHours = Math.floor(diffMinutes / 60);
  if (diffHours < 24) return `منذ ${diffHours} ساعة`;
  const diffDays = Math.floor(diffHours / 24);
  if (diffDays < 7) return `منذ ${diffDays} يوم`;
  const diffWeeks = Math.floor(diffDays / 7);
  if (diffWeeks < 5) return `منذ ${diffWeeks} أسبوع`;

  return new Intl.DateTimeFormat('ar-YE', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  }).format(date);
}

export function formatFullDate(dateString: string): string {
  return new Intl.DateTimeFormat('ar-YE', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(new Date(dateString));
}

export function getPrimaryImageUrl(images?: ListingImage[] | null): string | null {
  if (!images || images.length === 0) return null;
  const primary = images.find((img) => img.is_primary);
  if (primary) return primary.image_url;
  const sorted = [...images].sort((a, b) => a.sort_order - b.sort_order);
  return sorted[0]?.image_url ?? null;
}

export function normalizePhoneForWhatsApp(phone: string): string {
  const digits = phone.replace(/[^\d]/g, '');
  if (!digits) return '';
  if (digits.startsWith('00')) return digits.slice(2);
  if (digits.startsWith('967')) return digits;
  if (digits.startsWith('0')) return `967${digits.slice(1)}`;
  return `967${digits}`;
}

export function buildWhatsAppLink(phone: string, listingTitle: string, listingUrl: string): string {
  const normalized = normalizePhoneForWhatsApp(phone);
  const text = encodeURIComponent(
    `السلام عليكم، أستفسر عن إعلانك في سوق سقطرى (Socotra Market):\n${listingTitle}\n${listingUrl}`
  );
  return `https://wa.me/${normalized}?text=${text}`;
}

export function getOrCreateSessionHash(): string {
  const key = 'socotra_market_session_hash';
  try {
    let hash = sessionStorage.getItem(key);
    if (!hash) {
      hash = `${Date.now()}-${Math.random().toString(36).slice(2, 11)}`;
      sessionStorage.setItem(key, hash);
    }
    return hash;
  } catch {
    return `${Date.now()}`;
  }
}

export function isPropertySection(section?: Listing['section_type'] | ''): boolean {
  return (
    section === 'lands' ||
    section === 'real_estate_sale' ||
    section === 'real_estate_rent'
  );
}

export function slugifyStoreName(input: string): string {
  const cleaned = input
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '');
  if (cleaned.length >= 3) return cleaned.slice(0, 60);
  return `socotra-store-${Math.random().toString(36).slice(2, 7)}`;
}
