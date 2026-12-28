import { db } from '@stacksjs/database'
import { log } from '@stacksjs/logging'
import { Job } from '@stacksjs/queue'
import { archiveConfig, archiveReady } from '../Archive/config'
import { archiveClient } from '../Archive/storage'
import { projectsWithWindow, pruneProjectRetention, sqlArchiveLedger } from '../Billing/project-retention'
import { planForPrune } from '../Billing/pro'
import { sqlRetentionStore } from '../Billing/retention'
import { utcNow } from '../Support/time'

/**
 * Nightly: hold every project to the retention window it set for itself
 * (hqorgs/loghq#48). The rules are in app/Billing/project-retention.ts; this is
 * the scheduled shell around them.
 *
 * Runs whether or not `RETENTION_PRUNE_ENABLED` is set. That switch guards the
 * first Free prune on an existing install, which nobody asked for; this
 * deletion is the one a project's owner asked for when they set the window.
 *
 * Archived days are expired only when the archive is enabled AND configured.
 * With it off there is nothing archived; with it misconfigured the ledger rows
 * stay, so the run after the fix still finds them.
 */
export default new Job({
  name: 'PruneProjectRetention',
  description: 'Delete log lines older than the retention window a project set',
  queue: 'maintenance',
  tries: 1,
  backoff: 0,
  timeout: 1800,

  async handle() {
    const cfg = archiveConfig()
    const notReady = cfg.enabled ? archiveReady(cfg) : 'archive is off'
    if (cfg.enabled && notReady)
      log.warn(`[retention] ${notReady}, so archived days past a project's window are left for the next run`)

    const archive = notReady == null
      ? sqlArchiveLedger(db, async (key) => {
          try {
            await archiveClient(cfg).delete(key)
          }
          catch (error) {
            // Already gone is what we wanted.
            if (!/not.?found|no such key|404/i.test(String((error as any)?.message ?? error)))
              throw error
          }
        }, utcNow)
      : null

    const store = { ...sqlRetentionStore(db), projectsWithWindow: () => projectsWithWindow(db) }
    const summary = await pruneProjectRetention({ store, archive, planOf: planForPrune })

    log.info(`[retention] project windows: ${summary.rows} lines and ${summary.archivedDays} archived days removed from ${summary.projects.length} projects`)
    for (const p of summary.projects)
      log.info(`[retention]   ${p.projectId} (${p.days} days, stored before ${p.cutoff}): ${p.rows} lines, ${p.archivedDays} archived days`)
    if (summary.archiveFailures)
      log.warn(`[retention] ${summary.archiveFailures} archived days could not be deleted, the next run retries them`)
    if (summary.capped)
      log.warn('[retention] stopped at the per-run row cap, the next run continues')
  },
})
