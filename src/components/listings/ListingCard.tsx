import React from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  Clock,
  Eye,
  Heart,
  ImageOff,
  MapPin,
  Scale,
  ShoppingCart,
  Sparkles,
} from 'lucide-react';
import type { Listing } from '../../types/database';
import {
  CONDITION_LABELS,
  LISTING_TYPE_LABELS,
  RENT_PERIOD_LABELS,
  SECTIONS_META,
} from '../../lib/constants';
import {
  cn,
  formatRelativeTime,
  getPrimaryImageUrl,
} from '../../lib/utils';
import { useFavorites } from '../../contexts/FavoritesContext';
import { useCart } from '../../contexts/CartContext';
import { useCompare } from '../../contexts/CompareContext';
import { useCurrency } from '../../contexts/CurrencyContext';
import { useLanguage } from '../../contexts/LanguageContext';

interface ListingCardProps {
  listing: Listing;
  className?: string;
}

export const ListingCard: React.FC<ListingCardProps> = ({
  listing,
  className,
}) => {
  const { isFavorite, toggleFavorite } = useFavorites();
  const { addToCart } = useCart();
  const { isComparing, toggleCompare } = useCompare();
  const { formatWithEquivalent } = useCurrency();
  const { isEn, t } = useLanguage();
  const fav = isFavorite(listing.id);
  const comparing = isComparing(listing.id);
  const imageUrl = getPrimaryImageUrl(listing.images);
  const sectionMeta = SECTIONS_META[listing.section_type];
  const priceDisplay = formatWithEquivalent(listing.price, listing.currency);

  const handleFavoriteClick = async (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    await toggleFavorite(listing.id);
  };

  return (
    <motion.article
      whileHover={{ y: -4 }}
      transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
      className={cn(
        'group relative flex flex-col overflow-hidden rounded-[24px] border border-[#E2EFE6] bg-white shadow-[0_6px_20px_rgba(15,23,42,0.055)] transition-all duration-300 hover:border-[#6BC644] hover:shadow-[0_14px_32px_rgba(16,115,53,0.14)]',
        className
      )}
    >
      <Link to={`/listings/${listing.id}`} className="flex flex-1 flex-col">
        {/* 4:3 Image Frame */}
        <div className="relative aspect-[4/3] w-full overflow-hidden bg-[#EEF3EF]">
          {imageUrl ? (
            <img
              src={imageUrl}
              alt={listing.title}
              loading="lazy"
              decoding="async"
              className="h-full w-full object-cover transition-transform duration-300 ease-out group-hover:scale-[1.04]"
            />
          ) : (
            <div className="flex h-full w-full flex-col items-center justify-center gap-2 text-[#8DA098]">
              <ImageOff className="h-9 w-9 stroke-[1.5]" />
              <span className="text-xs font-medium">لا توجد صورة</span>
            </div>
          )}

          {/* Subtle bottom gradient for badge legibility */}
          <div className="pointer-events-none absolute inset-x-0 bottom-0 h-14 bg-gradient-to-t from-black/35 to-transparent" />

          {/* Top Right: Listing Type & Featured Badges */}
          <div className="absolute top-3 right-3 flex flex-wrap items-center gap-1.5">
            <span
              className={cn(
                'rounded-full px-2.5 py-1 text-[11px] font-bold shadow-sm backdrop-blur-sm',
                sectionMeta.badgeBg,
                sectionMeta.badgeText
              )}
            >
              {isEn ? sectionMeta.titleEn : `${sectionMeta.titleAr} • ${LISTING_TYPE_LABELS[listing.listing_type]}`}
            </span>

            {listing.is_featured && (
              <span className="inline-flex items-center gap-1 rounded-full bg-[#E9A83A] px-2.5 py-1 text-[11px] font-extrabold text-[#123D32] shadow-sm">
                <Sparkles className="h-3 w-3" />
                {t('featuredBadge')}
              </span>
            )}
          </div>

          {/* Top Left: Favorite Heart Button */}
          <motion.button
            type="button"
            onClick={handleFavoriteClick}
            whileTap={{ scale: 0.82 }}
            aria-label={fav ? 'إزالة من المفضلة' : 'إضافة إلى المفضلة'}
            className={cn(
              'absolute top-3 left-3 flex h-9 w-9 items-center justify-center rounded-full shadow-sm backdrop-blur-sm transition-colors duration-200',
              fav
                ? 'bg-red-500 text-white'
                : 'bg-white/90 text-[#252B29] hover:bg-white hover:text-red-500'
            )}
          >
            <Heart
              className={cn('h-4 w-4 transition-transform', fav && 'fill-current scale-110')}
            />
          </motion.button>

          {/* Bottom Left: Views pill, Compare & Quick Cart */}
          <div className="absolute bottom-2.5 left-3 flex items-center gap-1.5">
            <button
              type="button"
              onClick={(e) => {
                e.preventDefault();
                e.stopPropagation();
                toggleCompare(listing);
              }}
              aria-label="مقارنة الإعلان"
              title={comparing ? 'إزالة من المقارنة' : 'أضف للمقارنة'}
              className={cn(
                'flex h-7 items-center gap-1 rounded-full px-2 text-[10px] font-extrabold shadow-sm backdrop-blur-sm transition',
                comparing
                  ? 'bg-[#123D32] text-[#E9A83A]'
                  : 'bg-white/90 text-[#123D32] hover:bg-[#123D32] hover:text-white'
              )}
            >
              <Scale className="h-3 w-3" />
              <span>{comparing ? 'بالمقارنة' : 'قارن'}</span>
            </button>
            {listing.status !== 'sold' && listing.section_type === 'used' && (
              <button
                type="button"
                onClick={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  addToCart({
                    itemType: 'listing',
                    listingId: listing.id,
                    storeId: listing.store_id ?? null,
                    storeName:
                      listing.store?.name ||
                      listing.seller?.full_name ||
                      'سوق سقطرى',
                    sellerId: listing.user_id,
                    title: listing.title,
                    unitPrice: listing.price,
                    currency: listing.currency,
                    quantity: 1,
                    maxQuantity: 1,
                    imageUrl,
                  });
                }}
                aria-label="إضافة للسلة"
                title="إضافة إلى السلة"
                className="flex h-7 w-7 items-center justify-center rounded-full bg-[#E9A83A] text-[#123D32] shadow-sm transition-transform hover:scale-105"
              >
                <ShoppingCart className="h-3.5 w-3.5" />
              </button>
            )}
            <div className="inline-flex items-center gap-1 rounded-full bg-black/50 px-2 py-0.5 text-[11px] font-medium text-white backdrop-blur-sm">
              <Eye className="h-3 w-3" />
              <span className="font-latin">{listing.views_count}</span>
            </div>
          </div>
        </div>

        {/* Body */}
        <div className="flex flex-1 flex-col p-4">
          {/* Price Row with Automatic Equivalent Currency */}
          <div className="mb-1.5 flex items-start justify-between gap-2">
            <div>
              <p className="font-latin text-lg font-black leading-tight text-[#0D5B2B]">
                {priceDisplay.primary}
                {listing.property_details?.rent_period && (
                  <span className="mr-1 font-sans text-xs font-bold text-[#1E8E3E]">
                    / {RENT_PERIOD_LABELS[listing.property_details.rent_period].replace('إيجار ', '')}
                  </span>
                )}
              </p>
              {priceDisplay.secondary && (
                <p className="mt-0.5 font-latin text-[11px] font-bold text-[#1E8E3E]">
                  {priceDisplay.secondary}
                </p>
              )}
            </div>
            {listing.condition && (
              <span className="shrink-0 rounded-full border border-[#DCECE0] bg-[#EEF9EF] px-2.5 py-0.5 text-[11px] font-bold text-[#0E6431]">
                {CONDITION_LABELS[listing.condition]}
              </span>
            )}
          </div>

          {/* Title */}
          <h3 className="line-clamp-2 text-[15px] font-extrabold leading-snug text-[#162720] transition-colors group-hover:text-[#127A37]">
            {listing.title}
          </h3>

          {/* Meta Footer */}
          <div className="mt-auto flex items-center justify-between gap-2 border-t border-[#EDF2EE] pt-3 text-xs text-[#616E6A]">
            <span className="inline-flex min-w-0 items-center gap-1 truncate font-medium">
              <MapPin className="h-3.5 w-3.5 shrink-0 text-[#208568]" />
              <span className="truncate">{listing.region?.name_ar ?? 'سقطرى'}</span>
            </span>
            <span className="inline-flex shrink-0 items-center gap-1">
              <Clock className="h-3.5 w-3.5 text-[#8DA098]" />
              {formatRelativeTime(listing.created_at)}
            </span>
          </div>
        </div>
      </Link>
    </motion.article>
  );
};
