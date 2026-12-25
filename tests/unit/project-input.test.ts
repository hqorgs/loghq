import { afterAll, describe, expect, mock, test } from 'bun:test'

// The project handlers check input after the caller is known to own the
// project and before any query that depends on it. Stand in for those two
// steps so the checks can be driven without a database: every caller is user
// 7, user 7 owns every project, and any other query throws so a request that
// gets past its input check is easy to spot.
const PAST_THE_CHECK = 'reached the database past the input check'
const realAuth = await import('../../app/Support/request-auth')
const realDatabase = await import('@stacksjs/database')
mock.module('../../app/Support/request-auth', () => ({ ...realAuth, userFromRequest: async () => ({ id: 7, email: 'owner@example.com' }) }))
// An empty target, so the proxy may answer `unsafe` differently from the
// real client, which defines it as read-only.
const realDb = realDatabase.db as unknown as Record<PropertyKey, unknown>
const fakeDb = new Proxy({}, {
  get(_target, key) {
    if (key === 'unsafe') {
      return async (sql: string) => {
        if (/FROM projects WHERE id = \$1 AND owner_id = \$2/.test(sql))
          return [{ '?column?': 1 }]
        throw new Error(PAST_THE_CHECK)
      }
    }
    const value = realDb[key]
    return typeof value === 'function' ? (value as (...args: unknown[]) => unknown).bind(realDb) : value
  },
})
mock.module('@stacksjs/database', () => ({ ...realDatabase, db: fakeDb }))
afterAll(() => {
  mock.module('../../app/Support/request-auth', () => realAuth)
  mock.module('@stacksjs/database', () => realDatabase)
})

const { handleProject } = await import('../../app/Projects/http')

function request(body: unknown) {
  return { jsonBody: body, params: { projectId: 'p_1' }, headers: new Headers() } as never
}

async function answer(operation: string, body: unknown): Promise<string> {
  try {
    const res = await handleProject(request(body), operation as never)
    return `${res.status} ${await res.text()}`
  }
  catch (error) {
    return (error as Error).message
  }
}

describe('project input checks', () => {
  test('a project needs a name of at most 255 characters', async () => {
    expect(await answer('create', {})).toBe('400 {"error":"Project name is required."}')
    expect(await answer('create', { name: '   ' })).toBe('400 {"error":"Project name is required."}')
    expect(await answer('create', { name: 'x'.repeat(256) })).toBe('400 {"error":"Project name is too long."}')
    expect(await answer('create', { name: ` ${'x'.repeat(255)} ` })).toBe(PAST_THE_CHECK)
  })

  test('an invite needs a valid address, then a short one', async () => {
    for (const email of [undefined, '', 'nope', 'a@b'])
      expect(await answer('members.invite', { email })).toBe('400 {"error":"Enter a valid email address."}')
    expect(await answer('members.invite', { email: `${'a'.repeat(250)}@example.com` })).toBe('400 {"error":"Email is too long."}')
    expect(await answer('members.invite', { email: ' New@Example.com ' })).toBe(PAST_THE_CHECK)
  })

  test('an alert channel is slack or discord, in any case', async () => {
    for (const type of [undefined, '', 'teams', 'email'])
      expect(await answer('channels.create', { type, webhook_url: 'https://hooks.slack.com/services/x' })).toBe('400 {"error":"Channel type must be slack or discord."}')
    expect(await answer('channels.create', { type: 'Slack', webhook_url: '' })).not.toContain('Channel type must be')
  })
})
