import { defineModel } from '@stacksjs/orm'
import { schema } from '@stacksjs/validation'

/**
 * Pending project collaboration invitations addressed by email with a join token.
 */
export default defineModel({
  name: 'ProjectInvite',
  table: 'project_invites',
  primaryKey: 'id',
  autoIncrement: false,

  traits: {
    useTimestamps: true,
  },

  indexes: [
    { name: 'project_invites_token', columns: ['token'], unique: true },
    { name: 'project_invites_project_email', columns: ['project_id', 'email'], unique: true },
    { name: 'project_invites_email', columns: ['email'] },
  ],

  attributes: {
    id: { required: true, fillable: true, validation: { rule: schema.string().max(255) } },
    project_id: { required: true, fillable: true, validation: { rule: schema.string().max(255) } },
    email: { required: true, fillable: true, validation: { rule: schema.string().max(255) } },
    token: { required: true, unique: true, fillable: true, validation: { rule: schema.string().max(255) } },
    invited_by: { required: false, nullable: true, fillable: true, validation: { rule: schema.number().integer().optional() } },
  },
})
