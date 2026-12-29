import type {
  DesktopAppearanceMode,
  DesktopLook,
  DesktopScheme,
  DesktopShortcutHintMode,
  DesktopSidebarIconMode,
  DesktopSidebarPosition,
  DesktopSurfaceTheme,
  RexDesktopPalette,
} from '@stacksjs/stx/native/desktop'
import {
  createDesktopAppearance,
  sidebarIconColor,
  sidebarIconFrameStyle as stxSidebarIconFrameStyle,
  sidebarIconScreenStyle as stxSidebarIconScreenStyle,
  sidebarIconTile as stxSidebarIconTile,
} from '@stacksjs/stx/native/desktop'
import {
  getNativeAppearance,
  notifyOtherWindows,
  readCraftStorage,
  setNativeAppearance,
  writeCraftStorage,
} from '../desktop-sync'

export type Scheme = DesktopScheme

const BRAND_TINT_HEX = '#b44128'
const DEFAULT_LIGHT_ID = 'newsprint-fog'
const DEFAULT_DARK_ID = 'midnight-tundra'

const appearanceListeners = new Set<() => void>()

function emitAppearanceChange(): void {
  for (const listener of appearanceListeners) {
    try {
      listener()
    }
    catch {}
  }
}

export function onAppearanceChange(listener: () => void): () => void {
  appearanceListeners.add(listener)
  return () => appearanceListeners.delete(listener)
}

const appearance = createDesktopAppearance({
  storagePrefix: 'loghq',
  defaults: { light: DEFAULT_LIGHT_ID, dark: DEFAULT_DARK_ID },
  hostAppearance: { set: mode => setNativeAppearance(mode) },
  readStorage: readCraftStorage,
  writeStorage: writeCraftStorage,
  notifyOtherWindows: (payload) => {
    notifyOtherWindows(payload)
    emitAppearanceChange()
  },
})

export const defaultThemes = appearance.defaults
export const paletteFor = appearance.paletteFor
export const themeOptions = appearance.themeOptions
export const themeSwatches = appearance.themeSwatches
export const selectedTheme = appearance.selectedTheme
export const selectTheme = appearance.selectTheme
export const desktopTheme = appearance.desktopTheme
export const desktopThemeCss = appearance.cssVariables

export const interfaceOptions = appearance.interfaceOptions
export const sidebarIconModeOptions = appearance.sidebarIconModeOptions
export const selectedSidebarIconMode = appearance.selectedSidebarIconMode
export const selectSidebarIconMode = appearance.selectSidebarIconMode
export const selectedAppearanceMode = appearance.selectedAppearanceMode
export const selectAppearanceMode = appearance.selectAppearanceMode
export const selectedExtendedPalette = appearance.selectedExtendedPalette
export const selectExtendedPalette = appearance.selectExtendedPalette
export const selectedShortcutHintMode = appearance.selectedShortcutHintMode
export const selectShortcutHintMode = appearance.selectShortcutHintMode
export const selectedTintWindow = appearance.selectedTintWindow
export const selectTintWindow = appearance.selectTintWindow
export const selectedCompactSidebar = appearance.selectedCompactSidebar
export const selectCompactSidebar = appearance.selectCompactSidebar
export const selectedSidebarPosition = appearance.selectedSidebarPosition
export const selectSidebarPosition = appearance.selectSidebarPosition
export const sidebarIconUri = appearance.sidebarIconUri
export const selectedLook = appearance.look
export const lookFromMessage = appearance.lookFromMessage

export type {
  DesktopAppearanceMode,
  DesktopLook,
  DesktopShortcutHintMode,
  DesktopSidebarIconMode,
  DesktopSidebarPosition,
  DesktopSurfaceTheme,
}

export function resolveScheme(mode: DesktopAppearanceMode, systemScheme: DesktopScheme): DesktopScheme {
  if (mode === 'light' || mode === 'dark')
    return mode
  return systemScheme
}

export function settleAppearanceMode(): DesktopAppearanceMode {
  const saved = selectedAppearanceMode()
  const native = getNativeAppearance()
  if (saved !== 'system') {
    setNativeAppearance(saved)
    return saved
  }
  if (native && native !== 'system')
    return selectAppearanceMode(native)
  setNativeAppearance(saved)
  return saved
}

type Rgba = [number, number, number, number]

function parseColor(raw: string): Rgba | null {
  const s = String(raw || '').trim()
  const hex = s.match(/^#([0-9a-f]{6})([0-9a-f]{2})?$/i)
  if (hex) {
    const n = Number.parseInt(hex[1], 16)
    const a = hex[2] ? Number.parseInt(hex[2], 16) / 255 : 1
    return [((n >> 16) & 0xFF) / 255, ((n >> 8) & 0xFF) / 255, (n & 0xFF) / 255, a]
  }
  const p3 = s.match(/^color\(display-p3\s+([\d.]+)\s+([\d.]+)\s+([\d.]+)(?:\s*\/\s*([\d.]+%?))?\)$/i)
  if (p3) {
    const aRaw = p3[4]
    const a = !aRaw ? 1 : (aRaw.endsWith('%') ? Number.parseFloat(aRaw) / 100 : Number.parseFloat(aRaw))
    return [Number.parseFloat(p3[1]), Number.parseFloat(p3[2]), Number.parseFloat(p3[3]), a]
  }
  const rgba = s.match(/^rgba?\(\s*([\d.]+)\s*,\s*([\d.]+)\s*,\s*([\d.]+)(?:\s*,\s*([\d.]+))?\s*\)$/i)
  if (rgba) {
    return [
      Number.parseFloat(rgba[1]) / 255,
      Number.parseFloat(rgba[2]) / 255,
      Number.parseFloat(rgba[3]) / 255,
      rgba[4] != null ? Number.parseFloat(rgba[4]) : 1,
    ]
  }
  return null
}

function toHex([r, g, b]: Rgba): string {
  const ch = (v: number) => Math.max(0, Math.min(255, Math.round(v * 255))).toString(16).padStart(2, '0')
  return `#${ch(r)}${ch(g)}${ch(b)}`
}

function compositeOver(fg: Rgba, bg: Rgba): Rgba {
  const a = Math.max(0, Math.min(1, fg[3]))
  return [
    fg[0] * a + bg[0] * (1 - a),
    fg[1] * a + bg[1] * (1 - a),
    fg[2] * a + bg[2] * (1 - a),
    1,
  ]
}

function linearize(c: number): number {
  const clamped = Math.max(0, Math.min(1, c))
  return clamped <= 0.04045 ? clamped / 12.92 : ((clamped + 0.055) / 1.055) ** 2.4
}

function luminance(rgb: Rgba): number {
  return 0.2126 * linearize(rgb[0]) + 0.7152 * linearize(rgb[1]) + 0.0722 * linearize(rgb[2])
}

export function colorContrastRatio(foreground: string, background: string, solidBackdrop?: string): number {
  const fg = parseColor(foreground)
  const bg = parseColor(background)
  if (!fg || !bg)
    return 1
  const backdrop = (solidBackdrop ? parseColor(solidBackdrop) : null) ?? [0, 0, 0, 1]
  const resolvedBg = bg[3] < 1 ? compositeOver(bg, backdrop) : bg
  const resolvedFg = fg[3] < 1 ? compositeOver(fg, resolvedBg) : fg
  const l1 = luminance(resolvedFg)
  const l2 = luminance(resolvedBg)
  const hi = Math.max(l1, l2)
  const lo = Math.min(l1, l2)
  return (hi + 0.05) / (lo + 0.05)
}

/**
 * Nudge a semantic foreground color toward body ink in 2% steps until it reaches
 * >= 4.6:1 contrast over every provided surface and optional translucent pill container.
 */
export function ensureReadableStatusColor(
  color: string,
  ink: string,
  solidBases: readonly string[],
  containerColor?: string,
  minRatio = 4.6,
): string {
  const c = parseColor(color)
  const t = parseColor(ink)
  if (!c || !t)
    return color
  const parsedBases = solidBases.map(b => parseColor(b)).filter((b): b is Rgba => Boolean(b))
  if (parsedBases.length === 0)
    return color
  const parsedContainer = containerColor ? parseColor(containerColor) : null
  const backgrounds: Rgba[] = [...parsedBases]
  if (parsedContainer) {
    for (const base of parsedBases)
      backgrounds.push(parsedContainer[3] < 1 ? compositeOver(parsedContainer, base) : parsedContainer)
  }

  const meets = (candidate: Rgba) => {
    const lc = luminance(candidate)
    return backgrounds.every((bg) => {
      const lb = luminance(bg)
      return (Math.max(lc, lb) + 0.05) / (Math.min(lc, lb) + 0.05) >= minRatio
    })
  }
  if (meets(c))
    return color
  for (let step = 2; step <= 100; step += 2) {
    const w = step / 100
    const mixed: Rgba = [
      c[0] + (t[0] - c[0]) * w,
      c[1] + (t[1] - c[1]) * w,
      c[2] + (t[2] - c[2]) * w,
      1,
    ]
    if (meets(mixed))
      return toHex(mixed)
  }
  return toHex(t)
}

export interface LogSeverityTones {
  goodColor: string
  warningColor: string
  dangerColor: string
  infoColor: string
  matchColor: string
  selectedBg: string
  selectedBorder: string
  selectedTextColor: string
  matchChip: { backgroundColor: string, borderColor: string }
  matchText: { color: string }
  dangerChip: { backgroundColor: string, borderColor: string }
  warnChip: { backgroundColor: string, borderColor: string }
  infoChip: { backgroundColor: string, borderColor: string }
  goodChip: { backgroundColor: string, borderColor: string }
  debugChip: { backgroundColor: string, borderColor: string }
  selectedRow: { backgroundColor: string, borderColor: string }
}

export type DressedDesktopTheme = DesktopSurfaceTheme & LogSeverityTones

export function dressedDesktopTheme(
  scheme: DesktopScheme,
  themeId: string | null | undefined,
  opts?: { tintWindow?: boolean },
): DressedDesktopTheme {
  const base = desktopTheme(scheme, themeId)
  const palette = paletteFor(scheme, themeId)
  const solidBases = [palette.backgroundHex, palette.surfaceRaised, palette.terminalBackground]
  const goodColor = ensureReadableStatusColor(palette.success, palette.content, solidBases, palette.successContainer)
  const warningColor = ensureReadableStatusColor(palette.warning, palette.content, solidBases, palette.warningContainer)
  const dangerColor = ensureReadableStatusColor(palette.danger, palette.content, solidBases, palette.dangerContainer)
  const infoColor = ensureReadableStatusColor(palette.info, palette.content, solidBases, palette.infoContainer)
  const matchColor = ensureReadableStatusColor(palette.accent, palette.content, solidBases, palette.accentContainer)
  const selectedBg = palette.accentContainer
  const selectedBorder = palette.accentBorder
  const selectedTextColor = ensureReadableStatusColor(palette.content, palette.foregroundHex, [palette.backgroundHex, palette.surfaceRaised], selectedBg)

  const tintWindow = opts?.tintWindow !== false
  return {
    ...base,
    canvas: tintWindow ? base.canvas : { backgroundColor: palette.terminalBackground },
    good: { color: goodColor },
    caution: { color: warningColor },
    alert: { color: dangerColor },
    infoText: { color: infoColor },
    goodColor,
    warningColor,
    dangerColor,
    infoColor,
    matchColor,
    selectedBg,
    selectedBorder,
    selectedTextColor,
    matchChip: { backgroundColor: palette.accentContainer, borderColor: palette.accentBorder },
    matchText: { color: matchColor },
    dangerChip: { backgroundColor: palette.dangerContainer, borderColor: palette.dangerBorder },
    warnChip: { backgroundColor: palette.warningContainer, borderColor: palette.warningBorder },
    infoChip: { backgroundColor: palette.infoContainer, borderColor: palette.infoBorder },
    goodChip: { backgroundColor: palette.successContainer, borderColor: palette.successBorder },
    debugChip: { backgroundColor: palette.surfaceRaised, borderColor: palette.strokeSubtle },
    selectedRow: { backgroundColor: selectedBg, borderColor: selectedBorder },
  }
}

export interface MobileAppearance {
  scheme: DesktopScheme
  palette: RexDesktopPalette
  backgroundHex: string
  accentHex: string
  canvas: { backgroundColor: string }
  header: { backgroundColor: string, borderBottomColor: string }
  card: { backgroundColor: string, borderColor: string }
  surface: { backgroundColor: string, borderColor: string }
  line: { borderColor: string }
  text: { color: string }
  secondary: { color: string }
  accentText: { color: string }
  primaryBtn: { backgroundColor: string }
  onPrimary: { color: string }
  field: { backgroundColor: string, borderColor: string, color: string }
  chip: { backgroundColor: string, borderColor: string }
  chipActive: { backgroundColor: string, borderColor: string }
  accentChip: { backgroundColor: string, borderColor: string }
  matchChip: { backgroundColor: string, borderColor: string }
  matchText: { color: string }
  selectedRow: { backgroundColor: string, borderColor: string }
  selectedText: { color: string }
  goodChip: { backgroundColor: string, borderColor: string }
  goodText: { color: string }
  warnChip: { backgroundColor: string, borderColor: string }
  warnText: { color: string }
  dangerChip: { backgroundColor: string, borderColor: string }
  dangerText: { color: string }
  infoChip: { backgroundColor: string, borderColor: string }
  infoText: { color: string }
  dotSuccess: { backgroundColor: string }
  dotWarning: { backgroundColor: string }
  dotDanger: { backgroundColor: string }
  dotInfo: { backgroundColor: string }
  dotMuted: { backgroundColor: string }
}

export function mobileAppearance(dark: boolean, themeId?: string | null): MobileAppearance {
  const scheme: DesktopScheme = dark ? 'dark' : 'light'
  const palette = paletteFor(scheme, themeId ?? selectedTheme(scheme))
  const solidBases = [palette.backgroundHex, palette.surfaceRaised, palette.terminalBackground]
  const goodColor = ensureReadableStatusColor(palette.success, palette.content, solidBases, palette.successContainer)
  const warningColor = ensureReadableStatusColor(palette.warning, palette.content, solidBases, palette.warningContainer)
  const dangerColor = ensureReadableStatusColor(palette.danger, palette.content, solidBases, palette.dangerContainer)
  const infoColor = ensureReadableStatusColor(palette.info, palette.content, solidBases, palette.infoContainer)
  const accentTextColor = ensureReadableStatusColor(palette.accent, palette.content, solidBases, palette.accentContainer)
  const selectedTextColor = ensureReadableStatusColor(palette.content, palette.foregroundHex, solidBases, palette.accentContainer)

  return {
    scheme,
    palette,
    backgroundHex: palette.backgroundHex,
    accentHex: palette.accentSolid,
    canvas: { backgroundColor: palette.backgroundHex },
    header: { backgroundColor: palette.backgroundHex, borderBottomColor: palette.strokeSubtle },
    card: { backgroundColor: palette.surfaceRaised, borderColor: palette.strokeSubtle },
    surface: { backgroundColor: palette.terminalBackground, borderColor: palette.strokeSubtle },
    line: { borderColor: palette.strokeSubtle },
    text: { color: palette.content },
    secondary: { color: palette.contentSecondary },
    accentText: { color: accentTextColor },
    primaryBtn: { backgroundColor: palette.accentSolid },
    onPrimary: { color: palette.accentOnSolid },
    field: { backgroundColor: palette.terminalBackground, borderColor: palette.strokeSubtle, color: palette.content },
    chip: { backgroundColor: palette.surfaceRaised, borderColor: palette.strokeSubtle },
    chipActive: { backgroundColor: palette.accentSolid, borderColor: palette.accentSolid },
    accentChip: { backgroundColor: palette.accentContainer, borderColor: palette.accentBorder },
    matchChip: { backgroundColor: palette.accentContainer, borderColor: palette.accentBorder },
    matchText: { color: accentTextColor },
    selectedRow: { backgroundColor: palette.accentContainer, borderColor: palette.accentBorder },
    selectedText: { color: selectedTextColor },
    goodChip: { backgroundColor: palette.successContainer, borderColor: palette.successBorder },
    goodText: { color: goodColor },
    warnChip: { backgroundColor: palette.warningContainer, borderColor: palette.warningBorder },
    warnText: { color: warningColor },
    dangerChip: { backgroundColor: palette.dangerContainer, borderColor: palette.dangerBorder },
    dangerText: { color: dangerColor },
    infoChip: { backgroundColor: palette.infoContainer, borderColor: palette.infoBorder },
    infoText: { color: infoColor },
    dotSuccess: { backgroundColor: palette.success },
    dotWarning: { backgroundColor: palette.warning },
    dotDanger: { backgroundColor: palette.danger },
    dotInfo: { backgroundColor: palette.info },
    dotMuted: { backgroundColor: palette.contentSecondary },
  }
}

export interface MobileLookState {
  appearanceMode: DesktopAppearanceMode
  light: string
  dark: string
}

export function selectedMobileLook(): MobileLookState {
  return {
    appearanceMode: selectedAppearanceMode(),
    light: selectedTheme('light'),
    dark: selectedTheme('dark'),
  }
}

export function selectMobileAppearanceMode(mode: DesktopAppearanceMode): MobileLookState {
  selectAppearanceMode(mode)
  setNativeAppearance(mode)
  emitAppearanceChange()
  return selectedMobileLook()
}

export function selectMobileTheme(scheme: DesktopScheme, id: string): MobileLookState {
  selectTheme(scheme, id)
  emitAppearanceChange()
  return selectedMobileLook()
}

export const SIDEBAR_ICON_PATHS: Readonly<Record<string, string>> = {
  channels: 'M20 10l9 4.5-9 4.5-9-4.5z M11 19l9 4.5 9-4.5',
  overview: 'M12 10h6v5h-6z M22 10h6v5h-6z M12 19h6v5h-6z M22 19h6v5h-6z',
  quotas: 'M13 23a9 9 0 1 1 14 0 M20 11v1 M13 17h1 M26 17h1 M20 19l4-6 M21 19a1 1 0 1 1-2 0 1 1 0 1 1 2 0',
  stream: 'M12 12l5 5-5 5 M20 22h8',
}

export function sidebarIcon(
  id: string,
  scheme: DesktopScheme,
  themeId: string,
  mode?: DesktopSidebarIconMode,
  active = false,
): string {
  const path = SIDEBAR_ICON_PATHS[id]
  return path
    ? appearance.sidebarIconUri(path, scheme, themeId, { mode, active })
    : `bundle://sidebar/${id}.svg`
}

export function sidebarIconPath(id: string): string {
  return SIDEBAR_ICON_PATHS[id] ?? ''
}

export function sidebarIconFrameStyle(
  scheme: DesktopScheme,
  _themeId?: string,
  _mode?: DesktopSidebarIconMode,
  active = false,
): Record<string, unknown> {
  return stxSidebarIconFrameStyle(scheme, active)
}

export function sidebarIconScreenStyle(
  scheme: DesktopScheme,
  themeId: string,
  mode?: DesktopSidebarIconMode,
  active = false,
): Record<string, unknown> {
  const resolvedMode = mode ?? appearance.selectedSidebarIconMode()
  const palette = appearance.paletteFor(scheme, themeId)
  const isDefault = palette.id === DEFAULT_LIGHT_ID || palette.id === DEFAULT_DARK_ID
  return stxSidebarIconScreenStyle(scheme, palette, {
    mode: resolvedMode,
    active,
    tintHex: resolvedMode === 'theme' && isDefault ? BRAND_TINT_HEX : undefined,
  })
}

export function sidebarIconStroke(
  scheme: DesktopScheme,
  themeId: string,
  mode?: DesktopSidebarIconMode,
  _active = false,
): string {
  const resolvedMode = mode ?? appearance.selectedSidebarIconMode()
  if (resolvedMode === 'rex-green')
    return '#a3efa1'
  if (resolvedMode === 'monochrome')
    return '#f1f5f9'
  const palette = appearance.paletteFor(scheme, themeId)
  if (palette.id === DEFAULT_LIGHT_ID || palette.id === DEFAULT_DARK_ID)
    return '#ffffff'
  return sidebarIconColor(palette, resolvedMode)
}

export function sidebarIconTile(scheme: DesktopScheme, themeId?: string): string {
  const resolvedMode = appearance.selectedSidebarIconMode()
  if (resolvedMode === 'rex-green' || resolvedMode === 'monochrome')
    return '#3b3e45'
  const palette = themeId ? appearance.paletteFor(scheme, themeId) : undefined
  if (palette && (palette.id === DEFAULT_LIGHT_ID || palette.id === DEFAULT_DARK_ID))
    return BRAND_TINT_HEX
  return stxSidebarIconTile(scheme, palette)
}
