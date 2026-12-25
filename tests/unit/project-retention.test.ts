import type { SqlClient } from '@stacksjs/hq/meter'
import { Database } from 'bun:sqlite'
import { describe, expect, test } from 'bun:test'
import { partitionsToExport, TERMINAL_STATUSES } from '../../app/Archive/partitions'
import { FREE_RETENTION_DAYS } from '../../app/Billing/plans'
import {
  allowRetention,
  effectiveRetentionDays,
  MAX_RETENTION_DAYS,
  parseRetentionDays,
  projectsWithWindow,
  pruneProjectRetention,
  sqlArchiveLedger,
} from '../../app/Billing/project-retention'
import { sqlRetentionStore } from '../../app/Billing/retention'

const NOW = new Date('2026-03-31T09:00:00.000Z')

/**
 * A real SQLite database with the three tables the prune touches, so every
 * statement is executed rather than trusted. `$n` is how the app binds and
 * `?n` is how bun:sqlite spells the same thing.
 */
function world() {
  const db = new Database(':memory:')
  db.run('CREATE TABLE projects (id varchar(255) PRIMARY KEY, name varchar(255) NOT NULL, owner_id integer, retention_days integer)')
  db.run('CREATE TABLE log_entries (id varchar(255) PRIMARY KEY, project_id varchar(255) NOT NULL, message text, timestamp varchar(255), created_at timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP)')
  db.run('CREATE TABLE archive_partitions (id TEXT PRIMARY KEY, project_id TEXT NOT NULL, day TEXT NOT NULL, status TEXT NOT NULL, object_path TEXT, error TEXT, claim_token TEXT, updated_at TEXT)')
  const client: SqlClient = {
    unsafe: async (sql, params = []) => {
      const statement = db.query(sql.replace(/\$(\d+)/g, '?$1'))
      return /^\s*select/i.test(sql) ? statement.all(...params as any[]) : (statement.run(...params as any[]), [])
    },
  }
  const deleted: string[] = []
  const refuse = new Set<string>()
  const archive = sqlArchiveLedger(client, async (key) => {
    if (refuse.has(key))
      throw new Error('bucket unreachable')
    deleted.push(key)
  }, () => '2026-03-31 09:00:00')
  const store = { ...sqlRetentionStore(client), projectsWithWindow: () => projectsWithWindow(client) }
  return { db, client, store, archive, deleted, refuse }
}

let n = 0
function project(db: Database, id: string, retention: number | null, stored: string[], archivedDays: string[] = []): void {
  db.query('INSERT INTO projects (id, name, owner_id, retention_days) VALUES (?, ?, 1, ?)').run(id, id, retention)
  for (const at of stored)
    db.query('INSERT INTO log_entries (id, project_id, message, timestamp, created_at) VALUES (?, ?, ?, ?, ?)').run(`l${++n}`, id, 'line', at, at.replace('T', ' ').replace('Z', ''))
  for (const day of archivedDays)
    db.query('INSERT INTO archive_partitions (id, project_id, day, status, object_path) VALUES (?, ?, ?, \'deleted\', ?)').run(`p${++n}`, id, day, `logs/project_id=${id}/date=${day}/part-000.parquet`)
}

const hot = (db: Database, id: string): string[] =>
  (db.query('SELECT created_at FROM log_entries WHERE project_id = ? ORDER BY created_at').all(id) as { created_at: string }[]).map(r => r.created_at.slice(0, 10))

const ledger = (db: Database, id: string) =>
  db.query('SELECT day, status, object_path FROM archive_partitions WHERE project_id = ? ORDER BY day').all(id) as { day: string, status: string, object_path: string | null }[]

describe('the setting (#48)', () => {
  test('a whole number of days, or null for the plan default', () => {
    expect(parseRetentionDays(30)).toEqual({ ok: true, days: 30 })
    expect(parseRetentionDays('7')).toEqual({ ok: true, days: 7 })
    expect(parseRetentionDays(null)).toEqual({ ok: true, days: null })
    expect(parseRetentionDays('')).toEqual({ ok: true, days: null })
    for (const bad of [0, -1, 1.5, 'abc', MAX_RETENTION_DAYS + 1, Number.NaN])
      expect(parseRetentionDays(bad).ok).toBe(false)
  })

  test('can never extend a Free project past 30 days', () => {
    expect(allowRetention(false, FREE_RETENTION_DAYS)).toBeNull()
    expect(allowRetention(false, 7)).toBeNull()
    expect(allowRetention(false, FREE_RETENTION_DAYS + 1)).toContain('never more')
    expect(allowRetention(false, null)).toBeNull()
    // Even a stored value past the plan never widens what is in force.
    expect(effectiveRetentionDays(false, 365)).toBe(FREE_RETENTION_DAYS)
  })

  test('on Pro any window is shorter than keeping everything', () => {
    expect(allowRetention(true, MAX_RETENTION_DAYS)).toBeNull()
    expect(effectiveRetentionDays(true, 30)).toBe(30)
    expect(effectiveRetentionDays(true, null)).toBeNull()
    expect(effectiveRetentionDays(false, null)).toBe(FREE_RETENTION_DAYS)
    expect(effectiveRetentionDays(false, 7)).toBe(7)
  })
})

describe('the nightly prune (#48)', () => {
  test('a Pro project with retention_days = 30 keeps no line older than 30 days, hot or archived', async () => {
    const w = world()
    // 30 days before 2026-03-31: everything stored before 2026-03-01 is out.
    project(w.db, 'maps', 30, ['2025-12-01T10:00:00Z', '2026-02-28T23:59:59Z', '2026-03-01T00:00:00Z', '2026-03-30T12:00:00Z'], ['2026-01-15', '2026-02-28', '2026-03-01'])

    const summary = await pruneProjectRetention({ store: w.store, archive: w.archive, now: NOW })

    expect(hot(w.db, 'maps')).toEqual(['2026-03-01', '2026-03-30'])
    expect(w.deleted).toEqual([
      'logs/project_id=maps/date=2026-01-15/part-000.parquet',
      'logs/project_id=maps/date=2026-02-28/part-000.parquet',
    ])
    expect(ledger(w.db, 'maps')).toEqual([
      { day: '2026-01-15', status: 'expired', object_path: null },
      { day: '2026-02-28', status: 'expired', object_path: null },
      { day: '2026-03-01', status: 'deleted', object_path: 'logs/project_id=maps/date=2026-03-01/part-000.parquet' },
    ])
    expect(summary).toMatchObject({ rows: 2, archivedDays: 2, archiveFailures: 0, capped: false })
    expect(summary.projects).toEqual([{ projectId: 'maps', days: 30, cutoff: '2026-03-01', rows: 2, archivedDays: 2 }])
  })

  test('a project without a window is left to its plan', async () => {
    const w = world()
    project(w.db, 'forever', null, ['2025-01-01T00:00:00Z'], ['2025-01-01'])
    const summary = await pruneProjectRetention({ store: w.store, archive: w.archive, now: NOW })
    expect(hot(w.db, 'forever')).toEqual(['2025-01-01'])
    expect(w.deleted).toEqual([])
    expect(summary.projects).toEqual([])
  })

  test('each project is held to its own window', async () => {
    const w = world()
    project(w.db, 'week', 7, ['2026-03-20T00:00:00Z', '2026-03-25T00:00:00Z'])
    project(w.db, 'month', 30, ['2026-03-20T00:00:00Z', '2026-03-25T00:00:00Z'])
    await pruneProjectRetention({ store: w.store, archive: null, now: NOW })
    expect(hot(w.db, 'week')).toEqual(['2026-03-25'])
    expect(hot(w.db, 'month')).toEqual(['2026-03-20', '2026-03-25'])
  })

  test('an archived day the bucket refuses keeps its ledger row and is retried next run', async () => {
    const w = world()
    project(w.db, 'maps', 30, [], ['2026-01-15'])
    w.refuse.add('logs/project_id=maps/date=2026-01-15/part-000.parquet')
    const first = await pruneProjectRetention({ store: w.store, archive: w.archive, now: NOW })
    expect(first.archiveFailures).toBe(1)
    expect(ledger(w.db, 'maps')[0]).toMatchObject({ status: 'deleted' })

    w.refuse.clear()
    const second = await pruneProjectRetention({ store: w.store, archive: w.archive, now: NOW })
    expect(second.archivedDays).toBe(1)
    expect(ledger(w.db, 'maps')[0]).toMatchObject({ status: 'expired', object_path: null })
    // An expired day is not visited again.
    const third = await pruneProjectRetention({ store: w.store, archive: w.archive, now: NOW })
    expect(third.archivedDays).toBe(0)
  })

  test('the exporter never claims an expired day again', () => {
    expect(TERMINAL_STATUSES.has('expired')).toBe(true)
    expect(partitionsToExport([{ project_id: 'maps', day: '2026-01-15', n: 3 }], [{ project_id: 'maps', day: '2026-01-15', status: 'expired' }])).toEqual([])
  })

  test('the row cap stops a run and says so', async () => {
    const w = world()
    project(w.db, 'big', 1, Array.from({ length: 5 }, (_, i) => `2026-01-0${i + 1}T00:00:00Z`))
    const summary = await pruneProjectRetention({ store: w.store, archive: null, now: NOW, batchSize: 2, maxRows: 3 })
    expect(summary).toMatchObject({ rows: 3, capped: true })
    expect(hot(w.db, 'big')).toHaveLength(2)
  })
})
