/**
 * Signing in, signing up, signing out.
 *
 * Login, register, the two-factor step and logout are the framework's actions
 * (routes/auth.ts). Nothing here imports one: every test goes through the
 * router, so it proves what this app contributes to them, which is the session
 * policy in config/auth.ts, the routes with their limits and the honeypot in
 * front of register, and the helpers that read the cookie back
 * (app/Support/request-auth.ts).
 */
import { afterAll, beforeAll, beforeEach, describe, expect, test } from 'bun:test'
import { authCookieName, enableTwoFactor, generateTwoFactorRecoveryCodes, generateTwoFactorSecret, generateTwoFactorToken } from '@stacksjs/auth'
import { db } from '@stacksjs/database'
import { confirmationCode } from '@stacksjs/hq/service'
import { resetRateLimiters } from '@stacksjs/router'
import { featureTest } from '@stacksjs/testing'
import { refreshDatabase } from '@stacksjs/testing/database'
import { sessionUser, userFromRequest } from '../../app/Support/request-auth'
import { authAnswerMessage } from '../../resources/functions/auth-answer'

const stamp = Date.now()
const email = `auth-${stamp}@loghq.test`
const password = 'a-long-enough-passphrase'

const WEEK_SECONDS = 7 * 24 * 60 * 60
const MONTH_SECONDS = 30 * 24 * 60 * 60

/** What the register page's `createHoneypot()` sends for a person. */
const person = { _hp: '', _renderedMs: 9000 }

interface Answer {
  status: number
  headers?: { get?: (name: string) => string | null }
  json: () => Promise<unknown>
}

async function userId(address: string): Promise<number> {
  const rows = await db.unsafe(`SELECT id FROM users WHERE email = $1`, [address]) as Array<{ id: number }>
  return Number(rows[0]?.id ?? 0)
}

// The run's own SQLite file (tests/setup.ts), migrated here. Nothing below
// touches a database anybody uses.
beforeAll(async () => {
  await refreshDatabase()
})

// The routes take five a minute from one address, and this file is one
// address asking more often than that. The limits are the router's and are not
// what is being tested; that the routes carry them is pinned at the bottom.
beforeEach(() => resetRateLimiters())
afterAll(() => resetRateLimiters())

/** The whole Set-Cookie value for the session, if the response wrote one. */
function sessionCookie(res: Answer): string {
  const raw = res.headers?.get?.('set-cookie') ?? ''
  return raw.includes(`${authCookieName()}=`) ? raw : ''
}

/** `auth-token=<token>`, the part a browser sends back. */
function cookiePair(res: Answer): string {
  return sessionCookie(res).split(';')[0] ?? ''
}

function tokenIn(res: Answer): string {
  return decodeURIComponent(cookiePair(res).split('=')[1] ?? '')
}

function maxAge(res: Answer): number {
  return Number(/Max-Age=(\d+)/.exec(sessionCookie(res))?.[1] ?? Number.NaN)
}

/** Seconds from now until the newest token row for this account expires. */
async function tokenLifetime(address: string): Promise<number> {
  const rows = await db.unsafe(
    `SELECT expires_at FROM oauth_access_tokens WHERE user_id = $1 ORDER BY id DESC LIMIT 1`,
    [await userId(address)],
  ) as Array<{ expires_at: string }>
  const stored = String(rows[0]?.expires_at ?? '')
  const at = new Date(stored.includes('T') ? stored : `${stored.replace(' ', 'T')}Z`).getTime()
  return Math.round((at - Date.now()) / 1000)
}

/** Within a minute of the lifetime: issuance and this check are not one instant. */
function near(seconds: number, lifetime: number): boolean {
  return Math.abs(seconds - lifetime) <= 60
}

function signUp(body: Record<string, unknown>): Promise<Answer> {
  return featureTest().post('/api/auth/register', { ...person, ...body }) as Promise<Answer>
}

function signIn(body: Record<string, unknown>): Promise<Answer> {
  return featureTest().post('/api/auth/login', body) as Promise<Answer>
}

describe('POST /api/auth/register', () => {
  let registered: Answer
  let body: Record<string, unknown>

  test('creates the account and opens a session', async () => {
    registered = await signUp({ name: 'Auth Tester', email, password })
    body = await registered.json() as Record<string, unknown>

    expect(registered.status).toBe(200)
    expect(sessionCookie(registered)).toContain(`${authCookieName()}=`)
    // What register.stx reads before it moves on.
    expect(String(body.token ?? '')).not.toBe('')
  })

  test('the session cookie is auth-token, HttpOnly, SameSite=Lax, site-wide', () => {
    const cookie = sessionCookie(registered)
    expect(authCookieName()).toBe('auth-token')
    expect(cookie.startsWith('auth-token=')).toBeTrue()
    // The session credential is never reachable from a page script: there is
    // no client token anywhere in this app (resources/stores/session.ts).
    expect(cookie).toContain('HttpOnly')
    expect(cookie).toContain('SameSite=Lax')
    expect(cookie).toContain('Path=/')
    expect(cookie).not.toContain('Domain=')
    // The suite runs as a local environment, where the app is plain http.
    // tests/unit/browser-session.test.ts covers the production side.
    expect(cookie).not.toContain('Secure')
  })

  test('the session lasts a week, in the cookie and in the token row alike', async () => {
    // Signing up has no "keep me signed in" box, so it is the baseline.
    expect(near(maxAge(registered), WEEK_SECONDS)).toBeTrue()
    expect(near(await tokenLifetime(email), WEEK_SECONDS)).toBeTrue()
  })

  test('the cookie it wrote is one the rest of the app reads as that person', async () => {
    // sessionUser is what every server-rendered page and the auth middleware
    // resolve the cookie with.
    const found = await sessionUser(tokenIn(registered)) as { id?: number } | null
    expect(Number(found?.id)).toBe(await userId(email))

    // userFromRequest finds it in a request's Cookie header, among others.
    const request = new Request('http://loghq.test/', { headers: { cookie: `theme=dark; ${cookiePair(registered)}; other=1` } })
    expect(Number((await userFromRequest(request) as { id?: number } | null)?.id)).toBe(await userId(email))
    expect(await userFromRequest(new Request('http://loghq.test/', { headers: { cookie: 'theme=dark' } }))).toBeNull()

    const me = await featureTest().withHeaders({ cookie: cookiePair(registered) }).get('/api/me') as Answer
    expect(me.status).toBe(200)
    expect(((await me.json()) as { user: { email: string } }).user.email).toBe(email)
  })

  test('hands the browser no refresh token', () => {
    expect(body.refresh_token).toBeUndefined()
  })

  test('creates the account and nothing else: no project, no team', async () => {
    // Where a new account lands (/projects/new, or the dashboard for an
    // invited person) is the page's decision. Registering writes one row.
    const id = await userId(email)
    const row = (await db.unsafe(`SELECT name, password FROM users WHERE id = $1`, [id]))?.[0] as { name: string, password: string }
    expect(row?.name).toBe('Auth Tester')
    expect(row.password).not.toBe(password)
    expect(row.password.length).toBeGreaterThan(20)

    const projects = await db.unsafe(`SELECT id FROM projects WHERE owner_id = $1`, [id]) as unknown[]
    expect(projects.length).toBe(0)
  })

  test('the email is stored lowercased, so sign-in finds the same row', async () => {
    const mixed = `Mixed-${stamp}@LogHQ.test`
    const res = await signUp({ name: 'Mixed Case', email: mixed, password })
    expect(res.status).toBe(200)
    expect(await userId(mixed.toLowerCase())).toBeGreaterThan(0)
  })

  test('a second account with the same email is refused without saying why', async () => {
    const res = await signUp({ name: 'Impostor', email, password })
    // Not a 409 and not "that email is taken": that answer is a way to test
    // whether an address has an account here.
    expect(res.status).toBe(422)
    expect(sessionCookie(res)).toBe('')
    expect(String((await res.json() as { message?: string }).message ?? '')).not.toContain('already')
  })

  test('a password under eight characters is refused, says the rule, and writes nothing', async () => {
    const address = `short-${stamp}@loghq.test`
    const res = await signUp({ name: 'Short', email: address, password: 'seven77' })
    const answer = await res.json() as { errors?: { password?: string[] } }

    expect(res.status).toBe(422)
    // The sentence register.stx shows (resources/functions/auth-answer.ts),
    // and not the "Validation failed" the body's message says.
    expect(String(answer.errors?.password?.[0] ?? '')).toContain('8')
    expect(authAnswerMessage(answer, '')).toBe(String(answer.errors?.password?.[0]))
    expect(sessionCookie(res)).toBe('')
    expect(await userId(address)).toBe(0)
  })

  test('missing fields are refused', async () => {
    const res = await signUp({ email: `nope-${stamp}@loghq.test` })
    expect(res.status).toBe(422)
    expect(await userId(`nope-${stamp}@loghq.test`)).toBe(0)
  })

  test('something that is not an email is refused', async () => {
    const res = await signUp({ name: 'Not Email', email: 'not-an-email', password })
    expect(res.status).toBe(422)
  })

  test('a name carrying a link is refused before anything is written', async () => {
    // Signup spam: a victim's address registered under a name that is an
    // advert, so that any mail greeting the account delivers it.
    const names = [
      '💰Rekor 70.000 TL bonus! Ucretsiz hesabini ac ve parayi aninda katla! https://bit.ly/4gqgm1l 💰',
      'Free bonus at www.example-casino.ru',
      'claim example.ru/bonus',
    ]
    for (const [index, name] of names.entries()) {
      const address = `spam${index}-${stamp}@loghq.test`
      const res = await signUp({ name, email: address, password })

      expect(res.status).toBe(422)
      expect(authAnswerMessage(await res.json(), '')).toContain('link')
      expect(sessionCookie(res)).toBe('')
      expect(await userId(address)).toBe(0)
    }
  })

  test('a filled trap field is refused', async () => {
    const address = `trap-${stamp}@loghq.test`
    const res = await signUp({ name: 'Trap Filler', email: address, password, _hp: 'http://spam.example' })
    expect(res.status).toBe(422)
    expect(await userId(address)).toBe(0)
  })

  test('no welcome email is wired to it', async () => {
    // Registering sends nothing today. The framework's action dispatches
    // `user:registered`; app/Events.ts says why nothing listens.
    const events = (await import('../../app/Events')).default as Record<string, unknown>
    expect(events['user:registered']).toBeUndefined()
  })
})

describe('POST /api/auth/login', () => {
  test('the right password opens a week-long session', async () => {
    const res = await signIn({ email, password, remember: '0' })
    const body = await res.json() as Record<string, unknown>

    expect(res.status).toBe(200)
    expect(sessionCookie(res)).toContain('HttpOnly')
    expect(sessionCookie(res)).toContain('SameSite=Lax')
    expect(near(maxAge(res), WEEK_SECONDS)).toBeTrue()
    expect(near(await tokenLifetime(email), WEEK_SECONDS)).toBeTrue()
    expect(body.refresh_token).toBeUndefined()
    // What login.stx reads before it moves on.
    expect(String(body.token ?? '')).not.toBe('')
  })

  test('"Keep me signed in" makes it 30 days, in the cookie and in the token row alike', async () => {
    // '1' is what login.stx sends for a checked box.
    const res = await signIn({ email, password, remember: '1' })

    expect(res.status).toBe(200)
    expect(near(maxAge(res), MONTH_SECONDS)).toBeTrue()
    expect(near(await tokenLifetime(email), MONTH_SECONDS)).toBeTrue()
  })

  test('no box at all is the week, not the month', async () => {
    const res = await signIn({ email, password })
    expect(near(maxAge(res), WEEK_SECONDS)).toBeTrue()
  })

  test('the email is not case sensitive', async () => {
    const res = await signIn({ email: email.toUpperCase(), password })
    expect(res.status).toBe(200)
  })

  test('a wrong password is refused without a session', async () => {
    const res = await signIn({ email, password: 'not-the-passphrase' })

    expect(res.status).toBe(401)
    expect(sessionCookie(res)).toBe('')
  })

  test('an unknown account is refused in exactly the same words', async () => {
    // A different message, or a different status, turns this endpoint into a
    // way to test whether an address has an account here.
    const wrong = await signIn({ email, password: 'not-the-passphrase' })
    const unknown = await signIn({ email: `ghost-${stamp}@loghq.test`, password })

    expect(unknown.status).toBe(wrong.status)
    expect((await unknown.json() as { message: string }).message).toBe((await wrong.json() as { message: string }).message)
  })

  test('a short password is not told it is too short', async () => {
    // The length rule is for setting a password. Applied to signing in it
    // would lock out whoever set theirs under an older rule.
    const res = await signIn({ email, password: 'short' })
    expect(res.status).toBe(401)
  })
})

describe('POST /api/auth/verify-two-factor-login', () => {
  const account = `twofa-${stamp}@loghq.test`
  // An authenticator code is good once per 30 second step and turning 2FA on
  // spends the current one, so each sign-in below presents a recovery code,
  // which the same action accepts and which is also single use.
  let codes: string[] = []
  const nextCode = (): string => codes.shift() ?? ''

  beforeAll(async () => {
    resetRateLimiters()
    const res = await signUp({ name: 'Two Factor', email: account, password })
    expect(res.status).toBe(200)
    const secret = generateTwoFactorSecret()
    expect(await enableTwoFactor(await userId(account), secret, await generateTwoFactorToken(secret))).toBeTrue()
    codes = await generateTwoFactorRecoveryCodes(await userId(account))
    expect(codes.length).toBeGreaterThan(3)
  })

  test('the password alone opens no session, only a challenge', async () => {
    const res = await signIn({ email: account, password })
    const body = await res.json() as { requires_two_factor?: boolean, challenge_token?: string, access_token?: string, token?: string }

    // 200, like a completed sign-in. login.stx tells them apart by the body,
    // which is why it looks for the challenge before it goes anywhere.
    expect(res.status).toBe(200)
    expect(body.requires_two_factor).toBeTrue()
    expect(String(body.challenge_token ?? '')).not.toBe('')
    expect(body.access_token).toBeUndefined()
    expect(body.token).toBeUndefined()
    expect(sessionCookie(res)).toBe('')
  })

  test('the code completes it, and keeps the 30 days chosen at step one', async () => {
    const first = await (await signIn({ email: account, password, remember: '1' })).json() as { challenge_token: string }
    // No `remember` here: the choice rides on the challenge.
    const res = await featureTest().post('/api/auth/verify-two-factor-login', {
      challenge_token: first.challenge_token,
      code: nextCode(),
    }) as Answer

    expect(res.status).toBe(200)
    expect(sessionCookie(res)).toContain('HttpOnly')
    expect(near(maxAge(res), MONTH_SECONDS)).toBeTrue()
    expect(near(await tokenLifetime(account), MONTH_SECONDS)).toBeTrue()
  })

  test('without the box it is the week, whatever the code step asks for', async () => {
    const first = await (await signIn({ email: account, password })).json() as { challenge_token: string }
    const res = await featureTest().post('/api/auth/verify-two-factor-login', {
      challenge_token: first.challenge_token,
      code: nextCode(),
      remember: '1',
    }) as Answer

    expect(res.status).toBe(200)
    expect(near(maxAge(res), WEEK_SECONDS)).toBeTrue()
  })

  test('a wrong code is refused and spends the challenge', async () => {
    const first = await (await signIn({ email: account, password })).json() as { challenge_token: string }
    const wrong = await featureTest().post('/api/auth/verify-two-factor-login', { challenge_token: first.challenge_token, code: '000000' }) as Answer
    expect(wrong.status).toBe(401)
    expect(sessionCookie(wrong)).toBe('')

    // The right code afterwards does not rescue it: start again from sign-in.
    const retry = await featureTest().post('/api/auth/verify-two-factor-login', {
      challenge_token: first.challenge_token,
      code: nextCode(),
    }) as Answer
    expect(retry.status).toBe(401)
    expect(sessionCookie(retry)).toBe('')
  })

  test('a challenge nobody was issued is refused', async () => {
    const res = await featureTest().post('/api/auth/verify-two-factor-login', { challenge_token: 'not-a-challenge', code: '123456' })
    expect(res.status).toBe(401)
  })
})

describe('POST /logout', () => {
  test('ends the session: the cookie is cleared and the token is dead', async () => {
    const session = await signIn({ email, password })
    const cookie = cookiePair(session)
    const token = tokenIn(session)
    expect(await sessionUser(token)).not.toBeNull()

    // The session store's fetch (resources/stores/session.ts): no Accept of
    // its own, so it is answered with JSON.
    const res = await featureTest().withHeaders({ cookie }).post('/logout', {}) as Answer

    expect(res.status).toBe(200)
    const raw = res.headers?.get?.('set-cookie') ?? ''
    // Max-Age=0 is what actually removes it; an empty value alone leaves a
    // cookie sitting there. Name, path and SameSite have to match the cookie
    // being replaced or the browser keeps both.
    expect(raw).toContain('auth-token=;')
    expect(raw).toContain('Max-Age=0')
    expect(raw).toContain('Path=/')
    expect(raw).toContain('SameSite=Lax')
    expect(raw).toContain('HttpOnly')

    // Revoked, not just hidden: a copy of the cookie is no longer anybody.
    expect(await sessionUser(token)).toBeNull()
    const me = await featureTest().withHeaders({ cookie }).get('/api/me')
    expect(me.status).toBe(401)
  })

  test('a plain form post lands on the sign-in page instead of showing JSON', async () => {
    const session = await signIn({ email, password })
    const res = await featureTest()
      // `Accept`, capitalised: featureTest sends its own `Accept: application/json`
      // under that key, and a lowercase second key would be joined after it.
      .withHeaders({ cookie: cookiePair(session), Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8' })
      .post('/logout', {}) as Answer

    expect(res.status).toBe(303)
    expect(res.headers?.get?.('location')).toBe('/login')
    expect(res.headers?.get?.('set-cookie') ?? '').toContain('auth-token=;')
  })

  test('signing out with no session is not an error', async () => {
    const res = await featureTest().post('/logout', {})
    expect(res.status).toBe(200)
  })
})

/*
 * `buddy hq:connect` opens the approve page, which sends a signed-out person
 * to sign in with `?next=` naming it (tests/unit/connect-return.test.ts holds
 * the pages to that). What has to be true on the server is that the session
 * either sign-in path opens is one the approve endpoint accepts.
 */
describe('the connect approve endpoint sees the session sign-in opened', () => {
  async function pendingCode(app: string): Promise<string> {
    const res = await featureTest().post('/api/cli/connect', { app }) as Answer
    expect(res.status).toBe(201)
    return String((await res.json() as { code?: string }).code ?? '')
  }

  function approve(code: string, cookie: string, confirm: string): Promise<Answer> {
    const client = cookie ? featureTest().withHeaders({ cookie }) : featureTest()
    return client.post(`/api/cli/connect/${code}/approve`, { confirm }) as Promise<Answer>
  }

  test('nobody signed in is refused, which is what sends the page to sign in', async () => {
    const code = await pendingCode('connect-anon')
    const res = await approve(code, '', await confirmationCode(code))
    expect(res.status).toBe(401)
  })

  test('after a password sign-in the approval goes through', async () => {
    const code = await pendingCode('connect-password')
    const session = await signIn({ email, password })
    const res = await approve(code, cookiePair(session), await confirmationCode(code))

    expect(res.status).toBe(200)
    expect(((await res.json()) as { project?: { name?: string } }).project?.name).toBe('connect-password')
  })

  test('after registering, too: a new account goes straight back to approve', async () => {
    const code = await pendingCode('connect-new-account')
    const session = await signUp({ name: 'Connect Newcomer', email: `connect-${stamp}@loghq.test`, password })
    const res = await approve(code, cookiePair(session), await confirmationCode(code))

    expect(res.status).toBe(200)
  })

  test('a signed-out cookie is nobody again', async () => {
    const code = await pendingCode('connect-signed-out')
    const session = await signIn({ email, password })
    const cookie = cookiePair(session)
    await featureTest().withHeaders({ cookie }).post('/logout', {})

    const res = await approve(code, cookie, await confirmationCode(code))
    expect(res.status).toBe(401)
  })
})

describe('routes/auth.ts', () => {
  const routes = (): Promise<string> => Bun.file(new URL('../../routes/auth.ts', import.meta.url)).text()

  test('keeps the paths, the per-minute limits and skipCsrf on the framework actions', async () => {
    const source = await routes()
    expect(source).toContain('route.post(\'/api/auth/login\', \'Actions/Auth/LoginAction\').skipCsrf().rateLimit(5, \'minute\')')
    expect(source).toContain('route.post(\'/api/auth/register\', \'Actions/Auth/RegisterAction\').middleware(\'honeypot:strict\').skipCsrf().rateLimit(5, \'minute\')')
    expect(source).toContain('route.post(\'/api/auth/verify-two-factor-login\', \'Actions/Auth/VerifyTwoFactorLoginAction\').skipCsrf().rateLimit(10, \'minute\')')
    expect(source).toContain('route.post(\'/logout\', \'Actions/Auth/LogoutAction\').skipCsrf()')
  })

  test('the sixth sign-in in a minute from one address is refused', async () => {
    resetRateLimiters()
    for (let attempt = 0; attempt < 5; attempt++)
      expect((await signIn({ email: `limit-${stamp}@loghq.test`, password })).status).toBe(401)
    expect((await signIn({ email: `limit-${stamp}@loghq.test`, password })).status).toBe(429)
  })
})
