import { describe, expect, test } from 'bun:test'
import { existsSync } from 'node:fs'
import { join } from 'node:path'

/**
 * Signing in is the framework's.
 *
 * The router resolves an action string to app/Actions first and to
 * @stacksjs/defaults when the app has no file of that name. So what makes
 * `Actions/Auth/LoginAction` the framework's action is that the app carries no
 * copy, and that the default it falls through to is there to be found.
 *
 * storage/framework is not tracked in this repository: the auto-imports
 * registry is written when the server starts, from what is on disk, so there
 * is no committed registry here to go stale. A checkout that still holds an
 * old one maps these names to files that no longer exist until its next
 * `./buddy dev` or `./buddy generate` rewrites it.
 */

const root = join(import.meta.dir, '../..')

const SIGN_IN = ['LoginAction', 'RegisterAction', 'VerifyTwoFactorLoginAction', 'LogoutAction'] as const

describe('the sign-in actions', () => {
  test('are the framework defaults, with no copy in app/Actions/Auth', () => {
    for (const name of SIGN_IN) {
      expect(existsSync(join(root, `app/Actions/Auth/${name}.ts`))).toBeFalse()
      expect(existsSync(join(root, `node_modules/@stacksjs/defaults/app/Actions/Auth/${name}.ts`))).toBeTrue()
    }
  })

  test('have no cookie helper of the app\'s own beside them', () => {
    expect(existsSync(join(root, 'app/Support/authCookie.ts'))).toBeFalse()
    expect(existsSync(join(root, 'app/Actions/Auth/authCookie.ts'))).toBeFalse()
  })

  test('nothing in the app builds a session cookie by hand', async () => {
    const offenders: string[] = []
    for await (const file of new Bun.Glob('{app,routes,resources}/**/*.{ts,stx}').scan({ cwd: root })) {
      const source = await Bun.file(join(root, file)).text()
      if (/['"`]Set-Cookie['"`]\s*:\s*[`'"]\s*(?:auth-token|\$\{)/.test(source) || /\bbuildAuthCookie\b|\bsessionExpiryMinutes\b/.test(source))
        offenders.push(file)
    }
    expect(offenders).toEqual([])
  })
})

describe('reading the session cookie back', () => {
  test('goes through the framework\'s name for it, with no second spelling kept here', async () => {
    const requestAuth = await Bun.file(join(root, 'app/Support/request-auth.ts')).text()
    expect(requestAuth).toContain('return authCookieToken(request) ?? \'\'')
    expect(requestAuth).not.toContain('defaultTokenName')

    const middleware = await Bun.file(join(root, 'app/Middleware/Auth.ts')).text()
    expect(middleware).toContain('request.cookie(authCookieName())')

    const offenders: string[] = []
    for await (const file of new Bun.Glob('{app,routes,resources}/**/*.{ts,stx}').scan({ cwd: root })) {
      const source = await Bun.file(join(root, file)).text()
      if (/ookies\[\s*['"`]auth-token['"`]\s*\]|defaultTokenName/.test(source))
        offenders.push(file)
    }
    expect(offenders).toEqual([])
  })
})
