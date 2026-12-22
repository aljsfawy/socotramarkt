import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.socotramarkting.app',
  appName: 'سوق سقطرى',
  webDir: 'dist',
  server: {
    // Live cloud auto-update: any update deployed to socotra-markting.com
    // appears automatically inside the mobile app with ZERO APK reinstall!
    url: 'https://socotra-markting.com',
    cleartext: false,
    errorPath: 'offline.html',
    androidScheme: 'https',
    iosScheme: 'https',
    allowNavigation: [
      'socotra-markting.com',
      '*.socotra-markting.com',
      '*.supabase.co',
      '*.google.com',
      'accounts.google.com',
    ],
  },
  android: {
    backgroundColor: '#0C5A2B',
    allowMixedContent: false,
  },
  ios: {
    backgroundColor: '#0C5A2B',
    contentInset: 'automatic',
  },
  plugins: {
    SplashScreen: {
      launchShowDuration: 1400,
      launchAutoHide: true,
      backgroundColor: '#0C5A2B',
      androidSplashResourceName: 'splash',
      showSpinner: false,
      splashFullScreen: true,
      splashImmersive: true,
    },
    StatusBar: {
      style: 'DARK',
      backgroundColor: '#0C5A2B',
      overlaysWebView: false,
    },
  },
};

export default config;
