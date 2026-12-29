/**
 * Server-side tokenizers for the homepage hero: one structured JSON log line,
 * one shell command, one stream filter. Each returns markup that is safe to
 * print raw, because every piece of source text is escaped before it is
 * wrapped.
 *
 * Why not app/Support/highlight.ts: that one is async, loads a full grammar
 * and returns the inside of a code block. The hero animates short single
 * lines with a CSS clip-path, so it wants a tiny synchronous tokenizer whose
 * spans never split a word, and colours (`.lt-*`) pinned for the dark
 * terminal panes in both themes. The ingest tabs below the hero still use the
 * real highlighter.
 */

export function escapeHtml(text: string): string {
  return text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
}

function span(kind: string, text: string): string {
  return `<span class="lt-${kind}">${escapeHtml(text)}</span>`
}

/**
 * A JSON log line: keys, strings, numbers, booleans and punctuation.
 * Not a parser. It tokenizes what it is given and never throws, so a line
 * that is not valid JSON still renders, just with less colour.
 */
export function highlightJson(line: string): string {
  const pattern = /("(?:[^"\\]|\\.)*")(\s*:)?|(-?\d+(?:\.\d+)?)|\b(true|false|null)\b|([{}[\],:])/g
  let out = ''
  let last = 0
  for (const match of line.matchAll(pattern)) {
    const index = match.index ?? 0
    out += escapeHtml(line.slice(last, index))
    const [, str, colon, num, literal, punc] = match
    if (str !== undefined && colon !== undefined)
      out += span('key', str) + span('punc', colon)
    else if (str !== undefined)
      out += span('str', str)
    else if (num !== undefined)
      out += span('num', num)
    else if (literal !== undefined)
      out += span('bool', literal)
    else if (punc !== undefined)
      out += span('punc', punc)
    last = index + match[0].length
  }
  return out + escapeHtml(line.slice(last))
}

/**
 * A shell command: the binary, `namespace:command` subcommands, flags,
 * quoted strings and URLs, and the operators between them.
 */
export function highlightCli(command: string): string {
  const pieces = command.match(/'[^']*'|"[^"]*"|\s+|[^\s'"]+/g) ?? []
  let first = true
  return pieces.map((piece) => {
    if (/^\s+$/.test(piece))
      return piece
    if (/^['"]/.test(piece) || /^https?:\/\//.test(piece))
      return span('str', piece)
    if (/^(?:&&|\|\||\||>|\\)$/.test(piece)) {
      first = true
      return span('op', piece)
    }
    if (piece === '$')
      return span('punc', piece)
    if (first) {
      first = false
      return span('cmd', piece)
    }
    if (/^--?[\w-]+/.test(piece))
      return span('flag', piece)
    if (/^[a-z]+:[a-z][\w:-]*$/i.test(piece))
      return span('fn', piece)
    return escapeHtml(piece)
  }).join('')
}

/**
 * One line of TypeScript as the hero shows it: a `log.*` call. Callee names,
 * quoted strings, numbers, object keys and punctuation.
 */
export function highlightTs(line: string): string {
  const pattern = /('(?:[^'\\]|\\.)*'|"(?:[^"\\]|\\.)*")|([A-Za-z_$][\w$.]*)(?=\()|([A-Za-z_$][\w$]*)(?=\s*:)|(-?\d+(?:\.\d+)?)|([{}()[\],:])/g
  let out = ''
  let last = 0
  for (const match of line.matchAll(pattern)) {
    const index = match.index ?? 0
    out += escapeHtml(line.slice(last, index))
    const [, str, fn, key, num, punc] = match
    if (str !== undefined)
      out += span('str', str)
    else if (fn !== undefined)
      out += span('fn', fn)
    else if (key !== undefined)
      out += span('key', key)
    else if (num !== undefined)
      out += span('num', num)
    else if (punc !== undefined)
      out += span('punc', punc)
    last = index + match[0].length
  }
  return out + escapeHtml(line.slice(last))
}

/**
 * A stream filter in the dashboard's `field:value` shape. The fields are the
 * real read filters (docs/reference/read.md): level, channel, environment,
 * q, trace and request. An unknown field renders as plain text rather than
 * being coloured as if it were supported.
 */
export const FILTER_FIELDS: ReadonlySet<string> = new Set(['level', 'channel', 'environment', 'q', 'trace', 'request'])

export function highlightQuery(query: string): string {
  return (query.match(/\s+|[^\s]+/g) ?? []).map((piece) => {
    if (/^\s+$/.test(piece))
      return piece
    const colon = piece.indexOf(':')
    const field = colon > 0 ? piece.slice(0, colon) : ''
    if (!FILTER_FIELDS.has(field))
      return escapeHtml(piece)
    const value = piece.slice(colon + 1)
    return span('field', field) + span('punc', ':') + span(value.startsWith('"') ? 'str' : 'val', value)
  }).join('')
}
