import { expect, test } from 'vitest'
import { SettingsPatchSchema } from './schemas'

test('businessName est nettoyé et limité', () => {
  expect(SettingsPatchSchema.parse({ businessName: '  Cyber Dede  ' })).toEqual({ businessName: 'Cyber Dede' })
  expect(SettingsPatchSchema.safeParse({ businessName: '' }).success).toBe(false)
  expect(SettingsPatchSchema.safeParse({ businessName: 'x'.repeat(61) }).success).toBe(false)
  expect(SettingsPatchSchema.safeParse({ theme: 'x' }).success).toBe(false)
  expect(SettingsPatchSchema.safeParse({ mica: 'oui' }).success).toBe(false)
})
