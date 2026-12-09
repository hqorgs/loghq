import { describe, expect, test } from 'bun:test'
import { authAnswerMessage } from '../../resources/functions/auth-answer'

/**
 * The bodies below are what the framework's auth actions answered through this
 * app's router (tests/feature/auth.test.ts drives the real ones).
 */
describe('authAnswerMessage', () => {
  test('a validation failure shows the field sentence, not "Validation failed"', () => {
    const body = { success: false, message: 'Validation failed', errors: { password: ['Password must be between 8 and 255 characters.'] } }
    expect(authAnswerMessage(body, 'fallback')).toBe('Password must be between 8 and 255 characters.')
  })

  test('a refusal from register() shows its message, not the status name', () => {
    const body = { error: 'Unprocessable Entity', message: 'A name can’t contain a link. Please enter just your name.', status: 422 }
    expect(authAnswerMessage(body, 'fallback')).toBe(body.message)
  })

  test('a wrong password shows the message', () => {
    expect(authAnswerMessage({ success: false, message: 'Incorrect email or password' }, 'fallback')).toBe('Incorrect email or password')
  })

  test('an error alone, or nothing usable, falls back in that order', () => {
    expect(authAnswerMessage({ error: 'Too Many Requests' }, 'fallback')).toBe('Too Many Requests')
    expect(authAnswerMessage({ errors: { email: [] }, message: '  ' }, 'fallback')).toBe('fallback')
    expect(authAnswerMessage(null, 'fallback')).toBe('fallback')
    expect(authAnswerMessage('not json', 'fallback')).toBe('fallback')
  })
})
