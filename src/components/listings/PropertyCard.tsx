import React from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  Bath,
  BedDouble,
  Clock,
  FileCheck2,
  Heart,
  ImageOff,
  MapPin,
  Maximize2,
  Scale,
  Sofa,
  Sparkles,
} from 'lucide-react';
import type { Listing } from '../../types/database';
import {
  FURNISHING_LABELS,
  LISTING_TYPE_LABELS,
  OWNERSHIP_DOC_LABELS,
  PROPERTY_TYPE_LABELS,
  RENT_PERIOD_LABELS,
  SECTIONS_META,
} from '../../lib/constants';
import {
  cn,
  formatRelativeTime,
  getPrimaryImageUrl,
} from '../../lib/utils';
import { useFavorites } from '../../contexts/FavoritesContext';
import { useCompare } from '../../contexts/CompareContext';
import { useCurrency } from '../../contexts/CurrencyContext';
import { useLanguage } from '../../contexts/LanguageContext';

interface PropertyCardProps {
  listing: Listing;
  className?: string;
}

export const PropertyCard: React.FC<PropertyCardProps> = ({
  listing,
  className,
}) => {
  const { isFavorite, toggleFavorite } = useFavorites();
  const { isComparing, toggleCompare } = useCompare();
  const { formatWithEquivalent } = useCurrency();
  const { isEn, t } = useLanguage();
  const fav = isFavorite(listing.id);
  const comparing = isComparing(listing.id);
  const imageUrl = getPrimaryImageUrl(listing.images);
  const prop = listing.property_details;
  const sectionMeta = SECTIONS_META[listing.section_type];
  const priceDisplay = formatWithEquivalent(listing.price, listing.currency);

  const handleFav = async (e: React.MouseEvent) => {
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
        {/* Image */}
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
              <span className="text-xs font-medium">لا توجد صورة للعقار</span>
            </div>
          )}

          <div className="pointer-events-none absolute inset-x-0 bottom-0 h-16 bg-gradient-to-t from-[#123D32]/60 to-transparent" />

          {/* Badges */}
          <div className="absolute top-3 right-3 flex flex-wrap items-center gap-1.5">
            <span
              className={cn(
                'rounded-full px-2.5 py-1 text-[11px] font-bold shadow-sm',
                sectionMeta.badgeBg,
                sectionMeta.badgeText
              )}
            >
              {prop ? (isEn ? sectionMeta.titleEn : PROPERTY_TYPE_LABELS[prop.property_type]) : isEn ? sectionMeta.titleEn : sectionMeta.titleAr}
            </span>
            <span className="rounded-full bg-[#123D32]/90 px-2.5 py-1 text-[11px] font-bold text-white">
              {prop?.rent_period
                ? RENT_PERIOD_LABELS[prop.rent_period]
                : LISTING_TYPE_LABELS[listing.listing_type]}
            </span>
            {listing.is_featured && (
              <span className="inline-flex items-center gap-1 rounded-full bg-[#E9A83A] px-2.5 py-1 text-[11px] font-extrabold text-[#123D32]">
                <Sparkles className="h-3 w-3" />
                {t('featuredBadge')}
              </span>
            )}
          </div>

          <motion.button
            type="button"
            onClick={handleFav}
            whileTap={{ scale: 0.82 }}
            aria-label={fav ? 'إزالة من المفضلة' : 'إضافة للمفضلة'}
            className={cn(
              'absolute top-3 left-3 flex h-9 w-9 items-center justify-center rounded-full shadow-sm backdrop-blur-sm transition-colors',
              fav
                ? 'bg-red-500 text-white'
                : 'bg-white/90 text-[#252B29] hover:bg-white hover:text-red-500'
            )}
          >
            <Heart className={cn('h-4 w-4', fav && 'fill-current')} />
          </motion.button>

          {/* Bottom Left Compare Pill */}
          <button
            type="button"
            onClick={(e) => {
              e.preventDefault();
              e.stopPropagation();
              toggleCompare(listing);
            }}
            aria-label="مقارنة العقار"
            title={comparing ? 'إزالة من المقارنة' : 'قارن هذا العقار'}
            className={cn(
              'absolute bottom-3 left-3 flex h-7 items-center gap-1 rounded-full px-2.5 text-[10px] font-extrabold shadow-sm backdrop-blur-sm transition',
              comparing
                ? 'bg-[#E9A83A] text-[#123D32]'
                : 'bg-white/90 text-[#123D32] hover:bg-[#123D32] hover:text-white'
            )}
          >
            <Scale className="h-3 w-3" />
            <span>{comparing ? 'بالمقارنة' : 'قارن'}</span>
          </button>

          {/* Price overlay pill with automatic equivalent */}
          <div className="absolute bottom-3 right-3 rounded-2xl border border-[#DCF2DF] bg-white/95 px-3 py-1.5 shadow-md backdrop-blur-sm">
            <div>
              <span className="font-latin text-base font-black text-[#0D5B2B]">
                {priceDisplay.primary}
              </span>
              {prop?.rent_period && (
                <span className="mr-1 text-xs font-bold text-[#1E8E3E]">
                  / {RENT_PERIOD_LABELS[prop.rent_period].replace('إيجار ', '')}
                </span>
              )}
            </div>
            {priceDisplay.secondary && (
              <p className="font-latin text-[10px] font-bold text-[#1E8E3E]">
                {priceDisplay.secondary}
              </p>
            )}
          </div>
        </div>

        {/* Details */}
        <div className="flex flex-1 flex-col p-4">
          <h3 className="line-clamp-2 text-[15px] font-extrabold leading-snug text-[#123D32] transition-colors group-hover:text-[#208568]">
            {listing.title}
          </h3>

          {/* Key Specs Strip */}
          {prop && (
            <div className="mt-3 flex flex-wrap items-center gap-2 text-xs text-[#252B29]">
              {prop.area_sqm && (
                <span className="inline-flex items-center gap-1 rounded-lg bg-[#F6F7F5] px-2.5 py-1 font-semibold">
                  <Maximize2 className="h-3.5 w-3.5 text-[#208568]" />
                  <span className="font-latin">{prop.area_sqm}</span> م²
                </span>
              )}
              {typeof prop.rooms === 'number' && prop.rooms > 0 && (
                <span className="inline-flex items-center gap-1 rounded-lg bg-[#F6F7F5] px-2.5 py-1 font-semibold">
                  <BedDouble className="h-3.5 w-3.5 text-[#208568]" />
                  {prop.rooms} غرف
                </span>
              )}
              {typeof prop.bathrooms === 'number' && prop.bathrooms > 0 && (
                <span className="inline-flex items-center gap-1 rounded-lg bg-[#F6F7F5] px-2.5 py-1 font-semibold">
                  <Bath className="h-3.5 w-3.5 text-[#208568]" />
                  {prop.bathrooms} حمام
                </span>
              )}
              {prop.furnishing_status && (
                <span className="inline-flex items-center gap-1 rounded-lg bg-[#E9F5F0] px-2.5 py-1 font-semibold text-[#123D32]">
                  <Sofa className="h-3.5 w-3.5 text-[#208568]" />
                  {FURNISHING_LABELS[prop.furnishing_status]}
                </span>
              )}
              {prop.ownership_doc_status && listing.section_type === 'lands' && (
                <span className="inline-flex items-center gap-1 rounded-lg bg-[#FDF5E6] px-2.5 py-1 font-semibold text-[#9A6708]">
                  <FileCheck2 className="h-3.5 w-3.5" />
                  <span className="max-w-[140px] truncate">
                    {OWNERSHIP_DOC_LABELS[prop.ownership_doc_status]}
                  </span>
                </span>
              )}
            </div>
          )}

          {/* Location & Date */}
          <div className="mt-auto flex items-center justify-between gap-2 border-t border-[#EDF2EE] pt-3 text-xs text-[#616E6A]">
            <span className="inline-flex min-w-0 items-center gap-1 truncate font-semibold text-[#252B29]">
              <MapPin className="h-3.5 w-3.5 shrink-0 text-[#208568]" />
              <span className="truncate">
                {listing.region?.name_ar ?? 'سقطرى'}
                {listing.address_text ? ` - ${listing.address_text}` : ''}
              </span>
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
