import type { MobileConfig } from '@stacksjs/types'
import process from 'node:process'

const envVars = typeof Bun !== 'undefined' ? Bun.env : process.env
const mobileUrl = (envVars.MOBILE_URL || '').trim() || 'https://loghq.org'

const nativeScreens = {
  '/': 'Stream',
  '/quotas': 'Quotas',
  '/settings': 'Settings',
} as const

const tabs = [
  { id: '/', title: 'Logs', symbol: 'terminal.fill' },
  { id: '/quotas', title: 'Quotas', symbol: 'gauge.with.dots.needle.67percent' },
  { id: '/settings', title: 'Settings', symbol: 'gearshape.fill' },
]

// The system launches on the same backdrop as the native wordmark.
const launchSplash = {
  logo: 'public/brand-mark.svg',
  accent: '#495e80',
  size: 82,
  shape: 'none',
} as const

export default {
  ios: {
    appName: 'LogHQ',
    bundleId: envVars.IOS_BUNDLE_ID || 'org.loghq.app',
    version: envVars.IOS_APP_VERSION || '1.0.0',
    buildNumber: envVars.IOS_BUILD_NUMBER || '2',
    deploymentTarget: '16.0',
    teamId: envVars.APPLE_TEAM_ID || '3JJRNQW6B7',
    testFlightGroups: ['Team'],
    renderer: 'native',
    nativeScreensDir: 'resources/native/mobile',
    nativeScreens,
    tabs,
    url: mobileUrl,
    appearance: 'system',
    darkMode: true,
    backgroundColor: '#f8f7f3',
    backgroundColorDark: '#131a27',
    tintColor: '#586d8e',
    appIcon: 'resources/desktop/icon.png',
    splash: launchSplash,
    orientations: ['portrait', 'portrait-upside-down', 'landscape-left', 'landscape-right'],
    urlSchemes: ['loghq'],
    privacy: {
      tracking: false,
      collectedDataTypes: [],
      accessedApiTypes: [
        {
          type: 'NSPrivacyAccessedAPICategoryUserDefaults',
          reasons: ['CA92.1'],
        },
      ],
    },
    capabilities: {
      haptics: true,
      share: true,
      secureStorage: true,
      clipboard: true,
      deepLinks: true,
    },
  },
  android: {
    appName: 'LogHQ',
    packageName: envVars.ANDROID_PACKAGE_NAME || 'org.loghq.app',
    version: envVars.ANDROID_APP_VERSION || '1.0.0',
    versionCode: Number(envVars.ANDROID_VERSION_CODE || '2') || 2,
    minSdk: 26,
    targetSdk: 35,
    renderer: 'native',
    nativeScreensDir: 'resources/native/mobile',
    nativeScreens,
    tabs,
    url: mobileUrl,
    appearance: 'system',
    darkMode: true,
    backgroundColor: '#f8f7f3',
    backgroundColorDark: '#131a27',
    appIcon: 'resources/desktop/icon.png',
    splash: launchSplash,
    urlSchemes: ['loghq'],
    capabilities: {
      haptics: true,
      share: true,
      secureStorage: true,
      clipboard: true,
      deepLinks: true,
    },
  },
} satisfies MobileConfig
