/**
 * The cinema-bento homepage (resources/views/index.stx).
 *
 * What is pinned here is what would break silently: markup the tokenizers
 * fail to escape, a hero line too wide for its pane, a timeline cue the CSS
 * has no class for, a tab whose panel never shows, an animation that ignores
 * reduced motion, a client script that drags the stx runtime back onto the
 * page, and copy that drifts from what the product does.
 */
import { describe, expect, test } from 'bun:test'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { validateClientScript } from '@stacksjs/stx'
import { FREE_RETENTION_DAYS } from '../../app/Billing/plans'
import { escapeHtml, FILTER_FIELDS, highlightCli, highlightJson, highlightQuery, highlightTs } from '../../app/Support/home/highlight'
import { homeNavScript, homeNavSource, withStrictIgnores } from '../../app/Support/home/nav'
import {
  charsClass,
  corePillars,
  ctaNote,
  delayClass,
  faqs,
  filterPane,
  flowStepRows,
  flowSteps,
  heroFilterRows,
  heroServerRows,
  heroTailRows,
  ingestTabs,
  LEFT_PANE_CHARS,
  MAX_DELAY_STEP,
  phoneAlert,
  phoneFilter,
  phoneRetention,
  RIGHT_PANE_CHARS,
  serverPane,
  tailPane,
} from '../../app/Support/home/scene'
import { HOME_CSS } from '../../app/Support/home/styles'
import theme from '../../config/css'

const ROOT = join(import.meta.dir, '../..')
const VIEW = readFileSync(join(ROOT, 'resources/views/index.stx'), 'utf8')
const SOURCES = [
  'resources/views/index.stx',
  'app/Support/home/highlight.ts',
  'app/Support/home/scene.ts',
  'app/Support/home/nav.ts',
  'app/Support/home/styles.ts',
].map(path => [path, readFileSync(join(ROOT, path), 'utf8')] as const)

const textOf = (html: string): string => html.replace(/<[^>]+>/g, '').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&amp;/g, '&')

describe('hero tokenizers', () => {
  test('escape markup before wrapping it', () => {
    expect(escapeHtml(`<a href="x">&</a>`)).toBe('&lt;a href=&quot;x&quot;&gt;&amp;&lt;/a&gt;')
    for (const html of [highlightJson('{"msg":"<script>"}'), highlightTs(`log.info('<b>')`), highlightCli(`echo '<i>'`), highlightQuery('q:<img>')])
      expect(html).not.toMatch(/<(?:script|b|i|img)\b/)
  })

  test('never change the text they colour', () => {
    const json = '{"level":"error","context":{"ms":812,"ok":true,"x":null}}'
    expect(textOf(highlightJson(json))).toBe(json)
    const ts = `log.error('gateway timeout', { ms: 812 })`
    expect(textOf(highlightTs(ts))).toBe(ts)
    const cli = `curl -N 'https://loghq.org/logs' | grep error && ./buddy archive:run`
    expect(textOf(highlightCli(cli))).toBe(cli)
  })

  test('colour the parts a reader looks for', () => {
    expect(highlightJson('{"level":"error"}')).toContain('<span class="lt-key">&quot;level&quot;</span>')
    expect(highlightJson('{"level":"error"}')).toContain('<span class="lt-str">&quot;error&quot;</span>')
    expect(highlightJson('{"ms":812}')).toContain('<span class="lt-num">812</span>')
    expect(highlightTs(`log.info('x', { id: 1 })`)).toContain('<span class="lt-fn">log.info</span>')
    expect(highlightCli('bun add @loghq/stacks')).toStartWith('<span class="lt-cmd">bun</span>')
    expect(highlightCli('./buddy archive:run --force')).toContain('<span class="lt-fn">archive:run</span>')
    expect(highlightCli('./buddy archive:run --force')).toContain('<span class="lt-flag">--force</span>')
  })

  test('the filter colours only the read filters the API has', () => {
    expect([...FILTER_FIELDS].sort()).toEqual(['channel', 'environment', 'level', 'q', 'request', 'trace'])
    expect(highlightQuery('level:error')).toContain('<span class="lt-field">level</span>')
    expect(highlightQuery('p95:500')).not.toContain('lt-field')
    for (const row of filterPane.filter(r => r.kind === 'query')) {
      for (const term of row.text.split(/\s+/))
        expect(FILTER_FIELDS.has(term.split(':')[0])).toBe(true)
    }
  })
})

describe('hero story', () => {
  test('every line fits its pane', () => {
    for (const line of serverPane)
      expect(line.text.length).toBeLessThanOrEqual(LEFT_PANE_CHARS)
    for (const line of tailPane)
      expect(`${line.level.slice(0, 5).toUpperCase()} ${line.message} ${line.ms}ms`.length).toBeLessThanOrEqual(RIGHT_PANE_CHARS)
    for (const line of filterPane)
      expect(line.text.length).toBeLessThanOrEqual(RIGHT_PANE_CHARS)
    for (const text of [phoneAlert.title, phoneAlert.detail, phoneRetention.text, `${phoneFilter.query} ${phoneFilter.result}`])
      expect(text.length).toBeLessThanOrEqual(RIGHT_PANE_CHARS)
  })

  test('runs on one timeline: each tailed line lands after the app logs it', () => {
    const emits = serverPane.filter(line => line.kind === 'code')
    expect(emits).toHaveLength(tailPane.length)
    tailPane.forEach((tail, i) => {
      expect(emits[i].text).toContain(`'${tail.message}'`)
      expect(tail.delayMs).toBeGreaterThan(emits[i].delayMs)
    })
    const lastTail = Math.max(...tailPane.map(l => l.delayMs))
    expect(Math.min(...filterPane.map(l => l.delayMs))).toBeGreaterThan(lastTail)
    expect(phoneAlert.delayMs).toBe(filterPane.find(l => l.kind === 'alert')!.delayMs)
    expect(phoneRetention.delayMs).toBe(filterPane.find(l => l.kind === 'retain')!.delayMs)
  })

  test('the retention it verifies is the Free plan window', () => {
    expect(filterPane.find(l => l.kind === 'retain')!.text).toContain(`${FREE_RETENTION_DAYS} days`)
    expect(phoneRetention.text).toContain(`${FREE_RETENTION_DAYS} days`)
    expect(ctaNote).toContain(`${FREE_RETENTION_DAYS} days`)
  })

  test('every cue has a CSS class, so no line needs an inline style', () => {
    const cues = [...serverPane, ...tailPane, ...filterPane, phoneAlert, phoneFilter, phoneRetention].map(c => c.delayMs)
    expect(Math.max(...cues) / 100).toBeLessThanOrEqual(MAX_DELAY_STEP)
    for (const ms of cues)
      expect(HOME_CSS).toContain(`.${delayClass(ms)} { --delay: ${Math.round(ms / 100) * 100}ms; }`)
    for (const line of serverPane)
      expect(HOME_CSS).toContain(`.${charsClass(line.text)} { --chars: ${line.text.length};`)
  })

  test('the rows the view prints carry those classes', () => {
    const rows = [...heroServerRows(), ...heroTailRows(), ...heroFilterRows()]
    for (const row of rows)
      expect(row.cls).toMatch(/^dl-\d+( ch-\d+)?$/)
    expect(heroServerRows().filter(r => r.kind === 'cmd' || r.kind === 'code').every(r => /ch-\d+/.test(r.cls))).toBe(true)
    expect(heroTailRows().find(r => r.level === 'error')!.slow).toBe(true)
  })
})

describe('bands below the hero', () => {
  test('five ingest tabs, each with real code and a unique id', () => {
    expect(ingestTabs.map(t => t.label)).toEqual(['Stacks', 'Bun / TS', 'Laravel / PHP', 'HTTP', 'CLI tail'])
    expect(new Set(ingestTabs.map(t => t.id)).size).toBe(ingestTabs.length)
    expect(ingestTabs.find(t => t.id === 'http')!.code).toContain('X-LogHQ-Key')
    expect(ingestTabs.find(t => t.id === 'tail')!.code).toContain('/logs/tail')
  })

  test('six flow steps, each with a command and terminal output', () => {
    expect(flowSteps).toHaveLength(6)
    for (const step of flowStepRows()) {
      expect(step.commandHtml.length).toBeGreaterThan(0)
      expect(step.outputHtml.length).toBeGreaterThanOrEqual(3)
      expect(step.outputHtml.length).toBeLessThanOrEqual(5)
    }
  })

  test('the n-th radio shows the n-th panel, for every tab and step', () => {
    for (let n = 1; n <= ingestTabs.length; n++)
      expect(HOME_CSS).toContain(`.ingest-input:nth-of-type(${n}):checked ~ .ingest-panels > .ingest-panel:nth-child(${n})`)
    for (let n = 1; n <= flowSteps.length; n++) {
      expect(HOME_CSS).toContain(`.flow-input:nth-of-type(${n}):checked ~ .flow-list > .flow-item:nth-child(${n}) .flow-body`)
      expect(HOME_CSS).toContain(`.flow-input:nth-of-type(${n}):checked ~ .flow-stage > .flow-term:nth-child(${n})`)
    }
  })

  test('8 pillars, each linking somewhere real, and an FAQ that feeds the JSON-LD', () => {
    expect(corePillars).toHaveLength(8)
    for (const pillar of corePillars) {
      expect(pillar.icon).toStartWith('i-hugeicons-')
      expect(pillar.href).toStartWith('/')
    }
    expect(faqs.length).toBeGreaterThanOrEqual(4)
    expect(VIEW).toContain('@structuredData(faqPage)')
    expect(VIEW).toMatch(/'mainEntity': scene\.faqs\.map/)
  })
})

describe('the view', () => {
  test('ships no client script and no style block', () => {
    const scripts = [...VIEW.matchAll(/<script\b([^>]*)>/g)].map(m => m[1].trim())
    expect(scripts).toEqual(['server'])
    expect(VIEW).not.toMatch(/<style\b/)
    expect(VIEW).not.toMatch(/(?:^|[^:\w-])style="/)
    expect(VIEW).not.toMatch(/\b(?:var\s|document\.|window\.)/)
  })

  test('keeps the text the release and smoke checks look for', () => {
    // scripts/smoke-deployment.ts and the Lighthouse wait loop match the raw
    // HTML, so the title stays one text run with no markup inside it.
    expect(VIEW).toContain('<h1 id="loghq-title" class="hero-title">Your logs, finally worth reading.</h1>')
    expect(VIEW).toContain('From scattered log files to one live stream.')
    expect(VIEW).toContain(`useHead({ link: [{ rel: 'canonical', href: 'https://loghq.org/' }] })`)
  })

  test('the pause checkbox comes first, so both panes can see it', () => {
    const hero = VIEW.slice(VIEW.indexOf('<section class="home-hero"'))
    expect(hero.indexOf('id="hero-pause"')).toBeLessThan(hero.indexOf('hero-desktop-card'))
    expect(hero).toContain('<label for="hero-pause" class="hero-pause-btn">')
    expect(HOME_CSS).toContain('.hero-pause-input:checked ~ .hero-desktop-card .term-anim')
    expect(HOME_CSS).toContain('.hero-pause-input:checked ~ .hero-phone-card .term-anim { animation-play-state: paused; }')
  })

  test('prints the nav observer as text', () => {
    expect(VIEW).toContain('{!! homeNavScript !!}')
  })
})

describe('motion and theming', () => {
  test('reduced motion shows the finished workspace at once', () => {
    const block = HOME_CSS.slice(HOME_CSS.lastIndexOf('@media (prefers-reduced-motion: reduce)'))
    for (const cls of ['.term-anim', '.term-line', '.term-type', '.rise'])
      expect(block).toContain(cls)
    expect(block).toContain('animation: none; opacity: 1; transform: none; clip-path: none;')
  })

  test('typing uses clip-path and steps, not width', () => {
    expect(HOME_CSS).toContain('@keyframes home-type { from { clip-path: inset(0 100% 0 0); }')
    expect(HOME_CSS).toContain('steps(var(--chars, 24), end)')
  })

  test('declares both themes, and every rule stays inside the homepage', () => {
    expect(HOME_CSS).toContain(`html[data-theme='dark'] .home-bento {`)
    expect(HOME_CSS).toContain(`html[data-theme='light'] .home-bento {`)
    const selectors = HOME_CSS.replace(/\/\*[\s\S]*?\*\//g, '').match(/[^{}]+(?=\{)/g)!.map(s => s.trim()).filter(s => s && !s.startsWith('@') && !/^(?:from|to|\d+%)$/.test(s))
    for (const selector of selectors.flatMap(s => s.split(',')).map(s => s.trim()))
      expect(selector).toMatch(/\.home-bento|:has\(\.home-hero\)/)
  })

  test('is registered with the generated sheet', () => {
    const sheets = ((theme as { preflights?: { getCSS: () => string }[] }).preflights ?? []).map(p => p.getCSS())
    expect(sheets).toContain(HOME_CSS)
  })
})

describe('nav observer', () => {
  test('passes stx strict mode with failOnViolation on', () => {
    expect(() => validateClientScript(homeNavSource, 'home-nav', { enabled: true, failOnViolation: true, allowPatterns: [] }, 'home-nav')).not.toThrow()
    expect(withStrictIgnores('const a = document.querySelector(".x")')).toBe('// stx-strict-ignore-next-line document.querySelector\nconst a = document.querySelector(".x")')
    expect(homeNavScript).toStartWith('<script data-home-nav-script>')
  })

  test('does nothing without IntersectionObserver', () => {
    const run = new Function('IntersectionObserver', 'document', homeNavSource)
    expect(() => run(undefined, undefined)).not.toThrow()
  })

  test('marks the nav ready, then flips it as the hero leaves', () => {
    const attrs: Record<string, string> = {}
    let callback: (entries: { isIntersecting: boolean }[]) => void = () => {}
    let observed: unknown = null
    class FakeObserver {
      constructor(cb: typeof callback) { callback = cb }
      observe(target: unknown) { observed = target }
    }
    const hero = {}
    const fakeDocument = {
      readyState: 'complete',
      querySelector: (sel: string) => (sel === '.home-hero' ? hero : null),
      documentElement: { setAttribute: (k: string, v: string) => { attrs[k] = v } },
      addEventListener: () => {},
    }
    new Function('IntersectionObserver', 'document', homeNavSource)(FakeObserver, fakeDocument)
    expect(observed).toBe(hero)
    expect(attrs).toEqual({ 'data-home-nav': 'ready', 'data-home-nav-visible': 'false' })
    callback([{ isIntersecting: false }])
    expect(attrs['data-home-nav-visible']).toBe('true')
    callback([{ isIntersecting: true }])
    expect(attrs['data-home-nav-visible']).toBe('false')
  })

  test('leaves a page without the hero alone', () => {
    const attrs: Record<string, string> = {}
    const fakeDocument = { readyState: 'complete', querySelector: () => null, documentElement: { setAttribute: (k: string, v: string) => { attrs[k] = v } }, addEventListener: () => {} }
    new Function('IntersectionObserver', 'document', homeNavSource)(class {}, fakeDocument)
    expect(attrs).toEqual({})
  })

  test('the nav is only hidden once the observer is ready, and focus always shows it', () => {
    expect(HOME_CSS).toContain(`html[data-home-nav='ready']:has(.home-hero) .nav[data-marketing] {`)
    expect(HOME_CSS).toContain(`html[data-home-nav='ready']:has(.home-hero) .nav[data-marketing]:focus-within { transform: translateY(0); }`)
  })
})

describe('copy', () => {
  test('no em-dash or separator en-dash in any homepage source', () => {
    for (const [path, source] of SOURCES)
      expect({ path, dashes: source.match(/[\u2013\u2014]/g)?.length ?? 0 }).toEqual({ path, dashes: 0 })
  })
})
