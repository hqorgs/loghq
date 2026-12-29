import { compileNativeBundle } from '@stacksjs/stx/native'
import { mountNativeScreen } from '@stacksjs/stx/native/testing'
import { afterAll, beforeAll, expect, it } from 'bun:test'
import { lookFromMessage } from '../../resources/native/desktop/appearance'

const profile = {
  id: 'log-sample-1',
  name: 'HQ Production Logs',
  url: 'https://loghq.org',
  project: 'hq-api',
  readKey: 'lhq_read_sample_demo_key_998877',
  source: 'saved',
  createdAt: '2026-12-29T12:00:00Z',
}

const sampleLogs = [
  {
    id: 'log-1',
    level: 'error',
    message: 'Upstream TLS handshake timeout while connecting to edge-eu-central-1.failover.cluster.loghq.example.org',
    channel: 'ingress',
    environment: 'production',
    host: 'eu-central-1-node-04.loghq.example.org',
    timestamp: '2026-12-29T12:15:00Z',
  },
  {
    id: 'log-2',
    level: 'warn',
    message: 'Queue worker lag exceeded 2500ms threshold on shard ap-southeast-1',
    channel: 'queue',
    environment: 'production',
    host: 'ap-se-1-worker-09.loghq.example.org',
    timestamp: '2026-12-29T12:12:00Z',
  },
  {
    id: 'log-3',
    level: 'info',
    message: 'Completed rolling deployment v1.0.0-rc.5 across 6 regions',
    channel: 'deploy',
    environment: 'production',
    host: 'us-east-1-control-01.loghq.example.org',
    timestamp: '2026-12-29T12:05:00Z',
  },
]

const sampleDetail = {
  log: {
    ...sampleLogs[0],
    context: {
      request_id: 'req_01JGB9K2X7V8M4P1Q3W5E6R7T8',
      region: 'eu-central-1',
      upstream: 'edge-eu-central-1.failover.cluster.loghq.example.org:443',
      duration_ms: 4821,
      retry_attempt: 3,
    },
  },
}

const sampleUsage = {
  meters: [
    { label: 'Events ingested', used: 184200, limit: 1000000 },
    { label: 'Retention window (days)', used: 30, limit: 90 },
  ],
}

let desktopCode = ''
let mobileCode = ''

beforeAll(async () => {
  desktopCode = (await compileNativeBundle({
    screens: { Main: 'resources/native/desktop/Main.stx', Settings: 'resources/native/desktop/Settings.stx' },
    root: process.cwd(),
  })).code
  mobileCode = (await compileNativeBundle({
    screens: {
      Stream: 'resources/native/mobile/Stream.stx',
      Quotas: 'resources/native/mobile/Quotas.stx',
      Settings: 'resources/native/mobile/Settings.stx',
    },
    root: process.cwd(),
  })).code
}, 30000)

const open: Array<() => void> = []
afterAll(() => open.forEach(close => close()))

function handleApi(path: string) {
  if (path.includes('/api/logs/log-1'))
    return sampleDetail
  if (path.includes('/api/projects/'))
    return { logs: sampleLogs }
  if (path.endsWith('/api/v1/usage'))
    return sampleUsage
  return {}
}

function launchDesktop(
  name: 'Main' | 'Settings',
  options: { storage?: Record<string, string>, reducedMotion?: boolean } = {},
) {
  const host = {
    command: (_id: string) => {},
    message: (_msg: Record<string, unknown>) => {},
    modifiers: (_held: Record<string, boolean>) => {},
    sent: [] as Array<Record<string, unknown>>,
    nativeAppearance: 'system',
  }
  const screen = mountNativeScreen(desktopCode, name, {
    platform: 'macos',
    apiBase: profile.url,
    reducedMotion: options.reducedMotion ?? true,
    storage: {
      'loghq.native.profiles.v1': JSON.stringify({ activeId: profile.id, profiles: [profile] }),
      ...options.storage,
    },
    globals: { AbortController, URL },
    craft: {
      desktop: {
        onCommand(handler: typeof host.command) { host.command = handler },
        onMessage(handler: typeof host.message) { host.message = handler },
        onModifiers(handler: typeof host.modifiers) { host.modifiers = handler },
        post(msg: Record<string, unknown>) { host.sent.push(msg) },
        appearance: {
          get: async () => host.nativeAppearance,
          set: async (value: string) => {
            host.nativeAppearance = value
            return value
          },
        },
      },
    },
    api: handleApi,
  })
  open.push(() => screen.unmount())
  return { screen, host, node: (id: string) => screen.byTestID(id) }
}

const selected = (node: { props: Record<string, unknown> } | undefined) => (node?.props.accessibilityState as { selected?: boolean } | undefined)?.selected

it('navigates desktop Main by click and keyboard, highlights search matches, and inspects structured JSON', async () => {
  const { screen, host, node } = launchDesktop('Main', { reducedMotion: true })
  await screen.waitFor(() => !!node('workspace-overview') && screen.texts().some(t => t.includes('TLS handshake')), 'overview hydrated')
  expect(selected(node('nav-overview'))).toBe(true)

  // Command+F opens Live Stream and supports search match counter.
  host.command('find')
  await screen.waitFor(() => !!node('stream-search') && !!node('log-row-log-1'), 'stream hydrated')
  expect(selected(node('nav-stream'))).toBe(true)

  screen.type(node('stream-search')!, 'TLS handshake')
  await screen.waitFor(() => !!node('stream-match-count') && !!node('log-row-log-1') && !node('log-row-log-2'), 'search match filtered')

  // Selecting a log line opens structured JSON inspector with full payload.
  screen.press(node('log-row-log-1')!)
  await screen.waitFor(() => !!node('log-inspector-json'), 'json context loaded')
  expect(screen.texts().join('\n')).toContain('req_01JGB9K2X7V8M4P1Q3W5E6R7T8')
  expect(selected(node('log-row-log-1'))).toBe(true)

  // First Escape closes inspector, second clears search query.
  host.command('escape')
  await screen.waitFor(() => !node('log-inspector-json'), 'inspector closed on escape')
  host.command('escape')
  await screen.waitFor(() => !!node('log-row-log-2'), 'search cleared on second escape')

  // Severity filter pills isolate warnings cleanly.
  screen.press(node('filter-warn')!)
  await screen.waitFor(() => !!node('log-row-log-2') && !node('log-row-log-1'), 'warn filter applied')

  expect(screen.mutationErrors).toEqual([])
}, 30000)

it('syncs Rex themes and appearance mode from desktop Settings to Main and persists across relaunch', async () => {
  const main = launchDesktop('Main')
  const settings = launchDesktop('Settings')
  await main.screen.waitFor(() => !!main.node('workspace-overview'), 'main mounted')
  await settings.screen.waitFor(() => !!settings.node('swatch-newsprint-fog') && !!settings.node('dark-theme'), 'settings swatches and pickers mounted')

  // Assert no duplicate testIDs exist in Settings.
  const seen = new Set<string>()
  for (const n of settings.screen.all()) {
    const id = n.props?.testID
    if (typeof id === 'string' && id) {
      expect(seen.has(id), `Duplicate testID: ${id}`).toBe(false)
      seen.add(id)
    }
  }

  const initialBg = main.node('workspace-overview')!.style.backgroundColor

  settings.screen.press(settings.node('swatch-buttercream-diner')!)
  await settings.screen.settle()
  expect(settings.screen.stored['loghq.desktop.theme.light']).toBe('buttercream-diner')
  expect(settings.host.sent.some(m => lookFromMessage(m)?.light === 'buttercream-diner')).toBe(true)
  for (const msg of settings.host.sent.splice(0))
    main.host.message(msg)
  await main.screen.settle()
  const buttercreamBg = main.node('workspace-overview')!.style.backgroundColor
  expect(buttercreamBg).not.toBe(initialBg)

  settings.screen.press(settings.node('dark-theme')!, 'onValueChange', { value: 'abyssal-trench' })
  settings.screen.press(settings.node('appearance-dark')!)
  await settings.screen.settle()
  expect(settings.screen.stored['loghq.desktop.theme.dark']).toBe('abyssal-trench')
  expect(settings.screen.stored['loghq.desktop.appearanceMode']).toBe('dark')
  expect(settings.host.nativeAppearance).toBe('dark')
  for (const msg of settings.host.sent.splice(0))
    main.host.message(msg)
  await main.screen.settle()
  const darkBg = main.node('workspace-overview')!.style.backgroundColor
  expect(darkBg).not.toBe(buttercreamBg)

  // Relaunch restores saved dark theme; unknown ID recovers to Newsprint Fog.
  const relaunched = launchDesktop('Main', {
    storage: {
      'loghq.desktop.appearanceMode': 'dark',
      'loghq.desktop.theme.dark': 'abyssal-trench',
    },
  })
  await relaunched.screen.waitFor(() => !!relaunched.node('workspace-overview'), 'relaunched main')
  expect(relaunched.node('workspace-overview')!.style.backgroundColor).toBe(darkBg)

  const recovered = launchDesktop('Main', {
    storage: {
      'loghq.desktop.appearanceMode': 'light',
      'loghq.desktop.theme.light': 'unknown-legacy-theme',
    },
  })
  await recovered.screen.waitFor(() => !!recovered.node('workspace-overview'), 'recovered main')
  expect(recovered.node('workspace-overview')!.style.backgroundColor).toBe(initialBg)
  expect(main.screen.mutationErrors).toEqual([])
  expect(settings.screen.mutationErrors).toEqual([])
}, 30000)

it('adopts shared Rex themes on mobile Stream, Quotas, and Settings with JSON detail back navigation', async () => {
  const sharedStorage: Record<string, string> = {
    'loghq.native.profiles.v1': JSON.stringify({ activeId: profile.id, profiles: [profile] }),
  }
  const mountMobile = (name: 'Stream' | 'Quotas' | 'Settings', storage: Record<string, string>) => {
    const screen = mountNativeScreen(mobileCode, name, {
      platform: 'ios',
      apiBase: profile.url,
      reducedMotion: true,
      storage,
      globals: { AbortController, URL },
      api: handleApi,
    })
    open.push(() => screen.unmount())
    return screen
  }

  const settings = mountMobile('Settings', sharedStorage)
  await settings.waitFor(() => !!settings.byTestID('mobile-swatch-newsprint-fog') && !!settings.byTestID('mobile-swatch-midnight-tundra'), 'mobile Rex swatches mounted')
  expect(selected(settings.byTestID('mobile-swatch-newsprint-fog'))).toBe(true)
  expect(selected(settings.byTestID('mobile-swatch-midnight-tundra'))).toBe(true)

  settings.press(settings.byTestID('mobile-appearance-dark')!)
  settings.press(settings.byTestID('mobile-swatch-abyssal-trench')!)
  await settings.settle()
  expect(settings.stored['loghq.desktop.appearanceMode']).toBe('dark')
  expect(settings.stored['loghq.desktop.theme.dark']).toBe('abyssal-trench')
  expect(selected(settings.byTestID('mobile-swatch-abyssal-trench'))).toBe(true)

  const darkStorage = { ...sharedStorage, ...settings.stored } as Record<string, string>
  const stream = mountMobile('Stream', darkStorage)
  await stream.waitFor(() => !!stream.byTestID('mobile-log-row-log-1'), 'mobile stream hydrated')
  const darkCanvasBg = stream.byTestID('mobile-stream-root')!.style.backgroundColor

  stream.type(stream.byTestID('mobile-stream-search')!, 'TLS handshake')
  await stream.waitFor(() => !!stream.byTestID('mobile-stream-match-count') && !!stream.byTestID('mobile-log-row-log-1') && !stream.byTestID('mobile-log-row-log-2'), 'mobile stream search filtered')
  stream.press(stream.byTestID('mobile-log-row-log-1')!)
  await stream.waitFor(() => !!stream.byTestID('mobile-log-detail'), 'mobile log detail shown')
  await stream.waitFor(() => stream.texts().join('\n').includes('req_01JGB9K2X7V8M4P1Q3W5E6R7T8'), 'mobile json context loaded')
  stream.press(stream.byTestID('mobile-log-back')!)
  await stream.waitFor(() => !stream.byTestID('mobile-log-detail') && !!stream.byTestID('mobile-log-row-log-1'), 'mobile back returned to stream')

  const quotas = mountMobile('Quotas', darkStorage)
  await quotas.waitFor(() => !!quotas.byTestID('mobile-quotas-root') && quotas.texts().includes('Events ingested'), 'mobile quotas hydrated')
  expect(quotas.byTestID('mobile-quotas-root')!.style.backgroundColor).toBe(darkCanvasBg)

  const lightStream = mountMobile('Stream', {
    ...sharedStorage,
    'loghq.desktop.appearanceMode': 'light',
    'loghq.desktop.theme.light': 'buttercream-diner',
  })
  await lightStream.waitFor(() => !!lightStream.byTestID('mobile-stream-root'), 'light mobile stream mounted')
  expect(lightStream.byTestID('mobile-stream-root')!.style.backgroundColor).not.toBe(darkCanvasBg)

  expect(settings.mutationErrors).toEqual([])
  expect(stream.mutationErrors).toEqual([])
  expect(quotas.mutationErrors).toEqual([])
  expect(lightStream.mutationErrors).toEqual([])
}, 30000)
