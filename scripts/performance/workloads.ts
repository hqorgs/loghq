import assert from 'node:assert/strict'
import type { Workload } from './run'

export async function workloads(root: string): Promise<Workload[]> {
  const { normalizeBatch } = await import(`${root}/app/Logs/normalize.ts`)
  const entries = Array.from({ length: 500 }, (_, n) => ({ message: `Request ${n} completed`, level: 'info', context: { route: '/api/items', duration: n, tags: ['api', 'test'] } }))
  const context = { projectId: 'benchmark', receivedAt: '2026-01-01T00:00:00.000Z', newId: () => 'benchmark-id' }
  const run = () => normalizeBatch({ logs: entries }, context)
  return [{ name: 'normalize 500 structured logs', run, verify: () => { assert.equal(run().rows.length, 500) } }]
}
