/**
 * The sentence a sign-in or sign-up page shows for a refused answer.
 *
 * The framework's auth actions refuse in three shapes. A validation failure is
 * `{ message: 'Validation failed', errors: { field: [sentence] } }`, where the
 * message names the category and the sentence is the useful part. A refusal
 * from `register()` or a route guard is `{ error: 'Unprocessable Entity',
 * message: sentence }`. A wrong password is `{ message: sentence }`. So a field
 * sentence wins, then the message, then the error, then the page's own words.
 *
 * Kept free of imports so a page's client script can use it.
 */
export function authAnswerMessage(data: unknown, fallback: string): string {
  const body = data && typeof data === 'object' ? data as { errors?: unknown, message?: unknown, error?: unknown } : {}
  if (body.errors && typeof body.errors === 'object') {
    for (const value of Object.values(body.errors as Record<string, unknown>)) {
      const first = Array.isArray(value) ? value[0] : value
      if (typeof first === 'string' && first.trim())
        return first
    }
  }
  for (const value of [body.message, body.error]) {
    if (typeof value === 'string' && value.trim())
      return value
  }
  return fallback
}
