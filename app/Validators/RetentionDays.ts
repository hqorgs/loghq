import { defineValidator } from '@stacksjs/validation'
import { MAX_RETENTION_DAYS, parseRetentionDays } from '../Billing/project-retention'

const MESSAGE = `retention_days must be a whole number of days from 1 to ${MAX_RETENTION_DAYS}, or null for the plan default`

/**
 * A project's own retention window (#48): whole days from 1 to 3650, or
 * null (or nothing) for the plan's default. Whether the plan allows it is a
 * separate check, made against the owner's plan in the action.
 */
export default defineValidator<number | null>({
  name: 'RetentionDays',
  message: MESSAGE,
  runWhenEmpty: true,
  transform: (value: unknown) => {
    const parsed = parseRetentionDays(value)
    return (parsed.ok ? parsed.days : value) as number | null
  },
  validate: value => value === null || (Number.isInteger(value) && Number(value) >= 1 && Number(value) <= MAX_RETENTION_DAYS) || MESSAGE,
})
