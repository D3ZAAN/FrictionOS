import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.frictionos.app',
  appName: 'FrictionOS',
  webDir: 'dist',
  backgroundColor: '#0B0C0F',
  android: {
    backgroundColor: '#0B0C0F',
    allowMixedContent: false,
  },
  plugins: {
    SplashScreen: {
      backgroundColor: '#0B0C0F',
      launchShowDuration: 800,
      launchAutoHide: true,
      showSpinner: false,
      androidScaleType: 'CENTER_CROP',
    },
    StatusBar: {
      style: 'DARK',
      backgroundColor: '#0B0C0F',
      overlaysWebView: false,
    },
  },
};

export default config;
