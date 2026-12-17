import { describe, expect, it } from 'vitest'
import { INVITE_ALPHABET, INVITE_CODE_LENGTH, generateInviteCode, isValidInviteCode, normalizeInviteCode } from './invite'

describe('invite codes', () => {
  it('generates six-character codes from the readable alphabet', () => {
    for (let i = 0; i < 200; i++) {
      const code = generateInviteCode()
      expect(code).toHaveLength(INVITE_CODE_LENGTH)
      expect([...code].every((c) => INVITE_ALPHABET.includes(c))).toBe(true)
      expect(isValidInviteCode(code)).toBe(true)
    }
  })

  it('never uses look-alike characters (0, O, 1, I, L)', () => {
    for (const ch of ['0', 'O', '1', 'I', 'L']) {
      expect(INVITE_ALPHABET.includes(ch)).toBe(false)
    }
  })

  it('normalizes what a caregiver types (lowercase, spaces, dashes)', () => {
    expect(normalizeInviteCode(' care-27 ')).toBe('CARE27')
    expect(isValidInviteCode('care27')).toBe(true)
    expect(isValidInviteCode('BATON')).toBe(false)
    expect(isValidInviteCode('CARE20')).toBe(false)
  })
})
