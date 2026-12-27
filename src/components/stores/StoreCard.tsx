import React from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  BadgeCheck,
  Box,
  Building2,
  Crown,
  MapPin,
  Star,
  Store as StoreIcon,
  Users,
} from 'lucide-react';
import type { Store } from '../../types/database';
import { BUSINESS_TYPE_LABELS, STORE_KIND_LABELS } from '../../lib/constants';
import { resolveStoreShowroom3D } from '../../lib/showroom3d';
import { cn } from '../../lib/utils';

interface StoreCardProps {
  store: Store;
  className?: string;
}

export const StoreCard: React.FC<StoreCardProps> = ({ store, className }) => {
  const isOffice = store.store_kind === 'real_estate_office';
  const showroom = resolveStoreShowroom3D(store);

  return (
    <motion.article
      whileHover={{ y: -4 }}
      transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
      className={cn(
        'group overflow-hidden rounded-[24px] border bg-white shadow-[0_6px_20px_rgba(15,23,42,0.055)] transition-all duration-300 hover:shadow-[0_14px_32px_rgba(16,115,53,0.14)]',
        store.is_featured
          ? 'border-[#E9A83A] ring-2 ring-[#E9A83A]/25 hover:border-[#E9A83A]'
          : 'border-[#E2EFE6] hover:border-[#6BC644]',
        className
      )}
    >
      <Link to={`/store/${store.slug}`} className="flex h-full flex-col">
        {/* Cover Banner */}
        <div className="relative h-32 w-full overflow-hidden bg-gradient-to-l from-[#0B5D28] via-[#157F37] to-[#2EA93F]">
          {store.cover_url && (
            <img
              src={store.cover_url}
              alt={store.name}
              loading="lazy"
              className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.04]"
            />
          )}
          <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/50 via-transparent to-transparent" />

          {/* Store Kind Pill */}
          <div className="absolute top-3 right-3 flex items-center gap-1.5">
            <span
              className={cn(
                'inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-bold shadow-sm',
                isOffice
                  ? 'bg-[#FDF5E6] text-[#9A6708]'
                  : 'bg-[#E9F5F0] text-[#123D32]'
              )}
            >
              {isOffice ? (
                <Building2 className="h-3 w-3" />
              ) : (
                <StoreIcon className="h-3 w-3" />
              )}
              {STORE_KIND_LABELS[store.store_kind]}
            </span>
          </div>

          <div className="absolute top-3 left-3 flex flex-col items-end gap-1.5">
            {store.is_featured && (
              <span className="inline-flex items-center gap-1 rounded-full bg-gradient-to-l from-[#E9A83A] to-[#F3C167] px-2.5 py-1 text-[11px] font-black text-[#123D32] shadow-md">
                <Crown className="h-3.5 w-3.5" />
                متجر مميز
              </span>
            )}
            {store.is_verified && (
              <span className="inline-flex items-center gap-1 rounded-full bg-[#123D32]/90 px-2.5 py-1 text-[11px] font-bold text-[#E9A83A] shadow-sm">
                <BadgeCheck className="h-3.5 w-3.5" />
                موثق
              </span>
            )}
          </div>

          {/* 3D Showroom & Decor Pill */}
          <div className="absolute bottom-2.5 left-3 flex items-center gap-1 rounded-full border border-white/35 bg-[#072B15]/80 px-2.5 py-0.5 text-[10px] font-black text-white shadow-sm backdrop-blur-sm">
            <Box className="h-3 w-3 text-[#FFE066]" />
            <span>
              معرض 3D • {showroom.decor.emoji} {showroom.sizeSpec.labelAr}
            </span>
          </div>
        </div>

        {/* Floating Logo & Body */}
        <div className="relative flex flex-1 flex-col px-4 pt-10 pb-4">
          <div className="absolute -top-8 right-4 flex h-16 w-16 items-center justify-center overflow-hidden rounded-2xl border-4 border-white bg-[#123D32] text-xl font-black text-white shadow-md">
            {store.logo_url ? (
              <img
                src={store.logo_url}
                alt={store.name}
                loading="lazy"
                className="h-full w-full object-cover"
              />
            ) : (
              store.name[0]
            )}
          </div>

          <div className="flex items-start justify-between gap-2">
            <h3 className="line-clamp-1 text-base font-extrabold text-[#123D32] group-hover:text-[#208568]">
              {store.name}
            </h3>
            {typeof store.average_rating === 'number' && store.average_rating > 0 && (
              <span className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-[#FDF5E6] px-2 py-0.5 font-latin text-xs font-extrabold text-[#9A6708]">
                <Star className="h-3 w-3 fill-[#E9A83A] text-[#E9A83A]" />
                {store.average_rating}
              </span>
            )}
          </div>

          <p className="mt-1 text-xs font-semibold text-[#208568]">
            {BUSINESS_TYPE_LABELS[store.business_type]}
          </p>

          {store.description && (
            <p className="mt-2 line-clamp-2 text-xs leading-relaxed text-[#616E6A]">
              {store.description}
            </p>
          )}

          <div className="mt-auto flex items-center justify-between gap-2 border-t border-[#EDF2EE] pt-3 text-xs text-[#616E6A]">
            <span className="inline-flex items-center gap-1 truncate font-medium">
              <MapPin className="h-3.5 w-3.5 shrink-0 text-[#208568]" />
              <span className="truncate">{store.region?.name_ar ?? 'سقطرى'}</span>
            </span>
            <span className="inline-flex shrink-0 items-center gap-1 font-semibold">
              <Users className="h-3.5 w-3.5 text-[#8DA098]" />
              <span className="font-latin">{store.followers_count ?? 0}</span> متابع
            </span>
          </div>
        </div>
      </Link>
    </motion.article>
  );
};
