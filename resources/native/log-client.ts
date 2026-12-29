import type { LocalDiscoverySnapshot } from './desktop-sync'
import {
  deleteLocalProject,
  fetchLocalDiscoverySnapshot,
  notifyOtherWindows,
  openNativeSettingsWindow,
  postSaveLocalProject,
  postSelectLocalProject,
  readCraftStorage,
  saveDesktopDiscoverySettings,
  writeCraftStorage,
} from './desktop-sync'

export interface LogProfile {
  id: string
  name: string
  url: string
  project: string
  readKey: string
  source?: 'saved' | 'stacks' | 'env'
  localPath?: string
  envFile?: string
  createdAt: string
}

export interface LogEntry {
  id: string
  level: string
  message: string
  channel: string
  environment: string
  host: string
  timestamp: string
}

export interface LogUsageMeter {
  label: string
  used: number
  limit: number | null
}

export interface LogConnectSession {
  host: string
  code: string
  approveUrl: string
}

export const DEFAULT_LOG_URL = 'https://loghq.org'
const STORAGE_KEY = 'loghq.native.profiles.v1'

interface StoredProfiles {
  activeId: string
  profiles: LogProfile[]
}

function craftHandle(): any {
  return (globalThis as Record<string, any>).craft ?? null
}

function readRawStorage(key: string): string | null {
  return readCraftStorage(key)
}

function writeRawStorage(key: string, value: string): void {
  writeCraftStorage(key, value)
}

export function normalizeLogHost(raw: string | undefined | null): string {
  const trimmed = String(raw ?? '').trim() || DEFAULT_LOG_URL
  const withProto = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`
  const parsed = new URL(withProto)
  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:')
    throw new Error('URL must start with https:// or http://')
  return parsed.origin
}

export function maskLogKey(key: string): string {
  const k = key.trim()
  if (k.length <= 12)
    return k ? `${k.slice(0, 4)}...` : ''
  return `${k.slice(0, 10)}...${k.slice(-4)}`
}

export function loadProfiles(): StoredProfiles {
  const raw = readRawStorage(STORAGE_KEY)
  if (!raw)
    return { activeId: '', profiles: [] }
  try {
    const parsed = JSON.parse(raw) as Partial<StoredProfiles>
    const profiles = Array.isArray(parsed.profiles) ? parsed.profiles.filter(p => p && p.id && p.url && p.readKey) : []
    const activeId = parsed.activeId && profiles.some(p => p.id === parsed.activeId)
      ? parsed.activeId
      : (profiles[0]?.id ?? '')
    return { activeId, profiles }
  }
  catch {
    return { activeId: '', profiles: [] }
  }
}

const profileListeners = new Set<() => void>()

function emitProfileChange(): void {
  for (const listener of profileListeners) {
    try {
      listener()
    }
    catch {}
  }
}

export function onProfileChange(listener: () => void): () => void {
  profileListeners.add(listener)
  return () => profileListeners.delete(listener)
}

export function saveProfiles(store: StoredProfiles): void {
  writeRawStorage(STORAGE_KEY, JSON.stringify(store))
  emitProfileChange()
}

export function activeProfile(): LogProfile | null {
  const store = loadProfiles()
  return store.profiles.find(p => p.id === store.activeId) ?? store.profiles[0] ?? null
}

export function upsertProfile(input: { url: string, project: string, readKey: string, name?: string }): LogProfile {
  const url = normalizeLogHost(input.url)
  const project = input.project.trim()
  const readKey = input.readKey.trim()
  const name = (input.name ?? '').trim() || project || new URL(url).hostname
  const store = loadProfiles()
  const existing = store.profiles.find(p => p.url === url && p.project === project)
  if (existing) {
    existing.readKey = readKey
    existing.name = name
    existing.source = 'saved'
    store.activeId = existing.id
    saveProfiles(store)
    void postSaveLocalProject({ url, project, readKey, name })
    notifyOtherWindows({ type: 'hq:sync', reason: 'saved' })
    return existing
  }
  const created: LogProfile = {
    id: `lhq-${Date.now().toString(36)}`,
    name,
    url,
    project,
    readKey,
    source: 'saved',
    createdAt: new Date().toISOString(),
  }
  store.profiles.push(created)
  store.activeId = created.id
  saveProfiles(store)
  void postSaveLocalProject({ url, project, readKey, name })
  notifyOtherWindows({ type: 'hq:sync', reason: 'saved' })
  return created
}

export function selectProfile(id: string): LogProfile | null {
  const store = loadProfiles()
  const target = store.profiles.find(p => p.id === id)
  if (!target)
    return null
  store.activeId = target.id
  saveProfiles(store)
  void postSelectLocalProject(target.id)
  notifyOtherWindows({ type: 'hq:sync', reason: 'selected' })
  return target
}

export function removeProfile(id?: string): void {
  const store = loadProfiles()
  const targetId = id || store.activeId
  store.profiles = store.profiles.filter(p => p.id !== targetId)
  store.activeId = store.profiles[0]?.id ?? ''
  saveProfiles(store)
  if (targetId)
    void deleteLocalProject(targetId)
  notifyOtherWindows({ type: 'hq:sync', reason: 'removed' })
}

function mergeDiscoveredProfiles(snapshot: LocalDiscoverySnapshot): StoredProfiles {
  const existing = loadProfiles()
  const manualOnly = existing.profiles.filter(p => !p.source || p.source === 'saved')
  const merged: LogProfile[] = []
  const seen = new Set<string>()

  for (const raw of snapshot.profiles) {
    if (!raw.url || !raw.readKey || !raw.project)
      continue
    const key = `${raw.url}|${raw.project}`
    if (seen.has(key))
      continue
    seen.add(key)
    merged.push({
      id: raw.id,
      name: raw.name,
      url: raw.url,
      project: raw.project,
      readKey: raw.readKey,
      source: raw.source ?? 'env',
      localPath: raw.localPath,
      envFile: raw.envFile,
      createdAt: raw.updatedAt || raw.createdAt || new Date().toISOString(),
    })
  }
  for (const p of manualOnly) {
    const key = `${p.url}|${p.project}`
    if (seen.has(key))
      continue
    seen.add(key)
    merged.push({ ...p, source: 'saved' })
  }

  const preferredId = existing.activeId && merged.some(p => p.id === existing.activeId)
    ? existing.activeId
    : (snapshot.activeProfileId && merged.some(p => p.id === snapshot.activeProfileId)
        ? snapshot.activeProfileId
        : (merged[0]?.id ?? ''))

  const next: StoredProfiles = { activeId: preferredId, profiles: merged }
  saveProfiles(next)
  return next
}

export async function syncLocalLogProjects(forceRescan = false): Promise<{
  store: StoredProfiles
  snapshot: LocalDiscoverySnapshot
}> {
  const snapshot = await fetchLocalDiscoverySnapshot(forceRescan)
  if (!snapshot.agentAvailable)
    return { store: loadProfiles(), snapshot }
  return { store: mergeDiscoveredProfiles(snapshot), snapshot }
}

export async function updateLogDiscoverySettings(input: {
  autoScan?: boolean
  scanRoots?: string[]
  refreshIntervalSec?: number
  resetRoots?: boolean
}): Promise<{ store: StoredProfiles, snapshot: LocalDiscoverySnapshot }> {
  const snapshot = await saveDesktopDiscoverySettings(input)
  const store = snapshot.agentAvailable ? mergeDiscoveredProfiles(snapshot) : loadProfiles()
  notifyOtherWindows({ type: 'hq:sync', reason: 'settings' })
  return { store, snapshot }
}

export function openLogSettings(pane?: string): boolean {
  return openNativeSettingsWindow('LogHQ', pane)
}

export function triggerHaptic(kind: 'selection' | 'success' | 'error' = 'selection'): void {
  try {
    const haptics = craftHandle()?.haptics
    if (!haptics)
      return
    if (kind === 'selection' && haptics.selection)
      haptics.selection()
    else if (kind === 'success' && haptics.notification)
      haptics.notification('success')
    else if (kind === 'error' && haptics.notification)
      haptics.notification('error')
  }
  catch {}
}

export function openExternalUrl(url: string): void {
  try {
    const parsed = new URL(String(url ?? '').trim())
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:')
      return
    const safeUrl = parsed.toString()
    const craft = craftHandle()
    if (craft?.browser?.open) {
      craft.browser.open(safeUrl)
      return
    }
    if (craft?.shell?.openExternal) {
      craft.shell.openExternal(safeUrl)
      return
    }
    if (typeof window !== 'undefined' && window.open)
      window.open(safeUrl, '_blank', 'noopener,noreferrer')
  }
  catch {}
}

export function readEventText(e: unknown): string {
  if (typeof e === 'string')
    return e
  const obj = e as { value?: string, text?: string, target?: { value?: string } } | null
  return String(obj?.value ?? obj?.text ?? obj?.target?.value ?? '')
}

async function apiGet(host: string, path: string, readKey: string, fetcher: typeof fetch = globalThis.fetch): Promise<{ ok: boolean, status: number, body: any }> {
  const res = await fetcher(`${host}${path}`, {
    headers: { Authorization: `Bearer ${readKey}`, Accept: 'application/json' },
  })
  const body = await res.json().catch(() => null)
  return { ok: res.ok, status: res.status, body }
}

export function normalizeLog(raw: Record<string, unknown>): LogEntry {
  return {
    id: String(raw.id ?? ''),
    level: String(raw.level ?? 'info').toLowerCase(),
    message: String(raw.message ?? ''),
    channel: String(raw.channel ?? 'app'),
    environment: String(raw.environment ?? 'production'),
    host: String(raw.host ?? ''),
    timestamp: String(raw.timestamp ?? raw.created_at ?? ''),
  }
}

export function parseUsageMeters(payload: any): LogUsageMeter[] {
  const list = Array.isArray(payload?.meters) ? payload.meters : (Array.isArray(payload?.usage) ? payload.usage : null)
  if (!list)
    return []
  return list.map((m: any) => ({
    label: String(m.label ?? m.name ?? m.key ?? 'Meter'),
    used: Number(m.used ?? m.current ?? 0) || 0,
    limit: m.limit != null ? Number(m.limit) : null,
  }))
}

export async function verifyAndSaveKey(
  urlInput: string,
  project: string,
  readKey: string,
  name?: string,
  fetcher: typeof fetch = globalThis.fetch,
): Promise<{ profile: LogProfile }> {
  const host = normalizeLogHost(urlInput)
  const proj = project.trim()
  const key = readKey.trim()
  if (!proj)
    throw new Error('Project slug is required.')
  if (!key)
    throw new Error('LogHQ read key is required.')
  const check = await apiGet(host, `/api/projects/${encodeURIComponent(proj)}/logs?limit=1`, key, fetcher)
  if (!check.ok) {
    if (check.status === 401)
      throw new Error('LogHQ rejected that read key.')
    throw new Error(check.body?.error || `Could not reach LogHQ (HTTP ${check.status}).`)
  }
  return { profile: upsertProfile({ url: host, project: proj, readKey: key, name }) }
}

export async function startBrowserConnect(
  urlInput: string,
  appLabel = 'LogHQ Native',
  fetcher: typeof fetch = globalThis.fetch,
): Promise<LogConnectSession> {
  const host = normalizeLogHost(urlInput)
  const res = await fetcher(`${host}/api/cli/connect`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' },
    body: JSON.stringify({ app: appLabel }),
  })
  const body = await res.json().catch(() => null) as any
  if (!res.ok || !body?.code)
    throw new Error(body?.error || `Connect request failed (HTTP ${res.status}).`)
  const code = String(body.code)
  return { host, code, approveUrl: String(body.approveUrl || `${host}/connect/${code}`) }
}

export async function pollBrowserConnect(
  session: LogConnectSession,
  fetcher: typeof fetch = globalThis.fetch,
): Promise<{ status: 'pending' | 'approved' | 'expired', profile?: LogProfile }> {
  const res = await fetcher(`${session.host}/api/cli/connect/${encodeURIComponent(session.code)}`, {
    headers: { Accept: 'application/json' },
  })
  const body = await res.json().catch(() => null) as any
  if (!res.ok)
    return { status: res.status === 404 || res.status === 410 ? 'expired' : 'pending' }
  const readKey = String(body?.readKey || body?.read_key || body?.token || '').trim()
  if (readKey) {
    const project = String(body?.project || body?.projectSlug || 'default')
    const profile = upsertProfile({
      url: session.host,
      project,
      readKey,
      name: body?.projectName || body?.teamName || project,
    })
    return { status: 'approved', profile }
  }
  return { status: body?.status === 'expired' ? 'expired' : 'pending' }
}

export async function fetchLogDashboard(
  profile: LogProfile,
  level = 'all',
  fetcher: typeof fetch = globalThis.fetch,
): Promise<{ logs: LogEntry[], usage: LogUsageMeter[], counts: { total: number, error: number, warn: number, info: number }, fetchedAt: string }> {
  const qs = level !== 'all' ? `?limit=80&level=${encodeURIComponent(level)}` : '?limit=80'
  const [logsRes, usageRes] = await Promise.all([
    apiGet(profile.url, `/api/projects/${encodeURIComponent(profile.project)}/logs${qs}`, profile.readKey, fetcher),
    apiGet(profile.url, '/api/v1/usage', profile.readKey, fetcher).catch(() => ({ ok: false, status: 0, body: null })),
  ])
  if (!logsRes.ok)
    throw new Error(logsRes.body?.error || `LogHQ returned HTTP ${logsRes.status}.`)
  const rawList = Array.isArray(logsRes.body) ? logsRes.body : (Array.isArray(logsRes.body?.logs) ? logsRes.body.logs : [])
  const logs: LogEntry[] = rawList.map((item: any) => normalizeLog(item))
  const error = logs.filter(l => ['error', 'fatal', 'critical'].includes(l.level)).length
  const warn = logs.filter(l => ['warn', 'warning'].includes(l.level)).length
  const info = logs.length - error - warn
  return {
    logs,
    usage: usageRes.ok ? parseUsageMeters(usageRes.body) : [],
    counts: { total: logs.length, error, warn, info },
    fetchedAt: new Date().toLocaleTimeString(),
  }
}

export async function fetchLogDetail(
  profile: LogProfile,
  logId: string,
  fetcher: typeof fetch = globalThis.fetch,
): Promise<{ entry: LogEntry | null, contextJson: string }> {
  const res = await apiGet(profile.url, `/api/logs/${encodeURIComponent(logId)}`, profile.readKey, fetcher)
  if (!res.ok)
    throw new Error(res.body?.error || `Could not load log detail (HTTP ${res.status}).`)
  const raw = res.body?.log ?? res.body ?? null
  const entry = raw ? normalizeLog(raw) : null
  const ctx = raw?.context ?? raw?.metadata ?? raw?.extra ?? raw?.payload ?? null
  let contextJson = ''
  if (typeof ctx === 'string')
    contextJson = ctx
  else if (ctx && typeof ctx === 'object')
    contextJson = JSON.stringify(ctx, null, 2)
  return { entry, contextJson }
}

export function formatRelativeTime(iso: string | null | undefined): string {
  if (!iso)
    return 'just now'
  const ts = Date.parse(iso)
  if (Number.isNaN(ts))
    return iso
  const sec = Math.max(0, Math.round((Date.now() - ts) / 1000))
  if (sec < 60)
    return `${sec}s ago`
  const min = Math.round(sec / 60)
  if (min < 60)
    return `${min}m ago`
  const hr = Math.round(min / 60)
  if (hr < 24)
    return `${hr}h ago`
  return `${Math.round(hr / 24)}d ago`
}

export function formatCount(n: number): string {
  if (n >= 1_000_000)
    return `${(n / 1_000_000).toFixed(1)}M`
  if (n >= 1_000)
    return `${(n / 1_000).toFixed(1)}k`
  return String(n)
}
