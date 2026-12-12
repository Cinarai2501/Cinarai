import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.cinarai.education',
  appName: 'CINARAI',
  webDir: 'public',
  plugins: {
    SocialLogin: {
      providers: {
        google: true,
        facebook: false,
        apple: false,
        twitter: false,
      },
    },
  },
  server: {
    url: 'https://cinarai-7gjy-mu.vercel.app',
    cleartext: false,
  },
};

export default config;
