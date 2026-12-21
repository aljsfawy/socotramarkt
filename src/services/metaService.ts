import { isSupabaseConfigured, supabase } from '../lib/supabase';
import type { Category, PlatformSetting, Region } from '../types/database';

const CACHE_TTL_MS = 5 * 60 * 1000; // 5 minutes in-memory cache + request deduplication

interface CacheEntry<T> {
  data: T;
  expiresAt: number;
}

let activeCategoriesCache: CacheEntry<Category[]> | null = null;
let activeCategoriesPromise: Promise<Category[]> | null = null;

let activeRegionsCache: CacheEntry<Region[]> | null = null;
let activeRegionsPromise: Promise<Region[]> | null = null;

export function clearMetaCache(): void {
  activeCategoriesCache = null;
  activeCategoriesPromise = null;
  activeRegionsCache = null;
  activeRegionsPromise = null;
}

export async function fetchCategories(includeInactive = false): Promise<Category[]> {
  if (!isSupabaseConfigured) return [];

  // Serve active categories from memory cache & deduplicate concurrent calls
  if (!includeInactive) {
    if (activeCategoriesCache && Date.now() < activeCategoriesCache.expiresAt) {
      return activeCategoriesCache.data;
    }
    if (activeCategoriesPromise) {
      return activeCategoriesPromise;
    }
  }

  const run = async (): Promise<Category[]> => {
    let q = supabase
      .from('categories')
      .select('*')
      .order('sort_order', { ascending: true })
      .order('name_ar', { ascending: true });

    if (!includeInactive) {
      q = q.eq('is_active', true);
    }
    const { data, error } = await q;
    if (error) throw error;
    const rows = (data ?? []) as Category[];
    if (!includeInactive) {
      activeCategoriesCache = { data: rows, expiresAt: Date.now() + CACHE_TTL_MS };
    }
    return rows;
  };

  if (!includeInactive) {
    activeCategoriesPromise = run().finally(() => {
      activeCategoriesPromise = null;
    });
    return activeCategoriesPromise;
  }

  return run();
}

export async function fetchRegions(includeInactive = false): Promise<Region[]> {
  if (!isSupabaseConfigured) return [];

  if (!includeInactive) {
    if (activeRegionsCache && Date.now() < activeRegionsCache.expiresAt) {
      return activeRegionsCache.data;
    }
    if (activeRegionsPromise) {
      return activeRegionsPromise;
    }
  }

  const run = async (): Promise<Region[]> => {
    let q = supabase
      .from('regions')
      .select('*')
      .order('sort_order', { ascending: true })
      .order('name_ar', { ascending: true });

    if (!includeInactive) {
      q = q.eq('is_active', true);
    }
    const { data, error } = await q;
    if (error) throw error;
    const rows = (data ?? []) as Region[];
    if (!includeInactive) {
      activeRegionsCache = { data: rows, expiresAt: Date.now() + CACHE_TTL_MS };
    }
    return rows;
  };

  if (!includeInactive) {
    activeRegionsPromise = run().finally(() => {
      activeRegionsPromise = null;
    });
    return activeRegionsPromise;
  }

  return run();
}

export async function fetchPlatformSettings(): Promise<PlatformSetting[]> {
  if (!isSupabaseConfigured) return [];
  const { data, error } = await supabase
    .from('platform_settings')
    .select('*')
    .order('key', { ascending: true });

  if (error) throw error;
  return (data ?? []) as PlatformSetting[];
}
