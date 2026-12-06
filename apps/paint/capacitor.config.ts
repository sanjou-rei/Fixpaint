const config = {
  appId: 'com.hybridstudio.gopaint',
  appName: 'Hybrid GoPaint Studio',
  webDir: 'dist',
  server: {
    androidScheme: 'https',
  },
  android: {
    backgroundColor: '#121213',
    allowMixedContent: false,
    webContentsDebuggingEnabled: false,
    initialFocus: true,
  },
  plugins: {
    StatusBar: {
      overlaysWebView: true,
      style: 'DARK',
      backgroundColor: '#121213',
    },
  },
} as const;

export default config;
