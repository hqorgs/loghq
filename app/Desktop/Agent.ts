import type { WebviewAgentModule } from '@stacksjs/desktop-build'
import type { DeepLinkIntent } from './profiles'
import process from 'node:process'
import { createProfileManager, maskKey, normalizeHost, parseDeepLink } from './profiles'

export interface LogHqDesktopAgentOptions {
  dataDir: string
  env?: Record<string, string | undefined>
  fetcher?: typeof fetch
  stacksRegistryPath?: string
}

const DEFAULT_URL = 'https://loghq.org'

function json(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      'Content-Type': 'application/json',
      'Cache-Control': 'private, no-store',
    },
  })
}

interface NormalizedLog {
  id: string
  level: string
  message: string
  channel: string
  environment: string
  host: string
  release: string
  traceId: string
  requestId: string
  timestamp: string
  context?: unknown
}

function normalizeLog(raw: Record<string, unknown>): NormalizedLog {
  return {
    id: String(raw.id ?? ''),
    level: String(raw.level ?? 'info').toLowerCase(),
    message: String(raw.message ?? ''),
    channel: String(raw.channel ?? 'app'),
    environment: String(raw.environment ?? 'production'),
    host: String(raw.host ?? ''),
    release: String(raw.release ?? ''),
    traceId: String(raw.trace_id ?? raw.traceId ?? ''),
    requestId: String(raw.request_id ?? raw.requestId ?? ''),
    timestamp: String(raw.timestamp ?? raw.created_at ?? ''),
    context: raw.context,
  }
}

function summarizeLogs(logs: NormalizedLog[]) {
  let error = 0
  let warn = 0
  let info = 0
  let debug = 0

  const channels = new Map<string, number>()
  const hosts = new Map<string, number>()
  const buckets = new Map<string, { label: string, total: number, errors: number }>()

  for (const log of logs) {
    if (log.level === 'error' || log.level === 'fatal' || log.level === 'critical')
      error++
    else if (log.level === 'warn' || log.level === 'warning')
      warn++
    else if (log.level === 'debug' || log.level === 'trace')
      debug++
    else
      info++

    const ch = log.channel || 'app'
    channels.set(ch, (channels.get(ch) ?? 0) + 1)

    const hostKey = log.host || log.environment || 'default'
    hosts.set(hostKey, (hosts.get(hostKey) ?? 0) + 1)

    if (log.timestamp) {
      const minuteKey = log.timestamp.slice(0, 16)
      const label = log.timestamp.slice(11, 16) || minuteKey
      const b = buckets.get(minuteKey) ?? { label, total: 0, errors: 0 }
      b.total++
      if (log.level === 'error' || log.level === 'fatal' || log.level === 'critical')
        b.errors++
      buckets.set(minuteKey, b)
    }
  }

  const volumeBuckets = [...buckets.entries()]
    .sort((a, b) => a[0].localeCompare(b[0]))
    .slice(-16)
    .map(([key, val]) => ({ key, ...val }))

  return {
    counts: {
      total: logs.length,
      error,
      warn,
      info,
      debug,
      errorRate: logs.length > 0 ? Math.round((error / logs.length) * 1000) / 10 : 0,
    },
    byChannel: [...channels.entries()]
      .sort((a, b) => b[1] - a[1])
      .slice(0, 8)
      .map(([name, count]) => ({ name, count })),
    byHost: [...hosts.entries()]
      .sort((a, b) => b[1] - a[1])
      .slice(0, 8)
      .map(([name, count]) => ({ name, count })),
    volumeBuckets,
  }
}

export function createLogHqDesktopAgent(options: LogHqDesktopAgentOptions) {
  const fetcher = options.fetcher ?? globalThis.fetch
  const profiles = createProfileManager({
    service: 'loghq',
    defaultUrl: DEFAULT_URL,
    dataDir: options.dataDir,
    env: options.env ?? process.env,
    envMapping: { urlKey: 'LOGHQ_URL', readKeyKey: 'LOGHQ_READ_KEY', projectKey: 'LOGHQ_PROJECT_ID', defaultName: 'LogHQ' },
    stacksRegistryPath: options.stacksRegistryPath,
  })
  let pendingIntent: DeepLinkIntent | null = null

  function applyDeepLink(url: string | undefined): void {
    const intent = parseDeepLink(url)
    if (!intent)
      return
    if (intent.profileId)
      profiles.selectProfile(intent.profileId)
    pendingIntent = intent
  }

  async function apiGet(host: string, path: string, readKey: string): Promise<{ status: number, ok: boolean, body: any }> {
    const res = await fetcher(`${host}${path}`, {
      headers: {
        Authorization: `Bearer ${readKey}`,
        Accept: 'application/json',
      },
    })
    const body = await res.json().catch(() => null)
    return { status: res.status, ok: res.ok, body }
  }

  async function handle(request: Request): Promise<Response | undefined> {
    const url = new URL(request.url)
    if (!url.pathname.startsWith('/__desktop/'))
      return undefined

    if (request.method === 'GET' && url.pathname === '/__desktop/intent') {
      const intent = pendingIntent
      pendingIntent = null
      return json({ intent })
    }

    if (request.method === 'GET' && url.pathname === '/__desktop/state') {
      const active = profiles.activeProfile()
      const list = profiles.summaries()
      return json({
        connected: Boolean(active),
        url: active?.url ?? DEFAULT_URL,
        project: active?.project ?? '',
        projectName: active?.name ?? '',
        keyHint: active ? maskKey(active.readKey) : '',
        activeProfileId: list.activeId,
        profiles: list.profiles,
      })
    }

    if (request.method === 'POST' && url.pathname === '/__desktop/profiles/select') {
      const payload = await request.json().catch(() => null) as { id?: string } | null
      if (!payload?.id)
        return json({ error: 'Profile id is required.' }, 400)
      const selected = profiles.selectProfile(payload.id)
      if (!selected)
        return json({ error: 'Profile not found.' }, 404)
      return json({ ok: true, activeProfileId: selected.id, profiles: profiles.summaries().profiles })
    }

    if (request.method === 'POST' && url.pathname === '/__desktop/config') {
      const payload = await request.json().catch(() => null) as { url?: string, project?: string, readKey?: string, name?: string } | null
      let host: string
      try {
        host = normalizeHost(payload?.url, DEFAULT_URL)
      }
      catch (err) {
        return json({ error: err instanceof Error ? err.message : 'Invalid LogHQ URL.' }, 400)
      }
      const project = String(payload?.project ?? '').trim()
      const readKey = String(payload?.readKey ?? '').trim()
      if (!project)
        return json({ error: 'Project ID is required (for example stacks-d4c811).' }, 400)
      if (!readKey)
        return json({ error: 'Read key is required.' }, 400)

      const check = await apiGet(host, `/api/projects/${encodeURIComponent(project)}/logs?limit=1`, readKey).catch((err: unknown) => ({
        status: 0,
        ok: false,
        body: { error: err instanceof Error ? err.message : 'Could not reach LogHQ.' },
      }))
      if (!check.ok) {
        const message = check.status === 401 || check.status === 403
          ? 'LogHQ rejected that read key for this project. Verify Project ID and read key.'
          : (check.body?.error || `Could not verify LogHQ project (HTTP ${check.status || 'network'}).`)
        return json({ error: message }, check.status === 401 ? 401 : 502)
      }

      const saved = profiles.saveProfile({
        url: host,
        readKey,
        project,
        name: payload?.name?.trim() || project,
      })
      return json({ ok: true, connected: true, url: saved.url, project: saved.project, keyHint: maskKey(saved.readKey), activeProfileId: saved.id, profiles: profiles.summaries().profiles })
    }

    if (request.method === 'DELETE' && (url.pathname === '/__desktop/config' || url.pathname === '/__desktop/profiles')) {
      profiles.removeProfile(url.searchParams.get('id') || undefined)
      const list = profiles.summaries()
      return json({ ok: true, connected: Boolean(profiles.activeProfile()), activeProfileId: list.activeId, profiles: list.profiles })
    }

    if (request.method === 'POST' && url.pathname === '/__desktop/connect/start') {
      const payload = await request.json().catch(() => ({})) as { url?: string, app?: string }
      let host: string
      try {
        host = normalizeHost(payload.url, DEFAULT_URL)
      }
      catch (err) {
        return json({ error: err instanceof Error ? err.message : 'Invalid URL.' }, 400)
      }
      try {
        const res = await fetcher(`${host}/api/cli/connect`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' },
          body: JSON.stringify({ app: payload.app || 'LogHQ Desktop' }),
        })
        const body = await res.json().catch(() => null) as any
        if (!res.ok || !body?.code)
          return json({ error: body?.error || `Connect request failed (HTTP ${res.status}).` }, 502)
        return json({
          host,
          code: String(body.code),
          approveUrl: String(body.approveUrl),
          confirmCode: String(body.confirmCode ?? ''),
        })
      }
      catch (err) {
        return json({ error: err instanceof Error ? err.message : 'Could not reach LogHQ.' }, 502)
      }
    }

    if (request.method === 'GET' && url.pathname === '/__desktop/connect/poll') {
      const code = url.searchParams.get('code') ?? ''
      let host: string
      try {
        host = normalizeHost(url.searchParams.get('url'), DEFAULT_URL)
      }
      catch {
        return json({ error: 'Invalid host URL.' }, 400)
      }
      if (!code)
        return json({ error: 'Missing connect code.' }, 400)

      try {
        const res = await fetcher(`${host}/api/cli/connect/${encodeURIComponent(code)}`, {
          headers: { Accept: 'application/json' },
        })
        const body = await res.json().catch(() => null) as any
        if (res.status === 200 && body?.readKey && body?.project?.id) {
          const saved = profiles.saveProfile({
            url: host,
            readKey: String(body.readKey),
            project: String(body.project.id),
            name: body.project?.name ? String(body.project.name) : String(body.project.id),
          })
          return json({ status: 'approved', project: saved.project, activeProfileId: saved.id })
        }
        if (res.status === 202 || body?.status === 'pending')
          return json({ status: 'pending' })
        return json({ status: 'expired', error: body?.error || 'Connection request expired.' })
      }
      catch (err) {
        return json({ status: 'error', error: err instanceof Error ? err.message : 'Network error.' }, 502)
      }
    }

    if (request.method === 'GET' && url.pathname === '/__desktop/overview') {
      const conn = profiles.activeProfile()
      const list = profiles.summaries()
      if (!conn || !conn.project)
        return json({ connected: false, activeProfileId: null, profiles: list.profiles })

      const queryParams = new URLSearchParams()
      queryParams.set('limit', url.searchParams.get('limit') || '120')
      for (const param of ['level', 'channel', 'environment', 'before', 'search', 'q']) {
        const val = url.searchParams.get(param)
        if (val)
          queryParams.set(param, val)
      }

      try {
        const [usageRes, logsRes] = await Promise.all([
          apiGet(conn.url, '/api/v1/usage', conn.readKey),
          apiGet(conn.url, `/api/projects/${encodeURIComponent(conn.project)}/logs?${queryParams.toString()}`, conn.readKey),
        ])

        if (usageRes.status === 401 || logsRes.status === 401)
          return json({ connected: true, authError: true, activeProfileId: conn.id, profiles: list.profiles, error: 'LogHQ read key is invalid or expired.' }, 401)

        const usage = Array.isArray(usageRes.body) ? usageRes.body : (usageRes.body?.meters ?? [])
        const rawLogs = Array.isArray(logsRes.body?.logs) ? logsRes.body.logs : []
        const logs = rawLogs.map((row: Record<string, unknown>) => normalizeLog(row))
        const stats = summarizeLogs(logs)
        const sampledWarning = usage.some((m: any) => m.state === 'sampled' || m.state === 'exceeded')

        return json({
          connected: true,
          url: conn.url,
          project: conn.project,
          projectName: conn.name,
          keyHint: maskKey(conn.readKey),
          activeProfileId: conn.id,
          profiles: list.profiles,
          fetchedAt: new Date().toISOString(),
          usage,
          sampledWarning,
          logs,
          nextCursor: logsRes.body?.nextCursor ?? null,
          ...stats,
        })
      }
      catch (err) {
        return json({
          connected: true,
          activeProfileId: conn.id,
          profiles: list.profiles,
          error: err instanceof Error ? err.message : 'Could not fetch LogHQ stream.',
        }, 502)
      }
    }

    if (request.method === 'GET' && url.pathname.startsWith('/__desktop/logs/')) {
      const conn = profiles.activeProfile()
      if (!conn)
        return json({ error: 'Not connected.' }, 401)
      const logId = decodeURIComponent(url.pathname.slice('/__desktop/logs/'.length))
      if (!logId)
        return json({ error: 'Missing log id.' }, 400)

      try {
        const res = await apiGet(conn.url, `/api/logs/${encodeURIComponent(logId)}`, conn.readKey)
        if (!res.ok)
          return json({ error: res.body?.error || `Could not load log entry (HTTP ${res.status}).` }, res.status || 502)
        const raw = res.body?.log ?? res.body?.entry ?? res.body
        return json({ log: raw ? normalizeLog(raw) : null })
      }
      catch (err) {
        return json({ error: err instanceof Error ? err.message : 'Could not load log entry.' }, 502)
      }
    }

    return json({ error: 'not_found' }, 404)
  }

  return { handle, applyDeepLink, profiles }
}

let agent: ReturnType<typeof createLogHqDesktopAgent> | undefined

export default {
  async start({ dataDir, launch }) {
    agent = createLogHqDesktopAgent({ dataDir })
    agent.applyDeepLink(launch?.url)
  },

  async secondInstance({ url }) {
    agent?.applyDeepLink(url)
  },

  async fetch(request) {
    return agent ? agent.handle(request) : undefined
  },

  async stop() {
    agent = undefined
  },
} satisfies WebviewAgentModule
