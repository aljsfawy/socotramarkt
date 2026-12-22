import React from 'react';
import { NavLink, useLocation } from 'react-router-dom';
import {
  Home,
  LayoutGrid,
  PlusCircle,
  Store,
  User as UserIcon,
} from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { useLanguage } from '../../contexts/LanguageContext';
import { useSectionsDrawer } from './SectionsDrawer';
import { cn } from '../../lib/utils';

export const MobileBottomNav: React.FC = () => {
  const { user } = useAuth();
  const { t } = useLanguage();
  const { openDrawer: openSections, isOpen: isSectionsOpen } = useSectionsDrawer();
  const location = useLocation();

  // Keep full-screen messaging focused without crowding
  if (location.pathname.startsWith('/messages')) return null;

  return (
    <nav
      aria-label="التنقل السريع للهاتف"
      className="safe-bottom fixed inset-x-0 bottom-0 z-40 border-t border-[#E2EFE6] bg-white/98 px-2 pt-1.5 shadow-[0_-10px_28px_rgba(12,68,34,0.10)] backdrop-blur-lg lg:hidden"
    >
      {/* Subtle Curved White Arch Halo Behind Center Raised Button */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute left-1/2 -top-4 h-8 w-20 -translate-x-1/2 rounded-t-full border-t border-[#E2EFE6] bg-white/98"
      />

      <div className="relative z-10 mx-auto grid max-w-lg grid-cols-5 items-end gap-1">
        {/* 1. الرئيسية */}
        <NavLink
          to="/"
          end
          className={({ isActive }) =>
            cn(
              'flex flex-col items-center justify-center gap-0.5 rounded-2xl py-1.5 text-[11px] font-black transition-all active:scale-95',
              isActive
                ? 'bg-[#E7FAD4] text-[#0D622F]'
                : 'text-[#394A42] hover:text-[#0D622F]'
            )
          }
        >
          {({ isActive }) => (
            <>
              <Home
                className={cn(
                  'h-5.5 w-5.5',
                  isActive ? 'text-[#0E6A30]' : 'text-[#4B5E55]'
                )}
              />
              <span className="truncate">{t('home')}</span>
            </>
          )}
        </NavLink>

        {/* 2. الأقسام */}
        <button
          type="button"
          onClick={openSections}
          className={cn(
            'flex flex-col items-center justify-center gap-0.5 rounded-2xl py-1.5 text-[11px] font-black transition-all active:scale-95',
            isSectionsOpen || location.pathname.startsWith('/section/')
              ? 'bg-[#E7FAD4] text-[#0D622F]'
              : 'text-[#394A42] hover:text-[#0D622F]'
          )}
        >
          <LayoutGrid
            className={cn(
              'h-5.5 w-5.5',
              isSectionsOpen || location.pathname.startsWith('/section/')
                ? 'text-[#0E6A30]'
                : 'text-[#4B5E55]'
            )}
          />
          <span className="truncate">{t('sectionsShort')}</span>
        </button>

        {/* 3. أضف إعلان (Center Raised Glossy Emerald Orb) */}
        <NavLink
          to="/listings/new"
          className="flex flex-col items-center justify-center pb-0.5"
        >
          <span className="socotra-pill-green flex h-14 w-14 -translate-y-4 items-center justify-center rounded-full text-white ring-[5px] ring-white transition-transform active:scale-95">
            <PlusCircle className="h-7 w-7 stroke-[2.2]" />
          </span>
          <span className="-mt-3 text-[11px] font-black text-[#0D622F]">
            {t('addListingShort')}
          </span>
        </NavLink>

        {/* 4. المتاجر */}
        <NavLink
          to="/stores"
          className={({ isActive }) =>
            cn(
              'flex flex-col items-center justify-center gap-0.5 rounded-2xl py-1.5 text-[11px] font-black transition-all active:scale-95',
              isActive
                ? 'bg-[#E7FAD4] text-[#0D622F]'
                : 'text-[#394A42] hover:text-[#0D622F]'
            )
          }
        >
          {({ isActive }) => (
            <>
              <Store
                className={cn(
                  'h-5.5 w-5.5',
                  isActive ? 'text-[#0E6A30]' : 'text-[#4B5E55]'
                )}
              />
              <span className="truncate">{t('storesShort')}</span>
            </>
          )}
        </NavLink>

        {/* 5. حسابي */}
        <NavLink
          to={user ? '/dashboard' : '/auth'}
          className={({ isActive }) =>
            cn(
              'flex flex-col items-center justify-center gap-0.5 rounded-2xl py-1.5 text-[11px] font-black transition-all active:scale-95',
              isActive
                ? 'bg-[#E7FAD4] text-[#0D622F]'
                : 'text-[#394A42] hover:text-[#0D622F]'
            )
          }
        >
          {({ isActive }) => (
            <>
              <UserIcon
                className={cn(
                  'h-5.5 w-5.5',
                  isActive ? 'text-[#0E6A30]' : 'text-[#4B5E55]'
                )}
              />
              <span className="truncate">
                {user ? t('myAccount') : t('loginShort')}
              </span>
            </>
          )}
        </NavLink>
      </div>
    </nav>
  );
};
