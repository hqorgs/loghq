import type { SqlClient } from '@stacksjs/hq/meter'
import type { RetentionStore } from './retention'
import { cutoffDay } from '../Archive/partitions'
import { FREE_RETENTION_DAYS, retentionDays } from './plans'
import { PRUNE_BATCH, PRUNE_MAX_ROWS } from './retention'

/**
 * A retention window a project sets for itself (hqorgs/loghq#48).
 *
 * A customer whose own privacy policy promises "request logs are deleted after
 * 30 days" needs LogHQ to hold that promise, including on Pro, where the plan
 * keeps everything. So a project may set `retention_days`: shorter than its
 * plan's window, never longer. Unset means the plan's default.
 *
 * The window is enforced every night on both places a line can live:
 *
 * - **hot storage**, by the server's `created_at`, exactly like the Free prune
 *   (app/Billing/retention.ts explains why never the client's `timestamp`);
 * - **the archive**, by deleting each archived day that has fallen out of the
 *   window and marking its ledger row `expired`, so the exporter never claims
 *   that day again.
 *
 * Unlike the Free prune this runs without `RETENTION_PRUNE_ENABLED`: the
 * deletion is what the project's owner asked for, in a setting they chose.
 */

/** The longest window a project may ask for, about ten years. */
export const MAX_RETENTION_DAYS = 3650

export type RetentionInput
  = | { ok: true, days: number | null }
    | { ok: false, error: string }

/**
 * Read a requested `retention_days`: a whole number of days, or `null` (or an
 * empty string) to go back to the plan's default.
 */
export function parseRetentionDays(value: unknown): RetentionInput {
  if (value === null || value === undefined || value === '')
    return { ok: true, days: null }
  const days = typeof value === 'number' ? value : Number(String(value).trim())
  if (!Number.isInteger(days) || days < 1 || days > MAX_RETENTION_DAYS)
    return { ok: false, error: `retention_days must be a whole number of days from 1 to ${MAX_RETENTION_DAYS}, or null for the plan default` }
  return { ok: true, days }
}

/**
 * Check a parsed window against the plan: it may be shorter, never longer.
 * Pro keeps everything, so any window up to the maximum is shorter than Pro's.
 */
export function allowRetention(pro: boolean, days: number | null): string | null {
  const plan = retentionDays(pro)
  if (days != null && plan != null && days > plan)
    return `The Free plan keeps logs for ${FREE_RETENTION_DAYS} days. A project can keep them for less, never more.`
  return null
}

/** The window in force: the shorter of the plan's and the project's. `null` keeps everything. */
export function effectiveRetentionDays(pro: boolean, projectDays: number | null | undefined): number | null {
  const plan = retentionDays(pro)
  const own = projectDays == null ? null : Number(projectDays)
  if (own == null || !Number.isFinite(own))
    return plan
  return plan == null ? own : Math.min(plan, own)
}

export interface ProjectWindow {
  projectId: string
  days: number
  /** The owner whose plan caps the window. Null for a project nobody owns. */
  ownerId?: number | null
}

export interface ArchivedDay {
  day: string
  objectPath: string | null
}

export interface ProjectRetentionStore extends RetentionStore {
  /** Every project that has set its own window. */
  projectsWithWindow: () => Promise<ProjectWindow[]>
}

export interface ArchiveExpiry {
  /** Archived days of a project from before `cutoff`, not yet expired. */
  daysBefore: (projectId: string, cutoff: string) => Promise<ArchivedDay[]>
  /** Remove one archived object. Throws when the object store refuses. */
  deleteObject: (key: string) => Promise<void>
  /** Record that a day is gone, so the exporter leaves it alone from now on. */
  markExpired: (projectId: string, day: string) => Promise<void>
}

export interface ProjectPruneOptions {
  store: ProjectRetentionStore
  /** Absent when the archive is off: there is nothing archived to expire. */
  archive?: ArchiveExpiry | null
  /**
   * The owner's plan: true for Pro, false for Free, null when it cannot be
   * read. With it, a stored window wider than the plan (a Pro project set to a
   * year, then downgraded) is cut to the plan's here, whether or not the Free
   * prune is switched on. Without it, or when the plan is unknown, the stored
   * window is used, which can only be narrower than what the plan allows.
   */
  planOf?: (ownerId: number) => Promise<boolean | null>
  now?: Date
  batchSize?: number
  maxRows?: number
}

export interface ProjectPruneSummary {
  /** Projects that had something removed. */
  projects: Array<{ projectId: string, days: number, cutoff: string, rows: number, archivedDays: number }>
  rows: number
  archivedDays: number
  /** Archived days whose object could not be deleted; the next run retries them. */
  archiveFailures: number
  /** True when the row cap stopped the run with work left. */
  capped: boolean
}

export async function pruneProjectRetention(options: ProjectPruneOptions): Promise<ProjectPruneSummary> {
  const { store } = options
  const archive = options.archive ?? null
  const now = options.now ?? new Date()
  const batchSize = Math.max(1, options.batchSize ?? PRUNE_BATCH)
  const maxRows = Math.max(1, options.maxRows ?? PRUNE_MAX_ROWS)
  const summary: ProjectPruneSummary = { projects: [], rows: 0, archivedDays: 0, archiveFailures: 0, capped: false }

  const plans = new Map<number, boolean | null>()
  for (const project of await store.projectsWithWindow()) {
    const { projectId } = project
    if (!Number.isInteger(project.days) || project.days < 1)
      continue
    let days = project.days
    if (options.planOf && project.ownerId != null) {
      if (!plans.has(project.ownerId))
        plans.set(project.ownerId, await options.planOf(project.ownerId).catch(() => null))
      const pro = plans.get(project.ownerId)
      if (pro != null)
        days = effectiveRetentionDays(pro, days) ?? days
    }
    // The first UTC day kept. A line stored before it is out of the window.
    const cutoff = cutoffDay(now, days)

    let rows = 0
    while (summary.rows < maxRows) {
      const went = await store.deleteBefore(projectId, cutoff, Math.min(batchSize, maxRows - summary.rows))
      rows += went
      summary.rows += went
      if (went < batchSize)
        break
    }

    let archivedDays = 0
    if (archive) {
      for (const { day, objectPath } of await archive.daysBefore(projectId, cutoff)) {
        try {
          if (objectPath)
            await archive.deleteObject(objectPath)
          await archive.markExpired(projectId, day)
          archivedDays++
        }
        catch {
          // Left as it was, ledger row and all, so the next run tries again.
          summary.archiveFailures++
        }
      }
      summary.archivedDays += archivedDays
    }

    if (rows > 0 || archivedDays > 0)
      summary.projects.push({ projectId, days, cutoff, rows, archivedDays })
    if (summary.rows >= maxRows) {
      summary.capped = true
      break
    }
  }
  return summary
}

async function rows(client: SqlClient, sql: string, params: unknown[]): Promise<Record<string, unknown>[]> {
  const result = await (client.unsafe(sql, params) as PromiseLike<unknown>)
  return Array.isArray(result) ? result as Record<string, unknown>[] : []
}

/** The projects that set a window, over `projects.retention_days`. */
export async function projectsWithWindow(client: SqlClient): Promise<ProjectWindow[]> {
  const found = await rows(client, 'SELECT id, retention_days, owner_id FROM projects WHERE retention_days IS NOT NULL ORDER BY id', [])
  return found.map(row => ({
    projectId: String(row.id),
    days: Number(row.retention_days),
    ownerId: row.owner_id == null ? null : Number(row.owner_id),
  }))
}

/**
 * The archive ledger's side of expiry. Every archived day has a row in
 * `archive_partitions`, and `object_path` names its Parquet file while one
 * exists. Days are `YYYY-MM-DD`, so the bare cutoff day compares as a string.
 */
export function sqlArchiveLedger(client: SqlClient, deleteObject: (key: string) => Promise<void>, now: () => string): ArchiveExpiry {
  return {
    async daysBefore(projectId, cutoff) {
      const found = await rows(
        client,
        `SELECT day, object_path FROM archive_partitions WHERE project_id = $1 AND day < $2 AND status <> 'expired' ORDER BY day`,
        [projectId, cutoff],
      )
      return found.map(row => ({ day: String(row.day), objectPath: row.object_path == null ? null : String(row.object_path) }))
    },
    deleteObject,
    async markExpired(projectId, day) {
      await client.unsafe(
        `UPDATE archive_partitions SET status = 'expired', object_path = NULL, claim_token = NULL, error = NULL, updated_at = $3 WHERE project_id = $1 AND day = $2`,
        [projectId, day, now()],
      )
    },
  }
}
