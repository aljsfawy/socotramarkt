import { Capacitor } from '@capacitor/core';
import { App as CapApp } from '@capacitor/app';
import { StatusBar, Style } from '@capacitor/status-bar';
import { SplashScreen } from '@capacitor/splash-screen';

/**
 * Initializes native Android & iOS integrations when running inside the
 * compiled mobile apps (safe no-op in regular desktop/mobile browsers).
 */
export async function initNativeMobileApp(): Promise<void> {
  if (!Capacitor.isNativePlatform()) return;

  try {
    await StatusBar.setStyle({ style: Style.Dark });
    if (Capacitor.getPlatform() === 'android') {
      await StatusBar.setBackgroundColor({ color: '#0C5A2B' });
    }
  } catch {
    // Non-blocking on devices without status bar plugin support
  }

  // Handle Android hardware back button smoothly inside SPA history (preserves scroll position via POP!)
  try {
    await CapApp.addListener('backButton', ({ canGoBack }) => {
      const hasHistory = canGoBack || window.history.length > 1;
      const onRootHome =
        window.location.pathname === '/' && !window.location.search && !window.location.hash;

      if (hasHistory && !onRootHome) {
        window.history.back();
      } else {
        CapApp.exitApp();
      }
    });
  } catch {
    // Ignore if listener registration fails
  }

  // Hide splash screen cleanly once initial React frame paints
  try {
    await SplashScreen.hide();
  } catch {
    // Ignore
  }
}
