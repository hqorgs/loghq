// Signup spam reached a sibling HQ app: names like "Rekor 70.000 TL bonus!
// https://bit.ly/..." registered against victims' addresses, so the welcome
// email delivered the link. These pin the layers that stop it here.
import { describe, expect, it } from 'bun:test'
import { join } from 'node:path'
import { displayNameProblem } from '@stacksjs/auth'
import { createHoneypot } from '../../resources/functions/honeypot'

const root = join(import.meta.dir, '../..')
const read = (path: string): Promise<string> => Bun.file(join(root, path)).text()

const spamNames = [
  '💰Rekor 70.000 TL bonus! Ucretsiz hesabini ac ve parayi aninda katla! https://bit.ly/4gqgm1l 💰',
  'Free bonus at www.example-casino.ru',
  'claim example.ru/bonus',
]
const realNames = ['Ada Lovelace', 'J.R.R. Tolkien', 'Mary-Jane O\'Neil', 'Zoë Saldaña', 'Glenn Michael Torregosa']

describe('signup spam', () => {
  // The framework's rule, which `register()` applies to every caller. The
  // app's own copy of it (app/Support/signup-guard.ts) is gone.
  it('spots a link in a name and leaves real names alone', () => {
    for (const name of spamNames) expect(displayNameProblem(name)).not.toBeNull()
    for (const name of ['Free bonus at www.example-casino.ru', 'claim example.ru/bonus', 'see https://bit.ly/4gqgm1l'])
      expect(displayNameProblem(name)).toBe('link')
    for (const name of realNames) expect(displayNameProblem(name)).toBeNull()
  })

  it('reports the trap value and time-on-form the honeypot middleware reads', () => {
    let clock = 1_000
    const honeypot = createHoneypot(() => clock)
    clock += 4_500
    expect(honeypot.fields()).toEqual({ _hp: '', _renderedMs: 4_500 })
    honeypot.set('http://spam.example')
    expect(honeypot.fields()._hp).toBe('http://spam.example')
    honeypot.set(42)
    expect(honeypot.fields()._hp).toBe('')
  })

  it('guards POST /api/auth/register and registers the middleware alias', async () => {
    expect(await read('routes/auth.ts')).toContain('route.post(\'/api/auth/register\', \'Actions/Auth/RegisterAction\').middleware(\'honeypot:strict\')')
    expect(await read('app/Middleware.ts')).toContain('\'honeypot\': \'Honeypot\'')
  })

  // That a link in the name is refused before anything is written, through
  // the router, is in tests/feature/auth.test.ts.
  it('leaves the name rule to the framework, with no copy of it in the app', async () => {
    expect(await Bun.file(join(root, 'app/Support/signup-guard.ts')).exists()).toBe(false)
    expect(await Bun.file(join(root, 'app/Actions/Auth/RegisterAction.ts')).exists()).toBe(false)
  })

  it('sends the trap and timing fields from the signup page', async () => {
    const page = await read('resources/views/register.stx')
    expect(page).toContain('from \'../functions/honeypot\'')
    expect(page).not.toContain('storage/framework/defaults')
    expect(page).toContain('...honeypot.fields()')
    expect(page).toContain('@input="honeypot.set($event.target.value)"')
  })
})
