/**
 * The homepage's one piece of JavaScript: slide the frosted nav in once the
 * hero has scrolled away.
 *
 * The hero owns the whole first viewport, so the nav waits above it. The view
 * prints this as text (`{!! homeNavScript !!}`) rather than declaring a script
 * block, because a script block in an stx view is compiled as a client script
 * and pulls the signals runtime in behind it. The template has none, and this
 * file is plain TypeScript the checker and the linter read.
 *
 * Every assumption is guarded. With no IntersectionObserver, with scripting
 * off, or on any page without the hero, nothing is set, and the CSS keys the
 * hidden state on `data-home-nav="ready"`, so the nav simply stays visible.
 * Keyboard users always see it: `.nav:focus-within` reveals it in CSS.
 */
function bootHomeNav(): void {
  if (typeof IntersectionObserver === 'undefined' || typeof document === 'undefined' || typeof document.querySelector !== 'function')
    return

  const start = (): void => {
    const hero = document.querySelector('.home-hero')
    if (!hero)
      return
    const root = document.documentElement
    root.setAttribute('data-home-nav', 'ready')
    root.setAttribute('data-home-nav-visible', 'false')
    new IntersectionObserver((entries) => {
      const entry = entries[entries.length - 1]
      if (entry)
        root.setAttribute('data-home-nav-visible', entry.isIntersecting ? 'false' : 'true')
    }, { threshold: 0.08 }).observe(hero)
  }

  if (document.readyState === 'loading')
    document.addEventListener('DOMContentLoaded', start, { once: true })
  else
    start()
}

/**
 * stx validates every inline script it renders, this one included, and in a
 * developer's environment a prohibited DOM call is a 500 (config/ui.ts
 * `strict.failOnViolation`). This script is the deliberate exception: it runs
 * outside the signals runtime, which is the whole point, so no composable can
 * stand in. Each line that touches `document` gets stx's own line-scoped
 * marker naming exactly the calls on it, rather than a rule-global
 * allowPattern that would switch the guard off for every other file.
 */
export function withStrictIgnores(source: string): string {
  return source.split('\n').map((line) => {
    const calls = [...new Set(line.match(/\bdocument\.\w+/g) ?? [])]
    return calls.length ? `// stx-strict-ignore-next-line ${calls.join(' ')}\n${line}` : line
  }).join('\n')
}

/** The source the view prints. Exported apart from the tag so a test can run it. */
export const homeNavSource = withStrictIgnores(`(${bootHomeNav.toString()})()`)

/** The whole element, ready for `{!! homeNavScript !!}` at the end of the view. */
export const homeNavScript = `<script data-home-nav-script>${homeNavSource}</script>`
