import { describe, expect, it } from 'bun:test'
import { fetchLogDashboard, formatCount, maskLogKey, normalizeLogHost, verifyAndSaveKey } from '../../resources/native/log-client'

describe('LogHQ native client', () => {
  it('normalizes hosts and masks keys', () => {
    expect(normalizeLogHost('loghq.org')).toBe('https://loghq.org')
    expect(maskLogKey('lhq_read_1234567890abcd')).toBe('lhq_read_1...abcd')
    expect(formatCount(5300)).toBe('5.3k')
  })

  it('verifies project key and fetches log stream', async () => {
    const fetcher = (async (input: string | URL | Request) => {
      const url = String(input)
      if (url.includes('/api/projects/api/logs')) {
        return Response.json([
          { id: '1', level: 'error', message: 'Connection reset', channel: 'http', environment: 'production' },
          { id: '2', level: 'info', message: 'Boot ok', channel: 'app', environment: 'production' },
        ])
      }
      if (url.endsWith('/api/v1/usage'))
        return Response.json({ meters: [{ label: 'Logs', used: 900, limit: 100000 }] })
      return new Response('Not found', { status: 404 })
    }) as typeof fetch

    const saved = await verifyAndSaveKey('https://loghq.org', 'api', 'lhq_read_secret1234', 'API', fetcher)
    const dash = await fetchLogDashboard(saved.profile, 'all', fetcher)
    expect(dash.counts.error).toBe(1)
    expect(dash.counts.total).toBe(2)
  })
})
