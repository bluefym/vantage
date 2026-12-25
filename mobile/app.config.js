// Two builds from one codebase (see CLAUDE.md, "Android"):
//   lan    talks to a Vantage server on the same Wi-Fi over plain HTTP; the address is set on sign-in
//   store  HTTPS only, with the address fixed by VANTAGE_API_URL when it is built
const { version } = require('./package.json');

const variant = process.env.APP_VARIANT || 'lan';
const apiUrl = process.env.VANTAGE_API_URL || '';
if (!['lan', 'store'].includes(variant)) throw new Error('APP_VARIANT must be lan or store.');
if (variant === 'store' && !apiUrl.startsWith('https://')) throw new Error('The store build needs VANTAGE_API_URL, starting with https://');

export default {
  name: 'Vantage',
  slug: 'vantage',
  scheme: 'vantage',
  version,
  platforms: ['android'],
  orientation: 'portrait',
  icon: './assets/icon.png',
  userInterfaceStyle: 'automatic',
  android: {
    // Raise this by one, and the version in package.json, for every APK that goes on a phone.
    versionCode: 1,
    package: variant === 'lan' ? 'app.vantage.student.lan' : 'app.vantage.student',
    // The app needs only the network. These come from Expo's template.
    blockedPermissions: ['READ_EXTERNAL_STORAGE', 'WRITE_EXTERNAL_STORAGE', 'SYSTEM_ALERT_WINDOW', 'VIBRATE'].map((p) => `android.permission.${p}`),
    adaptiveIcon: {
      backgroundColor: '#111111',
      foregroundImage: './assets/android-icon-foreground.png',
      monochromeImage: './assets/android-icon-monochrome.png',
    },
  },
  plugins: [
    'expo-router',
    'expo-secure-store',
    ['expo-splash-screen', { image: './assets/splash-icon.png', imageWidth: 96, backgroundColor: '#ffffff', dark: { image: './assets/splash-icon-dark.png', backgroundColor: '#0a0a0a' } }],
    'expo-sharing',
    '@react-native-community/datetimepicker',
    'expo-font',
    './plugins/with-unsigned-release',
    ['expo-build-properties', { android: { usesCleartextTraffic: variant === 'lan', buildArchs: ['arm64-v8a', 'armeabi-v7a'] } }],
  ],
  extra: { variant, apiUrl },
};
