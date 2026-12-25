import { describe, expect, test } from 'bun:test'
import { defineValidator } from '@stacksjs/validation'
import { validateActionPayload } from '@stacksjs/router/action-validation'
import ForgotPasswordAction from '../../app/Actions/Auth/ForgotPasswordAction'
import { checkInput } from '../../app/Support/action-input'
import { isChannelType } from '../../app/Validators/ChannelType'
import { MAX_PROJECT_NAME } from '../../app/Validators/ProjectName'

// These run through the same resolver the router uses, so they prove the
// app/Validators files are found by name, not only that their functions work.
async function check(validations: Record<string, unknown>, data: Record<string, unknown>) {
  return validateActionPayload(data, validations as never)
}

describe('ContactEmail', () => {
  test('trims and lowercases a valid address', async () => {
    const result = await check({ email: 'ContactEmail' }, { email: '  Ada@Example.COM ' })
    expect(result.valid).toBe(true)
    expect(result.validated.email).toBe('ada@example.com')
  })

  test('refuses malformed, blank, non-string and omitted addresses', async () => {
    for (const data of [{ email: 'nope' }, { email: 'a@b' }, { email: '' }, { email: 42 }, {}]) {
      const result = await check({ email: 'ContactEmail' }, data)
      expect(result.errors.email).toEqual(['Enter a valid email address.'])
    }
  })
})

describe('ChannelType', () => {
  test('accepts slack and discord in any case, lowercased', async () => {
    for (const [type, expected] of [['slack', 'slack'], ['Discord', 'discord'], ['SLACK', 'slack']]) {
      const result = await check({ type: 'ChannelType' }, { type })
      expect(result.valid).toBe(true)
      expect(result.validated.type).toBe(expected)
    }
  })

  test('refuses anything else, blank and omitted included', async () => {
    for (const data of [{ type: 'teams' }, { type: ' slack' }, { type: '' }, {}]) {
      const result = await check({ type: 'ChannelType' }, data)
      expect(result.errors.type).toEqual(['Channel type must be slack or discord.'])
    }
  })

  test('the helper matches the validator', () => {
    expect(isChannelType('discord')).toBe(true)
    expect(isChannelType('Discord')).toBe(false)
  })
})

describe('ProjectName', () => {
  test('trims a name and keeps its case', async () => {
    const result = await check({ name: 'ProjectName' }, { name: '  My App ' })
    expect(result.valid).toBe(true)
    expect(result.validated.name).toBe('My App')
  })

  test('refuses a blank or omitted name, and one past the column', async () => {
    for (const data of [{ name: '' }, { name: '   ' }, {}])
      expect((await check({ name: 'ProjectName' }, data)).errors.name).toEqual(['Project name is required.'])
    expect((await check({ name: 'ProjectName' }, { name: 'x'.repeat(MAX_PROJECT_NAME + 1) })).errors.name).toEqual(['Project name is too long.'])
    expect((await check({ name: 'ProjectName' }, { name: 'x'.repeat(MAX_PROJECT_NAME) })).valid).toBe(true)
  })
})

describe('checkInput', () => {
  test('reports the first failing field in the order the action lists them', async () => {
    const result = await checkInput({ name: '', type: 'teams' }, { name: 'ProjectName', type: 'ChannelType' })
    expect(result).toEqual({ ok: false, field: 'name', message: 'Project name is required.' })
  })

  test('a validator that throws propagates, so the router answers 500 rather than 400', async () => {
    const broken = defineValidator({ name: 'Broken', validate: () => { throw new Error('database unavailable') } })
    await expect(checkInput({ x: 'y' }, { x: { validator: broken } } as never)).rejects.toThrow('database unavailable')
  })
})

describe('ForgotPasswordAction', () => {
  test('a malformed address gets the same answer as any other', async () => {
    for (const email of [undefined, '', 'nope', 42]) {
      const response = await ForgotPasswordAction.handle({ jsonBody: { email } } as never) as Response
      expect(await response.json()).toEqual({ success: true, message: 'If an account exists for that email, a reset link is on its way.' })
    }
  })
})
