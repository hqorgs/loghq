import { describe, expect, it } from 'bun:test'
import { defaultThemes } from '../../resources/native/desktop/appearance'
import {
  isThemeId,
  resolveThemeIds,
  THEME_COOKIES,
  THEME_DEFAULTS,
  themeCards,
  themeCookie,
  themeCss,
  themeHead,
  themeStyleTag,
  themeTokens,
} from '../../app/Support/web-theme'
import { paletteFor, themeOptions } from '@stacksjs/stx/native/desktop'

// The tokens config/css.ts declares and the app chrome reads. A palette that
// leaves one out would let the base value show through under a Rex theme.
const TOKENS = [
  'color-scheme',
  '--bg',
  '--panel',
  '--border',
  '--text',
  '--text-2',
  '--text-3',
  '--accent',
  '--accent-soft',
  '--accent-ink',
  '--ok',
  '--warn',
  '--sev-critical',
  '--sev-error',
  '--sev-warning',
  '--sev-notice',
  '--sev-info',
  '--sev-debug',
]

describe('web Rex theme catalog (loghq#67)', () => {
  it('opens on the same pair as the macOS app', () => {
    expect(THEME_DEFAULTS).toEqual({ light: defaultThemes.light, dark: defaultThemes.dark })
  })

  it('offers the whole catalog: 14 light and 27 dark', () => {
    expect(themeCards('light', THEME_DEFAULTS.light)).toHaveLength(14)
    expect(themeCards('dark', THEME_DEFAULTS.dark)).toHaveLength(27)
  })

  it('maps every theme onto every token, with no empty values', () => {
    for (const scheme of ['light', 'dark'] as const) {
      for (const { value } of themeOptions(scheme)) {
        const tokens = themeTokens(paletteFor(scheme, value, THEME_DEFAULTS))
        expect(Object.keys(tokens).sort()).toEqual([...TOKENS].sort())
        for (const v of Object.values(tokens))
          expect(v.trim().length).toBeGreaterThan(0)
        expect(tokens['color-scheme']).toBe(scheme)
      }
    }
  })

  it('falls back to the defaults for missing or tampered cookies', () => {
    expect(resolveThemeIds(undefined)).toEqual(THEME_DEFAULTS)
    expect(resolveThemeIds({})).toEqual(THEME_DEFAULTS)
    expect(resolveThemeIds({
      [THEME_COOKIES.light]: '</style><script>',
      [THEME_COOKIES.dark]: 'newsprint-fog', // a light id in the dark slot
    })).toEqual(THEME_DEFAULTS)
  })

  it('honours a valid choice per scheme', () => {
    expect(resolveThemeIds({ [THEME_COOKIES.light]: 'buttercream-diner', [THEME_COOKIES.dark]: 'abyssal-trench' }))
      .toEqual({ light: 'buttercream-diner', dark: 'abyssal-trench' })
  })

  it('only accepts catalog ids for the right scheme', () => {
    expect(isThemeId('light', 'newsprint-fog')).toBe(true)
    expect(isThemeId('dark', 'newsprint-fog')).toBe(false)
    expect(isThemeId('dark', 'midnight-tundra')).toBe(true)
    expect(isThemeId('dark', undefined)).toBe(false)
  })

  it('writes the overrides under the same four selectors as config/css.ts', () => {
    const css = themeCss(THEME_DEFAULTS)
    expect(css).toContain(':root { color-scheme: light;')
    expect(css).toContain('@media (prefers-color-scheme: dark) { :root { color-scheme: dark;')
    expect(css).toContain(':root[data-theme=\'dark\'] { color-scheme: dark;')
    expect(css).toContain(':root[data-theme=\'light\'] { color-scheme: light;')
    // Nothing a cookie controls reaches the stylesheet unvalidated.
    expect(themeStyleTag({ [THEME_COOKIES.light]: '</style><script>alert(1)</script>' })).not.toContain('<script>')
  })

  it('gives the browser bar a colour per scheme', () => {
    const { meta } = themeHead({ [THEME_COOKIES.dark]: 'abyssal-trench' })
    expect(meta.map(m => m.media)).toEqual(['(prefers-color-scheme: light)', '(prefers-color-scheme: dark)'])
    expect(meta[1].content).toBe(paletteFor('dark', 'abyssal-trench').backgroundHex)
  })

  it('marks the current choice and the default card', () => {
    const cards = themeCards('dark', 'abyssal-trench')
    expect(cards[0]).toMatchObject({ id: THEME_DEFAULTS.dark, isDefault: true, isOn: false, cls: 'theme-card', pressed: 'false' })
    expect(cards.filter(c => c.isOn).map(c => c.id)).toEqual(['abyssal-trench'])
    expect(cards.find(c => c.isOn)).toMatchObject({ cls: 'theme-card is-on', pressed: 'true' })
  })

  it('stores the choice for a year, secure only over https', () => {
    expect(themeCookie('dark', 'abyssal-trench', false))
      .toBe('loghq_theme_dark=abyssal-trench; path=/; max-age=31536000; samesite=lax')
    expect(themeCookie('light', 'buttercream-diner', true)).toEndWith('; samesite=lax; secure')
  })
})
