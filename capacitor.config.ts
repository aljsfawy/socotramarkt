import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.socotramarkting.app',
  appName: 'سوق سقطرى',
  webDir: 'dist',
  server: {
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
    backgroundColor: '#123D32',
    allowMixedContent: false,
  },
  ios: {
    backgroundColor: '#123D32',
    contentInset: 'automatic',
  },
  plugins: {
    SplashScreen: {
      launchShowDuration: 1600,
      launchAutoHide: true,
      backgroundColor: '#123D32',
      androidSplashResourceName: 'splash',
      showSpinner: false,
      splashFullScreen: true,
      splashImmersive: true,
    },
    StatusBar: {
      style: 'DARK',
      backgroundColor: '#123D32',
      overlaysWebView: false,
    },
  },
};

export default config;
