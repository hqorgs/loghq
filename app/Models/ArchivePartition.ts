import { defineModel } from '@stacksjs/orm'
import { schema } from '@stacksjs/validation'

/**
 * Per-(project, UTC day) Parquet archive partition export and retention state.
 */
export default defineModel({
  name: 'ArchivePartition',
  table: 'archive_partitions',
  primaryKey: 'id',
  autoIncrement: false,

  traits: {
    useTimestamps: true,
  },

  indexes: [
    { name: 'archive_partitions_project_day', columns: ['project_id', 'day'], unique: true },
    { name: 'archive_partitions_status_day', columns: ['status', 'day'] },
  ],

  attributes: {
    id: { required: true, fillable: true, validation: { rule: schema.string().max(255) } },
    project_id: { required: true, fillable: true, validation: { rule: schema.string().max(255) } },
    day: { required: true, fillable: true, validation: { rule: schema.string().max(10) } },
    status: { required: true, fillable: true, validation: { rule: schema.string().max(16) } },
    row_count: { required: false, nullable: true, fillable: true, validation: { rule: schema.number().integer().optional() } },
    byte_size: { required: false, nullable: true, fillable: true, validation: { rule: schema.number().integer().optional() } },
    object_path: { required: false, nullable: true, fillable: true, validation: { rule: schema.string().max(512).optional() } },
    error: { required: false, nullable: true, fillable: true, validation: { rule: schema.string().optional() } },
    attempts: { required: true, fillable: true, default: 0, validation: { rule: schema.number().integer() } },
    claim_token: { required: false, nullable: true, fillable: true, validation: { rule: schema.string().max(64).optional() } },
  },
})
