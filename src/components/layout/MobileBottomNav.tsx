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
      className="safe-bottom fixed inset-x-0 bottom-0 z-40 border-t border-[#DCE4DF]/90 bg-white/95 px-2 pt-1.5 shadow-[0_-10px_30px_rgba(18,61,50,0.10)] backdrop-blur-lg lg:hidden"
    >
      <div className="mx-auto grid max-w-lg grid-cols-5 items-end gap-1">
        <NavLink
          to="/"
          end
          className={({ isActive }) =>
            cn(
              'flex flex-col items-center justify-center gap-0.5 rounded-2xl py-1.5 text-[10px] font-extrabold transition-all active:scale-95',
              isActive
                ? 'bg-[#E9F5F0] text-[#123D32]'
                : 'text-[#616E6A] hover:text-[#123D32]'
            )
          }
        >
          {({ isActive }) => (
            <>
              <Home className={cn('h-5 w-5', isActive ? 'text-[#208568]' : 'text-[#616E6A]')} />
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
              ? 'bg-[#E9F5F0] text-[#123D32]'
              : 'text-[#616E6A] hover:text-[#123D32]'
          )}
        >
          <LayoutGrid
            className={cn(
              'h-5 w-5',
              isSectionsOpen || location.pathname.startsWith('/section/')
                ? 'text-[#208568]'
                : 'text-[#616E6A]'
            )}
          />
          <span className="truncate">{t('sectionsShort')}</span>
        </button>

        <NavLink
          to="/listings/new"
          className="flex flex-col items-center justify-center pb-0.5"
        >
          <span className="flex h-12 w-12 -translate-y-2.5 items-center justify-center rounded-2xl bg-gradient-to-br from-[#E9A83A] to-[#D48E1D] text-[#123D32] shadow-lg ring-4 ring-white transition-transform active:scale-95">
            <PlusCircle className="h-6 w-6" />
          </span>
          <span className="-mt-1.5 text-[10px] font-black text-[#123D32]">
            {t('addListingShort')}
          </span>
        </NavLink>

        <NavLink
          to="/stores"
          className={({ isActive }) =>
            cn(
              'flex flex-col items-center justify-center gap-0.5 rounded-2xl py-1.5 text-[10px] font-extrabold transition-all active:scale-95',
              isActive
                ? 'bg-[#E9F5F0] text-[#123D32]'
                : 'text-[#616E6A] hover:text-[#123D32]'
            )
          }
        >
          {({ isActive }) => (
            <>
              <Store className={cn('h-5 w-5', isActive ? 'text-[#208568]' : 'text-[#616E6A]')} />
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
                ? 'bg-[#E9F5F0] text-[#123D32]'
                : 'text-[#616E6A] hover:text-[#123D32]'
            )
          }
        >
          {({ isActive }) => (
            <>
              <UserIcon
                className={cn('h-5 w-5', isActive ? 'text-[#208568]' : 'text-[#616E6A]')}
              />
              <span className="truncate">{user ? t('myAccount') : t('loginShort')}</span>
            </>
          )}
        </NavLink>
      </div>
    </nav>
  );
};
