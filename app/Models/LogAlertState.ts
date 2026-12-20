import { defineModel } from '@stacksjs/orm'
import { schema } from '@stacksjs/validation'

/**
 * Per-(project, error fingerprint) quiet-window alert state.
 */
export default defineModel({
  name: 'LogAlertState',
  table: 'log_alert_states',
  primaryKey: 'id',
  autoIncrement: true,

  traits: {
    useTimestamps: false,
  },

  indexes: [
    { name: 'log_alert_states_project_fingerprint_unique', columns: ['project_id', 'fingerprint'], unique: true },
    { name: 'log_alert_states_alerted_at', columns: ['alerted_at'] },
  ],

  attributes: {
    project_id: { required: true, fillable: true, validation: { rule: schema.string().max(255) } },
    fingerprint: { required: true, fillable: true, validation: { rule: schema.string().max(64) } },
    alerted_at: { required: true, fillable: true, validation: { rule: schema.number().integer() } },
    claim: { required: false, nullable: true, fillable: true, validation: { rule: schema.string().max(64).optional() } },
  },
})
