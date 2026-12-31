import type { CrosswindConfig, Theme } from '@cwcss/crosswind'
import { SYNTAX_DARK, SYNTAX_LIGHT, syntaxTokenRules, syntaxVariables } from '@stacksjs/components'
import { HOME_CSS } from '../app/Support/home/styles'
import { INTERACTION_CSS, INTERACTION_SHORTCUTS } from '../app/Support/interaction-css'

/**
 * Crosswind (utility CSS) config.
 *
 * The palette is registered here as semantic colour tokens backed by CSS custom
 * properties (`--bg`, `--panel`, `--border`, `--text*`, `--accent`). That gives
 * real utilities — `bg-panel`, `text-subtle`, `border-line`, `text-accent` —
 * instead of inline `style="color: var(--…)"`, while the variables still swap
 * under `[data-theme]` and `prefers-color-scheme`, so dark mode works without a
 * `dark:` on every class.
 *
 * WHAT ACTUALLY REACHES THE PAGE
 *
 * The stx serve path does not hand this file to Crosswind wholesale. It rebuilds
 * the generator config at @stacksjs/stx/dist/dev-server/crosswind.js — the
 * `crosswindConfig` literal — and only some of what is written here survives.
 * Verified against the installed build, not assumed:
 *
 *   theme.extend   merged explicitly, and it is the ONLY theme path that
 *                  survives; a top-level `theme.colors` is dropped.
 *   safelist       concatenated with the base safelist.
 *   shortcuts      read when expanding classes.
 *
 *   content        OVERRIDDEN to []. Class extraction runs over the RENDERED
 *                  HTML, not over globs, so a content list means nothing here.
 *   output         OVERRIDDEN to "". The CSS is injected as a <style> tag.
 *   minify         OVERRIDDEN to false.
 *   preflights     merged and EMITTED. This entry used to say the opposite,
 *                  and it was true when it was written: the old dev-server
 *                  merge read only `theme.extend`, `safelist` and `shortcuts`
 *                  and dropped `preflights`, `darkMode`, `cssVariables`,
 *                  `rules`, `blocklist` and `variants` outright. stacksjs/stx
 *                  #1867 unified the two render paths onto one merge, and the
 *                  installed 0.2.520 carries the fix — its own ts-css-config
 *                  documents the old behaviour in the past tense.
 *
 *                  Re-verified here rather than taken from a changelog:
 *                  mergeCssConfig() reports includePreflight true, carries the
 *                  entries into `config`, and every rule below comes back out
 *                  of toCSS(). The stale note mattered, because it is why this
 *                  app's tokens went to public/app-chrome.css instead.
 *
 *                  One constraint is real, and it is neither quoting nor
 *                  structure. The engine replaces a `font-family` written
 *                  literally in a preflight when the rule is in the SPACED
 *                  form (`sel { prop: value; }`) and the stack begins
 *                  `ui-sans-serif`; it substitutes the theme's own sans.
 *                  Quoting makes no difference and nothing after it is
 *                  swallowed -- this entry claimed both, from a reading rather
 *                  than a measurement. Behind a custom property, or read
 *                  through `var()`, nothing is rewritten, which is what both
 *                  font-family declarations below do. Several rules in one
 *                  getCSS() are fine.
 *
 * Anything not on the surviving list is decoration. This file used to carry
 * `content`, `minify`, and `preflight: true` — and that last one is not even a
 * key of CrosswindConfig; the real name is `includePreflight`, so it was a
 * silent no-op that read as configuration. None of it was caught because the
 * file ended in a bare `}` with no `satisfies`, and `config/` sat outside
 * tsconfig's include.
 *
 * @see https://github.com/cwcss/crosswind
 */
/*
 * The design tokens. Declared here and nowhere else (stx-standards rule 3,
 * §11.2).
 *
 * They were in public/tokens.css, linked into every route from config/ui.ts,
 * on the claim restated at the top of that file: that `preflights` "is spread
 * into the generator config and then never emitted", proven "with a probe
 * token that appears nowhere in the served CSS on any route". That probe was
 * real, and so was the result. It is also what the `preflights` entry above
 * already records as fixed: stacksjs/stx #1867 unified the two render paths
 * onto one merge, and this config has carried the correction for a while. Only
 * the two stylesheets still said it, which is why 83 declarations lived
 * outside this file.
 *
 * Re-probed on the installed stx 0.2.532 before moving anything, the same way
 * the original probe was run: mergeCssConfig() reports includePreflight true,
 * carries the entries into `config`, and a probe token placed in `preflights`
 * comes back out of toCSS(). DATE_RANGE_PICKER_CSS below had been reaching
 * /analytics the whole time, which is the same proof from the other direction.
 *
 * Still FIRST, which is what the old link order said: before APP_CHROME so
 * that can read the palette, and before /marketing.css, which the marketing
 * layout adds and which declares a richer overlapping set. Later still wins,
 * and marketing.css is unlayered while this is @layer tc-base, so it wins
 * harder than it did. That is the direction it already wanted.
 */
const TOKENS = `
:root {
  /* The one declaration that reaches the parts of the page we do not draw.
   *
   * Native UI — the select popup, scrollbars, the date and colour pickers, form
   * control backgrounds, the spellcheck underline, the caret — is painted by the
   * browser from \`color-scheme\`, not from our custom properties. Undeclared it
   * defaults to \`light\`, so on a dark loghq the project dropdown opened as a
   * white popup on a #131a27 page and the scrollbars stayed light. No amount of
   * token work reaches those pixels; this is the only thing that does.
   *
   * It is declared on all four blocks below and not once on \`:root\` with both
   * values, because \`color-scheme: light dark\` means "either is fine, follow the
   * OS" — which is wrong the moment someone picks a theme explicitly. The
   * attribute blocks have to be able to override the media query, exactly like
   * every colour here. */
  color-scheme: light;
  --bg: #f8f7f3;
  --panel: #ffffff;
  --border: rgba(15, 23, 42, 0.09);
  --text: #1d2636;
  --text-2: #4b566a;
  --text-3: #636b7a;
  /* Moon haze. Keep the brand distinct from status and severity labels. */
  --accent: #394965;
  --accent-soft: rgba(57, 73, 101, 0.08);
  --accent-ink: #ffffff;
  --ok: #16a34a;
  --warn: #b91c1c;
  --sans: 'Space Grotesk', ui-sans-serif, system-ui, sans-serif;
  --mono: 'JetBrains Mono', ui-monospace, SFMono-Regular, Menlo, monospace;

  /* Log severity. These were six hex literals inside a levelColor() switch in
   * dashboard.stx, with two of them repeated in the stats array — so the same
   * "warning amber" was written twice and could drift.
   *
   * They were also a single set used on BOTH themes. The dark values below are
   * exactly what shipped before, so dark is unchanged; light gets darker,
   * higher-contrast variants, because #fb7185 on a #f8f7f3 background is not a
   * readable label. */
  --sev-critical: #be123c;
  --sev-error: #e11d48;
  --sev-warning: #b45309;
  --sev-notice: #0369a1;
  --sev-info: #1d4ed8;
  --sev-debug: #64748b;
}

@media (prefers-color-scheme: dark) {
  :root {
    color-scheme: dark;
    --bg: #131a27;
    --panel: #1d2636;
    --border: rgba(148, 163, 184, 0.12);
    --text: #faf4e8;
    --text-2: #c4cbd7;
    --text-3: #99a6bb;
    --accent: #f4dfbc;
    --accent-soft: rgba(244, 223, 188, 0.1);
    --accent-ink: #192337;
    --ok: #4ade80;
    --warn: #f87171;
  --sev-critical: #f43f5e;
  --sev-error: #fb7185;
  --sev-warning: #f59e0b;
  --sev-notice: #38bdf8;
  --sev-info: #60a5fa;
  --sev-debug: #94a3b8;
  }
}

:root[data-theme='dark'] {
  color-scheme: dark;
  --bg: #131a27;
  --panel: #1d2636;
  --border: rgba(148, 163, 184, 0.12);
  --text: #faf4e8;
  --text-2: #c4cbd7;
  --text-3: #99a6bb;
  --accent: #f4dfbc;
  --accent-soft: rgba(244, 223, 188, 0.1);
  --accent-ink: #192337;
  --ok: #4ade80;
  --warn: #f87171;
  --sev-critical: #f43f5e;
  --sev-error: #fb7185;
  --sev-warning: #f59e0b;
  --sev-notice: #38bdf8;
  --sev-info: #60a5fa;
  --sev-debug: #94a3b8;
}

:root[data-theme='light'] {
  color-scheme: light;
  --bg: #f8f7f3;
  --panel: #ffffff;
  --border: rgba(15, 23, 42, 0.09);
  --text: #1d2636;
  --text-2: #4b566a;
  --text-3: #636b7a;
  --accent: #394965;
  --accent-soft: rgba(57, 73, 101, 0.08);
  --accent-ink: #ffffff;
  --ok: #16a34a;
  --warn: #b91c1c;
  --sev-critical: #be123c;
  --sev-error: #e11d48;
  --sev-warning: #b45309;
  --sev-notice: #0369a1;
  --sev-info: #1d4ed8;
  --sev-debug: #64748b;
}

body {
  background: var(--bg);
  color: var(--text);
  font-family: var(--sans);
  -webkit-font-smoothing: antialiased;
}

/* Unlayered text utilities outrank tc-base. Override only the small
 * controls on mobile and coarse pointers, including landscape phones. */
@media (max-width: 64rem), (pointer: coarse) {
  input:is(.field, .text-sm, .text-xs), select.text-sm, textarea.text-sm {
    font-size: max(1rem, 16px) !important;
  }
  .search-input { min-width: 0; }
}

/* Skeleton shimmer, from account.stx's <style> block. Utilities cannot declare
 * a @keyframes, so this is a preflight, which is the documented home for one.
 *
 * Named loghq-pulse rather than pulse on purpose. Crosswind emits its own
 * \`@keyframes pulse\` (0%,100% opacity 1; 50% opacity .5) as soon as any page
 * uses \`animate-pulse\`, into a sheet that is linked AFTER this file. A
 * same-named keyframe there would silently replace this one and change the
 * animation rather than error.
 */
@keyframes loghq-pulse {
  0%,
  100% {
    opacity: 0.5;
  }
  50% {
    opacity: 0.9;
  }
}

/* The one element that uses it, as a named class rather than an arbitrary
 * \`[animation:loghq-pulse_1.4s_ease-in-out_infinite]\` utility.
 *
 * That utility worked. What never worked was the guard beside it,
 * \`motion-reduce:[animation:none]\`: a variant on an arbitrary property is not
 * recognised by crosswind's class extractor, so it produced no rule at all and
 * the skeleton kept pulsing for people who asked their system not to animate.
 * Silent, as that whole class of miss is -- no error, no warning, nothing in
 * the sheet. Filed as stacksjs/ts-css#37; the generator side of it is fixed in
 * 0.3.14 (#36), the extractor is not.
 *
 * Both halves live here, in source order, so the reduced-motion case does not
 * depend on the extractor, on crosswind's output ordering, or on an
 * !important. It also cannot be separated from the keyframes it guards. Note
 * this file is linked BEFORE the generated sheet, which is why the animation
 * is declared here rather than left as a utility for this rule to fight.
 */
.skeleton-pulse {
  animation: loghq-pulse 1.4s ease-in-out infinite;
}

@media (prefers-reduced-motion: reduce) {
  .skeleton-pulse {
    animation: none;
  }
}

/* Theme-toggle icon swap. Three identical copies of this lived in
 * dashboard.stx, settings.stx and projects/index.stx.
 *
 * It stays CSS because no utility can express it: the selector is an
 * attribute-state descendant, \`[data-t="light"] .ic-sun\`, driven by the
 * \`theme()\` signal through \`:data-t\` on the button. The alternative — a
 * \`:show\` binding on each icon — would need \`style="display:none"\` on both to
 * avoid showing both icons before hydration, trading a state rule for two
 * inline styles and a hydration dependency on something that is currently
 * pure CSS.
 */
.theme-btn .ic-sun,
.theme-btn .ic-moon {
  display: none;
}

/* Keyed off the ROOT element, not off the button.
 *
 * These used to read \`.theme-btn[data-t='light']\`, where data-t came from a
 * \`:data-t="theme()"\` binding — a client signal. So before hydration the button
 * carried no data-t at all, neither rule matched, and the pair above left BOTH
 * icons display:none: the theme control rendered as an empty box on every cold
 * load. There is no server-known theme to put in a static counterpart either,
 * so the fix is not a static attribute; it is keying off something that IS set
 * before first paint.
 *
 * stx's color-mode boot script sets data-theme on the root above every
 * stylesheet (config/ui.ts app.colorMode), and useColorMode keeps it current
 * afterwards, so the correct icon paints immediately and the mirror signal the
 * binding needed is gone from all three pages. */
:root[data-theme='light'] .theme-btn .ic-sun {
  display: block;
}

:root[data-theme='dark'] .theme-btn .ic-moon {
  display: block;
}
`

/*
 * App-surface CSS that utilities provably cannot express: pseudo-elements,
 * attribute-state selectors, bare element selectors, @keyframes, and the
 * dashboard's page-scoped accent.
 *
 * From public/app-chrome.css, which opened by naming this file as where
 * ch.11.2/11.7 says it belongs and then explaining why it could not be here.
 * See TOKENS above for why that reason no longer holds.
 *
 * Rules that WERE expressible are deliberately absent -- they live as
 * utilities in the markup. Do not move a rule back here because it is more
 * convenient.
 *
 * The cascade, measured rather than reasoned about, because this sheet used to
 * be linked between /tokens.css and /marketing.css and is now layered:
 *
 *   against a utility  A utility is unlayered and this is @layer tc-base, so a
 *     utility wins outright instead of winning ties on order. That is what the
 *     old header asked for ("before the Crosswind sheet so utilities still win
 *     a specificity tie"), now unconditional. Nothing here relied on beating
 *     one by specificity: every selector was checked against the app markup.
 *
 *   against marketing.css  Zero class names are shared between the two files.
 *     The only selectors both write are `:root`, `html` and two at-rules, and
 *     they do not collide: this declares `--slack`/`--discord` where marketing
 *     declares `--bg`/`--text`/`--surface`, both set `scroll-behavior: smooth`
 *     on `html` to the same value, and the three reduced-motion blocks across
 *     the two files target disjoint classes with no !important between them.
 *     So the layer change reverses nothing.
 *
 * Verified end to end by diffing the computed value of 58 properties on every
 * element of 11 served pages, before against after.
 */
const APP_CHROME = `
.page-dashboard {
  --rail: var(--accent-soft);
}

/* Channel brand colours. Only settings uses them, but they are declared here
 * with everything else rather than in a page tag. */
:root {
  --slack: #611f69;
  --discord: #5865f2;
}

@media (prefers-color-scheme: dark) {
  :root {
    --discord: #818cf8;
  }
}

:root[data-theme='dark'] {
  --discord: #818cf8;
}

:root[data-theme='light'] {
  --discord: #5865f2;
}

/* Tabular numerals for the log stream's counts and timestamps, so digits do
 * not jitter as values change.
 *
 * This is a real rule rather than an arbitrary property because the value has
 * to be quoted — \`font-feature-settings: 'tnum' 1\` — and a quoted value cannot
 * survive Crosswind's class-name syntax. Written as
 * [font-feature-settings:'tnum'_1] it generates NOTHING; the three
 * font-feature-settings declarations in the served sheet are all preflight
 * resets, and the computed value on the element stayed \`normal\`.
 *
 * \`tabular-nums\` is not a substitute: it sets font-variant-numeric, a
 * different property, and would not reproduce the measured baseline.
 */
.tnum {
  font-feature-settings: 'tnum' 1;
}

/* ---------------------------------------------------------------------------
 * Bare element selectors — no utility targets an element type
 * ------------------------------------------------------------------------ */
html {
  scroll-behavior: smooth;
}

/* ---------------------------------------------------------------------------
 * settings: the alert-channel toggle
 *
 * The knob is a ::after pseudo-element and both states are attribute-driven.
 * Crosswind generates nothing for \`after:\` or for a \`[data-on]\` variant.
 * ------------------------------------------------------------------------ */
.tgl::after {
  content: '';
  position: absolute;
  top: 2px;
  left: 2px;
  width: 18px;
  height: 18px;
  border-radius: 999px;
  background: #fff;
  transition: transform var(--t-interactive);
}

/* The four rules below carry !important, and they are exactly the ones whose
 * element also carries a utility for the same property. While this was a
 * linked stylesheet they won on specificity -- an attribute-state or
 * tag-scoped selector outranks a single-class utility. As a preflight they are
 * in @layer tc-base and a utility is unlayered, which beats a layer at ANY
 * specificity, so without the marks they stop applying.
 *
 * Measured on a probe page carrying the real class lists from settings.stx and
 * dashboard.stx, with the before and after sheets swapped underneath it:
 *
 *   .tgl[data-on='1']          rgb(74,222,128) -> rgba(148,163,184,0.12), ie
 *                              the toggle stops turning green and reads as off
 *                              in both states (loses to \`bg-line\`)
 *   .seg-slack[data-sel='1']   rgb(97,31,105) -> rgb(16,19,28), the selected
 *                              channel loses its brand fill (\`bg-panel\`), and
 *                              .seg's own colour goes with it (\`text-muted\`)
 *   .dz-overlay[hidden]        display none -> flex, so the delete-zone modal
 *                              is permanently open over the settings page
 *                              (loses to \`flex\`)
 *   a.pill:hover               the hover paint stops arriving at all, because
 *                              the utilities it has to beat (\`bg-accent\`,
 *                              \`border-accent\`, \`text-accent-ink\`) carry no
 *                              hover variant and so apply in every state
 *
 * Marked per declaration rather than per rule: only the properties that
 * actually collide, so the override is exactly as wide as the utility it has
 * to beat. */
.tgl[data-on='1'] {
  background: var(--ok) !important;
}

.tgl[data-on='1']::after {
  transform: translateX(16px);
}

/* settings: the Slack/Discord channel picker. Selected state is attribute
 * driven, and each brand paints its own fill. */
.seg[data-sel='1'] {
  color: var(--accent-ink) !important;
  border-color: transparent !important;
}

.seg-slack[data-sel='1'] {
  background: var(--slack) !important;
}

.seg-discord[data-sel='1'] {
  background: var(--discord) !important;
}

/* settings: delete-zone modal. \`[hidden]\` has to beat the overlay's own
 * \`display: flex\`, which a utility cannot guarantee — the engine's own
 * preflight \`[hidden]{display:none}\` ties with \`.flex\` on specificity and
 * loses on order, and this rule, being layered, loses to it outright. Hence
 * the mark. */
.dz-overlay[hidden] {
  display: none !important;
}

@keyframes dz-fade {
  from {
    opacity: 0;
  }

  to {
    opacity: 1;
  }
}

@keyframes dz-pop {
  from {
    opacity: 0;
    transform: translateY(6px) scale(0.98);
  }

  to {
    opacity: 1;
    transform: none;
  }
}

/* ---------------------------------------------------------------------------
 * dashboard
 *
 * Moved verbatim from dashboard.stx's <style> block. Every family below is
 * entangled with a selector no utility reaches, so splitting them would have
 * meant half a component in each place:
 *
 *   .pill*        hover/active are tag-scoped (\`a.pill:hover, button.pill:hover\`)
 *                 on purpose — the disabled pager is a <span class="pill"> and
 *                 must NOT light up on hover.
 *   .log-row      \`details[open] > .log-row\` has to outrank the hover state.
 *   .search-input ::placeholder and :focus-visible.
 *   .chrome-*     \`.chrome-pro, .chrome-pro:hover\` cancels .chrome-upgrade's
 *                 hover: Pro is a status, not an action.
 *   summary       bare element selector plus ::-webkit-details-marker.
 *   :focus-visible a bare-element accessibility rule, not optional.
 *   .grain,       data-URI backgrounds with prefers-color-scheme variants.
 *   .reveal       @keyframes plus a reduced-motion variant.
 *
 * What IS expressible went the other way and is now utilities in the markup:
 * .mono, .wordmark, .wordmark-link, .panel, .lvl-chip, .ctx-pre and .icon-btn.
 * ------------------------------------------------------------------------ */
.pill { border-radius: 999px; transition: color var(--t-interactive), border-color var(--t-interactive), background-color var(--t-interactive), transform var(--t-interactive); }
a.pill:hover, button.pill:hover { color: var(--text) !important; border-color: color-mix(in srgb, var(--accent) 45%, var(--border)) !important; background: color-mix(in srgb, var(--accent) 6%, transparent) !important; }
a.pill:active, button.pill:active { transform: translateY(1px); }
/* Filter-tab state. These were inline style ternaries on every tab, which
  outrank the hover rules above and could not be themed. The two levels differ
  because the severity tabs are the primary control and the range tabs are
  secondary. */
.pill-on { color: var(--accent-ink); background: var(--accent); border-color: var(--accent); }
a.pill-on:hover { color: var(--accent-ink); background: var(--accent); border-color: var(--accent); }
.pill-off { color: var(--text-2); border-color: var(--border); }
.pill-on-soft { color: var(--accent); border-color: var(--accent); }
.pill-off-soft { color: var(--text-3); border-color: var(--border); }
.log-row { transition: background-color var(--t-interactive); }
.log-row:hover { background: color-mix(in srgb, var(--accent) 4%, transparent); }
details[open] > .log-row { background: color-mix(in srgb, var(--accent) 5%, transparent); }
summary { list-style: none; cursor: pointer; }
summary::-webkit-details-marker { display: none; }
.search-input { background: var(--panel); border: 1px solid var(--border); border-radius: 999px; color: var(--text); outline: none; transition: border-color var(--t-interactive); }
.search-input:focus { border-color: color-mix(in srgb, var(--accent) 50%, var(--border)); }
.search-input::placeholder { color: var(--text-3); }
/* Position was an inline style string assembled in JS. It lives here now, so
  the chrome is styleable and themeable like everything else. */
.chrome-logout, .chrome-upgrade { display: inline-flex; gap: 8px; align-items: center; justify-content: center; min-height: 44px; text-decoration: none; padding: 8px 13px; border-radius: 9px; font-size: 13px; line-height: 1; font-family: var(--sans, ui-sans-serif); }
.chrome-logout { right: 18px; font-weight: 500; cursor: pointer; border: 1px solid var(--border); background: var(--panel); color: var(--text-2); transition: color var(--t-interactive), border-color var(--t-interactive); }
.chrome-logout:hover { color: var(--text); border-color: color-mix(in srgb, var(--accent) 45%, var(--border)); }
.chrome-upgrade { right: 112px; font-weight: 600; text-decoration: none; background: var(--accent); color: var(--accent-ink); transition: filter var(--t-interactive), transform var(--t-interactive); }
.chrome-upgrade:hover { filter: brightness(1.12); }
.chrome-upgrade:active { transform: translateY(1px); }
/* Pro is a status, not an action: no link, no hover lift. */
.chrome-pro, .chrome-pro:hover { background: transparent; color: var(--accent); border: 1px solid var(--accent); cursor: default; filter: none; }
/* The ONLY .reveal in the app. marketing.css carried a second copy with
  different values (0.6s/12px against this one's 0.5s/10px) and a second
  @keyframes of the same name; both sheets load on every marketing page, so the
  marketing copy won there and this one only ever reached the dashboard. These
  are the marketing values, kept because 23 pages used them and one did not. */
.reveal { opacity: 0; transform: translateY(12px); animation: reveal 0.6s cubic-bezier(0.16, 1, 0.3, 1) forwards; }
@keyframes reveal { to { opacity: 1; transform: none; } }
@media (prefers-reduced-motion: reduce) { .reveal { animation: none; opacity: 1; transform: none; } }
/* Keyboard focus — a visible ring on every interactive control (accessibility,
  not optional). Search gets an inset ring so it doesn't clash with its pill.

  This rule used to also declare \`border-radius: 8px\`, which was not a property
  of the ring — it RESHAPED THE ELEMENT for as long as it held focus. Tabbing
  onto a filter tab squared off its 999px pill; the same happened to the pager
  and to every rounded control here, because \`a:focus-visible\` (0,1,1) outranks
  \`.pill\` (0,1,0). Nothing about a keyboard user's focus should change an
  element's geometry.

  Nothing replaces it: \`outline\` has followed the element's own border-radius
  since Chrome 94 / Firefox 88 / Safari 16.4, so the ring is correctly rounded
  on a pill and correctly square on a square control, which is what the 8px was
  reaching for in the first place. */
a:focus-visible, button:focus-visible, summary:focus-visible, select:focus-visible {
  outline: 2px solid var(--accent); outline-offset: 2px;
}
summary:focus-visible { outline-offset: -2px; }
.search-input:focus-visible { outline: none; border-color: color-mix(in srgb, var(--accent) 60%, var(--border)); box-shadow: 0 0 0 3px color-mix(in srgb, var(--accent) 18%, transparent); }
/* Physical press feedback on a log row. */
.log-row:active { background: color-mix(in srgb, var(--accent) 9%, transparent); }
/* Time, severity, channel, message and host. */
.log-row { display: grid; grid-template-columns: 4.75rem 3.75rem 6rem minmax(0, 1fr) 6rem; align-items: center; column-gap: 0.75rem; }
/* Subtle grain so the flat surfaces don't read as sterile. Fixed, non-blocking,
  barely-there; sits under the floating chrome (z-60). */
.grain { position: fixed; inset: 0; z-index: 5; pointer-events: none; opacity: 0.03;
  background-size: 170px 170px;
  background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='170' height='170'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.8' numOctaves='2' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)'/%3E%3C/svg%3E"); }
@media (prefers-reduced-motion: no-preference) { .grain { opacity: 0.032; } }

/* The badge and analytics bars share one severity scale. Unknown levels use debug. */
[data-level] { --sev: var(--sev-debug); }
[data-level='emergency'], [data-level='alert'], [data-level='critical'] { --sev: var(--sev-critical); }
[data-level='error'] { --sev: var(--sev-error); }
[data-level='warning'] { --sev: var(--sev-warning); }
[data-level='notice'] { --sev: var(--sev-notice); }
[data-level='info'] { --sev: var(--sev-info); }
.log-level { color: var(--sev); background: color-mix(in srgb, var(--sev) 14%, transparent); }
.level-seg { background: var(--sev); }

/* ---------------------------------------------------------------------------
 * Narrow viewports
 *
 * This sheet had NO width query at all, while marketing.css has four. The app
 * surface is the half that people actually work in, and it was the half with no
 * mobile behaviour — the two rules below are both fixed geometry that a phone
 * cannot satisfy.
 *
 * Everything here adjusts rules THIS FILE owns. It deliberately does not try to
 * override a utility (the page's own \`px-5 py-10\`, for instance): this sheet is
 * linked before the Crosswind sheet precisely so utilities win a specificity
 * tie, so a \`.page-dashboard { padding-top }\` here would be silently dead. Any
 * responsive change to a utility-styled element belongs in the markup as an
 * \`sm:\`/\`md:\` variant.
 *
 * 40rem rather than a round 375px: the breakpoint is where the content stops
 * fitting, and it is in rem so it also fires for someone at a large default
 * font size on a wider screen, who has the same problem for a different reason.
 * ------------------------------------------------------------------------ */
@media (max-width: 40rem) {
  /* Keep all three metadata fields above a full-width message on phones. */
  .log-row {
    grid-template-columns: auto auto minmax(0, 1fr);
    column-gap: 0.5rem;
    row-gap: 0.2rem;
  }
  .log-message { grid-column: 1 / -1; }

  /* The floating chrome is positioned for a desktop margin: \`top: 16px\` with
   * 8px padding puts its lower edge at about 46px, and the page's own content
   * starts at 40px. On a wide screen the centred column leaves that gutter
   * empty so nothing shows; on a phone the column is the full width and the
   * header runs underneath the buttons.
   *
   * Smaller and tighter, so the chrome's lower edge lands near 32px and closes
   * the overlap window rather than merely making it less likely. */
  .chrome-logout, .chrome-upgrade {
    top: 10px;
    padding: 5px 10px;
    font-size: 12px;
    border-radius: 8px;
  }

  .chrome-logout { right: 12px; }
  .chrome-upgrade { right: 88px; }
}
`

/*
 * The dashboard's HQ layout, the same family as bughq's and analyticshq's:
 * a top bar with the app as a dropdown and the account pill, stat cards with
 * sparklines, a volume chart by level, and the stream with level pills.
 *
 * Its own preflight rather than part of APP_CHROME, so the cascade audit in
 * tests/unit/design-tokens.test.ts keeps covering exactly the rules that have
 * to beat a utility. Nothing here does: no element styled below also carries
 * a utility for the same property, so none of it needs a mark.
 */
const LOG_DASHBOARD_CSS = `
.log-main, .app-topbar-inner, .app-footer-inner { width: 100%; max-width: calc(1200px + 32px); margin: 0 auto; padding-left: 16px; padding-right: 16px; box-sizing: border-box; }
@media (min-width: 768px) { .log-main, .app-topbar-inner, .app-footer-inner { max-width: calc(1200px + 64px); padding-left: 32px; padding-right: 32px; } }
.log-main { padding-top: 32px; padding-bottom: 48px; }

/* Top bar */
.app-topbar { position: relative; z-index: 30; border-bottom: 1px solid var(--border); background: var(--bg); }
.app-topbar-inner { display: flex; flex-wrap: wrap; align-items: center; gap: 12px 16px; padding-top: 12px; padding-bottom: 12px; }
.app-brand { display: inline-flex; align-items: center; gap: 10px; color: var(--text); font: 700 19px/1 var(--sans, ui-sans-serif); letter-spacing: -0.02em; text-decoration: none; transition: opacity var(--t-interactive); }
.app-brand:hover { opacity: 0.85; }
.app-divider { width: 1px; height: 22px; background: var(--border); }
.app-nav { display: flex; gap: 2px; }
.app-nav-link { display: inline-flex; align-items: center; min-height: 36px; padding: 0 12px; border-radius: 9px; color: var(--text-2); font-size: 14px; font-weight: 500; text-decoration: none; transition: color var(--t-interactive), background-color var(--t-interactive); }
.app-nav-link:hover { color: var(--text); background: color-mix(in srgb, var(--text) 5%, transparent); }
.app-nav-link.is-current { color: var(--text); background: color-mix(in srgb, var(--text) 8%, transparent); }
.app-tools { display: flex; align-items: center; gap: 8px; margin-left: auto; }

/* App switcher: a details popover in place of the native select. */
.proj-menu { position: relative; min-width: 0; }
.proj-menu > summary { list-style: none; }
.proj-trigger { display: flex; align-items: center; gap: 10px; min-height: 40px; max-width: 19rem; padding: 4px 10px 4px 5px; border-radius: 11px; border: 1px solid var(--border); background: var(--panel); color: var(--text); font-size: 14px; font-weight: 500; cursor: pointer; user-select: none; transition: border-color var(--t-interactive), background-color var(--t-interactive); }
.proj-trigger:hover, .proj-menu[open] > .proj-trigger { border-color: color-mix(in srgb, var(--accent) 45%, var(--border)); background: color-mix(in srgb, var(--text) 5%, var(--panel)); }
.proj-name { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.proj-flag { flex: none; padding: 2px 6px; border-radius: 6px; background: color-mix(in srgb, var(--text) 7%, transparent); color: var(--text-3); font: 500 11px/1.2 var(--mono); }
.proj-chev { flex: none; width: 16px; height: 16px; margin-left: auto; color: var(--text-3); }
.proj-tile { display: inline-grid; place-items: center; flex: none; width: 28px; height: 28px; border-radius: 8px; background: color-mix(in srgb, var(--accent) 16%, var(--panel)); color: var(--accent); font-size: 13px; font-weight: 700; }
.proj-pop { position: absolute; left: 0; top: calc(100% + 8px); z-index: 40; width: min(21rem, calc(100vw - 2rem)); padding: 6px; border: 1px solid var(--border); border-radius: 14px; background: var(--panel); box-shadow: 0 18px 50px color-mix(in srgb, var(--text) 12%, transparent); transform-origin: top left; animation: menu-pop-in 0.14s ease-out; }
@keyframes menu-pop-in { from { opacity: 0; transform: translateY(-4px) scale(0.98); } to { opacity: 1; transform: none; } }
@media (prefers-reduced-motion: reduce) { .proj-pop, .account-pop { animation: none; } }
.proj-pop-head { display: flex; align-items: center; justify-content: space-between; padding: 8px 10px 6px; color: var(--text-3); font-size: 11px; font-weight: 600; letter-spacing: 0.08em; text-transform: uppercase; }
.proj-count { font-family: var(--mono); letter-spacing: 0; }
.proj-list { display: flex; flex-direction: column; gap: 2px; max-height: min(22rem, 60dvh); margin: 0; padding: 0; overflow-y: auto; overscroll-behavior: contain; list-style: none; }
.proj-opt { display: flex; align-items: center; gap: 10px; width: 100%; min-height: 48px; padding: 6px 8px; border-radius: 10px; color: var(--text); text-decoration: none; transition: background-color var(--t-interactive); box-sizing: border-box; }
.proj-opt:hover, .proj-opt:focus-visible { background: color-mix(in srgb, var(--text) 6%, var(--panel)); }
.proj-opt.is-current { background: color-mix(in srgb, var(--accent) 9%, transparent); }
.proj-opt.is-current .proj-tile { background: var(--accent); color: var(--accent-ink); }
.proj-opt-text { display: flex; flex-direction: column; gap: 2px; min-width: 0; }
.proj-opt-name { overflow: hidden; font-size: 14px; font-weight: 500; text-overflow: ellipsis; white-space: nowrap; }
.proj-opt-meta { overflow: hidden; color: var(--text-3); font-family: var(--mono); font-size: 11px; text-overflow: ellipsis; white-space: nowrap; }
.proj-check { flex: none; width: 16px; height: 16px; margin-left: auto; color: var(--accent); }
.proj-pop-foot { display: grid; grid-template-columns: 1fr 1fr; gap: 4px; margin-top: 6px; padding-top: 6px; border-top: 1px solid var(--border); }
.proj-pop-foot a { display: flex; align-items: center; justify-content: center; gap: 6px; min-height: 40px; border-radius: 9px; color: var(--text-2); font-size: 13px; font-weight: 500; text-decoration: none; }
.proj-pop-foot a:hover { background: color-mix(in srgb, var(--text) 6%, var(--panel)); color: var(--text); }
.proj-pop-foot i { width: 15px; height: 15px; }

/* Account pill and menu */
.account-menu { position: relative; }
.account-menu > summary { list-style: none; }
.account-trigger { display: inline-flex; align-items: center; gap: 8px; min-height: 40px; padding: 4px 10px 4px 4px; border: 1px solid var(--border); border-radius: 999px; background: var(--panel); color: var(--text); font: 500 13px/1 var(--sans, ui-sans-serif); cursor: pointer; transition: border-color var(--t-interactive), background-color var(--t-interactive); }
.account-trigger:hover, .account-menu[open] > .account-trigger { border-color: color-mix(in srgb, var(--accent) 45%, var(--border)); background: color-mix(in srgb, var(--text) 5%, var(--panel)); }
.account-avatar { display: inline-grid; place-items: center; flex: none; width: 30px; height: 30px; overflow: hidden; border-radius: 999px; background: var(--accent); color: var(--accent-ink); font: 600 13px/1 var(--sans, ui-sans-serif); }
.account-avatar img { width: 100%; height: 100%; object-fit: cover; }
.account-first { max-width: 9rem; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.account-chevron { width: 14px; height: 14px; color: var(--text-3); transition: transform var(--t-interactive); }
.account-menu[open] .account-chevron { transform: rotate(180deg); }
.account-pop { position: absolute; right: 0; top: calc(100% + 8px); z-index: 40; display: flex; flex-direction: column; gap: 2px; width: 15rem; padding: 6px; border: 1px solid var(--border); border-radius: 14px; background: var(--panel); box-shadow: 0 18px 50px color-mix(in srgb, var(--text) 12%, transparent); transform-origin: top right; animation: menu-pop-in 0.14s ease-out; }
.account-who { display: flex; flex-direction: column; gap: 3px; padding: 8px 10px 10px; margin-bottom: 4px; border-bottom: 1px solid var(--border); }
.account-who-name { font-size: 14px; font-weight: 600; color: var(--text); }
.account-who-email { overflow: hidden; color: var(--text-3); font: 12px/1.3 var(--mono); text-overflow: ellipsis; white-space: nowrap; }
.account-pop a, .account-pop button { display: flex; align-items: center; gap: 10px; width: 100%; min-height: 40px; padding: 0 10px; border: 0; border-radius: 9px; background: transparent; color: var(--text-2); font: 500 13px/1 var(--sans, ui-sans-serif); text-align: left; text-decoration: none; cursor: pointer; box-sizing: border-box; }
.account-pop a:hover, .account-pop button:hover { background: color-mix(in srgb, var(--text) 6%, var(--panel)); color: var(--text); }
.account-pop i { width: 16px; height: 16px; color: var(--text-3); }

/* Page head */
.log-head { display: flex; flex-wrap: wrap; align-items: flex-end; justify-content: space-between; gap: 16px; margin-bottom: 24px; }
.log-title { margin: 0; font: 700 32px/1.1 var(--sans, ui-sans-serif); letter-spacing: -0.03em; color: var(--text); }
.log-sub { margin: 6px 0 0; color: var(--text-2); font-size: 15px; }
.range-seg { display: flex; padding: 3px; border: 1px solid var(--border); border-radius: 12px; background: var(--panel); overflow-x: auto; scrollbar-width: none; }
.range-seg-link { display: inline-flex; align-items: center; flex: none; min-height: 34px; padding: 0 12px; border-radius: 9px; color: var(--text-2); font: 500 13px/1 var(--mono); text-decoration: none; transition: color var(--t-interactive), background-color var(--t-interactive); }
.range-seg-link:hover { color: var(--text); }
.range-seg-link.is-on { background: var(--accent); color: var(--accent-ink); }

/* Stat cards */
.kpi-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 10px; margin-bottom: 16px; }
@media (min-width: 900px) { .kpi-grid { grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 14px; } }
.kpi-card { display: flex; flex-direction: column; gap: 10px; min-width: 0; padding: 16px 18px; border: 1px solid var(--border); border-radius: 16px; background: var(--panel); }
.kpi-label { display: flex; align-items: center; gap: 8px; color: var(--text-2); font-size: 13px; font-weight: 500; }
.kpi-dot { flex: none; width: 7px; height: 7px; border-radius: 999px; background: var(--text-3); opacity: 0.45; }
.kpi-card[data-tone='warning'] .kpi-dot { background: var(--sev-warning); opacity: 1; }
.kpi-card[data-tone='error'] .kpi-dot { background: var(--sev-critical); opacity: 1; }
.kpi-row { display: flex; align-items: flex-end; justify-content: space-between; gap: 12px; }
.kpi-value { color: var(--text); font: 600 clamp(1.5rem, 3vw, 1.875rem)/1.15 var(--mono); letter-spacing: -0.03em; white-space: nowrap; }
.kpi-card[data-tone='warning'] .kpi-value { color: var(--sev-warning); }
.kpi-card[data-tone='error'] .kpi-value { color: var(--sev-critical); }
.kpi-spark { flex: 1 1 auto; max-width: 112px; height: 28px; }
.kpi-spark svg { display: block; width: 100%; height: 100%; }
.spark-total rect { fill: color-mix(in srgb, var(--sev-info) 55%, var(--panel)); }
.spark-warning rect { fill: var(--sev-warning); }
.spark-error rect { fill: var(--sev-error); }
.kpi-spark rect.zero { fill: var(--border); }
.kpi-note { margin-top: auto; color: var(--text-3); font-size: 12px; }
.kpi-note.is-bad { color: var(--sev-error); }
.kpi-note.is-good { color: var(--ok); }
@media (max-width: 899px) { .kpi-spark { display: none; } }

/* Volume chart */
.vol-card { display: flex; flex-direction: column; gap: 12px; margin-bottom: 16px; padding: 16px 18px 12px; border: 1px solid var(--border); border-radius: 16px; background: var(--panel); }
.vol-head { display: flex; flex-wrap: wrap; align-items: center; gap: 8px 18px; }
.vol-title { margin: 0; color: var(--text-2); font-size: 14px; font-weight: 600; }
.vol-legend { display: flex; flex-wrap: wrap; gap: 6px 14px; margin: 0; padding: 0; list-style: none; color: var(--text-3); font-size: 12px; }
.vol-legend li { display: inline-flex; align-items: center; gap: 6px; }
.vol-key { width: 8px; height: 8px; border-radius: 2px; }
.vol-key-err, .vol-err { background: var(--sev-error); fill: var(--sev-error); }
.vol-key-warn, .vol-warn { background: var(--sev-warning); fill: var(--sev-warning); }
.vol-key-rest, .vol-rest { background: color-mix(in srgb, var(--sev-info) 45%, var(--panel)); fill: color-mix(in srgb, var(--sev-info) 45%, var(--panel)); }
.vol-zero { fill: var(--border); }
.vol-chart { height: 120px; }
.vol-chart svg { display: block; width: 100%; height: 100%; }
.vol-ticks { display: flex; justify-content: space-between; color: var(--text-3); font: 11px/1 var(--mono); }

/* Stream */
.stream { overflow: hidden; border: 1px solid var(--border); border-radius: 16px; background: var(--panel); }
.stream-bar { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 12px; padding: 12px 16px; border-bottom: 1px solid var(--border); }
.level-pills { display: flex; flex-wrap: wrap; gap: 6px; }
.level-pill { display: inline-flex; align-items: center; gap: 7px; min-height: 34px; padding: 0 12px; border: 1px solid var(--border); border-radius: 999px; color: var(--text-2); font-size: 13px; font-weight: 500; text-decoration: none; transition: color var(--t-interactive), border-color var(--t-interactive), background-color var(--t-interactive); }
.level-pill:hover { color: var(--text); border-color: color-mix(in srgb, var(--accent) 45%, var(--border)); }
.level-pill.is-on { border-color: var(--accent); background: var(--accent); color: var(--accent-ink); font-weight: 600; }
.level-pill-dot { width: 7px; height: 7px; border-radius: 999px; background: var(--sev); }
.level-pill-count { color: var(--text-3); font: 11px/1 var(--mono); }
.level-pill.is-on .level-pill-count { color: inherit; opacity: 0.75; }
.stream-search { position: relative; display: flex; align-items: center; gap: 8px; flex: 1 1 18rem; max-width: 28rem; }
.stream-search .search-input { flex: 1; min-width: 0; height: 36px; padding: 0 12px 0 34px; font-size: 13px; }
.stream-search-icon { position: absolute; left: 12px; width: 15px; height: 15px; color: var(--text-3); pointer-events: none; }
.stream-cols { display: grid; grid-template-columns: 4.75rem 3.75rem 6rem minmax(0, 1fr) 6rem; column-gap: 0.75rem; padding: 10px 20px; border-bottom: 1px solid var(--border); color: var(--text-3); font-size: 11px; font-weight: 600; letter-spacing: 0.08em; text-transform: uppercase; }
.fix-link { display: inline-flex; align-items: center; gap: 6px; min-height: 32px; padding: 0 12px; border: 1px solid color-mix(in srgb, var(--accent) 40%, var(--border)); border-radius: 9px; background: color-mix(in srgb, var(--accent) 12%, transparent); color: var(--text); font-size: 12px; font-weight: 600; text-decoration: none; transition: background-color var(--t-interactive); }
.fix-link:hover { background: color-mix(in srgb, var(--accent) 20%, transparent); }
.fix-link i { width: 14px; height: 14px; }

/* Footer */
.app-footer { border-top: 1px solid var(--border); }
.app-footer-inner { display: flex; flex-wrap: wrap; align-items: center; gap: 10px 20px; padding-top: 20px; padding-bottom: 28px; color: var(--text-3); font-size: 13px; }
.app-footer-brand { display: inline-flex; align-items: center; gap: 8px; color: var(--text-2); font-weight: 600; }
.app-footer-links { display: flex; flex-wrap: wrap; gap: 4px 16px; margin-left: auto; }
.app-footer-links a { color: var(--text-3); text-decoration: none; transition: color var(--t-interactive); }
.app-footer-links a:hover { color: var(--text); }

/* Account page photo picker: a label around a visually hidden file input. */
.avatar-pick { transition: border-color var(--t-interactive), background-color var(--t-interactive); }
.avatar-pick:hover { background: color-mix(in srgb, var(--text) 5%, transparent); }
.avatar-pick:focus-within { outline: 2px solid var(--accent); outline-offset: 2px; }

/* Rex theme picker on the account page (hqorgs/loghq#67). Each card previews
 * its palette through inline --sw-* properties set by app/Support/web-theme.ts,
 * so the swatch shows the theme's own colors whatever theme is active. */
.theme-group-head { display: flex; align-items: baseline; justify-content: space-between; gap: 12px; margin-bottom: 10px; }
.theme-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(7.25rem, 1fr)); gap: 10px; }
.theme-card { display: flex; flex-direction: column; gap: 8px; padding: 7px; border: 1px solid var(--border); border-radius: 12px; background: transparent; color: var(--text); font: inherit; text-align: left; cursor: pointer; transition: border-color var(--t-interactive), background-color var(--t-interactive), transform var(--t-interactive); }
.theme-card:hover { border-color: color-mix(in srgb, var(--accent) 45%, var(--border)); background: color-mix(in srgb, var(--text) 4%, transparent); }
.theme-card:active { transform: translateY(1px); }
.theme-card:focus-visible { outline: 2px solid var(--accent); outline-offset: 2px; }
.theme-card.is-on { border-color: var(--accent); box-shadow: 0 0 0 1px var(--accent); }
.theme-card-preview { display: flex; flex-direction: column; gap: 6px; height: 62px; padding: 10px; border: 1px solid color-mix(in srgb, var(--sw-ink) 14%, transparent); border-radius: 8px; background: var(--sw-bg); }
.theme-card-line { width: 78%; height: 5px; border-radius: 3px; background: var(--sw-ink); opacity: 0.7; }
.theme-card-line.is-short { width: 46%; background: var(--sw-accent); opacity: 1; }
.theme-card-dots { display: flex; gap: 4px; margin-top: auto; }
.theme-card-dots > span { width: 8px; height: 8px; border-radius: 999px; background: var(--sw-a); }
.theme-card-dots > span + span { background: var(--sw-b); }
.theme-card-dots > span + span + span { background: var(--sw-c); }
.theme-card-meta { display: flex; align-items: center; justify-content: space-between; gap: 6px; padding: 0 3px 2px; font-size: 12.5px; font-weight: 500; line-height: 1.25; }
.theme-card-tag { flex: none; color: var(--text-3); font: 500 10px/1 var(--mono); letter-spacing: 0.04em; text-transform: uppercase; }
.avatar-pick[aria-busy="true"] { opacity: 0.6; cursor: progress; }

@media (max-width: 40rem) {
  .stream-cols { display: none; }
  .log-host { display: none; }
  .app-divider { display: none; }
  .app-topbar-inner { position: relative; }
  .account-first { display: none; }
  .app-nav { order: 4; flex: 1 1 100%; }
  .proj-menu { order: 3; flex: 1 1 100%; position: static; }
  .proj-trigger { max-width: none; }
  .proj-pop { left: 16px; right: 16px; width: auto; }
  .stream-search { max-width: none; }
  .log-title { font-size: 26px; }
}
`

/*
 * The marketing surface, scoped to its layout group.
 *
 * From public/marketing.css, linked by resources/layouts/marketing.stx alone
 * -- never site-wide, because this sheet gives `.btn`, `.panel` and `.shell`
 * meanings the app pages contradict. That is also why it cannot be an
 * unscoped preflight the way TOKENS and APP_CHROME could: a preflight reaches
 * every page. It carries the layout group instead, which stx emits into <head>
 * from the layout's filename and stx-router keeps fresh across navigations.
 * The standalone SSR builder omits layout metadata. SiteNav carries a
 * second marker so the same rules apply there without leaking into the app.
 *
 * WHAT WAS DROPPED, AND WHY IT IS SAFE
 *
 * Six colour tokens -- --accent, --bg, --border, --text, --text-2, --text-3 --
 * were declared here AND in TOKENS, byte-identical in all four theme blocks,
 * so marketing pages inherit them unchanged. --mono went with them: it
 * differed from the TOKENS copy only by double quotes against single, which
 * CSS does not distinguish.
 *
 * --sans STAYS, and is the one token here that really differs: this copy has
 * `-apple-system` in the stack and the TOKENS copy does not. It only shows if
 * Space Grotesk fails to load, but keeping it means this move changes nothing.
 *
 * The marketing-only tokens stay by definition: --surface, --surface-2,
 * --border-strong, --accent-line, --code-bg, --code-ink, --code-cap, --r,
 * --r-sm.
 *
 * WHAT HAD TO BE SPELLED OUT
 *
 * Nesting puts the prefix in front of a descendant, so a rule rooted AT or
 * ABOVE <html> cannot nest -- `html:has(...) html` matches nothing, and :root
 * IS html. The four token blocks, the `html` background rule and `*` are
 * written out with the prefix; `*` becomes `P, P *` because it matched html
 * itself. `body` nests perfectly well, being below html, and is written out
 * only to keep the document-level rules together.
 *
 * THE CASCADE
 *
 * Unlike APP_CHROME, nothing here needed !important. Every rule above
 * single-class specificity was walked against the class lists in the marketing
 * views and checked against the generated sheet: of 31 candidates, not one
 * sits on an element whose other classes emit a utility setting the same
 * property. The pairs that look like collisions -- `.btn.primary`, `.cell.tint`
 * -- are two marketing classes, not a marketing class and a utility.
 */
const MARKETING = `
html:has(nav[data-marketing], meta[name="stx-layout-group"][content="marketing"]) {
  --surface: #ffffff;
  --surface-2: #eeeee9;
  --border-strong: rgba(15, 23, 42, 0.16);
  --accent-line: rgba(57, 73, 101, 0.34);
  --code-bg: #1d2636;
  --code-ink: #d6deeb;
  /* Code captions stay on a dark background in both themes. */
  --code-cap: #a8b4c8;
  --r: 14px;
  --r-sm: 9px;
  --sans: "Space Grotesk", ui-sans-serif, system-ui, -apple-system, sans-serif;
}

@media (prefers-color-scheme: dark) {
  html:has(nav[data-marketing], meta[name="stx-layout-group"][content="marketing"]) {
    --surface: #1d2636; --surface-2: #273144;
    --border-strong: rgba(148, 163, 184, 0.2);
    --accent-line: rgba(244, 223, 188, 0.32);
    --code-bg: #101723;
  }
}
html:has(nav[data-marketing], meta[name="stx-layout-group"][content="marketing"])[data-theme="dark"] {
  --surface: #1d2636; --surface-2: #273144;
  --border-strong: rgba(148, 163, 184, 0.2);
  --accent-line: rgba(244, 223, 188, 0.32);
  --code-bg: #101723;
}
html:has(nav[data-marketing], meta[name="stx-layout-group"][content="marketing"])[data-theme="light"] {
  --surface: #ffffff; --surface-2: #eeeee9;
  --border-strong: rgba(15, 23, 42, 0.16);
  --accent-line: rgba(57, 73, 101, 0.34);
  --code-bg: #1d2636;
}

html:has(nav[data-marketing], meta[name="stx-layout-group"][content="marketing"]), html:has(nav[data-marketing], meta[name="stx-layout-group"][content="marketing"]) * { box-sizing: border-box; }
html:has(nav[data-marketing], meta[name="stx-layout-group"][content="marketing"]) { background: var(--bg); scroll-behavior: smooth; -webkit-text-size-adjust: 100%; }
html:has(nav[data-marketing], meta[name="stx-layout-group"][content="marketing"]) body {
  margin: 0; min-height: 100vh; overflow-x: hidden;
  color: var(--text); background: var(--bg);
  font-family: var(--sans); font-size: 16px; line-height: 1.5;
  -webkit-font-smoothing: antialiased;
}

html:has(nav[data-marketing], meta[name="stx-layout-group"][content="marketing"]) {
a { color: inherit; text-decoration: none; }

.shell { width: min(1180px, calc(100% - 48px)); margin: 0 auto; }
.shell-narrow { width: min(920px, calc(100% - 48px)); margin: 0 auto; }
.mono { font-family: var(--mono); }

/* nav */
.nav {
  position: sticky; top: 0; z-index: 30;
  border-bottom: 1px solid var(--border);
  background: color-mix(in srgb, var(--bg) 82%, transparent);
  backdrop-filter: blur(16px); -webkit-backdrop-filter: blur(16px);
}
.nav-inner { display: flex; align-items: center; justify-content: space-between; gap: 1.25rem; min-height: 68px; }
.brand { display: inline-flex; align-items: center; gap: 0.6rem; transition: opacity var(--t-interactive); }
.brand:hover { opacity: 0.85; }
.brand img, .brand svg { transition: translate var(--t-interactive); }
@media (prefers-reduced-motion: no-preference) {
  .brand:hover img, .brand:hover svg { translate: 0 -1px; }
}
.brand-name { font-weight: 700; font-size: 1.12rem; letter-spacing: -0.02em; }
.nav-links { display: flex; align-items: center; gap: 1.6rem; margin-left: auto; color: var(--text-2); font-size: 0.9rem; }
.nav-links a { transition: color var(--t-interactive); }
.nav-links a:hover { color: var(--text); }
.nav-cta { margin-left: 1.6rem; }

.nav-menu { display: none; margin-left: auto; position: relative; }
.nav-menu > summary {
  list-style: none; display: grid; place-items: center; width: 40px; height: 40px;
  border: 1px solid var(--border-strong); border-radius: var(--r-sm); cursor: pointer;
}
.nav-menu > summary::-webkit-details-marker { display: none; }
.nav-menu > summary:focus-visible { outline: 2px solid var(--accent); outline-offset: 2px; }
.burger, .burger::before, .burger::after {
  display: block; width: 18px; height: 1.5px; background: var(--text);
  transition: transform var(--t-interactive), opacity var(--t-interactive);
}
.burger { position: relative; }
.burger::before { content: ""; position: absolute; top: -5px; }
.burger::after { content: ""; position: absolute; top: 5px; }
.nav-menu[open] .burger { background: transparent; }
.nav-menu[open] .burger::before { transform: translateY(5px) rotate(45deg); }
.nav-menu[open] .burger::after { transform: translateY(-5px) rotate(-45deg); }
.nav-menu-panel {
  position: absolute; right: 0; top: calc(100% + 12px); z-index: 50;
  display: flex; flex-direction: column; gap: 0.25rem; min-width: 232px; padding: 0.6rem;
  max-height: calc(100dvh - 92px); overflow-y: auto; overscroll-behavior: contain;
  background: var(--surface); border: 1px solid var(--border-strong); border-radius: var(--r);
  box-shadow: 0 24px 60px rgba(0, 0, 0, 0.22);
}
.nav-menu-panel a { padding: 0.6rem 0.7rem; border-radius: var(--r-sm); color: var(--text-2); font-size: 0.95rem; transition: color var(--t-interactive), background-color var(--t-interactive); }
.nav-menu-panel a:hover { color: var(--text); background: var(--surface-2); }
.nav-menu-panel .btn { margin-top: 0.35rem; justify-content: center; }

/* buttons */
.btn {
  display: inline-flex; align-items: center; justify-content: center; gap: 0.5rem;
  min-height: 46px; padding: 0 1.15rem; border: 1px solid var(--border-strong); border-radius: var(--r-sm);
  color: var(--text); font-family: var(--sans); font-weight: 600; font-size: 0.92rem;
  white-space: nowrap; background: transparent; cursor: pointer;
  transition: color var(--t-interactive), background-color var(--t-interactive), border-color var(--t-interactive), box-shadow var(--t-interactive), translate var(--t-interactive), scale var(--t-interactive);
}
.btn.sm { min-height: 38px; padding: 0 0.85rem; font-size: 0.86rem; }
.btn.primary { border-color: var(--accent); color: var(--accent-ink); background: var(--accent); }
.btn.primary:hover:not(:disabled, [aria-disabled="true"]) { background: color-mix(in srgb, var(--accent) 88%, #000); box-shadow: 0 8px 22px -10px color-mix(in srgb, var(--accent) 70%, transparent); }
.btn.primary:active:not(:disabled, [aria-disabled="true"]) { box-shadow: 0 2px 8px -4px color-mix(in srgb, var(--accent) 70%, transparent); }
.btn.ghost:hover:not(:disabled, [aria-disabled="true"]) { border-color: var(--accent-line); background: var(--surface-2); color: var(--text); box-shadow: 0 6px 18px -12px rgba(0, 0, 0, 0.45); }
@media (prefers-reduced-motion: no-preference) {
  .btn:hover:not(:disabled, [aria-disabled="true"]) { translate: 0 -1px; }
  .btn:active:not(:disabled, [aria-disabled="true"]) { translate: 0 0; scale: 0.985; }
}

/* section scaffolding */
.section { padding: 3.5rem 0; }
.section-head { max-width: 62ch; margin-bottom: 1.75rem; }
.section-title { margin: 0; font-weight: 700; font-size: clamp(1.6rem, 3.5vw, 2.2rem); letter-spacing: -0.03em; line-height: 1.1; }
.section-intro { margin: 0.9rem 0 0; color: var(--text-2); font-size: 1.02rem; line-height: 1.6; }
.eyebrow { font-family: var(--mono); font-size: 0.72rem; letter-spacing: 0.14em; text-transform: uppercase; color: var(--accent); }
.textlink { color: var(--accent); font-weight: 500; text-decoration-line: underline; text-decoration-thickness: 1px; text-underline-offset: 4px; text-decoration-color: transparent; transition: text-decoration-color var(--t-interactive), opacity var(--t-interactive); }
.textlink:hover { text-decoration-color: currentColor; opacity: 0.85; }

/* The lake is decorative. An opaque base keeps the text readable if the art fails. */
.moon-hero {
  position: relative; isolation: isolate; color: #fffaf0; background-color: #1b2435;
  overflow: hidden;
}
.moon-landscape { position: absolute; inset: 0; z-index: -2; }
.moon-landscape img {
  display: block; width: 100%; height: 100%; object-fit: cover; object-position: 72% 50%;
}
.moon-hero::before {
  content: ""; position: absolute; inset: 0; z-index: -1; pointer-events: none;
  background: url('/grain.webp') repeat; opacity: .085;
}
.moon-copy { padding: clamp(5rem, 8.6vw, 9rem) 0; max-width: 52%; }
.moon-title { margin: 0; font-size: clamp(3rem, 5.35vw, 4.85rem); font-weight: 600; letter-spacing: -.058em; line-height: 1.025; text-wrap: balance; }
.moon-sub { margin: 1.45rem 0 0; max-width: 42ch; text-wrap: pretty; color: #ebedf3; font-size: 1.1rem; line-height: 1.6; }
.moon-hero .btn.primary { color: #192337; background: #faecd3; border-color: #faecd3; gap: .8rem; }
.moon-hero .btn.primary:hover { background: #fffaf0; box-shadow: 0 10px 24px -12px rgba(0, 0, 0, 0.6); }
.moon-hero .btn.ghost { background: #263145; border-color: #697386; color: #f7f8fc; }
.moon-hero .btn.ghost:hover { background: #354158; border-color: #8a93a6; color: #f7f8fc; box-shadow: 0 8px 20px -14px rgba(0, 0, 0, 0.6); }
.moon-hero .btn svg { width: 17px; height: 17px; transition: translate var(--t-interactive); }
@media (prefers-reduced-motion: no-preference) {
  .moon-hero .btn.primary:hover svg:last-child { translate: 2px 0; }
}
.install-grid { display: grid; grid-template-columns: .9fr 1.1fr; gap: 1.5rem; }
.install-grid > * { min-width: 0; }
#features .section-head { max-width: none; text-wrap: balance; }
#features .cell { display: flex; flex-direction: column; align-items: flex-start; padding: 1.75rem; }
#features .cell p { margin-bottom: 1.2rem; }
#features .cell-more { margin-top: auto; }
#features .cell.tint { background: color-mix(in srgb, var(--surface) 95%, var(--accent)); }
#features a.cell:hover { background: var(--surface-2); }
.feature-glyph { display: inline-block; width: 25px; height: 25px; margin-bottom: 1rem; color: var(--accent); }
@media (min-width: 1800px) {
  .moon-copy { padding-block: 9vw; }
}
@media (max-width: 980px) {
  .install-grid { grid-template-columns: 1fr; }
  .moon-copy { max-width: 55%; padding: 4.5rem 0; }
  .moon-title { font-size: 5.5vw; }
  .moon-sub { font-size: 1rem; }
}
/* The bright part of the lake sits behind the last words at tablet widths. */
@media (740px < width <= 980px) {
  .moon-landscape::after {
    content: ""; position: absolute; inset: 0;
    background: linear-gradient(90deg, transparent 18%, rgba(20, 28, 43, .56) 53%, transparent 70%);
  }
}
@media (max-width: 740px) {
  .moon-landscape { top: auto; height: 340px; }
  .moon-landscape img { object-position: 88% 100%; }
  .moon-landscape::after {
    content: ""; position: absolute; inset: 0;
    background: linear-gradient(#1b2435 3%, transparent 43%);
  }
  .moon-copy { max-width: 100%; padding: 3rem 0 16.5rem; }
  .moon-title { font-size: clamp(2rem, 9.3vw, 3.55rem); }
  .moon-sub { margin-top: 1.125rem; }
  .moon-hero .hero-actions { margin-top: 1.45rem; gap: .6rem; }
  .moon-hero .btn { padding-inline: .85rem; }
}

.hero-actions { display: flex; flex-wrap: wrap; gap: 0.75rem; margin-top: 2rem; }

/* Keep feature examples and instructions on the same reading line. */
.feature-guide { max-width: 720px; }
.feature-guide .feat-hero { max-width: none; }
.feature-guide .section { padding-block: 1.6rem; }
.feature-guide .code-body { white-space: pre-wrap; overflow-wrap: anywhere; }
.feature-guide .flow-step { grid-template-columns: auto minmax(0, 1fr); }
.feature-guide .flow-step p { overflow-wrap: anywhere; }
.feature-guide .feat-hero h1 { text-wrap: balance; }
.feature-guide .feat-hero p { text-wrap: pretty; }
.subnav ol { flex-wrap: wrap; }

/* single-column feature/use-case hero */
.feat-hero { padding: 2.5rem 0 1.5rem; max-width: 62ch; }
.feat-hero .kicker { display: inline-flex; align-items: center; gap: 0.5rem; font-family: var(--mono); font-size: 0.72rem; letter-spacing: 0.14em; text-transform: uppercase; color: var(--accent); }
.feat-hero h1 { margin: 1rem 0 0; font-weight: 700; font-size: clamp(2.1rem, 5vw, 3.1rem); line-height: 1.05; letter-spacing: -0.03em; }
.feat-hero p { margin: 1.1rem 0 0; color: var(--text-2); font-size: 1.05rem; line-height: 1.6; }
.feat-hero .hero-actions { margin-top: 1.75rem; }

.subnav { display: flex; align-items: center; gap: 0.5rem; padding-top: 1.75rem; color: var(--text-3); font-size: 0.88rem; }
.subnav a { color: var(--text-2); transition: color var(--t-interactive); }
.subnav a:hover { color: var(--text); }
.subnav .sep { color: var(--text-3); }
/* The trail is an <ol> so its order is exposed to assistive tech. The list and
  its items carry the flex layout the nav used to hold directly, so the visual
  result is unchanged. \`display: contents\` would be shorter and is avoided
  deliberately — several engines drop list items from the accessibility tree
  when it is applied, which would undo the reason for using a list. */
.subnav ol { display: flex; align-items: center; gap: 0.5rem; margin: 0; padding: 0; list-style: none; }
.subnav li { display: flex; align-items: center; gap: 0.5rem; }

/* code panel */
.code { background: var(--code-bg); border: 1px solid var(--border); border-radius: var(--r); overflow: hidden; }
.code-bar { display: flex; align-items: center; gap: 0.6rem; padding: 0.75rem 1rem; border-bottom: 1px solid rgba(148,163,184,0.14); }
.code-body { white-space: pre-wrap; overflow-wrap: anywhere; margin: 0; padding: 1.1rem 1.25rem; overflow-x: auto; font-family: var(--mono); font-size: 12.5px; line-height: 1.65; color: var(--code-ink); ${syntax(SYNTAX_DARK)} }
.chart-cap { font-family: var(--mono); font-size: 0.72rem; letter-spacing: 0.06em; text-transform: uppercase; color: var(--text-3); }
/* Only on the code surface. \`.chart-cap\` is also used inside \`.panel-head\`,
  which sits on the normal page surface where --text-3 is the correct token. */
.code-bar .chart-cap { color: var(--code-cap); }

/* panel (data viz container) */
.panel { border: 1px solid var(--border); border-radius: var(--r); background: var(--surface); padding: 1.4rem 1.5rem; }
.panel-head { display: flex; align-items: center; justify-content: space-between; margin-bottom: 1rem; }
.panel-tag { font-family: var(--mono); font-size: 0.7rem; letter-spacing: 0.06em; text-transform: uppercase; color: var(--text-3); }
.live { display: inline-flex; align-items: center; gap: 0.5rem; font-size: 0.85rem; color: var(--text-2); }
.live-dot { width: 8px; height: 8px; border-radius: 999px; background: var(--accent); box-shadow: 0 0 0 4px var(--accent-soft); }
.stat-big { margin: 0; font-weight: 700; font-size: 2.6rem; letter-spacing: -0.03em; }
.stat-label { margin: 0.15rem 0 0; color: var(--text-3); font-size: 0.9rem; }

/* trackless bars */
.bar-row { display: grid; grid-template-columns: 148px 1fr 52px; align-items: center; gap: 0.9rem; padding: 0.5rem 0; }
.bar-row + .bar-row { border-top: 1px solid var(--border); }
.bar-label { color: var(--text-2); font-size: 0.88rem; }
.bar-track { height: 8px; border-radius: 999px; background: transparent; }
.bar-fill { display: block; height: 100%; border-radius: 999px; background: var(--accent); opacity: 0.82; min-width: 4px; }
.bar-value { font-family: var(--mono); font-size: 0.82rem; color: var(--text); text-align: right; }

/* stat/severity tiles */
.vitals { display: grid; grid-template-columns: repeat(3, 1fr); gap: 1px; background: var(--border); border: 1px solid var(--border); border-radius: var(--r); overflow: hidden; }
.vital { padding: 1.4rem 1.5rem; background: var(--surface); }
.vital-k { font-family: var(--mono); font-size: 0.78rem; letter-spacing: 0.1em; text-transform: uppercase; color: var(--text-3); }
.vital-v { margin-top: 0.5rem; font-weight: 700; font-size: 1.9rem; letter-spacing: -0.02em; color: var(--text); }
.vital-tag { margin-top: 0.4rem; display: inline-flex; font-size: 0.78rem; color: var(--accent); }

/* numbered flow */
.flow { display: grid; gap: 1px; background: var(--border); border: 1px solid var(--border); border-radius: var(--r); overflow: hidden; }
.flow-step { display: grid; grid-template-columns: auto 1fr; gap: 1.1rem; padding: 1.4rem 1.5rem; background: var(--surface); }
.flow-num { font-family: var(--mono); font-size: 0.82rem; color: var(--accent); padding-top: 0.15rem; }
.flow-step h3 { margin: 0; font-weight: 600; font-size: 1.05rem; letter-spacing: -0.01em; }
.flow-step p { margin: 0.4rem 0 0; color: var(--text-2); font-size: 0.95rem; line-height: 1.55; }

/* metric tiles */
.metrics { display: grid; grid-template-columns: repeat(3, 1fr); gap: 1.5rem 2.5rem; }
.metric .m-value { font-weight: 700; font-size: clamp(1.8rem, 4vw, 2.4rem); letter-spacing: -0.02em; color: var(--text); }
.metric .m-label { margin-top: 0.35rem; color: var(--text-2); font-size: 0.9rem; line-height: 1.5; }

/* chips grid */
.chips { display: grid; grid-template-columns: repeat(2, 1fr); gap: 1.5rem; }
.chip { border: 1px solid var(--border); border-radius: var(--r); padding: 1.4rem 1.5rem; background: var(--surface); }
.chip h3 { margin: 0; font-weight: 600; font-size: 1.05rem; letter-spacing: -0.01em; }
.chip p { margin: 0.5rem 0 0; color: var(--text-2); font-size: 0.94rem; line-height: 1.6; }

/* feature bento (landing) */
.bento { display: grid; grid-template-columns: repeat(3, 1fr); gap: 1px; background: var(--border); border: 1px solid var(--border); border-radius: var(--r); overflow: hidden; }
.cell { display: block; padding: 1.5rem 1.6rem; background: var(--surface); transition: background var(--t-interactive); }
a.cell { cursor: pointer; }
a.cell:hover { background: var(--surface-2); }
.cell h3 { margin: 0; font-weight: 600; font-size: 1.08rem; letter-spacing: -0.015em; }
.cell p { margin: 0.5rem 0 0; color: var(--text-2); font-size: 0.93rem; line-height: 1.55; }
.cell.lead { grid-column: span 1; }
.cell.tint { background: var(--accent-soft); }
a.cell.tint:hover { background: color-mix(in srgb, var(--accent) 14%, var(--surface)); }
/* Featured bento cell: a soft rose wash (bughq accent) tinted into a corner, so
  the grid has visual variation rather than six identical text cards. */
.cell.feature { background: radial-gradient(120% 140% at 100% 0%, var(--accent-soft), transparent 58%), var(--surface); }
a.cell.feature:hover { background: radial-gradient(120% 140% at 100% 0%, color-mix(in srgb, var(--accent) 16%, transparent), transparent 60%), var(--surface-2); }
.cell.feature h3 { color: var(--accent); }
.cell-more { display: inline-flex; align-items: center; gap: 0.35rem; margin-top: 1rem; font-family: var(--mono); font-size: 0.74rem; letter-spacing: 0.06em; text-transform: uppercase; color: var(--text-2); transition: color var(--t-interactive), gap 0.16s ease; }
.cell-more::after { content: "\\2192"; }
a.cell:hover .cell-more { color: var(--accent); gap: 0.55rem; }

/* comparison table */
.cmp { display: grid; grid-template-columns: 1.1fr 1fr 1fr; border: 1px solid var(--border); border-radius: var(--r); overflow: hidden; }
.cmp-cell { padding: 1rem 1.2rem; border-top: 1px solid var(--border); background: var(--surface); font-size: 0.92rem; }
.cmp-cell:nth-child(-n+3) { border-top: none; font-weight: 600; }
.cmp-dim { color: var(--text-3); }
.cmp-ghost { color: var(--text); }

/* related features */
.related { display: grid; grid-template-columns: repeat(3, 1fr); gap: 1px; background: var(--border); border: 1px solid var(--border); border-radius: var(--r); overflow: hidden; }
.related a { display: block; padding: 1.3rem 1.4rem; background: var(--surface); transition: background var(--t-interactive); }
.related a:hover { background: var(--surface-2); }
.related .r-name { font-weight: 600; font-size: 1rem; color: var(--text); letter-spacing: -0.01em; }
.related .r-desc { margin-top: 0.3rem; color: var(--text-3); font-size: 0.86rem; line-height: 1.45; }

/* use-case cards */
.usecases { display: grid; grid-template-columns: repeat(2, 1fr); gap: 1.5rem; }
.usecase { border: 1px solid var(--border); border-radius: var(--r); overflow: hidden; background: var(--surface); }
.usecase img { display: block; width: 100%; height: 168px; object-fit: cover; }
.usecase-body { padding: 1.4rem 1.5rem 1.6rem; }
.usecase-body h2 { margin: 0; font-weight: 700; font-size: 1.15rem; letter-spacing: -0.02em; }
.usecase-body p { margin: 0.55rem 0 0; color: var(--text-2); font-size: 0.94rem; line-height: 1.6; }
.usecase-body .textlink { margin-top: 0.9rem; display: inline-block; }

/* cta band */
.cta-band { border: 1px solid var(--border); border-radius: var(--r); padding: 2.5rem; background: var(--surface); text-align: center; }
.cta-band h2 { margin: 0 auto; max-width: 30ch; font-weight: 700; font-size: clamp(1.5rem, 3.5vw, 2rem); letter-spacing: -0.03em; }
.cta-actions { display: flex; flex-wrap: wrap; gap: 0.75rem; justify-content: center; margin-top: 1.5rem; }

/* subscribe form
  Sized to the band's own rhythm: the input borrows the .btn min-height so the
  field and its button line up without a magic number, and the row collapses to
  a stack under 30rem rather than squeezing a 40-character field. */
.sub-form { display: flex; flex-wrap: wrap; gap: 0.6rem; justify-content: center; margin: 1.5rem auto 0; max-width: 27rem; }
.sub-field { flex: 1 1 15rem; min-width: 0; min-height: 44px; padding: 0 0.9rem; border: 1px solid var(--border-strong, var(--border)); border-radius: calc(var(--r) - 4px); background: var(--bg); color: var(--text); font: inherit; font-size: 0.95rem; transition: border-color var(--t-interactive), box-shadow var(--t-interactive); }
@media (max-width: 64rem), (pointer: coarse) {
  .sub-field { font-size: max(1rem, 16px); }
}
.sub-field::placeholder { color: var(--text-3); }
.sub-field:focus-visible { outline: none; border-color: var(--accent); box-shadow: 0 0 0 3px color-mix(in srgb, var(--accent) 22%, transparent); }
/* Defined here rather than assumed from the utility layer: this stylesheet is
  the page's own contract, and a visually-hidden helper that silently is not
  emitted shows up as a stray label sitting above the field. */
.sr-only { position: absolute; width: 1px; height: 1px; padding: 0; margin: -1px; overflow: hidden; clip: rect(0, 0, 0, 0); white-space: nowrap; border: 0; }
.sub-note { margin: 0.85rem auto 0; max-width: 40ch; color: var(--text-3); font-size: 0.84rem; line-height: 1.5; }
.sub-note a { color: var(--text-2); text-decoration: underline; text-underline-offset: 2px; }
/* One line, reserved by min-height so a reply does not shift the section. */
.sub-status { margin: 0.85rem auto 0; min-height: 1.25rem; color: var(--text-2); font-size: 0.88rem; }
.sub-status[data-state="error"] { color: var(--accent); }
@media (max-width: 30rem) {
  .sub-form { flex-direction: column; }
  /* A row's 15rem width basis becomes height when the form stacks. */
  .sub-field { flex: none; }
  .sub-form .btn { width: 100%; justify-content: center; }
}

/* footer */
.footer { padding: 2.5rem 0; }
.footer-bottom { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 1rem; padding-top: 1.5rem; border-top: 1px solid var(--border); color: var(--text-3); font-size: 0.88rem; }

/* motion — \`.reveal\` is NOT declared here.
 *
 * It used to be, and app-chrome.css declared it too: two \`.reveal\` rules and
 * two identically-named \`@keyframes reveal\` in two sheets that are both loaded
 * on every marketing page. This file wins on order, so marketing pages animated
 * over 0.6s/12px and the dashboard — the one app page that uses .reveal, and
 * which never loads this file — animated over 0.5s/10px. Nothing intended that
 * split; it was drift between two copies.
 *
 * The single definition lives in app-chrome.css, which is the site-wide sheet,
 * and it carries these values because 23 marketing pages used them against the
 * dashboard's one. A same-named @keyframes in a later sheet REPLACES rather
 * than merges, so the duplicate was also a live footgun: editing the copy here
 * would have silently changed marketing pages only.
 */

/* responsive */
@media (max-width: 900px) {
  body:has(.nav-menu[open]) { overflow: hidden; }
  .bento, .related, .cmp { grid-template-columns: 1fr; }
  .metrics { grid-template-columns: 1fr 1fr; }
  .chips, .usecases { grid-template-columns: 1fr; }
  .nav-links { display: none; }
  .nav-cta { display: none; }
  .nav-menu { display: block; }
}
@media (max-width: 560px) {
  .metrics, .vitals { grid-template-columns: 1fr; }
  .flow-step { grid-template-columns: 1fr; gap: 0.4rem; }
  .bar-row { grid-template-columns: 120px 1fr 44px; }
}

/* login link beside the Sign up nav button */
.nav-login { color: var(--text-2); font-size: 0.9rem; transition: color var(--t-interactive); }
.nav-login:hover { color: var(--text); }
.nav-cta { margin-left: 0.95rem; }

/* CSS-only mega menu, from SiteNav.stx's <style> block. It lives here rather
 * than in the partial because none of what follows is expressible as a
 * utility: two pseudo-elements (the caret and the invisible hover bridge that
 * lets the pointer cross the 14px gap), ancestor-state descendants
 * (\`.mega:hover .mega-panel\`), a \`:not(:first-child)\`, and a max-width media
 * query — Crosswind emits nothing for any of them. The leaf styling that IS
 * expressible (.mega-t, .mega-d, the panel links, the menu group's own box)
 * became utilities in the markup and is deliberately absent here.
 *
 * A linked stylesheet is also the router-safe home: the SPA router destroys
 * every <head> style that is not the Crosswind tag on navigation.
 */
.mega { position: relative; display: inline-flex; align-items: center; }
.mega-trigger { display: inline-flex; align-items: center; gap: 0.32rem; cursor: pointer; }
.mega-trigger::after {
  content: "\\25BE"; font-size: 0.62em; line-height: 1; color: var(--text-3);
  transition: transform var(--t-interactive), color var(--t-interactive);
}
.mega:hover .mega-trigger, .mega:focus-within .mega-trigger { color: var(--text); }
.mega:hover .mega-trigger::after, .mega:focus-within .mega-trigger::after { transform: rotate(180deg); color: var(--accent); }

.mega-panel {
  position: absolute; top: 100%; left: 50%; z-index: 50;
  margin-top: 14px;
  display: grid; grid-template-columns: repeat(2, minmax(216px, 1fr)); gap: 0.12rem;
  min-width: 484px; padding: 0.55rem;
  background: var(--surface); border: 1px solid var(--border-strong); border-radius: var(--r);
  box-shadow: 0 24px 60px rgba(0, 0, 0, 0.22);
  opacity: 0; visibility: hidden; pointer-events: none;
  transform: translateX(-50%) translateY(6px);
  transition: opacity var(--t-interactive), transform var(--t-interactive), visibility 0.18s ease;
}
.mega-panel::before { content: ""; position: absolute; top: -14px; left: 0; right: 0; height: 14px; }
.mega:hover .mega-panel, .mega:focus-within .mega-panel {
  opacity: 1; visibility: visible; pointer-events: auto;
  transform: translateX(-50%) translateY(0);
}
.nav-menu-group:not(:first-child) { margin-top: 0.35rem; border-top: 1px solid var(--border); }

@media (prefers-reduced-motion: reduce) {
  .mega-trigger::after, .mega-panel { transition: none; }
}
@media (max-width: 900px) {
  /* desktop mega hidden with .nav-links; the <details> menu takes over */
  .mega-panel { display: none; }
}
}
`

/*
 * The date-range picker's stylesheet, lifted out of a <style> block in
 * resources/views/analytics.stx (stx-standards rule 3).
 *
 * This is a RELOCATION and not a conversion to utilities, which is a weaker
 * outcome than the rule wants, so here is why it is the honest one. Every
 * state in this widget is a compound selector the client script toggles --
 * .drp-day.is-range, .drp-preset.is-active, .drp-nav.is-hidden -- and an
 * ordinary utility cannot express "this class AND that class".
 *
 * The spelling that can, an arbitrary-variant utility like
 * [&.is-range]:bg-accent, used to emit nothing: the extractor rejected any
 * class whose variant is an arbitrary selector (stacksjs/ts-css#37). **Fixed
 * in 0.3.16**, which this app now resolves -- measured through this app's own
 * loader and merge, so against this config:
 *
 *   [&.is-range]:bg-accent          -> .….is-range { background-color: var(--accent) }
 *   [&.drp-day.is-range]:bg-accent  -> .….drp-day.is-range { … }
 *   [&.is-hidden]:hidden            -> .….is-hidden { display: none }
 *
 * So a conversion is possible now. Two reasons it still has not happened, and
 * neither is the defect. First, this stylesheet is shared with bughq byte for
 * byte, and converting it on one side forks it. Second, a PARTIAL conversion
 * is actively worse than either end state: the shortcuts are unlayered and a
 * preflight lands in @layer cw-base, so every unlayered base would outrank its
 * own layered active state and the selected range would stop painting.
 *
 * One entry, not one per rule. An earlier version split it, on the strength of
 * a measurement taken against @cwcss/crosswind -- which this file imports its
 * TYPES from and which does not render this app. stx loads @stacksjs/ts-css on
 * every path, and that engine keeps every rule in a multi-rule getCSS(): all 35
 * here, and the 80 bughq passes through its own pageCss(). The split was
 * guarding against a bug in an engine that is not in the loop.
 *
 * There IS a real preflight hazard, and it is about quoting rather than
 * structure: a DOUBLE-quoted font family corrupts the sheet. On ts-css,
 * `font-family:...,"Segoe UI",sans-serif` came back as the engine's own default
 * stack with everything up to the next `transform` swallowed, taking a whole
 * h1-h3 rule and half a @keyframes block with it. This stylesheet quotes no
 * families, so it is unaffected; commshq's tokens use single quotes for it.
 *
 * Moving it into the layer was checked for cascade damage rather than assumed.
 * The picker's markup carries component classes only -- no utility co-occurs
 * with .range-tool, .drp-* or .date-popover -- so nothing of equal specificity
 * now wins where it used to lose. The one place a utility does meet these
 * rules is the shared :focus-visible list: settings.stx puts
 * focus:outline-none on seven inputs, and that already beat input:focus-visible
 * on specificity (0,2,0 against 0,1,1) before this move. Those fields trade
 * the ring for a border colour deliberately, and they behave the same either
 * way.
 */
const DATE_RANGE_PICKER_CSS = `
.range-tool {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 0.4rem;
  min-height: 2.25rem;
  padding: 0 0.72rem;
  border: 1px solid var(--border);
  border-radius: 9px;
  background: var(--panel);
  color: var(--text-2);
  font: 600 0.8125rem/1 var(--sans, ui-sans-serif);
  text-decoration: none;
  cursor: pointer;
  transition: color var(--t-interactive), border-color var(--t-interactive), background-color var(--t-interactive), transform var(--t-interactive);
}
.range-tool:hover { color: var(--text); border-color: var(--accent); }
.range-tool:active { transform: scale(0.98); }
.range-tool:focus-visible,
.range-link:focus-visible,
.chrome-btn:focus-visible,
.icon-btn:focus-visible,
select.panel:focus-visible,
input:focus-visible,
textarea:focus-visible,
summary:focus-visible {
  outline: 2px solid var(--accent);
  outline-offset: 2px;
}
.range-tool.is-active { color: var(--accent-ink); background: var(--accent); border-color: var(--accent); }
.range-tool i { width: 1rem; height: 1rem; }
.date-menu { position: relative; }
/* On /analytics the picker leads a row of range tabs, so a popover hung from
 * its own right edge runs off the left of the window. There the range nav is
 * the anchor, and the popover lines up with the row's right edge. */
.range-nav .date-menu { position: static; }
.date-menu > summary { list-style: none; }
.date-menu > summary::-webkit-details-marker { display: none; }
.date-popover {
  position: absolute;
  right: 0;
  top: calc(100% + 0.5rem);
  z-index: 40;
  width: min(44rem, calc(100vw - 2.5rem));
  padding: 0.75rem;
  border: 1px solid var(--border);
  border-radius: 12px;
  background: var(--panel);
  box-shadow: 0 18px 50px color-mix(in srgb, var(--text) 10%, transparent);
}
/* Period picker: presets down the left, two months on the right. The range is
   drawn flat with rounded ends, the way Fathom's is, on the --bar wash the KPI
   bars already use so it reads as the same accent at the same strength. */
.drp-backdrop { position: fixed; inset: 0; z-index: 39; background: transparent; cursor: default; }
.drp { display: grid; grid-template-columns: 10.5rem minmax(0, 1fr); gap: 0.75rem; }
.drp-presets { display: flex; flex-direction: column; gap: 0.15rem; padding-right: 0.75rem; border-right: 1px solid var(--border); }
.drp-preset {
  display: block;
  width: 100%;
  padding: 0.5rem 0.7rem;
  border: 0;
  border-radius: 8px;
  background: transparent;
  color: var(--text-2);
  font: 500 0.8125rem/1.2 var(--sans, ui-sans-serif);
  text-align: left;
  cursor: pointer;
}
.drp-preset:hover { color: var(--text); background: color-mix(in srgb, var(--text) 6%, transparent); }
.drp-preset.is-active { color: var(--accent-ink); background: var(--accent); }
.drp-cals { display: grid; grid-template-columns: 1fr 1fr; gap: 1rem; }
.drp-head { display: grid; grid-template-columns: 2rem minmax(0, 1fr) minmax(0, 1fr) 2rem; align-items: center; gap: 0.35rem; margin-bottom: 0.5rem; }
.drp-nav {
  display: inline-grid;
  place-items: center;
  width: 2rem;
  height: 2rem;
  padding: 0;
  border: 1px solid transparent;
  border-radius: 8px;
  background: transparent;
  color: var(--text-2);
  cursor: pointer;
}
.drp-nav:hover { color: var(--text); border-color: var(--border); }
.drp-nav svg { width: 1rem; height: 1rem; }
.drp-nav.is-hidden { visibility: hidden; }
.drp-sel {
  min-width: 0;
  height: 2rem;
  padding: 0 0.5rem;
  border: 1px solid var(--border);
  border-radius: 8px;
  background: var(--bg);
  color: var(--text);
  font: 600 0.8125rem/1 var(--sans, ui-sans-serif);
}
.drp-dow, .drp-grid { display: grid; grid-template-columns: repeat(7, minmax(0, 1fr)); }
.drp-dow span { padding: 0.25rem 0; color: var(--text-3); font: 600 0.7rem/1.2 var(--sans, ui-sans-serif); text-align: center; }
.drp-day {
  height: 2.25rem;
  padding: 0;
  border: 0;
  border-radius: 0;
  background: transparent;
  color: var(--text);
  font: 500 0.8125rem/1 var(--mono, ui-monospace);
  cursor: pointer;
}
.drp-day:hover { background: color-mix(in srgb, var(--accent) 22%, transparent); }
.drp-day.is-out { color: var(--text-3); }
.drp-day.is-today { font-weight: 700; text-decoration: underline; text-underline-offset: 3px; }
.drp-day.is-range { background: var(--accent-soft); }
.drp-day.is-edge { background: var(--accent); color: var(--accent-ink); border-radius: 8px; }
.drp-day.is-disabled { color: var(--text-3); opacity: 0.45; cursor: default; }
.drp-day.is-disabled:hover { background: transparent; }
.drp-day:focus-visible { outline: 2px solid var(--accent); outline-offset: -2px; border-radius: 8px; }
@media (max-width: 1023px) {
  .date-menu { position: static; }
  .date-popover { left: 0; right: auto; width: calc(100vw - 2rem); max-height: calc(100dvh - 6rem); overflow-y: auto; overscroll-behavior: contain; }
  .drp { grid-template-columns: minmax(0, 1fr); }
  .drp-presets { flex-direction: row; flex-wrap: wrap; gap: 0.35rem; padding: 0 0 0.6rem; border-right: 0; border-bottom: 1px solid var(--border); }
  .drp-preset { width: auto; padding: 0.45rem 0.65rem; border: 1px solid var(--border); border-radius: 999px; }
  .drp-cals { grid-template-columns: minmax(0, 1fr); }
  .drp-cal.is-right { display: none; }
  .drp-cal.is-left .drp-nav.is-hidden { visibility: visible; }
  .drp-day { height: 2.5rem; }
}
`

/*
 * One caret for every single-line <select>, drawn in the text's own colour.
 *
 * The browser's arrow sat about 3px from the rounded border whatever the
 * padding, because Chrome does not apply padding-right to it. Two gradients
 * paint the caret instead: unlike an SVG in a data URI they read currentColor,
 * so it follows light and dark (prefers-color-scheme or data-theme) with no
 * per-theme rule. Sized in em, so the 2rem date-picker select gets a smaller
 * caret, closer in, than a 42px form field.
 *
 * These are the declarations ts-css 0.3.28 ships as `form-select`
 * (stacksjs/ts-css#45). That one is opt-in per element and brings a base input
 * look with it, and a `background` or `padding` shorthand in a component rule
 * after it erases the caret. This rule needs no class in the markup, outranks
 * those shorthands, and reaches a select added later, so it stays.
 *
 * padding-right is !important because this lands in the preflight layer and an
 * unlayered px-* utility on the element would otherwise win and run a long
 * label under the caret. The :not()s keep list boxes, which draw no arrow,
 * out of it; they also put this above a bare class like .select or .drp-sel.
 */
const SELECT_CARET_CSS = `
select:not([multiple]):not([size]) {
  -webkit-appearance: none;
  -moz-appearance: none;
  appearance: none;
  background-image: linear-gradient(45deg, transparent 50%, currentColor 50%), linear-gradient(135deg, currentColor 50%, transparent 50%);
  background-position: calc(100% - 1.3125em) 50%, calc(100% - 1em) 50%;
  background-size: 0.3125em 0.3125em;
  background-repeat: no-repeat;
  padding-right: 2.25em !important;
  print-color-adjust: exact;
}
`

/**
 * Syntax highlighting (app/Support/highlight.ts). The highlighter writes a class
 * on each token and no colour; these rules colour them from the
 * `--stx-syntax-*` properties, which are stx's own GitHub light and dark pair,
 * set in the same four places TOKENS sets the theme so highlighted code follows
 * the toggle. Every `.code-body` sits on the marketing sheet's dark --code-bg
 * in both themes (the marketing panels and the home hero), so MARKETING's own
 * `.code-body` rule pins the dark set: wherever that background applies, so
 * do the colours made for it.
 */
/**
 * stx's light set with one change: comments. Its #6e7781 is 4.4:1 on this
 * app's off-white surfaces, under the 4.5:1 body-text minimum, so comments take
 * GitHub's own darker muted grey. The dark set passes as it is.
 */
const SYNTAX_LIGHT_AA: Readonly<Record<string, string>> = { ...SYNTAX_LIGHT, comment: '#57606a' }

function syntax(palette: Readonly<Record<string, string>>): string {
  return syntaxVariables(palette, '').replace(/\n/g, ' ')
}

const SYNTAX = [
  `:root { ${syntax(SYNTAX_LIGHT_AA)} }`,
  `@media (prefers-color-scheme: dark) { :root { ${syntax(SYNTAX_DARK)} } }`,
  `:root[data-theme='dark'] { ${syntax(SYNTAX_DARK)} }`,
  `:root[data-theme='light'] { ${syntax(SYNTAX_LIGHT_AA)} }`,
  syntaxTokenRules(),
].join('\n')

// Shared error layout, scoped to its body class. HTTP fallback HTML is standalone.
const ERROR_PAGE_CSS = `
/* Standalone error shell, shared by STX pages and the HTTP error fallback. */
.hq-error-page { box-sizing: border-box; min-height: 100dvh; margin: 0; padding: 32px 24px; background: #f8f7f3; color: #17202e; font: 16px/1.6 ui-sans-serif, system-ui, sans-serif; }
.hq-error-page * { box-sizing: border-box; }
.hq-error-page .error-shell { max-width: 1040px; margin: 0 auto; }
.hq-error-page .error-brand { display: inline-flex; gap: 12px; align-items: center; color: inherit; font-size: 20px; font-weight: 700; text-decoration: none; }
.hq-error-page .error-brand img { width: 36px; height: 36px; }
.hq-error-page main { padding: clamp(56px, 12vh, 132px) 0 64px; max-width: 650px; }
.hq-error-page .error-code { display: inline-block; margin: 0 0 24px; padding: 4px 12px; border: 1px solid #ccd3de; border-radius: 8px; font: 600 14px/1.6 ui-monospace, monospace; }
.hq-error-page h1 { margin: 0 0 20px; font: 650 clamp(32px, 6vw, 54px)/1.1 ui-sans-serif, system-ui, sans-serif; letter-spacing: -0.035em; text-wrap: balance; }
.hq-error-page .error-message { max-width: 52ch; margin: 0 0 32px; color: #526074; }
.hq-error-page .error-actions { display: flex; flex-wrap: wrap; gap: 12px; }
.hq-error-page .error-actions a { display: inline-flex; align-items: center; justify-content: center; min-height: 44px; padding: 10px 18px; border: 1px solid #ccd3de; border-radius: 9px; color: inherit; font-size: 14px; font-weight: 600; text-decoration: none; }
.hq-error-page .error-actions .error-primary { border-color: #394965; background: #394965; color: #fff; }
.hq-error-page a:hover { text-decoration: underline; text-underline-offset: 4px; }
.hq-error-page a:focus-visible { outline: 3px solid #394965; outline-offset: 4px; }
.hq-error-page footer { padding-top: 24px; border-top: 1px solid #dce1e8; color: #526074; font-size: 14px; }
.hq-error-page footer a { color: inherit; text-underline-offset: 4px; }
@media (prefers-color-scheme: dark) {
  .hq-error-page { background: #131a27; color: #faf4e8; }
  .hq-error-page .error-message, .hq-error-page footer { color: #aebbd0; }
  .hq-error-page .error-code, .hq-error-page .error-actions a, .hq-error-page footer { border-color: #394455; }
  .hq-error-page a:focus-visible { outline-color: #cbd5e1; }
}

:root:is([data-theme="dark"], [data-color-mode="dark"], .dark) .hq-error-page { background: #131a27; color: #faf4e8; }
:root:is([data-theme="dark"], [data-color-mode="dark"], .dark) .hq-error-page :is(.error-message, footer) { color: #aebbd0; }
:root:is([data-theme="dark"], [data-color-mode="dark"], .dark) .hq-error-page :is(.error-code, .error-actions a, footer) { border-color: #394455; }
:root:is([data-theme="light"], [data-color-mode="light"]) .hq-error-page { background: #f8f7f3; color: #17202e; }
:root:is([data-theme="light"], [data-color-mode="light"]) .hq-error-page :is(.error-message, footer) { color: #526074; }
:root:is([data-theme="light"], [data-color-mode="light"]) .hq-error-page :is(.error-code, .error-actions a, footer) { border-color: #ccd3de; }
`

const DESKTOP_VIEWS_CSS = `
:root:has(meta[name="stx-layout-group"][content="desktop-settings"]) {
&, body {
        margin: 0;
        padding: 0;
        height: 100%;
        overflow: hidden;
        background: transparent;
        -webkit-font-smoothing: antialiased;
      }
      .hq-account-btn {
        display: flex;
        align-items: center;
        gap: 10px;
        width: 100%;
        padding: 7px 8px;
        border: 0;
        border-radius: 10px;
        background: transparent;
        color: var(--stx-mac-ink);
        font: inherit;
        text-align: left;
        cursor: default;
      }
      .hq-account-btn:hover { background: var(--stx-mac-hover); }
      .hq-account-avatar {
        display: flex;
        align-items: center;
        justify-content: center;
        width: 36px;
        height: 36px;
        border-radius: 9999px;
        background: linear-gradient(145deg, #59667e, #263147);
        color: #ffffff;
        font-size: 16px;
        flex: none;
        box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.25);
      }
      .hq-account-meta { min-width: 0; flex: 1; }
      .hq-account-name {
        font-size: 13px;
        font-weight: 600;
        line-height: 1.25;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
      }
      .hq-account-sub {
        font-size: 11px;
        color: var(--stx-mac-ink-secondary);
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
      }
      .hq-mac-kbd {
        display: inline-flex;
        align-items: center;
        padding: 2px 7px;
        border-radius: 5px;
        background: var(--stx-mac-well);
        color: var(--stx-mac-ink);
        font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
        font-size: 11px;
        font-weight: 500;
      }
      .hq-mac-badge {
        display: inline-flex;
        align-items: center;
        gap: 5px;
        padding: 2px 8px;
        border-radius: 9999px;
        font-size: 11px;
        font-weight: 500;
      }
      .hq-mac-badge-ok { background: color-mix(in srgb, #34c759 18%, transparent); color: #1b8a3a; }
      .dark .hq-mac-badge-ok { color: #4cd964; }
      .hq-mac-badge-muted { background: var(--stx-mac-well); color: var(--stx-mac-ink-secondary); }
      .hq-mac-value { color: var(--stx-mac-ink-secondary); font-size: 12.5px; }
      .hq-mac-mono { font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-size: 11.5px; color: var(--stx-mac-ink-secondary); }
      .hq-mac-field-wrap { width: 240px; }
      .hq-mac-banner { margin-bottom: 12px; padding: 8px 12px; border-radius: 8px; font-size: 12px; }
      .hq-mac-banner-ok { background: color-mix(in srgb, #34c759 16%, transparent); color: #166534; }
      .dark .hq-mac-banner-ok { color: #86efac; }
      .hq-mac-banner-err { background: color-mix(in srgb, #ff3b30 15%, transparent); color: #b91c1c; }
      .dark .hq-mac-banner-err { color: #fca5a5; }

}
:root:has(meta[name="stx-layout-group"][content="desktop-index"]) {
[data-hq-theme] {
        color-scheme: light;
        --bg: #f8f7f3;
        --sidebar: rgba(233, 235, 240, 0.8);
        --surface: #ffffff;
        --surface-2: #f4f1ec;
        --line: rgba(28, 25, 23, 0.09);
        --line-strong: rgba(28, 25, 23, 0.2);
        --fg: #1c1917;
        --fg-2: #57534e;
        --fg-3: #78716c;
        --accent: #394965;
        --accent-ink: #fffdf6;
        --accent-soft: rgba(57, 73, 101, 0.12);
        --accent-fg: #35425c;
        --ok: #059669;
        --ok-soft: rgba(5, 150, 105, 0.12);
        --warn: #d97706;
        --warn-soft: rgba(217, 119, 6, 0.13);
        --danger: #e11d48;
        --danger-soft: rgba(225, 29, 72, 0.12);
        --info: #0284c7;
        --info-soft: rgba(2, 132, 199, 0.12);
        --shadow: 0 14px 36px -12px rgba(28, 25, 23, 0.2);
        --stx-mac-card: var(--surface);
        --stx-mac-ink: var(--fg);
        --stx-mac-ink-secondary: var(--fg-2);
        --stx-mac-accent: var(--accent);
        --stx-mac-separator: var(--line);
      }
      [data-hq-theme].dark {
        color-scheme: dark;
        --bg: #131a27;
        --sidebar: rgba(22, 30, 43, 0.8);
        --surface: #1d2636;
        --surface-2: #273144;
        --line: rgba(255, 255, 255, 0.08);
        --line-strong: rgba(255, 255, 255, 0.18);
        --fg: #f5f5f4;
        --fg-2: #a8a29e;
        --fg-3: #78716c;
        --accent: #f4dfbc;
        --accent-ink: #192337;
        --accent-soft: rgba(244, 223, 188, 0.16);
        --accent-fg: #f4dfbc;
        --ok: #34d399;
        --ok-soft: rgba(52, 211, 153, 0.14);
        --warn: #fbbf24;
        --warn-soft: rgba(251, 191, 36, 0.15);
        --danger: #fb7185;
        --danger-soft: rgba(251, 113, 133, 0.16);
        --info: #38bdf8;
        --info-soft: rgba(56, 189, 248, 0.15);
        --shadow: 0 20px 52px -12px rgba(0, 0, 0, 0.72);
      }
      &, body { background: #faf9f7; margin: 0; padding: 0; }
      @media (prefers-color-scheme: dark) { &, body { background: #11100e; } }
      body {
        font-family: -apple-system, BlinkMacSystemFont, 'SF Pro Text', 'Inter', system-ui, sans-serif;
        overflow: hidden;
        height: 100vh;
      }
      .mono-num {
        font-family: 'SF Mono', 'JetBrains Mono', ui-monospace, Menlo, monospace;
        font-variant-numeric: tabular-nums;
      }
      .hq-shell { background: var(--bg); color: var(--fg); }
      .hq-sidebar { background: var(--sidebar); border-right: 1px solid var(--line); }
      .hq-surface { background: var(--surface); border: 1px solid var(--line); }
      .hq-surface-2 { background: var(--surface-2); }
      .hq-line { border-color: var(--line); }
      .hq-fg-2 { color: var(--fg-2); }
      .hq-fg-3 { color: var(--fg-3); }
      .hq-accent-btn { background: var(--accent); color: var(--accent-ink); font-weight: 600; }
      .hq-accent-btn:hover:not(:disabled) { filter: brightness(1.06); }
      .hq-ghost-btn { border: 1px solid var(--line); background: var(--surface); color: var(--fg); }
      .hq-ghost-btn:hover { border-color: var(--line-strong); background: var(--surface-2); }
      .hq-titlebar {
        height: max(44px, calc(var(--craft-window-controls-inset-y, 0px) * 2 + var(--craft-window-controls-height, 0px)));
        padding: 0 14px 0 calc(var(--craft-window-controls-inset-x, 0px) + var(--craft-window-controls-width, 0px) + 14px);
        border-bottom: 1px solid var(--line);
        background: var(--sidebar);
        user-select: none;
        -webkit-user-select: none;
      }
      .hq-nav-item { color: var(--fg-2); border-radius: 8px; }
      .hq-nav-item:hover { background: var(--surface-2); color: var(--fg); }
      .hq-nav-active { background: var(--accent-soft); color: var(--accent-fg); font-weight: 600; }
      .lhq-pill-danger { background: var(--danger-soft); color: var(--danger); }
      .lhq-pill-warn { background: var(--warn-soft); color: var(--warn); }
      .lhq-pill-info { background: var(--info-soft); color: var(--info); }
      .lhq-pill-muted { background: var(--surface-2); color: var(--fg-3); }
      .lhq-pill-ok { background: var(--ok-soft); color: var(--ok); }
      .hq-drawer { background: var(--surface); border-left: 1px solid var(--line); box-shadow: var(--shadow); }
      .hq-input { background: var(--surface); border: 1px solid var(--line); color: var(--fg); }
      .hq-input:focus { outline: none; border-color: var(--accent); box-shadow: 0 0 0 3px var(--accent-soft); }

}
`

export default {
  preflights: [
    { getCSS: () => `
@font-face {
  font-family: 'Space Grotesk';
  font-style: normal;
  font-weight: 300 700;
  font-display: swap;
  src: url('/fonts/space-grotesk-latin.woff2') format('woff2');
}
@font-face {
  font-family: 'JetBrains Mono';
  font-style: normal;
  font-weight: 400 800;
  font-display: swap;
  src: url('/fonts/jetbrains-mono-latin.woff2') format('woff2');
}
` },
    // In the order the three stylesheets they came from were linked:
    // tokens, then the app chrome that reads them, then page CSS.
    { getCSS: () => TOKENS },
    // Hover, press and focus easing for every link and control. Zero
    // specificity, so anything below that names its own transition wins.
    { getCSS: () => INTERACTION_CSS },
    // Syntax-highlighting colours, beside the palette they theme with.
    { getCSS: () => SYNTAX },
    { getCSS: () => APP_CHROME },
    { getCSS: () => LOG_DASHBOARD_CSS },
    // Scoped to the marketing layout group; everything above is site-wide.
    // After TOKENS so its own --sans wins where the two differ.
    { getCSS: () => MARKETING },
    // The homepage bento, rooted in .home-bento so it reaches nothing else
    // (app/Support/home/styles.ts). After MARKETING, whose .nav it repositions.
    { getCSS: () => HOME_CSS },
    { getCSS: () => DATE_RANGE_PICKER_CSS },
    // Last, so it is the final word on a <select>'s arrow (see SELECT_CARET_CSS).
    { getCSS: () => SELECT_CARET_CSS },
    { getCSS: () => ERROR_PAGE_CSS },
    { getCSS: () => DESKTOP_VIEWS_CSS },
  ],
  theme: {
    extend: {
      borderRadius: {
        control: '10px',
        pill: '999px',
        /*
         * `rounded-panel` is @stacksjs/components' radius role name:
         * <EmptyState variant="panel"> renders `bg-panel rounded-panel
         * ring-1 ring-line`. Without this it resolves to nothing and the
         * panel renders square. Pointed at this app's own panel radius:
         * the `app-panel` shortcut uses rounded-xl.
         */
        panel: '0.75rem',
      },
      colors: {
        canvas: 'var(--bg)',
        panel: 'var(--panel)',
        line: 'var(--border)',
        ink: 'var(--text)',
        muted: 'var(--text-2)',
        subtle: 'var(--text-3)',
        accent: 'var(--accent)',
        // Status hues. These lived in settings.stx's <style> block until the
        // page needed `text-warn`; a utility backed by a token only one page
        // declares resolves to nothing everywhere else, silently, because an
        // undefined var() falls back to the property's initial value. Both are
        // in /tokens.css now, so the utilities are valid on every route.
        ok: 'var(--ok)',
        warn: 'var(--warn)',
        // The accent at low alpha — highlight fills, tinted cells. Registered
        // so the compare tables can mark their loghq column with a class
        // instead of a `:nth-child(3n+2)` rule in a per-page <style> block.
        'accent-soft': 'var(--accent-soft)',
        // Use dark text on ivory accents and white text on slate.
        'accent-ink': 'var(--accent-ink)',

        // Complete component roles follow the app palette, not stock library
        // colors. Theme entries also avoid layered preflight precedence issues.
        // --ok alone is too bright for white small labels in light mode.
        'surface': 'var(--panel)',
        'surface-sunken': 'var(--bg)',
        'surface-raised': 'color-mix(in srgb, var(--accent) 8%, var(--panel))',
        'surface-hover': 'color-mix(in srgb, var(--text) 6%, var(--panel))',
        'surface-raised-hover': 'color-mix(in srgb, var(--accent) 14%, var(--panel))',
        'surface-sunken-hover': 'color-mix(in srgb, var(--text) 6%, var(--bg))',
        'page': 'var(--bg)',
        'content': 'var(--panel)',
        'field': 'var(--panel)',
        'field-hover': 'color-mix(in srgb, var(--text) 6%, var(--panel))',
        'fg': 'var(--text)',
        'fg-strong': 'var(--text)',
        'fg-muted': 'var(--text-2)',
        /*
         * The library's quiet text scale is four steps - fg, fg-muted, fg-soft,
         * fg-subtle - and this palette has three, so two roles share a value.
         * They used to share at the WRONG end: fg-soft was byte-identical to
         * fg-muted, which makes "quieter than muted" exactly as loud as muted.
         *
         * Nothing renders it today, which is why it was invisible: of the 53
         * <EmptyState> sites in the estate none passes an `icon` (the only
         * thing there that reads fg-soft) and there is no <Badge dot>. But
         * <Breadcrumb> paints separators with fg-soft and links with fg-muted,
         * so the two being equal is a divider as loud as the labels it divides.
         *
         * Doubling up at the quiet end keeps the scale monotonic, so a
         * component asking for a quieter grey gets one.
         */
        'fg-soft': 'var(--text-3)',
        'fg-subtle': 'var(--text-3)',
        'line-strong': 'color-mix(in srgb, var(--text-3) 55%, var(--border))',
        'line-hover': 'color-mix(in srgb, var(--text-2) 70%, var(--border))',
        'link': 'var(--accent)',
        'link-hover': 'color-mix(in srgb, var(--accent) 85%, var(--text))',
        'accent-solid': 'var(--accent)',
        'accent-solid-hover': 'color-mix(in srgb, var(--accent) 92%, var(--text))',
        'accent-soft-ink': 'color-mix(in srgb, var(--accent) 85%, var(--text))',
        'success': 'color-mix(in srgb, var(--ok) 75%, var(--text))',
        'success-solid': 'color-mix(in srgb, var(--ok) 75%, var(--text))',
        'success-solid-hover': 'color-mix(in srgb, color-mix(in srgb, var(--ok) 75%, var(--text)) 92%, var(--text))',
        'success-ink': 'var(--accent-ink)',
        'success-soft': 'color-mix(in srgb, color-mix(in srgb, var(--ok) 75%, var(--text)) 8%, var(--panel))',
        'success-soft-ink': 'color-mix(in srgb, color-mix(in srgb, var(--ok) 75%, var(--text)) 85%, var(--text))',
        'danger': 'var(--warn)',
        'danger-solid': 'var(--warn)',
        'danger-solid-hover': 'color-mix(in srgb, var(--warn) 92%, var(--text))',
        'danger-ink': 'var(--accent-ink)',
        'danger-soft': 'color-mix(in srgb, var(--warn) 8%, var(--panel))',
        'danger-soft-ink': 'color-mix(in srgb, var(--warn) 85%, var(--text))',
        'warning': 'var(--sev-warning)',
        'warning-solid': 'var(--sev-warning)',
        'warning-solid-hover': 'color-mix(in srgb, var(--sev-warning) 92%, var(--text))',
        'warning-ink': 'var(--accent-ink)',
        'warning-soft': 'color-mix(in srgb, var(--sev-warning) 8%, var(--panel))',
        'warning-soft-ink': 'color-mix(in srgb, var(--sev-warning) 85%, var(--text))',
        'info': 'var(--text-2)',
        'info-solid': 'var(--text-2)',
        'info-solid-hover': 'color-mix(in srgb, var(--text-2) 92%, var(--text))',
        'info-ink': 'var(--accent-ink)',
        'info-soft': 'color-mix(in srgb, var(--text-2) 8%, var(--panel))',
        'info-soft-ink': 'color-mix(in srgb, var(--text-2) 85%, var(--text))',
        'secondary': 'var(--text-2)',
        'secondary-solid': 'var(--text-2)',
        'secondary-solid-hover': 'color-mix(in srgb, var(--text-2) 92%, var(--text))',
        'secondary-ink': 'var(--accent-ink)',
        'secondary-soft': 'color-mix(in srgb, var(--text-2) 8%, var(--panel))',
        'secondary-soft-ink': 'color-mix(in srgb, var(--text-2) 85%, var(--text))',
        'danger-fg': 'var(--warn)',
        'danger-fg-subtle': 'var(--warn)',
        'danger-line': 'var(--warn)',
        'danger-focus': 'var(--warn)',
        'inverse': 'var(--text)',
        'inverse-ink': 'var(--bg)',
      },
      // The site's own two breakpoints, as min-widths. public/marketing.css
      // states them as `max-width: 560px` and `max-width: 900px`; Crosswind
      // generates NOTHING for a `max-[900px]:` variant or a bare
      // `[@media(max-width:900px)]:` — verified against the served sheet, no
      // rule and no media query — so a max-width rule has to be inverted to
      // mobile-first and the boundary moves by one pixel.
      screens: {
        'bp-sm': '561px',
        'bp-md': '901px',
      },
      fontFamily: {
        sans: ['Space Grotesk', 'ui-sans-serif', 'system-ui', 'sans-serif'],
        mono: ['JetBrains Mono', 'ui-monospace', 'SFMono-Regular', 'Menlo', 'monospace'],
      },
    },
  },
  /**
   * Repeated compositions, per ch.11.1. Each of these was a rule duplicated
   * byte-for-byte in five or more per-page <style> blocks; the shortcut is the
   * one definition those blocks collapse into.
   *
   * The markup does not change when a rule becomes a shortcut. Crosswind
   * expands a shortcut when the shortcut NAME appears in a class attribute
   * (dev-server/crosswind.js), so `class="field"` keeps working and only the
   * <style> block goes away. That is what makes this conversion low-risk.
   *
   * Underscores are the escape for spaces inside an arbitrary value, and
   * commas survive — `bg-[color-mix(in_srgb,var(--accent)_88%,#000)]` emits
   * `background-color: color-mix(in srgb,var(--accent) 88%,#000)`. Verified
   * against the served sheet, along with the hover/focus/active/disabled
   * variants used below.
   *
   * NOT AVAILABLE: `before:` and `after:`. Both are silently dropped — the
   * generator emits no rule at all, so a `before:h-px` reads as styling and
   * does nothing. `.divider`'s two pseudo-element rules became real <span>
   * elements in the markup instead. Check the sheet before assuming a variant
   * exists; the failure mode is silence, not an error.
   */
  shortcuts: {
    // link-underline, link-quiet, link-fade: see app/Support/interaction-css.ts.
    ...INTERACTION_SHORTCUTS,
    'wordmark': 'font-bold tracking-[-0.03em]',
    'auth-mark': 'flex items-center justify-center w-11 h-11 rounded-[12px] border border-[color-mix(in_srgb,var(--accent)_36%,transparent)] bg-[color-mix(in_srgb,var(--accent)_7%,transparent)] text-[var(--accent)] text-[24px] font-mono font-bold leading-none select-none',

    'field': 'bg-canvas border border-line rounded-[10px] text-ink '
      + 'focus:outline-none focus:border-accent '
      + 'focus:shadow-[0_0_0_3px_color-mix(in_srgb,var(--accent)_16%,transparent)]',

    /*
     * The union of the transition lists, not this app's first one.
     *
     * This entry animated transform and opacity only, so the accent fill it
     * sets on :hover SNAPPED. settings.stx's two solid buttons declared
     * `background 0.15s ease, opacity 0.15s ease` instead and eased it, which
     * is how the omission surfaced when they were folded in here. Each copy had
     * named the properties its own call site happened to animate; the union is
     * what all of them meant. bughq's btn-solid took the same union for the
     * same reason.
     */
    'btn-solid': 'btn-focus bg-accent !text-accent-ink !rounded-[10px] '
      + '![transition:transform_150ms_ease-in-out,opacity_150ms_ease-in-out,background-color_150ms_ease-in-out] '
      + 'hover:!bg-[color-mix(in_srgb,var(--accent)_88%,#000)] '
      + 'active:translate-y-px disabled:!opacity-60 disabled:!cursor-default',

    /*
     * ## settings.stx's button vocabulary
     *
     * Three paints and four sizes, which is what its 23 raw `<button>`
     * elements actually were. Measured class string by class string: 14
     * distinct strings collapsed to these, with no string left over and no
     * paint invented. The four controls that are NOT ordinary buttons -- the
     * theme toggle (`icon-btn`), the channel switch (`tgl`) and the two
     * segment buttons (`seg`) -- keep their own shortcuts and are untouched.
     *
     * Marked `!important` throughout, and this is the reason rather than a
     * habit. The next step puts `<Button variant="ghost">` behind these, and
     * the component's own `variantClasses.ghost` and `sizeClasses.md` are
     * single-class selectors exactly like a shortcut: specificity ties, and
     * crosswind sorts its output by category rather than by generation order,
     * so an unmarked override lands PARTIALLY. Half an override is worse than
     * none, because it reads as working. bughq marked its family for the same
     * reason and the comment there has the measurement.
     *
     * Marked across the whole family, including the `:hover` steps: a marked
     * base outranks its own unmarked hover.
     *
     * The weight lives with the size, not the paint, because the two sizes
     * that exist in both weights differ ONLY in weight: `btn-md` is the
     * modal's Cancel and `btn-cta` is every primary action, and both are
     * px-4 py-2.5 text-sm.
     */
    'btn-quiet': 'btn-focus btn-disabled bg-panel border border-line !text-muted '
      + '!rounded-[9px] ![transition:color_150ms_ease-in-out,border-color_150ms_ease-in-out] '
      + 'hover:!bg-panel hover:!text-ink '
      + 'hover:!border-[color-mix(in_srgb,var(--accent)_45%,var(--border))]',

    'btn-danger': 'btn-focus btn-disabled bg-panel border !border-[color-mix(in_srgb,var(--warn)_45%,var(--border))] '
      + '!text-warn !rounded-[9px] ![transition:color_150ms_ease-in-out,background-color_150ms_ease-in-out,border-color_150ms_ease-in-out] '
      + 'hover:!text-accent-ink hover:!bg-warn hover:!border-warn',

    // The copy button that sits over a code block. Its own entry rather than a
    // size of btn-quiet: it is positioned, uses the sans stack against the
    // mono block it overlays, and is the only control in the file at 11px.
    'btn-copy': 'btn-focus btn-disabled absolute right-2 top-2 bg-panel border border-line '
      + '!px-[9px] !py-[5px] !text-[11px] !font-medium font-sans !leading-none '
      + '!text-subtle cursor-pointer !rounded-[7px] '
      + '![transition:color_150ms_ease-in-out,border-color_150ms_ease-in-out,background-color_150ms_ease-in-out] '
      + 'hover:!bg-[color-mix(in_srgb,var(--text)_6%,var(--panel))] hover:!text-ink '
      + 'hover:!border-[color-mix(in_srgb,var(--accent)_45%,var(--border))]',

    /*
     * The app's own focus treatment, restored over <Button>'s.
     *
     * The component declares `focus:outline-none focus:ring-2 ...`, and a
     * utility is unlayered while this app's `button:focus-visible { outline:
     * 2px solid var(--accent) }` is a preflight in @layer tc-base -- so the
     * component's ring wins at any specificity and the app's outline simply
     * stops arriving. The two look nearly identical, but the component's fires
     * on `:focus` and the app's on `:focus-visible`, so adopting <Button>
     * would have put a ring on nine buttons after a MOUSE click while every
     * other control in the app rings only for the keyboard.
     *
     * `focus:!ring-0` cancels the component's ring and the `:focus-visible`
     * pair restores the preflight's rule at utility level, where it outranks
     * the component.
     *
     * This spelling -- a variant on an arbitrary property -- emitted NOTHING
     * until ts-css 0.3.16 (stacksjs/ts-css#36 for the generator, #37 for the
     * extractor). It is the first place in this app that needed it, and it was
     * measured through this app's own loader before being relied on.
     */
    'btn-focus': 'focus:!ring-0 '
      + 'focus-visible:![outline:2px_solid_var(--accent)] '
      + 'focus-visible:![outline-offset:2px]',

    /*
     * One disabled appearance for every button.
     *
     * <Button> brings `disabled:opacity-50 disabled:cursor-not-allowed`, and
     * btn-solid already declared 60% with a default cursor. Rather than let
     * three paints disagree, all of them take the 60% that btn-solid's call
     * sites have used all along.
     *
     * This is also a gain on the quiet and danger paints, which previously had
     * no disabled styling at all: `:disabled="rotating()"` dimmed nothing, so a
     * disabled Rotate button looked exactly like an enabled one.
     */
    'btn-disabled': 'disabled:!opacity-60 disabled:!cursor-default',

    'btn-xs': '!px-2.5 !py-1.5 !text-xs !font-medium',
    'btn-sm': '!px-3 !py-2 !text-sm !font-medium',
    'btn-md': '!px-4 !py-2.5 !text-sm !font-medium',
    'btn-cta': '!px-4 !py-2.5 !text-sm !font-semibold',

    // Shared Button owns semantics and reactive state. These explicit
    // overrides preserve the existing auth controls without depending on
    // utility order or copying the component into the app.
    'auth-submit': '!py-2.5 !shadow-none '
      + '![transition:transform_150ms_ease-in-out,opacity_150ms_ease-in-out] '
      + 'hover:!bg-[color-mix(in_srgb,var(--accent)_88%,#000)] '
      + 'active:translate-y-px disabled:!opacity-60 disabled:!cursor-default',

    'oauth-btn': 'bg-panel border border-line rounded-[10px] text-ink '
      + '[transition:border-color_150ms_ease-in-out,transform_150ms_ease-in-out] '
      + 'hover:border-[color-mix(in_srgb,var(--accent)_45%,var(--border))] '
      + 'active:translate-y-px',

    // Status notes. The literal hexes are deliberate: these are fixed
    // semantic colours that do not follow the accent, and #ef4444/#16a34a are
    // what the five blocks all carried.
    //
    // Named -box, and the filled button named -solid, because the bare names
    // are already taken and mean something DIFFERENT elsewhere in the app:
    // pricing.stx and account.stx use `.btn` as a neutral base that carries
    // only radius, transition and weight, with `.btn-primary` / `.btn-ghost`
    // supplying the fill, and pricing's `.err` sets a colour and no
    // background. A shortcut named `btn` therefore painted every ghost button
    // on those two pages accent-coloured — a shortcut is global the moment it
    // is defined, and it collides with any same-named rule still living in a
    // page <style> block. Unify the vocabulary when those blocks are
    // converted; until then, distinct names.
    'err-box': 'bg-[color-mix(in_srgb,#ef4444_12%,transparent)] text-[#ef4444]',
    'ok-box': 'bg-[color-mix(in_srgb,#22c55e_12%,transparent)] text-[#16a34a]',

    /*
     * The box those two sit in. Ten sites across six views spelled
     * `px-3 text-sm rounded-lg` out as three separate utilities, identically in
     * every one, beside whichever of the pair gave it a colour.
     *
     * Kept apart from err-box and ok-box rather than folded into them, so the
     * composite reads the same way in all three apps that have it: colour is
     * one class, geometry is another, and `class="mb-4 py-2 * err-box notice-box"` says which is which. It also means the confirmation and the
     * error share a box instead of each carrying their own copy of it.
     *
     * The vertical padding stays at the call site: errors sit at py-2 and
     * confirmations at py-3 here, in bughq and in analyticshq alike, so it is a
     * real axis rather than an oversight.
     */
    'notice-box': 'px-3 text-sm rounded-lg',

    // SiteFooter's repeated link and column heading. Four columns and ~28
    // links, so these earn a name rather than being repeated on each element.
    'footer-head': 'm-0 mb-[0.35rem] font-mono text-[0.7rem] font-semibold '
      + 'tracking-[0.12em] uppercase text-subtle',
    'footer-link': 'text-muted text-[0.9rem] leading-[1.4] '
      + '[transition:color_150ms_ease-in-out] hover:text-ink',

    // Shared app-surface vocabulary. `panel`, `icon-btn` and `wordmark-link`
    // were byte-identical in dashboard.stx and settings.stx; defining them
    // once is the whole point of ch.11.1. Checked that no OTHER remaining
    // <style> block defines these names differently before adding them —
    // the mistake 469068c had to undo.
    // NOT named `panel`: public/marketing.css already defines .panel with a
    // 14px radius and its own surface, and the Crosswind sheet is emitted
    // after it, so a `panel` shortcut silently reshaped every marketing panel
    // to 12px. Checking the remaining <style> blocks for a name is not
    // enough — the stylesheets in public/ own names too.
    'app-panel': 'bg-panel border border-line rounded-xl',
    'wordmark-link': 'text-inherit no-underline [transition:opacity_150ms_ease-in-out] hover:opacity-75',
    'icon-btn': 'inline-flex items-center justify-center h-[34px] w-[34px] border border-line '
      + 'rounded-[9px] text-muted bg-panel cursor-pointer '
      + '[transition:color_150ms_ease-in-out,border-color_150ms_ease-in-out] hover:text-ink '
      + 'hover:border-[color-mix(in_srgb,var(--accent)_45%,var(--border))]',

    'invite-hint': 'px-3 py-[9px] text-[13px] rounded-[9px] text-accent '
      + 'bg-[color-mix(in_srgb,var(--accent)_10%,transparent)] '
      + 'border border-[color-mix(in_srgb,var(--accent)_35%,var(--border))]',
  },
// Partial<CrosswindConfig> alone is not enough: it makes the top-level keys
// optional but `theme` still demands every field of Theme (colors, spacing,
// fontSize, screens, borderRadius, boxShadow), when the only path that survives
// the serve merge is `theme.extend`. Narrowing to Pick<Theme, 'extend'> keeps
// the excess-property check that makes this assertion worth having — a key that
// is not part of CrosswindConfig, like the `preflight` that used to sit here,
// now fails the build.
} satisfies Partial<Omit<CrosswindConfig, 'theme'>> & { theme?: Pick<Theme, 'extend'> }
