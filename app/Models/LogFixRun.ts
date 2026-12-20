import { defineModel } from '@stacksjs/orm'
import { schema } from '@stacksjs/validation'

/**
 * AI fix-analysis run cached by `(project_id, fingerprint)`.
 */
export default defineModel({
  name: 'LogFixRun',
  table: 'log_fix_runs',
  primaryKey: 'id',
  autoIncrement: false,

  traits: {
    useTimestamps: true,
  },

  indexes: [
    { name: 'log_fix_runs_project_fingerprint', columns: ['project_id', 'fingerprint', 'created_at'] },
    { name: 'log_fix_runs_entry', columns: ['log_entry_id'] },
    { name: 'log_fix_runs_one_active_per_fingerprint', columns: ['project_id', 'fingerprint'], unique: true, where: `"status" IN ('queued', 'running')` },
  ],

  attributes: {
    id: { required: true, fillable: true, validation: { rule: schema.string().max(255) } },
    project_id: { required: true, fillable: true, validation: { rule: schema.string().max(255) } },
    log_entry_id: { required: true, fillable: true, validation: { rule: schema.string().max(255) } },
    fingerprint: { required: true, fillable: true, validation: { rule: schema.string().max(64) } },
    created_by: { required: false, nullable: true, fillable: true, validation: { rule: schema.number().integer().optional() } },
    status: { required: true, fillable: true, default: 'queued', validation: { rule: schema.string().max(32) } },
    provider: { required: false, nullable: true, fillable: true, validation: { rule: schema.string().max(32).optional() } },
    model: { required: false, nullable: true, fillable: true, validation: { rule: schema.string().max(255).optional() } },
    summary: { required: false, nullable: true, fillable: true, validation: { rule: schema.string().optional() } },
    root_cause: { required: false, nullable: true, fillable: true, validation: { rule: schema.string().optional() } },
    confidence: { required: false, nullable: true, fillable: true, validation: { rule: schema.string().max(16).optional() } },
    analysis: { required: false, nullable: true, fillable: true, validation: { rule: schema.string().optional() } },
    error: { required: false, nullable: true, fillable: true, validation: { rule: schema.string().optional() } },
    started_at: { required: false, nullable: true, fillable: true, validation: { rule: schema.string().optional() } },
    completed_at: { required: false, nullable: true, fillable: true, validation: { rule: schema.string().optional() } },
    branch_name: { required: false, nullable: true, fillable: true, validation: { rule: schema.string().max(255).optional() } },
    pr_url: { required: false, nullable: true, fillable: true, validation: { rule: schema.string().optional() } },
    pr_number: { required: false, nullable: true, fillable: true, validation: { rule: schema.number().integer().optional() } },
  },
})
