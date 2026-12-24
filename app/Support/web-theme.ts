import type { DesktopScheme, DesktopThemeSwatch, RexDesktopPalette } from '@stacksjs/stx/native/desktop'
import { paletteFor, themeOptions, themeSwatches } from '@stacksjs/stx/native/desktop'

/**
 * The Rex theme catalog on the web dashboard (hqorgs/loghq#67).
 *
 * stx ships the 41 Rex palettes (14 light, 27 dark). Every HQ app offers the
 * same catalog and differs only in its default. loghq's default is the same
 * pair its macOS app opens with (resources/native/desktop/appearance.ts), and
 * a unit test keeps the two from drifting.
 *
 * The choice lives in two cookies, one per scheme, so the server can theme the
 * very first paint. A page prints `themeStyleTag(cookies)`, and the
 * existing sun/moon toggle still decides which of the two is showing, because
 * the overrides are written under the same four selectors config/css.ts uses.
 */
export const THEME_DEFAULTS = { light: 'newsprint-fog', dark: 'midnight-tundra' } as const

export const THEME_COOKIES: Record<DesktopScheme, string> = {
  light: 'loghq_theme_light',
  dark: 'loghq_theme_dark',
}

/** One year, in seconds. The choice is a preference, not a session. */
export const THEME_COOKIE_MAX_AGE = 60 * 60 * 24 * 365

const KNOWN: Record<DesktopScheme, Set<string>> = {
  light: new Set(themeOptions('light').map(o => o.value)),
  dark: new Set(themeOptions('dark').map(o => o.value)),
}

/** True when `id` is a catalog theme for `scheme`. */
export function isThemeId(scheme: DesktopScheme, id: unknown): id is string {
  return typeof id === 'string' && KNOWN[scheme].has(id)
}

/** The theme ids to render, from a cookie map. Anything unknown is the default. */
export function resolveThemeIds(cookies: Record<string, string | undefined> | undefined): Record<DesktopScheme, string> {
  const light = cookies?.[THEME_COOKIES.light]
  const dark = cookies?.[THEME_COOKIES.dark]
  return {
    light: isThemeId('light', light) ? light : THEME_DEFAULTS.light,
    dark: isThemeId('dark', dark) ? dark : THEME_DEFAULTS.dark,
  }
}

/**
 * A palette mapped onto loghq's tokens. These are the only colors the app
 * chrome reads: config/css.ts routes every utility (`bg-panel`, `border-line`,
 * `text-muted` ...) and every dashboard rule through them.
 */
export function themeTokens(p: RexDesktopPalette): Record<string, string> {
  return {
    'color-scheme': p.appearance,
    '--bg': p.terminalBackground,
    '--panel': p.surfaceRaised,
    '--border': p.strokeSubtle,
    '--text': p.content,
    '--text-2': p.contentSecondary,
    // Rex has two text levels; the third sits a step closer to the background.
    '--text-3': `color-mix(in oklab, ${p.contentSecondary} 80%, ${p.terminalBackground})`,
    '--accent': p.accentSolid,
    '--accent-soft': p.accentContainer,
    '--accent-ink': p.accentOnSolid,
    '--ok': p.success,
    '--warn': p.danger,
    '--sev-critical': p.danger,
    '--sev-error': p.danger,
    '--sev-warning': p.warning,
    '--sev-notice': `color-mix(in oklab, ${p.info} 55%, ${p.success})`,
    '--sev-info': p.info,
    '--sev-debug': p.contentSecondary,
  }
}

function block(selector: string, tokens: Record<string, string>): string {
  const body = Object.entries(tokens).map(([k, v]) => `${k}: ${v};`).join(' ')
  return `${selector} { ${body} }`
}

/**
 * The stylesheet for one light/dark pair, written under the same four
 * selectors as config/css.ts TOKENS. It is unlayered, and the base tokens sit
 * in `@layer tc-base`, so it wins without a specificity fight.
 */
export function themeCss(ids: Record<DesktopScheme, string>): string {
  const light = themeTokens(paletteFor('light', ids.light, THEME_DEFAULTS))
  const dark = themeTokens(paletteFor('dark', ids.dark, THEME_DEFAULTS))
  return [
    block(':root', light),
    `@media (prefers-color-scheme: dark) { ${block(':root', dark)} }`,
    block(':root[data-theme=\'dark\']', dark),
    block(':root[data-theme=\'light\']', light),
  ].join('\n')
}

export interface ThemeHead {
  meta: { name: string, content: string, media: string }[]
}

/**
 * The `useHead()` part: a `theme-color` per scheme, so a phone's browser bar
 * matches the theme.
 *
 * The token overrides do NOT go through useHead. Its `style` entries never
 * reach the page in this stx: the metas from the same call render and the
 * style is dropped without a word. A page prints `themeStyleTag()` raw
 * instead, and stx lifts that tag into the head.
 */
export function themeHead(cookies: Record<string, string | undefined> | undefined): ThemeHead {
  const ids = resolveThemeIds(cookies)
  return {
    meta: [
      { name: 'theme-color', content: paletteFor('light', ids.light, THEME_DEFAULTS).backgroundHex, media: '(prefers-color-scheme: light)' },
      { name: 'theme-color', content: paletteFor('dark', ids.dark, THEME_DEFAULTS).backgroundHex, media: '(prefers-color-scheme: dark)' },
    ],
  }
}

/** The token overrides as a <style> tag, for a page to print with {!! !!}. */
export function themeStyleTag(cookies: Record<string, string | undefined> | undefined): string {
  return `<style data-loghq-theme>${themeCss(resolveThemeIds(cookies))}</style>`
}

export interface ThemeCard {
  id: string
  name: string
  scheme: DesktopScheme
  isDefault: boolean
  isOn: boolean
  /** Precomputed for the template, which should not branch inside attributes. */
  cls: string
  pressed: 'true' | 'false'
  /** Inline custom properties for the swatch: background, ink, accent, three ANSI hues. */
  style: string
}

/** The picker's cards for one scheme, the default first. */
export function themeCards(scheme: DesktopScheme, selected: string): ThemeCard[] {
  return themeSwatches(scheme, THEME_DEFAULTS).map((s: DesktopThemeSwatch) => ({
    id: s.id,
    name: s.name,
    scheme,
    isDefault: s.isDefault,
    isOn: s.id === selected,
    cls: s.id === selected ? 'theme-card is-on' : 'theme-card',
    pressed: s.id === selected ? 'true' : 'false',
    style: `--sw-bg: ${s.backgroundHex}; --sw-ink: ${s.foregroundHex}; --sw-accent: ${s.accentSolid}; --sw-a: ${s.ansi[1] ?? s.accentSolid}; --sw-b: ${s.ansi[2] ?? s.accentSolid}; --sw-c: ${s.ansi[4] ?? s.accentSolid};`,
  }))
}

/** The Set-Cookie value that stores `id` for `scheme`. */
export function themeCookie(scheme: DesktopScheme, id: string, secure: boolean): string {
  return `${THEME_COOKIES[scheme]}=${encodeURIComponent(id)}; path=/; max-age=${THEME_COOKIE_MAX_AGE}; samesite=lax${secure ? '; secure' : ''}`
}
