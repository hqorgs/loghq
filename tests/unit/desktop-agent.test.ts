import { afterEach, describe, expect, it } from 'bun:test'
import { mkdtempSync, rmSync, statSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { createLogHqDesktopAgent } from '../../app/Desktop/Agent'

const dirs: string[] = []
function tempDir(): string {
  const dir = mkdtempSync(join(tmpdir(), 'loghq-desktop-test-'))
  dirs.push(dir)
  return dir
}

afterEach(() => {
  while (dirs.length > 0)
    rmSync(dirs.pop()!, { recursive: true, force: true })
})

describe('LogHQ desktop agent', () => {
  it('saves credentials 0600, aggregates log stream stats, detects sampled state, and loads detail', async () => {
    const dir = tempDir()
    const agent = createLogHqDesktopAgent({
      dataDir: dir,
      env: {},
      stacksRegistryPath: join(dir, 'stacks-hq.json'),
      fetcher: (async (input: RequestInfo | URL) => {
        const u = String(input)
        if (u.endsWith('/api/v1/usage'))
          return new Response(JSON.stringify([{ meter: 'log_lines', used: 14126, limit: 10000, period: 'month', state: 'sampled', upgradeUrl: 'https://loghq.org/pricing' }]), { status: 200 })
        if (u.includes('/api/projects/stacks-d4c811/logs')) {
          return new Response(JSON.stringify({
            logs: [
              { id: 'log_1', level: 'error', message: 'Queue worker timed out', channel: 'queue', environment: 'production', host: 'web-1', timestamp: '2026-12-04T23:50:10.000Z' },
              { id: 'log_2', level: 'info', message: 'Server booted', channel: 'http', environment: 'production', host: 'web-1', timestamp: '2026-12-04T23:49:00.000Z' },
            ],
            nextCursor: '2026-12-04T23:49:00.000Z',
          }), { status: 200 })
        }
        if (u.endsWith('/api/logs/log_1')) {
          return new Response(JSON.stringify({
            log: { id: 'log_1', level: 'error', message: 'Queue worker timed out', channel: 'queue', context: { job: 'SendReceipt', attempts: 3 } },
          }), { status: 200 })
        }
        return new Response('not found', { status: 404 })
      }) as typeof fetch,
    })

    const save = await agent.handle(new Request('http://127.0.0.1/__desktop/config', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ url: 'https://loghq.org', project: 'stacks-d4c811', readKey: 'lhq_read_secret_123456789' }),
    }))
    expect(save?.status).toBe(200)
    expect(statSync(join(dir, 'profiles.json')).mode & 0o777).toBe(0o600)

    agent.applyDeepLink('loghq://stream?level=error&q=timeout')
    const intentRes = await (await agent.handle(new Request('http://127.0.0.1/__desktop/intent'))!).json() as any
    expect(intentRes.intent).toEqual({ tab: 'stream', level: 'error', query: 'timeout' })

    const overview = await (await agent.handle(new Request('http://127.0.0.1/__desktop/overview'))!).json() as any
    expect(overview.connected).toBe(true)
    expect(overview.sampledWarning).toBe(true)
    expect(overview.counts.error).toBe(1)
    expect(overview.counts.errorRate).toBe(50)
    expect(overview.nextCursor).toBe('2026-12-04T23:49:00.000Z')

    const detail = await (await agent.handle(new Request('http://127.0.0.1/__desktop/logs/log_1'))!).json() as any
    expect(detail.log.context.job).toBe('SendReceipt')
  })
})
