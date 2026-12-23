import type { DesktopConfig } from '@stacksjs/types'
import process from 'node:process'

const envVars = typeof Bun !== 'undefined' ? Bun.env : process.env

const config: DesktopConfig = {
  macos: {
    appName: 'LogHQ',
    bundleId: 'org.loghq.app',
    teamId: envVars.APPLE_TEAM_ID || '3JJRNQW6B7',
    version: envVars.MACOS_APP_VERSION || '1.0.0',
    buildNumber: envVars.APPLE_BUILD_NUMBER || '4',
    minimumSystemVersion: '13.0',
    category: 'public.app-category.developer-tools',
    url: envVars.LOGHQ_URL || 'https://loghq.org',
    nativeScreens: ['Main', 'Settings'],
    nativeScreensDir: 'resources/native/desktop',
    initialScreen: 'Main',
    ...(envVars.DESKTOP_DISTRIBUTION === 'app-store' || envVars.MACOS_NATIVE_AGENT === '0'
      ? {}
      : {
          agent: {
            entry: 'app/Desktop/NativeAgent.ts',
            appRoutes: false,
            port: 47904,
          },
        }),
    urlSchemes: ['loghq'],
    updates: {
      feedUrl: 'https://loghq.org/api/updates',
      publicKeys: {
        main: 'ed25519-public:MCowBQYDK2VwAyEA6uORTrryuC7tkaAXjTuFoycyKxPa_5rfDlKFPHKR94Q',
      },
      channel: 'stable',
      disk: 'local',
      checkEveryHours: 12,
    },
    window: { width: 1220, height: 780, minWidth: 920, minHeight: 580, titlebarStyle: 'transparent', trafficLights: [16, 16] },
    icon: 'resources/desktop/icon.png',
    // @stacksjs/types declares macos.assets only from 0.75.883; this app still
    // installs 0.75.832. Delete this line when Stacks is upgraded.
    // @ts-expect-error not in MacosDesktopConfig before 0.75.883
    assets: { sidebar: 'resources/desktop/sidebar', 'launch-lockup.png': 'resources/desktop/launch-lockup.png' },
    sandbox: true,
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
  },
  webview: {
    appName: 'LogHQ',
    appId: 'org.loghq.desktop',
    version: '1.0.0',
    description: 'Native structured log explorer, live tail, and ingestion telemetry dashboard for LogHQ.',
    homepage: 'https://loghq.org',
    icon: 'resources/desktop/icon.png',
    window: {
      title: 'LogHQ',
      width: 1320,
      height: 840,
      titlebarHidden: true,
      arguments: [
        '--frame-autosave', 'loghq-main',
        '--persistent-storage',
        '--no-web-chrome-controls',
        '--web-sidebar-material',
        '--web-sidebar-width', '224',
      ],
    },
    agent: {
      entry: 'app/Desktop/Agent.ts',
      views: 'resources/desktop',
    },
    urlSchemes: ['loghq'],
    updates: {
      feedUrl: 'https://loghq.org/api/updates',
      publicKeys: {
        main: 'ed25519-public:MCowBQYDK2VwAyEA6uORTrryuC7tkaAXjTuFoycyKxPa_5rfDlKFPHKR94Q',
      },
      channel: 'stable',
      disk: 'local',
      checkEveryHours: 12,
    },
    macos: {
      bundleId: 'org.loghq.desktop',
      minimumSystemVersion: '15.0',
      category: 'public.app-category.developer-tools',
    },
    linux: {
      categories: ['Development', 'System'],
    },
  },
}

export default config
