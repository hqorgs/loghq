import { describe, expect, it } from 'bun:test'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { THEME_DEFAULTS } from '../../app/Support/web-theme'
import {
  colorContrastRatio,
  defaultThemes,
  desktopTheme,
  dressedDesktopTheme,
  lookFromMessage,
  mobileAppearance,
  paletteFor,
  resolveScheme,
  selectAppearanceMode,
  selectedAppearanceMode,
  selectedLook,
  selectedTheme,
  selectMobileAppearanceMode,
  selectMobileTheme,
  selectTheme,
  themeOptions,
  themeSwatches,
} from '../../resources/native/desktop/appearance'

function withMockCraft(fn: (ctx: {
  store: Map<string, string>
  posted: Array<Record<string, unknown>>
  hostModes: string[]
}) => void): void {
  const store = new Map<string, string>()
  const posted: Array<Record<string, unknown>> = []
  const hostModes: string[] = []
  const prevCraft = (globalThis as Record<string, any>).craft
  ;(globalThis as Record<string, any>).craft = {
    storage: {
      getSync: (key: string) => store.get(key) ?? null,
      setSync: (key: string, val: string) => { store.set(key, val) },
    },
    desktop: {
      post: (payload: Record<string, unknown>) => { posted.push(payload) },
      appearance: {
        set: (mode: string) => { hostModes.push(mode) },
      },
    },
  }
  try {
    fn({ store, posted, hostModes })
  }
  finally {
    ;(globalThis as Record<string, any>).craft = prevCraft
  }
}

describe('LogHQ native appearance', () => {
  it('exposes the full 41-theme Rex catalog with LogHQ defaults matching web', () => {
    expect(defaultThemes).toEqual({ light: 'newsprint-fog', dark: 'midnight-tundra' })
    expect(defaultThemes).toEqual(THEME_DEFAULTS)
    expect(themeOptions('light')).toHaveLength(14)
    expect(themeOptions('dark')).toHaveLength(27)
    expect(themeSwatches('light')[0]?.id).toBe('newsprint-fog')
    expect(themeSwatches('light')[0]?.isDefault).toBe(true)
    expect(themeSwatches('dark')[0]?.id).toBe('midnight-tundra')
    expect(themeSwatches('dark')[0]?.isDefault).toBe(true)
    expect(paletteFor('light', undefined).id).toBe('newsprint-fog')
    expect(paletteFor('dark', undefined).id).toBe('midnight-tundra')
  })

  it('persists light, dark, and appearance mode independently with safe fallback', () => {
    withMockCraft(({ store, posted, hostModes }) => {
      expect(selectedTheme('light')).toBe('newsprint-fog')
      expect(selectedTheme('dark')).toBe('midnight-tundra')
      expect(selectedAppearanceMode()).toBe('system')

      selectTheme('dark', 'abyssal-trench')
      expect(selectedTheme('dark')).toBe('abyssal-trench')
      expect(selectedTheme('light')).toBe('newsprint-fog')
      expect(posted[0]).toMatchObject({ type: 'loghq:theme', scheme: 'dark', id: 'abyssal-trench' })
      expect(desktopTheme('dark', 'abyssal-trench').pane.backgroundColor).toContain('color(display-p3')

      const patch = lookFromMessage(posted[0]!)
      expect(patch).toMatchObject({ dark: 'abyssal-trench' })

      // Appearance mode pins host appearance and resolves scheme cleanly
      selectAppearanceMode('dark')
      expect(selectedAppearanceMode()).toBe('dark')
      expect(resolveScheme('dark', 'light')).toBe('dark')
      expect(resolveScheme('light', 'dark')).toBe('light')
      expect(resolveScheme('system', 'dark')).toBe('dark')
      expect(hostModes).toContain('dark')

      // Unknown or cross-scheme stored IDs fall back to LogHQ defaults without clobbering the other scheme
      store.set('loghq.desktop.theme.light', 'midnight-tundra')
      store.set('loghq.desktop.theme.dark', 'retired-theme-id')
      expect(selectedTheme('light')).toBe('newsprint-fog')
      expect(selectedTheme('dark')).toBe('midnight-tundra')

      // Mobile helpers write to the same shared store
      const m1 = selectMobileTheme('light', 'buttercream-diner')
      expect(m1.light).toBe('buttercream-diner')
      const m2 = selectMobileAppearanceMode('light')
      expect(m2.appearanceMode).toBe('light')
      expect(selectedLook()).toMatchObject({
        appearanceMode: 'light',
        light: 'buttercream-diner',
      })
    })
  })

  it('keeps text, severity pills, search matches, and selected lines at >= 4.5:1 across all 41 Rex palettes', () => {
    for (const scheme of ['light', 'dark'] as const) {
      for (const { value: id } of themeOptions(scheme)) {
        const dt = dressedDesktopTheme(scheme, id)
        const mt = mobileAppearance(scheme === 'dark', id)
        const pal = paletteFor(scheme, id)
        const bases = [pal.backgroundHex, pal.surfaceRaised, pal.terminalBackground]

        for (const base of bases) {
          // Body text
          expect(colorContrastRatio(dt.text.color, base)).toBeGreaterThanOrEqual(4.5)
          expect(colorContrastRatio(mt.text.color, base)).toBeGreaterThanOrEqual(4.5)

          // Severity badges over composited pill containers
          expect(colorContrastRatio(dt.alert.color, dt.dangerChip.backgroundColor, base)).toBeGreaterThanOrEqual(4.5)
          expect(colorContrastRatio(dt.caution.color, dt.warnChip.backgroundColor, base)).toBeGreaterThanOrEqual(4.5)
          expect(colorContrastRatio(dt.infoText.color, dt.infoChip.backgroundColor, base)).toBeGreaterThanOrEqual(4.5)
          expect(colorContrastRatio(dt.good.color, dt.goodChip.backgroundColor, base)).toBeGreaterThanOrEqual(4.5)

          // Search match badge and selected log line
          expect(colorContrastRatio(dt.matchText.color, dt.matchChip.backgroundColor, base)).toBeGreaterThanOrEqual(4.5)
          expect(colorContrastRatio(dt.selectedTextColor, dt.selectedRow.backgroundColor, base)).toBeGreaterThanOrEqual(4.5)

          // Mobile severity, match, and selected log line
          expect(colorContrastRatio(mt.dangerText.color, mt.dangerChip.backgroundColor, base)).toBeGreaterThanOrEqual(4.5)
          expect(colorContrastRatio(mt.warnText.color, mt.warnChip.backgroundColor, base)).toBeGreaterThanOrEqual(4.5)
          expect(colorContrastRatio(mt.infoText.color, mt.infoChip.backgroundColor, base)).toBeGreaterThanOrEqual(4.5)
          expect(colorContrastRatio(mt.matchText.color, mt.matchChip.backgroundColor, base)).toBeGreaterThanOrEqual(4.5)
          expect(colorContrastRatio(mt.selectedText.color, mt.selectedRow.backgroundColor, base)).toBeGreaterThanOrEqual(4.5)
        }
      }
    }
  })

  it('keeps native templates free of legacy hardcoded colors, colored side borders, nested SafeAreaView, and em-dashes', () => {
    const files = [
      'resources/native/desktop/Main.stx',
      'resources/native/desktop/Settings.stx',
      'resources/native/mobile/Stream.stx',
      'resources/native/mobile/Quotas.stx',
      'resources/native/mobile/Settings.stx',
    ]
    const bannedPatterns = [
      /#869abc1c/i,
      /#869abc1e/i,
      /#869abc18/i,
      /#e11d48/i,
      /#465b7a/i,
      /#394965/i,
      /#1d2636/i,
      /#dc4545/i,
      /border-l-[24]/,
      /borderLeftColor/,
      /data-native="SafeAreaView"/,
      /[\u2014\u2013]/,
    ]
    for (const rel of files) {
      const content = readFileSync(resolve(import.meta.dir, '../..', rel), 'utf8')
      for (const pattern of bannedPatterns)
        expect(content, `${rel} matched banned pattern ${pattern}`).not.toMatch(pattern)
    }
  })
})
