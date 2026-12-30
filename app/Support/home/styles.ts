/**
 * The homepage's own sheet: the cinema-bento hero, the zero-JS tabs and
 * accordion, and the motion. Registered as a preflight in config/css.ts beside
 * MARKETING, so it reaches the page through the generated stylesheet like every
 * other rule (stx-standards rule 11.1: no style block in a view).
 *
 * Every selector is rooted in `.home-bento` or keyed on `:has(.home-hero)`, so
 * nothing here can reach another page, including one the router swaps in
 * after the home page while the root attributes the nav script set are still
 * on <html>.
 *
 * Colours behind text are plain hex, never color-mix(): scripts/validate-visual.ts
 * reads computed background colours as rgb() to measure contrast, and a mixed
 * colour serialises as color(srgb ...), which it would skip.
 *
 * Interaction is HTML. The Play/Pause toggle is a checkbox, the ingest tabs and
 * the flow steps are radio groups, the FAQ is a details group. The rules that
 * pair the n-th input with the n-th panel are generated from the same data the
 * view loops over, so adding a tab is one entry in scene.ts.
 */
import { flowSteps, ingestTabs, LEFT_PANE_CHARS, MAX_DELAY_STEP } from './scene'

const B = '.home-bento'

/** `--delay` in 100ms steps and `--chars` per typed line (scene.ts delayClass / charsClass). */
function timingClasses(): string {
  const rules: string[] = []
  for (let step = 0; step <= MAX_DELAY_STEP; step++)
    rules.push(`${B} .dl-${step} { --delay: ${step * 100}ms; }`)
  for (let chars = 1; chars <= LEFT_PANE_CHARS; chars++)
    rules.push(`${B} .ch-${chars} { --chars: ${chars}; --dur: ${Math.min(900, Math.max(320, chars * 18))}ms; }`)
  return rules.join('\n')
}

/** The n-th checked radio shows the n-th panel and inverts the n-th tab. */
function radioPairs(input: string, count: number, pairs: (n: number) => string[]): string {
  const rules: string[] = []
  for (let n = 1; n <= count; n++) {
    const checked = `${B} .${input}:nth-of-type(${n}):checked`
    rules.push(`${pairs(n).map(target => `${checked} ~ ${target}`).join(',\n')} { display: block; }`)
  }
  return rules.join('\n')
}

function radioActive(input: string, count: number, target: (n: number) => string, body: string): string {
  const rules: string[] = []
  for (let n = 1; n <= count; n++)
    rules.push(`${B} .${input}:nth-of-type(${n}):checked ~ ${target(n)} { ${body} }`)
  return rules.join('\n')
}

function radioFocus(input: string, count: number, target: (n: number) => string): string {
  const rules: string[] = []
  for (let n = 1; n <= count; n++)
    rules.push(`${B} .${input}:nth-of-type(${n}):focus-visible ~ ${target(n)} { outline: 2px solid var(--bento-accent); outline-offset: 2px; }`)
  return rules.join('\n')
}

const tabs = ingestTabs.length
const steps = flowSteps.length

export const HOME_CSS = `
/* ---- tokens: light, OS dark, explicit dark, explicit light ---- */
${B} {
  --gap: 6px;
  --pane-radius: 14px;
  --pane-inset: clamp(1.25rem, 2.4vw, 2.25rem);
  --pitch-w: clamp(310px, 25cqw, 376px);
  --phone-w: clamp(260px, 21cqw, 330px);
  --bento-canvas: #e4e2db;
  --bento-pane: #fbfaf7;
  --bento-pane-2: #f2f0ea;
  --bento-ink: #1d2636;
  --bento-muted: #4b566a;
  --bento-subtle: #5a6475;
  --bento-hair: rgba(29, 38, 54, 0.09);
  --bento-accent: #394965;
  --bento-accent-ink: #ffffff;
  --term-bg: #0f1521;
  --term-chrome: #161e2d;
  --term-ink: #d6deeb;
  --term-dim: #9aa7bd;
  --term-hair: rgba(214, 222, 235, 0.09);
  --wall: radial-gradient(60% 55% at 82% 6%, rgba(249, 234, 209, 0.34), rgba(249, 234, 209, 0) 70%),
    radial-gradient(80% 70% at 0% 100%, rgba(36, 48, 72, 0.9), rgba(36, 48, 72, 0) 70%),
    linear-gradient(158deg, #56647e 0%, #344158 42%, #1b2437 78%, #141b2a 100%);
  --wall-base: #34415a;
}
@media (prefers-color-scheme: dark) {
  ${B} {
    --bento-canvas: #0b1019; --bento-pane: #141b29; --bento-pane-2: #1a2333;
    --bento-ink: #faf4e8; --bento-muted: #c4cbd7; --bento-subtle: #a7b2c4;
    --bento-hair: rgba(250, 244, 232, 0.07); --bento-accent: #f4dfbc; --bento-accent-ink: #192337;
  }
}
html[data-theme='dark'] ${B} {
  --bento-canvas: #0b1019; --bento-pane: #141b29; --bento-pane-2: #1a2333;
  --bento-ink: #faf4e8; --bento-muted: #c4cbd7; --bento-subtle: #a7b2c4;
  --bento-hair: rgba(250, 244, 232, 0.07); --bento-accent: #f4dfbc; --bento-accent-ink: #192337;
}
html[data-theme='light'] ${B} {
  --bento-canvas: #e4e2db; --bento-pane: #fbfaf7; --bento-pane-2: #f2f0ea;
  --bento-ink: #1d2636; --bento-muted: #4b566a; --bento-subtle: #5a6475;
  --bento-hair: rgba(29, 38, 54, 0.09); --bento-accent: #394965; --bento-accent-ink: #ffffff;
}

/* ---- shell: a 6px seam between every pane ---- */
html:has(.home-hero) body, html:has(.home-hero) main { background: var(--bento-canvas, var(--bg)); }
${B} {
  container-type: inline-size;
  display: flex; flex-direction: column; gap: var(--gap);
  max-width: 120rem; margin-inline: auto; padding: var(--gap);
  background: var(--bento-canvas); color: var(--bento-ink);
}
${B} .pane {
  position: relative; border-radius: var(--pane-radius);
  background: var(--bento-pane); box-shadow: inset 0 0 0 1px var(--bento-hair);
  padding: var(--pane-inset);
}
${B} .pane-2 { background: var(--bento-pane-2); }
${B} :focus-visible { outline: 2px solid var(--bento-accent); outline-offset: 2px; }
${B} .home-mono { font-family: var(--mono); }

/* ---- the nav waits above the hero, then slides in ---- */
html[data-home-nav='ready']:has(.home-hero) .nav[data-marketing] {
  position: fixed; inset-inline: 0; top: 0;
  transform: translateY(-105%); transition: transform 0.36s cubic-bezier(0.16, 1, 0.3, 1);
}
html[data-home-nav='ready'][data-home-nav-visible='true']:has(.home-hero) .nav[data-marketing],
html[data-home-nav='ready']:has(.home-hero) .nav[data-marketing]:focus-within { transform: translateY(0); }

/* ---- hero ---- */
${B} .home-hero {
  display: grid; gap: var(--gap);
  grid-template-columns: var(--pitch-w) minmax(0, 1fr) var(--phone-w);
  min-height: calc(100svh - 2 * var(--gap));
}
html:not([data-home-nav='ready']) ${B} .home-hero { min-height: calc(100svh - 68px - 2 * var(--gap)); }

${B} .hero-pitch { display: flex; flex-direction: column; }
${B} .hero-mark { display: block; width: 52px; height: 52px; border-radius: 13px; }
${B} .hero-pitch-main { margin-top: auto; display: flex; flex-direction: column; gap: 1.35rem; padding-top: 2.5rem; }
${B} .hero-title {
  margin: 0; font-weight: 600; letter-spacing: -0.045em; line-height: 1.02;
  font-size: clamp(2.45rem, 3.15vw, 2.95rem); color: var(--bento-ink);
  /* One text run, so release and smoke checks can match it in the raw HTML.
     5.85em fits "finally worth" (5.5em) and never "Your logs, finally" (6.4em
     after tracking), so the width alone breaks it after "logs," and "worth". */
  max-width: 5.85em;
}
${B} .hero-sub { margin: 0; max-width: 34ch; color: var(--bento-muted); font-size: 1rem; line-height: 1.55; text-wrap: pretty; }
${B} .home-actions { display: flex; flex-wrap: wrap; gap: 0.6rem; }
${B} .pill-btn {
  display: inline-flex; align-items: center; gap: 0.5rem; min-height: 44px; padding: 0 1.15rem;
  border-radius: 999px; font-weight: 600; font-size: 0.93rem; white-space: nowrap;
  transition: transform var(--t-interactive), background-color var(--t-interactive), box-shadow var(--t-interactive);
}
${B} .pill-btn:active { transform: translateY(1px); }
${B} .pill-btn.primary { background: var(--bento-accent); color: var(--bento-accent-ink); }
${B} .pill-btn.primary:hover { box-shadow: 0 8px 22px -10px var(--bento-accent); }
${B} .pill-btn.ghost { color: var(--bento-ink); box-shadow: inset 0 0 0 1px var(--bento-muted); }
${B} .pill-btn.ghost:hover { background: var(--bento-pane-2); }
${B} .install-bar {
  display: flex; align-items: center; gap: 0.6rem; padding: 0.7rem 0.9rem; border-radius: 10px;
  background: var(--term-bg); color: var(--term-ink); font-family: var(--mono); font-size: 0.82rem;
}
${B} .install-bar code { user-select: all; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
${B} .install-bar .lt-punc { user-select: none; }
${B} .hero-platforms { display: flex; gap: 0.85rem; margin: 0; padding: 0; list-style: none; color: var(--bento-subtle); }

/* Continuous wallpaper across the desktop and phone cards. Both draw the same
   gradient at the width of the two cards together: the desktop card from its
   left edge, the phone card from its right edge, so the seam between them cuts
   one picture rather than butting two. */
${B} .hero-desktop-card, ${B} .hero-phone-card {
  position: relative; overflow: hidden; border-radius: var(--pane-radius);
  background-color: var(--wall-base); background-image: var(--wall); background-repeat: no-repeat;
  background-size: calc(100cqw - var(--pitch-w) - var(--gap)) 100%;
}
${B} .hero-desktop-card { background-position: left top; padding: clamp(1rem, 2.2vw, 2rem); display: flex; flex-direction: column; justify-content: center; }
${B} .hero-phone-card { background-position: right top; display: grid; place-items: center; padding: 1.25rem; }

${B} .hero-pause-btn {
  position: absolute; top: 14px; right: 14px; z-index: 2;
  display: inline-flex; align-items: center; gap: 0.4rem; min-height: 32px; padding: 0 0.75rem;
  border-radius: 999px; background: #111827; color: #f3f4f6; font-size: 0.78rem; font-weight: 600; cursor: pointer;
  box-shadow: inset 0 0 0 1px rgba(255, 255, 255, 0.14);
}
${B} .hero-pause-btn .when-paused { display: none; }
${B} .hero-pause-input:checked ~ .hero-desktop-card .hero-pause-btn .when-playing { display: none; }
${B} .hero-pause-input:checked ~ .hero-desktop-card .hero-pause-btn .when-paused { display: inline-flex; }
${B} .hero-pause-btn > span { display: inline-flex; align-items: center; gap: 0.4rem; }
${B} .hero-pause-input:focus-visible ~ .hero-desktop-card .hero-pause-btn { outline: 2px solid #f4dfbc; outline-offset: 2px; }
${B} .hero-pause-input:checked ~ .hero-desktop-card .term-anim,
${B} .hero-pause-input:checked ~ .hero-phone-card .term-anim { animation-play-state: paused; }

/* The three windows: the app on the left, tail and filter stacked on the right. */
${B} .hero-desk {
  display: grid; gap: 12px; align-items: stretch;
  grid-template-columns: minmax(0, 1.42fr) minmax(0, 1fr);
  font-family: var(--mono); font-size: clamp(11px, 0.9vw, 13px); line-height: 1.7;
}
${B} .hero-desk-right { display: grid; gap: 12px; grid-template-rows: auto 1fr; }
${B} .win {
  border-radius: 12px; overflow: hidden; display: flex; flex-direction: column; background: var(--term-bg); color: var(--term-ink);
  box-shadow: 0 30px 60px -28px rgba(5, 8, 14, 0.75), inset 0 0 0 1px var(--term-hair);
}
${B} .win-bar {
  display: flex; align-items: center; gap: 0.5rem; padding: 0.55rem 0.8rem;
  background: var(--term-chrome); color: var(--term-dim); font-size: 0.92em;
  border-bottom: 1px solid var(--term-hair);
}
${B} .win-bar i { color: var(--term-dim); }
${B} .win-body { padding: 0.75rem 0.85rem 0.9rem; display: flex; flex-direction: column; flex: 1; min-height: 0; }
${B} .win-server .win-body { min-height: 20.5em; }
${B} .term-row { display: flex; gap: 0.6ch; white-space: nowrap; min-height: 1.7em; }
${B} .term-row .lt-gutter { color: var(--term-dim); flex: none; }
${B} .row-out, ${B} .row-ok { color: var(--term-dim); }
${B} .row-ok .lt-check { color: #86efac; }
${B} .row-json { padding-left: 2ch; }

${B} .tail-row { display: grid; grid-template-columns: 6ch minmax(0, 1fr) auto; gap: 0.8ch; align-items: center; min-height: 1.9em; }
${B} .tail-msg { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
${B} .sev { font-weight: 700; font-size: 0.86em; letter-spacing: 0.02em; }
${B} .sev-debug { color: #94a3b8; }
${B} .sev-info { color: #7cb5fb; }
${B} .sev-warning { color: #fbbf24; }
${B} .sev-error { color: #fb8a9c; }
${B} .lat { font-size: 0.86em; padding: 0 0.6ch; border-radius: 5px; color: var(--term-dim); box-shadow: inset 0 0 0 1px var(--term-hair); }
${B} .lat.slow { color: #fcd34d; box-shadow: inset 0 0 0 1px rgba(252, 211, 77, 0.35); }
${B} .tail-live { display: inline-flex; align-items: center; gap: 0.45rem; margin-left: auto; color: #86efac; }
${B} .tail-live::before { content: ""; width: 7px; height: 7px; border-radius: 50%; background: #4ade80; box-shadow: 0 0 0 3px rgba(74, 222, 128, 0.18); }
${B} .filter-row { display: flex; gap: 0.7ch; align-items: center; white-space: nowrap; min-height: 1.85em; }
${B} .filter-row i { flex: none; }
${B} .row-result { color: var(--term-dim); }
${B} .row-alert i { color: #fbbf24; }
${B} .row-retain i { color: #86efac; }

/* ---- tokens, pinned for the dark panes in both themes ---- */
${B} .lt-key { color: #a9bddb; }
${B} .lt-str { color: #f4dfbc; }
${B} .lt-num { color: #f6b48a; }
${B} .lt-bool { color: #d7b6f6; }
${B} .lt-punc { color: #8d9ab0; }
${B} .lt-cmd { color: #9cc7ff; font-weight: 600; }
${B} .lt-flag { color: #cbb8f4; }
${B} .lt-op { color: #f2a7c9; }
${B} .lt-fn { color: #9fe3c1; }
${B} .lt-field { color: #9cc7ff; }
${B} .lt-val { color: #f4dfbc; }

/* ---- phone ---- */
${B} .phone {
  width: min(100%, 272px); aspect-ratio: 9 / 18.5; padding: 10px; border-radius: 40px;
  background: #090d14; box-shadow: 0 40px 80px -30px rgba(5, 8, 14, 0.85), inset 0 0 0 1px rgba(255, 255, 255, 0.1);
}
${B} .phone-screen {
  height: 100%; border-radius: 31px; overflow: hidden; background: #111827; color: #e5e7eb;
  display: flex; flex-direction: column; gap: 0.7rem; padding: 2.3rem 0.9rem 1rem;
  font-size: 11.5px; line-height: 1.5;
}
${B} .phone-head { display: flex; align-items: center; gap: 0.55rem; }
${B} .phone-head img { width: 26px; height: 26px; border-radius: 7px; }
${B} .phone-head strong { display: block; font-size: 13px; color: #f9fafb; }
${B} .phone-head span { color: #a1a9b8; }
${B} .phone-list { display: flex; flex-direction: column; gap: 0.4rem; font-family: var(--mono); font-size: 10.5px; }
${B} .phone-row { display: grid; grid-template-columns: 5.6ch minmax(0, 1fr) auto; gap: 0.6ch; align-items: center; padding: 0.45rem 0.55rem; border-radius: 9px; background: #1a2232; }
${B} .phone-filter { display: flex; align-items: center; gap: 0.45rem; padding: 0.45rem 0.6rem; border-radius: 9px; background: #0b111c; font-family: var(--mono); font-size: 10.5px; box-shadow: inset 0 0 0 1px rgba(156, 199, 255, 0.25); }
${B} .phone-filter i { color: #9cc7ff; }
${B} .phone-filter-count { margin-left: auto; color: #a1a9b8; }
${B} .phone-alert { margin-top: auto; padding: 0.7rem 0.75rem; border-radius: 14px; background: #f3efe6; color: #1d2636; }
${B} .phone-alert strong { display: flex; align-items: center; gap: 0.4rem; font-size: 12px; }
${B} .phone-alert strong i { color: #b45309; }
${B} .phone-alert span { color: #4b566a; }
${B} .phone-status { display: flex; align-items: center; gap: 0.45rem; color: #a7f3c4; }

/* ---- motion: typed lines and staggered rows, all on one timeline ---- */
@keyframes home-type { from { clip-path: inset(0 100% 0 0); } to { clip-path: inset(0 0 0 0); } }
@keyframes home-line { from { opacity: 0; transform: translateY(4px); } to { opacity: 1; transform: none; } }
${B} .term-line { animation: home-line 260ms cubic-bezier(0.16, 1, 0.3, 1) var(--delay, 0ms) both; }
${B} .term-type { display: inline-block; clip-path: inset(0 100% 0 0); animation: home-type var(--dur, 600ms) steps(var(--chars, 24), end) var(--delay, 0ms) both; }
${timingClasses()}

/* ---- bands ---- */
${B} .band-head { max-width: 62ch; margin-bottom: 1.75rem; }
${B} .inline-lead { font-size: clamp(1.45rem, 2.3vw, 2rem); line-height: 1.22; letter-spacing: -0.03em; font-weight: 600; }
${B} .inline-lead h2 { display: inline; font: inherit; margin: 0; color: var(--bento-ink); }
${B} .inline-lead p { display: inline; margin: 0; color: var(--bento-muted); }
${B} .band-title { margin: 0 0 1.5rem; font-size: clamp(1.45rem, 2.3vw, 2rem); line-height: 1.15; letter-spacing: -0.03em; font-weight: 600; }

/* ingest tabs */
${B} .ingest-tablist { display: flex; flex-wrap: wrap; gap: 0.4rem; margin-bottom: 1rem; }
${B} .ingest-tablist label {
  display: inline-flex; align-items: center; gap: 0.45rem; min-height: 40px; padding: 0 0.95rem; border-radius: 999px;
  color: var(--bento-muted); font-size: 0.9rem; font-weight: 600; cursor: pointer;
  box-shadow: inset 0 0 0 1px var(--bento-hair); transition: background-color var(--t-interactive), color var(--t-interactive);
}
${B} .ingest-tablist label:hover { color: var(--bento-ink); background: var(--bento-pane-2); }
${B} .ingest-panel { display: none; }
${B} .ingest-grid { display: grid; grid-template-columns: minmax(0, 1.6fr) minmax(0, 1fr); gap: var(--gap); align-items: stretch; }
${B} .code-win { border-radius: 12px; overflow: hidden; background: var(--term-bg); }
${B} .code-win .win-bar { font-family: var(--mono); font-size: 0.8rem; }
${B} .code-win .code-body { font-size: 12.5px; min-height: 18rem; }
${B} .ingest-note { display: flex; flex-direction: column; justify-content: space-between; gap: 1rem; border-radius: 12px; padding: 1.4rem; background: var(--bento-pane-2); }
${B} .ingest-note p { margin: 0; color: var(--bento-muted); line-height: 1.6; }
${B} .ingest-note a { color: var(--bento-ink); font-weight: 600; display: inline-flex; align-items: center; gap: 0.35rem; }
${B} .ingest-note a:hover { text-decoration: underline; }
${B} .ingest-note i { color: var(--bento-accent); }
${radioPairs('ingest-input', tabs, n => [`.ingest-panels > .ingest-panel:nth-child(${n})`])}
${radioActive('ingest-input', tabs, n => `.ingest-tablist > label:nth-child(${n})`, 'background: var(--bento-ink); color: var(--bento-pane); box-shadow: none;')}
${radioFocus('ingest-input', tabs, n => `.ingest-tablist > label:nth-child(${n})`)}

/* flow accordion and its stage */
${B} .flow-grid { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1.15fr); gap: var(--gap); }
${B} .flow-list { display: flex; flex-direction: column; }
${B} .flow-item { border-top: 1px solid var(--bento-hair); }
${B} .flow-item:first-child { border-top: 0; }
${B} .flow-head {
  display: grid; grid-template-columns: 2.4ch minmax(0, 1fr) auto; align-items: center; gap: 0.9rem;
  padding: 1rem 0.25rem; cursor: pointer; font-weight: 600; font-size: 1.05rem; color: var(--bento-ink);
}
${B} .flow-index { font-family: var(--mono); font-size: 0.8rem; color: var(--bento-subtle); }
${B} .flow-head i { color: var(--bento-subtle); transition: transform var(--t-interactive); }
${B} .flow-body { display: none; padding: 0 0.25rem 1.15rem calc(2.4ch + 1.15rem); }
${B} .flow-body p { margin: 0 0 0.8rem; color: var(--bento-muted); line-height: 1.6; max-width: 52ch; }
${B} .flow-body code { display: block; padding: 0.6rem 0.8rem; border-radius: 9px; background: var(--term-bg); color: var(--term-ink); font-family: var(--mono); font-size: 0.8rem; overflow-wrap: anywhere; }
${B} .flow-stage {
  display: grid; place-items: center; padding: clamp(1.25rem, 3vw, 3rem); border-radius: 12px;
  background-color: var(--bento-pane-2);
  background-image: radial-gradient(circle at 1px 1px, var(--bento-hair) 1px, transparent 0);
  background-size: 18px 18px;
}
${B} .flow-term { display: none; width: min(100%, 520px); font-family: var(--mono); font-size: 12.5px; line-height: 1.75; }
${B} .flow-term .win-body { min-height: 9.5em; gap: 0.15rem; }
${B} .flow-term .term-row { white-space: pre-wrap; overflow-wrap: anywhere; }
${radioPairs('flow-input', steps, n => [`.flow-list > .flow-item:nth-child(${n}) .flow-body`, `.flow-stage > .flow-term:nth-child(${n})`])}
${radioActive('flow-input', steps, n => `.flow-list > .flow-item:nth-child(${n}) .flow-head i`, 'transform: rotate(90deg); color: var(--bento-accent);')}
${radioFocus('flow-input', steps, n => `.flow-list > .flow-item:nth-child(${n}) .flow-head`)}

/* core pillars: 4 x 2, air over cards */
${B} .pillars { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: clamp(1.5rem, 3vw, 3rem) clamp(1.25rem, 2.5vw, 2.5rem); }
${B} .pillar { display: flex; flex-direction: column; gap: 0.45rem; }
${B} .pillar i { color: var(--bento-accent); margin-bottom: 0.35rem; }
${B} .pillar h3 { margin: 0; font-size: 1rem; font-weight: 600; color: var(--bento-ink); }
${B} .pillar p { margin: 0; color: var(--bento-muted); font-size: 0.93rem; line-height: 1.55; }
${B} .pillar:hover h3 { text-decoration: underline; text-underline-offset: 3px; }

/* faq and closing call */
${B} .faq-band { display: grid; grid-template-columns: minmax(0, 0.8fr) minmax(0, 1.2fr); gap: var(--gap); }
${B} .faq-list { display: flex; flex-direction: column; }
${B} .faq-list details { border-top: 1px solid var(--bento-hair); }
${B} .faq-list details:first-child { border-top: 0; }
${B} .faq-list summary { list-style: none; display: flex; justify-content: space-between; align-items: center; gap: 1rem; padding: 1rem 0.25rem; cursor: pointer; font-weight: 600; color: var(--bento-ink); }
${B} .faq-list summary::-webkit-details-marker { display: none; }
${B} .faq-list summary i { flex: none; color: var(--bento-subtle); transition: transform var(--t-interactive); }
${B} .faq-list details[open] summary i { transform: rotate(45deg); }
${B} .faq-list details p { margin: 0; padding: 0 0.25rem 1.1rem; color: var(--bento-muted); line-height: 1.6; max-width: 62ch; }
${B} .home-cta {
  display: flex; flex-direction: column; align-items: flex-start; justify-content: flex-end; gap: 1.25rem; min-height: 22rem;
  border-radius: var(--pane-radius); padding: clamp(1.5rem, 4vw, 3.5rem);
  background-color: var(--wall-base); background-image: var(--wall); color: #fffaf0;
}
${B} .home-cta h2 { margin: 0; font-size: clamp(2rem, 4.4vw, 3.4rem); font-weight: 600; letter-spacing: -0.045em; line-height: 1.03; }
${B} .home-cta p { margin: 0; max-width: 46ch; color: #eef0f5; line-height: 1.6; }
${B} .home-cta .pill-btn.primary { background: #faecd3; color: #192337; }
${B} .home-cta .pill-btn.ghost { color: #fffaf0; box-shadow: inset 0 0 0 1px rgba(255, 250, 240, 0.4); }
${B} .home-cta .pill-btn.ghost:hover { background: rgba(255, 250, 240, 0.1); }
/* On the closing wallpaper the accent ring sits on a near match (1.1:1), so the
   pills there take the cream of the primary pill instead. */
${B} .home-cta :focus-visible { outline-color: #faecd3; }

/* Bands rise into place as they scroll in, where the browser can tie it to scroll. */
@supports (animation-timeline: view()) {
  @media (prefers-reduced-motion: no-preference) {
    ${B} .rise { animation: home-line linear both; animation-timeline: view(); animation-range: entry 0% entry 35%; }
  }
}

/* ---- tablet: pitch on top, desktop and phone side by side ---- */
@media (max-width: 1099px) {
  ${B} { --pitch-w: 0px; }
  ${B} .home-hero { grid-template-columns: minmax(0, 1fr) var(--phone-w); min-height: 0; }
  html:not([data-home-nav='ready']) ${B} .home-hero { min-height: 0; }
  ${B} .hero-pitch { grid-column: 1 / -1; }
  ${B} .hero-pitch-main { padding-top: 1.5rem; }
  ${B} .hero-desktop-card, ${B} .hero-phone-card { background-size: 100cqw 100%; }
  ${B} .hero-desk { grid-template-columns: minmax(0, 1fr); padding-top: 2.4rem; }
  ${B} .hero-desk-right { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  ${B} .pillars { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  ${B} .flow-grid, ${B} .faq-band { grid-template-columns: minmax(0, 1fr); }
}

/* ---- phone: one column all the way down ---- */
@media (max-width: 767px) {
  ${B} { --pane-inset: 1.15rem; }
  ${B} .home-hero { grid-template-columns: minmax(0, 1fr); }
  ${B} .hero-desktop-card, ${B} .hero-phone-card { background-size: cover; background-position: center; }
  ${B} .hero-desktop-card { padding: 0.75rem; }
  ${B} .hero-desk { font-size: 10.8px; padding-top: 2.6rem; }
  ${B} .hero-desk-right { grid-template-columns: minmax(0, 1fr); }
  ${B} .win-server .win-body { min-height: 0; }
  ${B} .hero-phone-card { padding: 1.5rem 1rem; }
  ${B} .ingest-grid { grid-template-columns: minmax(0, 1fr); }
  ${B} .ingest-tablist { gap: 0.35rem; }
  ${B} .ingest-tablist label { flex: none; padding: 0 0.7rem; font-size: 0.82rem; }
  ${B} .code-win .code-body { font-size: 11.5px; min-height: 0; }
  ${B} .pillars { grid-template-columns: minmax(0, 1fr); }
}

/* Interaction: how the homepage's controls answer a pointer. After the rules
   above so it wins at equal specificity, before reduced motion so that still
   has the last word. Colours stay where they are; this adds depth, press and
   motion, and movement only runs when reduced motion is not asked for. */
${B} .pill-btn { transition: color var(--t-interactive, 150ms ease-in-out), background-color var(--t-interactive, 150ms ease-in-out), box-shadow var(--t-interactive, 150ms ease-in-out), translate var(--t-interactive, 150ms ease-in-out), scale var(--t-interactive, 150ms ease-in-out); }
${B} .pill-btn:active { transform: none; }
${B} .pill-btn.ghost:hover { box-shadow: inset 0 0 0 1px var(--bento-ink), 0 8px 20px -14px rgba(0, 0, 0, 0.5); }
${B} .home-cta .pill-btn.ghost:hover { box-shadow: inset 0 0 0 1px rgba(255, 250, 240, 0.7); }
${B} .pill-btn i, ${B} .pill-btn svg { transition: translate var(--t-interactive, 150ms ease-in-out); }
${B} .hero-pause-btn { transition: background-color var(--t-interactive, 150ms ease-in-out), box-shadow var(--t-interactive, 150ms ease-in-out), translate var(--t-interactive, 150ms ease-in-out), scale var(--t-interactive, 150ms ease-in-out); }
${B} .hero-pause-btn:hover { background: #1f2937; box-shadow: inset 0 0 0 1px rgba(255, 255, 255, 0.34); }
${B} .ingest-tablist label { transition: color var(--t-interactive, 150ms ease-in-out), background-color var(--t-interactive, 150ms ease-in-out), box-shadow var(--t-interactive, 150ms ease-in-out), scale var(--t-interactive, 150ms ease-in-out); }
${B} .ingest-tablist label:hover { box-shadow: inset 0 0 0 1px var(--bento-muted); }
${B} .ingest-note a { text-decoration-line: underline; text-decoration-thickness: 1px; text-underline-offset: 4px; text-decoration-color: transparent; transition: text-decoration-color var(--t-interactive, 150ms ease-in-out); }
${B} .ingest-note a:hover { text-decoration-color: currentColor; }
${B} .pillar h3 { text-decoration-line: underline; text-decoration-thickness: 1px; text-underline-offset: 3px; text-decoration-color: transparent; transition: text-decoration-color var(--t-interactive, 150ms ease-in-out); }
${B} .pillar:hover h3 { text-decoration-color: currentColor; }
${B} .pillar i { transition: translate var(--t-interactive, 150ms ease-in-out); }
${B} .flow-head { transition: color var(--t-interactive, 150ms ease-in-out); }
${B} .flow-head:hover { color: var(--bento-ink); }
${B} .flow-head i { transition: transform var(--t-interactive), color var(--t-interactive, 150ms ease-in-out); }
${B} .flow-head:hover i { color: var(--bento-ink); }
${B} .faq-list summary i { transition: transform var(--t-interactive), color var(--t-interactive, 150ms ease-in-out); }
${B} .faq-list summary:hover i { color: var(--bento-ink); }
@media (prefers-reduced-motion: no-preference) {
  ${B} .pill-btn:hover { translate: 0 -1px; }
  ${B} .pill-btn:active { translate: 0 0; scale: 0.985; }
  ${B} .pill-btn.primary:hover i:last-child, ${B} .pill-btn.primary:hover svg:last-child { translate: 2px 0; }
  ${B} .ingest-tablist label:active { scale: 0.97; }
  ${B} .hero-pause-btn:hover { translate: 0 -1px; }
  ${B} .hero-pause-btn:active { translate: 0 0; scale: 0.97; }
  ${B} .pillar:hover i { translate: 0 -2px; }
}

/* ---- reduced motion: the finished workspace, at once ---- */
@media (prefers-reduced-motion: reduce) {
  ${B} .term-anim, ${B} .term-line, ${B} .term-type, ${B} .rise { animation: none; opacity: 1; transform: none; clip-path: none; }
  ${B} .pill-btn, ${B} .flow-head i, ${B} .faq-list summary i { transition: none; }
  ${B} .pill-btn { transition: color var(--t-interactive, 150ms ease-in-out), background-color var(--t-interactive, 150ms ease-in-out), box-shadow var(--t-interactive, 150ms ease-in-out); }
  ${B} .flow-head i, ${B} .faq-list summary i { transition: color var(--t-interactive, 150ms ease-in-out); }
  html[data-home-nav='ready']:has(.home-hero) .nav[data-marketing] { transition: none; }
}
`
