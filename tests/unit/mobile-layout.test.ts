import { describe, expect, test } from 'bun:test'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import theme from '../../config/css'

/*
 * The marketing sheet, read out of the MARKETING preflight. It was
 * public/marketing.css until it moved into config/css.ts, scoped to the
 * marketing layout group (stx-standards rule 3, §11.2).
 *
 * Everything below still reads the same, because the move nested the rules
 * under one prefix rather than rewriting them: `body:has(.nav-menu[open])` is
 * still spelled exactly that way in the source, and the prefix is prepended at
 * the top of the block.
 */
const marketing = ((theme as { preflights?: { getCSS: () => string }[] }).preflights ?? [])
  .map(entry => entry.getCSS())
  .find(css => css.includes('content="marketing"')) ?? ''

// The phone menu lists every marketing destination in one column, which is
// taller than an 812px viewport. The panel has to scroll inside the viewport
// and the page behind it has to stay put, or the last links are unreachable.
describe('mobile layout contracts', () => {
  test('stacked subscription fields do not keep the desktop flex basis as height', () => {
    const mobile = marketing.slice(marketing.indexOf('@media (max-width: 30rem)'))
    expect(mobile).toMatch(/\.sub-field\s*\{\s*flex:\s*none;\s*\}/)
  })

  test('marketing menu is bounded by the visible mobile viewport', () => {
    const panel = marketing.match(/\.nav-menu-panel\s*\{[^}]*\}/)?.[0] ?? ''
    expect(panel).toContain('max-height: calc(100dvh - 92px)')
    expect(panel).toContain('overflow-y: auto')
    expect(panel).toContain('overscroll-behavior: contain')
  })

  test('opening the marketing menu locks the page behind it', () => {
    expect(marketing).toContain('body:has(.nav-menu[open]) { overflow: hidden; }')
  })
})

test('log entries keep the severity badge above a full-width message on phones', () => {
  const dashboard = readFileSync(join(import.meta.dir, '../../resources/views/dashboard.stx'), 'utf8')
  const row = dashboard.match(/<summary[^>]*log-row[\s\S]*?<\/summary>/)?.[0] ?? ''
  expect(row).not.toContain('log-rail')
  expect(row).toContain('chipLabel(entry.level)')
  expect(row).toMatch(/log-message[^>]*>\{\{ entry.message \}\}/)

  const css = ((theme as { preflights?: { getCSS: () => string }[] }).preflights ?? [])
    .map(entry => entry.getCSS()).join('\n')
  expect(css).toMatch(/\.log-row\s*\{\s*grid-template-columns:\s*auto auto minmax\(0, 1fr\)/)
  expect(css).toMatch(/\.log-message\s*\{\s*grid-column:\s*1 \/ -1/)
})
