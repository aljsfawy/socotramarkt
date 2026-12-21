import React from 'react';
import { cn } from '../../lib/utils';
import { usePlatformSettings } from '../../contexts/PlatformSettingsContext';

interface BrandLogoProps {
  className?: string;
  inverted?: boolean;
  compact?: boolean;
}

export const BrandLogo: React.FC<BrandLogoProps> = ({
  className,
  inverted = false,
  compact = false,
}) => {
  const { identity } = usePlatformSettings();

  const logoSrc = identity.logo_url || '/socotra-logo.jpg';

  return (
    <div className={cn('inline-flex items-center gap-2 sm:gap-2.5 select-none', className)}>
      {/* Official Socotra Market Logo */}
      <div
        className={cn(
          'relative flex h-9 w-12 shrink-0 items-center justify-center overflow-hidden rounded-xl shadow-sm transition-transform duration-200 sm:h-11 sm:w-14',
          inverted
            ? 'bg-[#06120E] ring-1 ring-[#E9A83A]/45'
            : 'bg-[#06120E] ring-1 ring-[#123D32]/20'
        )}
      >
        <img
          src={logoSrc}
          alt={identity.name_ar}
          className="h-full w-full object-contain p-0.5"
        />
      </div>

      {!compact && (
        <div className="flex flex-col leading-tight">
          <span
            className={cn(
              'text-base font-extrabold tracking-tight sm:text-lg',
              inverted ? 'text-white' : 'text-[#123D32]'
            )}
          >
            {identity.name_ar}
          </span>
          <span
            className={cn(
              'font-latin text-[10px] font-semibold tracking-wider uppercase sm:text-[11px]',
              inverted ? 'text-[#E9A83A]' : 'text-[#208568]'
            )}
          >
            {identity.name_en}
          </span>
        </div>
      )}
    </div>
  );
};
