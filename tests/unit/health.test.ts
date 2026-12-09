/**
 * The health endpoint loghq exposes, registered via native `route.health()`.
 */
import { describe, expect, it } from 'bun:test'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { createStacksRouter } from '@stacksjs/router'

const ROOT = join(import.meta.dir, '../..')

describe('native route.health() for loghq', () => {
  it('registers /api/health, /api/health/live, /api/health/ready, and /health via route.health()', () => {
    const logRoutes = readFileSync(join(ROOT, 'routes/logs.ts'), 'utf8')
    expect(logRoutes).toContain('route.health({ app: \'loghq\', aliasPaths: [\'/health\'] })')
  })

  it('answers with app identity and no-store cache headers', async () => {
    const router = createStacksRouter()
    router.health({ app: 'loghq', aliasPaths: ['/health'] })

    const liveRes = await router.handleRequest(new Request('http://localhost/api/health/live'))
    expect(liveRes.status).toBe(200)
    expect(liveRes.headers.get('cache-control')).toBe('no-store')
    expect((await liveRes.json() as { app?: string }).app).toBe('loghq')

    const aliasRes = await router.handleRequest(new Request('http://localhost/health'))
    expect([200, 503]).toContain(aliasRes.status)
    expect(aliasRes.headers.get('cache-control')).toBe('no-store')
    expect((await aliasRes.json() as { app?: string }).app).toBe('loghq')
  })
})
