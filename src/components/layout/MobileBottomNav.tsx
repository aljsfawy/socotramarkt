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

  // Keep full-screen messaging and admin focused without crowding
  if (location.pathname.startsWith('/messages')) return null;

  return (
    <nav
      aria-label="التنقل السريع للهاتف"
      className="safe-bottom fixed inset-x-0 bottom-0 z-40 rounded-t-[24px] border-t border-[#DCECE0] bg-white/95 px-2 pt-1.5 shadow-[0_-12px_32px_rgba(14,91,45,0.12)] backdrop-blur-lg lg:hidden"
    >
      <div className="mx-auto grid max-w-lg grid-cols-5 items-end gap-1">
        <NavLink
          to="/"
          end
          className={({ isActive }) =>
            cn(
              'flex flex-col items-center justify-center gap-0.5 rounded-2xl py-1.5 text-[10px] font-extrabold transition-all active:scale-95',
              isActive
                ? 'bg-[#E5FAD2] text-[#0D622F]'
                : 'text-[#616E6A] hover:text-[#0D622F]'
            )
          }
        >
          {({ isActive }) => (
            <>
              <Home className={cn('h-5 w-5', isActive ? 'text-[#127A37]' : 'text-[#616E6A]')} />
              <span className="truncate">{t('home')}</span>
            </>
          )}
        </NavLink>

        <button
          type="button"
          onClick={openSections}
          className={cn(
            'flex flex-col items-center justify-center gap-0.5 rounded-2xl py-1.5 text-[10px] font-extrabold transition-all active:scale-95',
            isSectionsOpen || location.pathname.startsWith('/section/')
              ? 'bg-[#E5FAD2] text-[#0D622F]'
              : 'text-[#616E6A] hover:text-[#0D622F]'
          )}
        >
          <LayoutGrid
            className={cn(
              'h-5 w-5',
              isSectionsOpen || location.pathname.startsWith('/section/')
                ? 'text-[#127A37]'
                : 'text-[#616E6A]'
            )}
          />
          <span className="truncate">{t('sectionsShort')}</span>
        </button>

        <NavLink
          to="/listings/new"
          className="flex flex-col items-center justify-center pb-0.5"
        >
          <span className="socotra-pill-green flex h-12 w-12 -translate-y-2.5 items-center justify-center rounded-full text-white ring-4 ring-white transition-transform active:scale-95">
            <PlusCircle className="h-6 w-6" />
          </span>
          <span className="-mt-1.5 text-[10px] font-black text-[#0D622F]">
            {t('addListingShort')}
          </span>
        </NavLink>

        <NavLink
          to="/stores"
          className={({ isActive }) =>
            cn(
              'flex flex-col items-center justify-center gap-0.5 rounded-2xl py-1.5 text-[10px] font-extrabold transition-all active:scale-95',
              isActive
                ? 'bg-[#E5FAD2] text-[#0D622F]'
                : 'text-[#616E6A] hover:text-[#0D622F]'
            )
          }
        >
          {({ isActive }) => (
            <>
              <Store className={cn('h-5 w-5', isActive ? 'text-[#127A37]' : 'text-[#616E6A]')} />
              <span className="truncate">{t('storesShort')}</span>
            </>
          )}
        </NavLink>

        <NavLink
          to={user ? '/dashboard' : '/auth'}
          className={({ isActive }) =>
            cn(
              'flex flex-col items-center justify-center gap-0.5 rounded-2xl py-1.5 text-[10px] font-extrabold transition-all active:scale-95',
              isActive
                ? 'bg-[#E5FAD2] text-[#0D622F]'
                : 'text-[#616E6A] hover:text-[#0D622F]'
            )
          }
        >
          {({ isActive }) => (
            <>
              <UserIcon
                className={cn('h-5 w-5', isActive ? 'text-[#127A37]' : 'text-[#616E6A]')}
              />
              <span className="truncate">{user ? t('myAccount') : t('loginShort')}</span>
            </>
          )}
        </NavLink>
      </div>
    </nav>
  );
};
