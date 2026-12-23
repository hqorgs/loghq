import { describe, expect, it } from 'bun:test'
import {
  defaultThemes,
  desktopTheme,
  paletteFor,
  selectedTheme,
  selectTheme,
  themeOptions,
} from '../../resources/native/desktop/appearance'

describe('LogHQ desktop appearance', () => {
  it('exposes the full 41-theme Rex catalog with LogHQ defaults', () => {
    expect(defaultThemes).toEqual({ light: 'newsprint-fog', dark: 'midnight-tundra' })
    expect(themeOptions('light').length).toBe(14)
    expect(themeOptions('dark').length).toBe(27)
    expect(paletteFor('light').id).toBe('newsprint-fog')
    expect(paletteFor('dark').id).toBe('midnight-tundra')
  })

  it('persists light and dark theme choices independently', () => {
    const store = new Map<string, string>()
    const prevCraft = (globalThis as Record<string, any>).craft
    const posted: Array<Record<string, unknown>> = []
    ;(globalThis as Record<string, any>).craft = {
      storage: {
        getSync: (key: string) => store.get(key) ?? null,
        setSync: (key: string, val: string) => { store.set(key, val) },
      },
      desktop: {
        post: (payload: Record<string, unknown>) => { posted.push(payload) },
      },
    }
    try {
      expect(selectedTheme('light')).toBe('newsprint-fog')
      expect(selectedTheme('dark')).toBe('midnight-tundra')
      selectTheme('dark', 'abyssal-trench')
      expect(selectedTheme('dark')).toBe('abyssal-trench')
      expect(selectedTheme('light')).toBe('newsprint-fog')
      expect(posted[0]).toMatchObject({ type: 'loghq:theme', scheme: 'dark', id: 'abyssal-trench' })
      expect(desktopTheme('dark', 'abyssal-trench').pane.backgroundColor).toContain('color(display-p3')
    }
    finally {
      ;(globalThis as Record<string, any>).craft = prevCraft
    }
  })
})
