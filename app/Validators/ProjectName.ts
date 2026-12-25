import { defineValidator } from '@stacksjs/validation'

/** The longest project name the projects table holds. */
export const MAX_PROJECT_NAME = 255

/** A project's display name: trimmed, present, and no longer than the column. */
export default defineValidator<string>({
  name: 'ProjectName',
  message: 'Project name is required.',
  runWhenEmpty: true,
  transform: value => String(value ?? '').trim(),
  validate(name) {
    if (!name)
      return 'Project name is required.'
    return name.length <= MAX_PROJECT_NAME || 'Project name is too long.'
  },
})
