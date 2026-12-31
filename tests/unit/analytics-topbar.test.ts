import { describe, expect, test } from 'bun:test'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'

const ROOT = join(import.meta.dir, '../..')
const read = (p: string): string => readFileSync(join(ROOT, p), 'utf8')
const analytics = read('resources/views/analytics.stx')
const dashboard = read('resources/views/dashboard.stx')

describe('loghq analytics: the dashboard top bar', () => {
  // /analytics kept its old header after #52 moved the dashboard to this bar,
  // so Upgrade and Log out fell into the flow above the wordmark.
  test('renders the same bar, with Analytics as the current section', () => {
    expect(analytics).toContain('<header class="app-topbar">')
    expect(analytics).toContain('<details class="proj-menu" @keydown="closeMenuOnEscape">')
    expect(analytics).toContain('<details class="account-menu" @keydown="closeMenuOnEscape">')
    expect(analytics).toContain('<StxLink to="/analytics" class="app-nav-link is-current" aria-current="page">Analytics</StxLink>')
    expect(analytics).toContain('<StxLink to="/dashboard" class="app-nav-link">Logs</StxLink>')
  })

  test('drops the old floating chrome and the native project select', () => {
    expect(analytics).not.toContain('<button class="chrome-logout"')
    expect(analytics).not.toContain('switchProject')
    expect(analytics).not.toContain('@change=')
  })

  test('the app switcher stays on analytics and keeps the period', () => {
    expect(analytics).toContain('return `/analytics?${p.toString()}`')
    expect(analytics).toMatch(/if \(isCustom\) \{\s*p\.set\('from', customFrom\)\s*p\.set\('to', customTo\)/)
    expect(analytics).toContain("p.set('range', activeRange.key)")
  })
})

describe('loghq top bar: one theme icon at a time', () => {
  // The hugeicons utility is unlayered `:where(.i-hugeicons-*) { display:
  // inline-block }`, so it beat the layered `.theme-btn .ic-sun { display:
  // none }` and both icons showed in every theme. Utilities decide it instead.
  for (const [name, source] of [['dashboard', dashboard], ['analytics', analytics]] as const) {
    test(name, () => {
      expect(source).toMatch(/<i class="dark:hidden [^"]*i-hugeicons-sun-03 ic-sun"/)
      expect(source).toMatch(/<i class="hidden dark:block [^"]*i-hugeicons-moon-02 ic-moon"/)
    })
  }
})
