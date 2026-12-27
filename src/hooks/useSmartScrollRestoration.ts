import { useEffect, useRef } from 'react';
import { useLocation, useNavigationType } from 'react-router-dom';

const STORAGE_KEY = 'socotra_scroll_positions_v1';
const MAX_STORED_ENTRIES = 80;

const memoryScrollMap = new Map<string, number>();

function hydrateFromStorage() {
  if (typeof window === 'undefined' || memoryScrollMap.size > 0) return;
  try {
    const raw = window.sessionStorage.getItem(STORAGE_KEY);
    if (!raw) return;
    const parsed = JSON.parse(raw) as Record<string, number>;
    if (parsed && typeof parsed === 'object') {
      Object.entries(parsed).forEach(([k, v]) => {
        if (typeof v === 'number' && Number.isFinite(v)) {
          memoryScrollMap.set(k, v);
        }
      });
    }
  } catch {
    // ignore storage restrictions
  }
}

function persistToStorage() {
  if (typeof window === 'undefined') return;
  try {
    // Keep map bounded
    while (memoryScrollMap.size > MAX_STORED_ENTRIES) {
      const oldest = memoryScrollMap.keys().next().value;
      if (oldest === undefined) break;
      memoryScrollMap.delete(oldest);
    }
    const obj: Record<string, number> = {};
    memoryScrollMap.forEach((v, k) => {
      obj[k] = v;
    });
    window.sessionStorage.setItem(STORAGE_KEY, JSON.stringify(obj));
  } catch {
    // ignore
  }
}

function savePosition(locKey: string, urlKey: string, y: number) {
  const cleanY = Math.max(0, Math.round(y));
  memoryScrollMap.set(`k:${locKey}`, cleanY);
  memoryScrollMap.set(`u:${urlKey}`, cleanY);
  persistToStorage();
}

function readPosition(locKey: string, urlKey: string): number | null {
  hydrateFromStorage();
  const byKey = memoryScrollMap.get(`k:${locKey}`);
  if (typeof byKey === 'number') return byKey;
  const byUrl = memoryScrollMap.get(`u:${urlKey}`);
  if (typeof byUrl === 'number') return byUrl;
  return null;
}

/**
 * Smart Scroll Restoration Hook:
 * - Saves exact scrollY continuously for every route & history entry
 * - On PUSH (opening a new page): cleanly scrolls to top
 * - On POP (Back/Forward button, Android hardware Back, swipe-back, navigate(-1)):
 *   restores the EXACT previous scroll position even after async Supabase data loads!
 */
export function useSmartScrollRestoration(): void {
  const location = useLocation();
  const navType = useNavigationType();
  const isRestoringRef = useRef(false);

  const locKey = location.key || 'default';
  const urlKey = `${location.pathname}${location.search}`;

  // Disable conflicting browser native scroll restoration once
  useEffect(() => {
    hydrateFromStorage();
    if (typeof window !== 'undefined' && 'scrollRestoration' in window.history) {
      window.history.scrollRestoration = 'manual';
    }
  }, []);

  // Continuously record current scroll position while user reads/scrolls the active page
  useEffect(() => {
    let rafPending = false;

    const record = () => {
      if (isRestoringRef.current) return;
      savePosition(locKey, urlKey, window.scrollY);
    };

    const onScroll = () => {
      if (isRestoringRef.current || rafPending) return;
      rafPending = true;
      window.requestAnimationFrame(() => {
        rafPending = false;
        record();
      });
    };

    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('pagehide', record);

    return () => {
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('pagehide', record);
      // Capture final exact scrollY right before leaving this route
      if (!isRestoringRef.current) {
        savePosition(locKey, urlKey, window.scrollY);
      }
    };
  }, [locKey, urlKey]);

  // Restore scroll position on POP, or jump cleanly to top on PUSH
  useEffect(() => {
    if (location.hash) {
      const targetEl = document.getElementById(location.hash.slice(1));
      if (targetEl) {
        targetEl.scrollIntoView({ behavior: 'smooth' });
        return;
      }
    }

    if (navType !== 'POP') {
      window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
      return;
    }

    const savedY = readPosition(locKey, urlKey);
    if (savedY === null || savedY <= 0) {
      window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
      return;
    }

    let cancelled = false;
    isRestoringRef.current = true;
    const startTime = performance.now();
    const MAX_WAIT_MS = 2000;

    const stopRestoring = () => {
      cancelled = true;
      isRestoringRef.current = false;
    };

    const onUserInteract = () => {
      stopRestoring();
    };

    window.addEventListener('wheel', onUserInteract, { passive: true, once: true });
    window.addEventListener('touchstart', onUserInteract, { passive: true, once: true });
    window.addEventListener('keydown', onUserInteract, { passive: true, once: true });

    const attemptScroll = () => {
      if (cancelled) return;
      window.scrollTo({ top: savedY, behavior: 'instant' as ScrollBehavior });

      const maxReachable =
        document.documentElement.scrollHeight - window.innerHeight;
      const reachedTarget = Math.abs(window.scrollY - savedY) <= 12;
      const elapsed = performance.now() - startTime;

      if ((reachedTarget && maxReachable >= savedY - 24) || elapsed >= MAX_WAIT_MS) {
        stopRestoring();
        return;
      }

      window.requestAnimationFrame(attemptScroll);
    };

    // Immediate restore + observe async DOM growth (Supabase lists/images loading)
    attemptScroll();

    let ro: ResizeObserver | null = null;
    if (typeof ResizeObserver !== 'undefined' && document.body) {
      ro = new ResizeObserver(() => {
        if (!cancelled) {
          window.scrollTo({ top: savedY, behavior: 'instant' as ScrollBehavior });
        }
      });
      ro.observe(document.body);
    }

    const hardStopTimer = window.setTimeout(() => {
      stopRestoring();
      ro?.disconnect();
    }, MAX_WAIT_MS + 100);

    return () => {
      stopRestoring();
      window.clearTimeout(hardStopTimer);
      ro?.disconnect();
      window.removeEventListener('wheel', onUserInteract);
      window.removeEventListener('touchstart', onUserInteract);
      window.removeEventListener('keydown', onUserInteract);
    };
  }, [locKey, urlKey, location.hash, navType]);
}
