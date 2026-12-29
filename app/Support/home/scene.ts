/**
 * Everything the homepage shows, as data, so resources/views/index.stx stays
 * markup and the tests can check the story without rendering it.
 *
 * Every claim here is one the product makes good on. The filters are the real
 * read filters (docs/reference/read.md), the ingest call is the real
 * `POST /logs` (docs/send/http.md), alerts fire once per fingerprint per day
 * (app/Errors/log-alerts.ts) and the Free window is FREE_RETENTION_DAYS
 * (app/Billing/plans.ts). Change the product and this file together.
 */
import { FREE_LOG_LINES_PER_MONTH, FREE_RETENTION_DAYS, formatAllowance } from '../../Billing/plans'
import { highlightCli, highlightJson, highlightQuery, highlightTs } from './highlight'

export type Level = 'debug' | 'info' | 'warning' | 'error'

/** The widest line each hero pane can hold without clipping at 1440px or 390px. */
export const LEFT_PANE_CHARS = 44
export const RIGHT_PANE_CHARS = 28

/** One step on the shared hero timeline, in milliseconds from first paint. */
interface Cue { delayMs: number }

export interface ServerLine extends Cue {
  kind: 'cmd' | 'out' | 'code' | 'json' | 'ok'
  text: string
}

export interface TailLine extends Cue {
  level: Level
  message: string
  ms: number
}

export interface FilterLine extends Cue {
  kind: 'query' | 'result' | 'alert' | 'retain'
  text: string
}

const LEVEL_LABEL: Record<Level, string> = { debug: 'DEBUG', info: 'INFO', warning: 'WARN', error: 'ERROR' }

/*
 * The hero story, one timeline across all three panes. The app logs on the
 * left, each line lands in the tail about 400ms later, then the filter, the
 * alert and the retention check close it out. The phone mirrors the tail and
 * the alert on the same cues.
 */
export const serverPane: ServerLine[] = [
  { delayMs: 0, kind: 'cmd', text: 'bun run server.ts' },
  { delayMs: 420, kind: 'out', text: 'loghq transport ready, channel api' },
  { delayMs: 700, kind: 'code', text: `log.info('checkout started', { id: 4211 })` },
  { delayMs: 980, kind: 'json', text: '{"level":"info","context":{"ms":38}}' },
  { delayMs: 1250, kind: 'code', text: `log.warn('stripe retry', { attempt: 2 })` },
  { delayMs: 1530, kind: 'json', text: '{"level":"warning","context":{"ms":412}}' },
  { delayMs: 1800, kind: 'code', text: `log.error('gateway timeout', { ms: 812 })` },
  { delayMs: 2080, kind: 'json', text: '{"level":"error","context":{"ms":812}}' },
  { delayMs: 2380, kind: 'ok', text: 'flushed 3 entries to loghq.org' },
]

export const tailPane: TailLine[] = [
  { delayMs: 1100, level: 'info', message: 'checkout started', ms: 38 },
  { delayMs: 1650, level: 'warning', message: 'stripe retry', ms: 412 },
  { delayMs: 2200, level: 'error', message: 'gateway timeout', ms: 812 },
]

export const filterPane: FilterLine[] = [
  { delayMs: 2500, kind: 'query', text: 'level:error channel:api' },
  { delayMs: 2850, kind: 'result', text: '1 of 3 lines match' },
  { delayMs: 3150, kind: 'alert', text: 'Alert sent to Slack #ops' },
  { delayMs: 3450, kind: 'retain', text: `Retention ${FREE_RETENTION_DAYS} days verified` },
]

export const phoneFilter = { delayMs: 2500, query: 'level:error', result: '1 match' }
export const phoneAlert = { delayMs: 3150, title: 'gateway timeout', detail: 'api, production, 812ms' }
export const phoneRetention = { delayMs: 3450, text: `Kept ${FREE_RETENTION_DAYS} days, then pruned` }

/** `--delay` as a class, in 100ms steps, so no line needs an inline style. */
export function delayClass(ms: number): string {
  return `dl-${Math.round(Math.max(0, ms) / 100)}`
}

/** `--chars` as a class: the step count the typing animation uses. */
export function charsClass(text: string): string {
  return `ch-${Math.min(Math.max(text.length, 1), LEFT_PANE_CHARS)}`
}

/** The longest delay on the timeline, in 100ms steps. config/css.ts emits a class for each step up to here. */
export const MAX_DELAY_STEP = 40

export function heroServerRows(): { kind: ServerLine['kind'], html: string, cls: string }[] {
  return serverPane.map((line) => {
    const html = line.kind === 'cmd'
      ? highlightCli(line.text)
      : line.kind === 'code'
        ? highlightTs(line.text)
        : line.kind === 'json'
          ? highlightJson(line.text)
          : line.text.replace(/&/g, '&amp;').replace(/</g, '&lt;')
    const typed = line.kind === 'cmd' || line.kind === 'code'
    return {
      kind: line.kind,
      html,
      cls: `${delayClass(line.delayMs)}${typed ? ` ${charsClass(line.text)}` : ''}`,
    }
  })
}

export function heroTailRows(): { level: Level, label: string, message: string, ms: string, slow: boolean, cls: string }[] {
  return tailPane.map(line => ({
    level: line.level,
    label: LEVEL_LABEL[line.level],
    message: line.message,
    ms: `${line.ms}ms`,
    slow: line.ms >= 400,
    cls: delayClass(line.delayMs),
  }))
}

export function heroFilterRows(): { kind: FilterLine['kind'], html: string, cls: string }[] {
  return filterPane.map(line => ({
    kind: line.kind,
    html: line.kind === 'query' ? highlightQuery(line.text) : line.text,
    cls: `${delayClass(line.delayMs)}${line.kind === 'query' ? ` ${charsClass(line.text)}` : ''}`,
  }))
}

/** The one command a visitor can copy from the hero. */
export const installCommand = 'bun add @loghq/stacks'

export const heroPlatforms = [
  { icon: 'i-hugeicons-source-code-square', label: 'Stacks and TypeScript' },
  { icon: 'i-hugeicons-php', label: 'PHP and Laravel' },
  { icon: 'i-hugeicons-api', label: 'Any HTTP client' },
  { icon: 'i-hugeicons-command-line', label: 'Command line tail' },
  { icon: 'i-hugeicons-server-stack-01', label: 'Self-hosted' },
]

/*
 * Ingest tabs. Real code for each path in, highlighted on the server by
 * app/Support/highlight.ts, so the page ships no highlighter.
 */
export interface IngestTab {
  id: string
  label: string
  icon: string
  file: string
  language: 'bash' | 'php' | 'typescript'
  code: string
  note: string
}

export const ingestTabs: IngestTab[] = [
  {
    id: 'stacks',
    label: 'Stacks',
    icon: 'i-hugeicons-layers-01',
    file: 'config/logging.ts',
    language: 'typescript',
    code: `import { loghqTransport } from '@loghq/stacks'

export default {
  transports: [
    loghqTransport({
      key: process.env.LOGHQ_KEY,
      environment: process.env.APP_ENV,
    }),
  ],
}

// every log.info() you already write now streams
await log.info('checkout started', { orderId: 42 })`,
    note: 'One transport in config. Scheduler and queue workers ship their logs too, because every process that boots the framework reads it.',
  },
  {
    id: 'bun',
    label: 'Bun / TS',
    icon: 'i-hugeicons-source-code-square',
    file: 'worker.ts',
    language: 'typescript',
    code: `import { capture, captureException, flush, init } from '@loghq/stacks'

init({ key: process.env.LOGHQ_KEY, channel: 'worker' })

capture('info', 'job started', { job: 'nightly-sync' })

try { await sync() }
catch (err) { captureException(err, { job: 'nightly-sync' }) }

await flush()`,
    note: 'No dependencies, and the framework is optional. Runs on Bun and Node 18 or newer, batches 50 entries or every two seconds.',
  },
  {
    id: 'laravel',
    label: 'Laravel / PHP',
    icon: 'i-hugeicons-php',
    file: 'config/logging.php',
    language: 'php',
    code: `// composer require loghq/laravel-loghq
'channels' => [
  'loghq' => ['driver' => 'loghq'],
  'stack' => ['channels' => ['single', 'loghq']],
],

// then log as you already do
Log::info('order placed', ['order_id' => 42]);
Log::warning('inventory low', ['sku' => 'ABC-1']);`,
    note: 'Add the channel to your stack and every existing Log call streams. Plain PHP 8.4 apps use loghq/loghq directly.',
  },
  {
    id: 'http',
    label: 'HTTP',
    icon: 'i-hugeicons-api',
    file: 'any language',
    language: 'bash',
    code: `curl -X POST https://loghq.org/logs \\
  -H 'Content-Type: application/json' \\
  -H 'X-LogHQ-Key: loghq_your_project_key' \\
  -d '{
    "logs": [{
      "message": "payment gateway timeout",
      "level": "error",
      "channel": "billing",
      "context": { "provider": "stripe", "ms": 812 }
    }]
  }'`,
    note: 'Plain JSON over HTTP. If it can make a request, it can ship logs: up to 500 entries per call, no SDK required.',
  },
  {
    id: 'tail',
    label: 'CLI tail',
    icon: 'i-hugeicons-command-line',
    file: 'terminal',
    language: 'bash',
    code: `# follow a project live, errors and worse only
curl -N 'https://loghq.org/api/projects/shop/logs/tail?level=error,critical' \\
  -H 'Authorization: Bearer lhq_read_your_read_key'

# event: log
# data: {"level":"error","message":"gateway timeout","channel":"api"}`,
    note: 'The live tail is a server-sent event stream. Hold it open from a terminal, a script or the desktop app with a read key.',
  },
]

/*
 * The six-step accordion: from first line to a retention window you can trust.
 */
export interface FlowStep {
  id: string
  title: string
  body: string
  command: string
  pane: string
  output: string[]
}

export const flowSteps: FlowStep[] = [
  {
    id: 'ship',
    title: 'Ship every line',
    body: 'Install the transport or post JSON. The SDKs batch, cap their queues and honour Retry-After.',
    command: 'bun add @loghq/stacks',
    pane: 'install',
    output: ['+ @loghq/stacks', 'transport: batch 50, flush 2s', 'retries honour Retry-After'],
  },
  {
    id: 'tail',
    title: 'Tail it live',
    body: 'Lines land in the stream as they arrive. Hold the tail open in the browser, the desktop app or a terminal.',
    command: 'curl -N loghq.org/api/projects/shop/logs/tail',
    pane: 'live tail',
    output: ['event: log', 'data: {"level":"info","message":"checkout started"}', 'data: {"level":"error","message":"gateway timeout"}'],
  },
  {
    id: 'filter',
    title: 'Filter to what matters',
    body: 'Narrow by level, channel and environment, then search the message. The same filters work on history and on the tail.',
    command: 'curl loghq.org/api/projects/shop/logs?level=error&channel=api',
    pane: 'filtered',
    output: ['ERROR  api  gateway timeout', 'ERROR  api  card declined', '2 lines, newest first'],
  },
  {
    id: 'correlate',
    title: 'Follow one request',
    body: 'Every line carries a trace and request id, so one failing checkout reads as one story across services.',
    command: 'curl loghq.org/api/projects/shop/logs?request=req_8f2a',
    pane: 'request req_8f2a',
    output: ['INFO   api      checkout started', 'WARN   billing  stripe retry', 'ERROR  billing  gateway timeout'],
  },
  {
    id: 'alert',
    title: 'Get told once',
    body: 'The first error with a new fingerprint pings Slack, Discord or email, then stays quiet about it for a day.',
    command: 'curl -X POST loghq.org/api/projects/shop/channels/ops/test',
    pane: 'alert channel',
    output: ['slack #ops connected', 'test alert delivered', 'repeats muted for 24h'],
  },
  {
    id: 'retain',
    title: 'Keep what you need',
    body: `Free keeps ${FREE_RETENTION_DAYS} days and Pro keeps everything. Self-hosted, aged partitions move to Parquet and stay searchable.`,
    command: './buddy archive:run',
    pane: 'archive',
    output: ['partition 2026-11 exported to parquet', 'row counts match, hot table trimmed', 'archive searchable through duckdb'],
  },
]

export function flowStepRows(): (FlowStep & { commandHtml: string, outputHtml: string[] })[] {
  return flowSteps.map(step => ({
    ...step,
    commandHtml: highlightCli(step.command),
    outputHtml: step.output.map(line => line.startsWith('data: ') ? `<span class="lt-punc">data: </span>${highlightJson(line.slice(6))}` : line.replace(/&/g, '&amp;').replace(/</g, '&lt;')),
  }))
}

/* Core pillars: the 4x2 grid. Each links to the page that backs it up. */
export const corePillars = [
  { icon: 'i-hugeicons-activity-01', title: 'Live tail', body: 'Lines appear the moment they are stored.', href: '/features/capture' },
  { icon: 'i-hugeicons-filter', title: 'Eight severities', body: 'Debug through emergency, filtered by minimum level.', href: '/features/grouping' },
  { icon: 'i-hugeicons-source-code', title: 'Structured context', body: 'IDs, timings and payloads as formatted JSON.', href: '/features/stack-traces' },
  { icon: 'i-hugeicons-search-01', title: 'Message search', body: 'Find a phrase across a time range in one query.', href: '/features/alerts' },
  { icon: 'i-hugeicons-link-square-02', title: 'Correlation', body: 'Trace and request ids tie the lines together.', href: '/docs' },
  { icon: 'i-hugeicons-notification-03', title: 'Quiet alerts', body: 'One ping per new failure, then a day of silence.', href: '/use-cases/on-call' },
  { icon: 'i-hugeicons-layers-01', title: 'Releases', body: 'Tag each line with its build and environment.', href: '/features/releases' },
  { icon: 'i-hugeicons-server-stack-01', title: 'Self-host', body: 'Your infrastructure, your Postgres, your data.', href: '/features/self-host' },
]

export const faqs = [
  {
    question: 'How do I send logs to LogHQ?',
    answer: 'Add the @loghq/stacks transport to a Stacks app, the loghq channel to a Laravel app, or post JSON to /logs from anything that can make an HTTP request. Each project gets its own ingest key.',
  },
  {
    question: 'Do I have to change my existing log calls?',
    answer: 'No. The Stacks transport and the Laravel channel sit behind the logger you already use, so every existing log.info() or Log::info() call streams to LogHQ without being touched.',
  },
  {
    question: 'How long are logs kept?',
    answer: `The Free plan keeps ${FREE_RETENTION_DAYS} days and ${formatAllowance(FREE_LOG_LINES_PER_MONTH)} lines a month. Pro keeps everything with no monthly cap. Self-hosted installs can move aged partitions to Parquet on object storage and still search them.`,
  },
  {
    question: 'Will alerts flood my channel?',
    answer: 'No. An alert fires the first time a failure at error level or above is stored, then not again for that same failure for a day. Delivery is capped per project per hour on top of that.',
  },
  {
    question: 'Can I run LogHQ myself?',
    answer: 'Yes. LogHQ is open source. Run it on your own infrastructure with a database you manage, so sensitive log data never leaves it.',
  },
]

/** The closing band's one line, from the plan numbers so it cannot drift from pricing. */
export const ctaNote = `${formatAllowance(FREE_LOG_LINES_PER_MONTH)} lines a month and ${FREE_RETENTION_DAYS} days of history on the Free plan. No card to start.`

/** A filter as the phone shows it, coloured like the desktop pane's. */
export function heroFilterQueryHtml(query: string): string {
  return highlightQuery(query)
}
