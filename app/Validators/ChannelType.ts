import { defineValidator } from '@stacksjs/validation'
import type { ChannelType } from '../Errors/channels'

/** Where a project's alerts can be sent. Matched without regard to case. */
export const CHANNEL_TYPES: ReadonlySet<ChannelType> = new Set<ChannelType>(['slack', 'discord'])

export function isChannelType(value: unknown): value is ChannelType {
  return typeof value === 'string' && CHANNEL_TYPES.has(value as ChannelType)
}

export default defineValidator<string>({
  name: 'ChannelType',
  message: 'Channel type must be slack or discord.',
  runWhenEmpty: true,
  transform: value => String(value ?? '').toLowerCase(),
  validate: value => isChannelType(value) || 'Channel type must be slack or discord.',
})
