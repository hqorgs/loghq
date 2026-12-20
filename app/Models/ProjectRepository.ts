import { defineModel } from '@stacksjs/orm'
import { schema } from '@stacksjs/validation'

/**
 * Connected source repository and encrypted credential for a project.
 */
export default defineModel({
  name: 'ProjectRepository',
  table: 'project_repositories',
  primaryKey: 'project_id',
  autoIncrement: false,

  traits: {
    useTimestamps: true,
  },

  attributes: {
    project_id: { required: true, fillable: true, validation: { rule: schema.string().max(255) } },
    provider: { required: true, fillable: true, default: 'github', validation: { rule: schema.string().max(32) } },
    owner: { required: true, fillable: true, validation: { rule: schema.string().max(255) } },
    name: { required: true, fillable: true, validation: { rule: schema.string().max(255) } },
    default_branch: { required: false, nullable: true, fillable: true, validation: { rule: schema.string().max(255).optional() } },
    token_kind: { required: true, fillable: true, default: 'pat', validation: { rule: schema.string().max(16) } },
    token_ciphertext: { required: true, hidden: true, fillable: true, validation: { rule: schema.string() } },
    token_hint: { required: false, nullable: true, fillable: true, validation: { rule: schema.string().max(8).optional() } },
    connected_by: { required: false, nullable: true, fillable: true, validation: { rule: schema.number().integer().optional() } },
    connected_at: { required: false, nullable: true, fillable: true, validation: { rule: schema.string().optional() } },
    last_verified_at: { required: false, nullable: true, fillable: true, validation: { rule: schema.string().optional() } },
  },
})
