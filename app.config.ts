import type { ExpoConfig } from 'expo/config';

const bundleId = process.env.NOMAD_BUNDLE_ID ?? 'com.nomadstudy.app';
/** Turn on only after Apple approves Family Controls (Distribution) for the app and its three extensions. */
const screenTime = process.env.NOMAD_SCREEN_TIME === '1';
const site = process.env.NOMAD_SITE_URL;

const config: ExpoConfig = {
  name: 'Nomad', slug: 'nomad', scheme: 'nomad', version: '1.0.0', orientation: 'portrait', userInterfaceStyle: 'light', backgroundColor: '#ffffff',
  icon: './assets/icon.png', platforms: ['ios', 'android', 'web'],
  ios: {
    bundleIdentifier: bundleId, supportsTablet: false, usesAppleSignIn: true,
    config: { usesNonExemptEncryption: false },
    infoPlist: { NSLocationWhenInUseUsageDescription: 'Nomad uses your location once to pick your starting city.' },
    privacyManifests: {
      NSPrivacyTracking: false,
      NSPrivacyAccessedAPITypes: [{ NSPrivacyAccessedAPIType: 'NSPrivacyAccessedAPICategoryUserDefaults', NSPrivacyAccessedAPITypeReasons: ['CA92.1', '1C8F.1'] }],
    },
  },
  android: { package: bundleId },
  web: { bundler: 'metro', output: 'single' },
  plugins: [
    'expo-router', 'expo-font', 'expo-apple-authentication', '@maplibre/maplibre-react-native',
    ['expo-build-properties', { ios: { deploymentTarget: '16.4' } }],
    ['expo-splash-screen', { backgroundColor: '#ffffff', image: './assets/splash.png', imageWidth: 160 }],
    ['expo-location', { locationWhenInUsePermission: 'Nomad uses your location once to pick your starting city.' }],
    'expo-notifications',
    ...(screenTime ? [['react-native-device-activity', { appleTeamId: process.env.EXPO_APPLE_TEAM_ID, appGroup: `group.${bundleId}` }] as [string, unknown]] : []),
  ] as ExpoConfig['plugins'],
  experiments: { typedRoutes: true },
  extra: {
    screenTime,
    privacyUrl: site && `${site}/privacy.html`, supportUrl: site && `${site}/support.html`,
    eas: { projectId: process.env.EAS_PROJECT_ID },
  },
};
export default config;
