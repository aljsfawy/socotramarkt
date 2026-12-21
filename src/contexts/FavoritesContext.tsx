import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { isSupabaseConfigured } from '../lib/supabase';
import {
  fetchUserFavoriteIds,
  toggleFavoriteInDb,
} from '../services/interactionsService';
import { trackVisitorEvent } from '../services/analyticsService';
import { useAuth } from './AuthContext';
import { useToast } from './ToastContext';

interface FavoritesContextValue {
  favoriteIds: Set<string>;
  isFavorite: (listingId: string) => boolean;
  toggleFavorite: (listingId: string) => Promise<boolean>;
  refreshFavorites: () => Promise<void>;
}

const FavoritesContext = createContext<FavoritesContextValue | null>(null);

export const FavoritesProvider: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => {
  const { user } = useAuth();
  const toast = useToast();
  const [favoriteIds, setFavoriteIds] = useState<Set<string>>(new Set());

  const refreshFavorites = useCallback(async () => {
    if (!user?.id || !isSupabaseConfigured) {
      setFavoriteIds(new Set());
      return;
    }
    try {
      const ids = await fetchUserFavoriteIds(user.id);
      setFavoriteIds(new Set(ids));
    } catch {
      // ignore transient errors
    }
  }, [user?.id]);

  useEffect(() => {
    refreshFavorites();
  }, [refreshFavorites]);

  const isFavorite = useCallback(
    (listingId: string) => favoriteIds.has(listingId),
    [favoriteIds]
  );

  const toggleFavorite = useCallback(
    async (listingId: string) => {
      if (!user?.id) {
        toast.info('سجّل دخولك أولاً', 'قم بتسجيل الدخول لحفظ الإعلانات في المفضلة.');
        return false;
      }

      const wasFav = favoriteIds.has(listingId);
      setFavoriteIds((prev) => {
        const next = new Set(prev);
        if (wasFav) next.delete(listingId);
        else next.add(listingId);
        return next;
      });

      try {
        const isNowFav = await toggleFavoriteInDb(user.id, listingId, wasFav);
        if (isNowFav) {
          trackVisitorEvent({
            eventType: 'favorite_add',
            targetId: listingId,
          });
        }
        toast.success(
          isNowFav ? 'تمت الإضافة إلى المفضلة' : 'تمت الإزالة من المفضلة'
        );
        return isNowFav;
      } catch (err) {
        // revert optimistic update
        setFavoriteIds((prev) => {
          const next = new Set(prev);
          if (wasFav) next.add(listingId);
          else next.delete(listingId);
          return next;
        });
        toast.error(
          'تعذر تحديث المفضلة',
          err instanceof Error ? err.message : undefined
        );
        return wasFav;
      }
    },
    [user?.id, favoriteIds, toast]
  );

  return (
    <FavoritesContext.Provider
      value={{ favoriteIds, isFavorite, toggleFavorite, refreshFavorites }}
    >
      {children}
    </FavoritesContext.Provider>
  );
};

export function useFavorites() {
  const ctx = useContext(FavoritesContext);
  if (!ctx) throw new Error('useFavorites must be used within FavoritesProvider');
  return ctx;
}
