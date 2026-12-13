import { expect, test } from 'vitest'
import { ChangePasswordSchema, LoginSchema, SettingsPatchSchema, SetupSchema } from './schemas'

test('businessName est nettoyé et limité', () => {
  expect(SettingsPatchSchema.parse({ businessName: '  Cyber Dede  ' })).toEqual({ businessName: 'Cyber Dede' })
  expect(SettingsPatchSchema.safeParse({ businessName: '' }).success).toBe(false)
  expect(SettingsPatchSchema.safeParse({ businessName: 'x'.repeat(61) }).success).toBe(false)
  expect(SettingsPatchSchema.safeParse({ theme: 'x' }).success).toBe(false)
  expect(SettingsPatchSchema.safeParse({ mica: 'oui' }).success).toBe(false)
})

test('SetupSchema : nom nettoyé, mot de passe de 8 à 128 caractères', () => {
  expect(SetupSchema.parse({ managerName: '  Dede ', password: 'motdepasse1' })).toEqual({
    managerName: 'Dede',
    password: 'motdepasse1'
  })
  expect(SetupSchema.safeParse({ managerName: 'Dede', password: 'court' }).success).toBe(false)
  expect(SetupSchema.safeParse({ managerName: '   ', password: 'motdepasse1' }).success).toBe(false)
  expect(SetupSchema.safeParse({ managerName: 'Dede', password: 'x'.repeat(129) }).success).toBe(false)
})

test('LoginSchema et ChangePasswordSchema', () => {
  expect(LoginSchema.safeParse({ password: '' }).success).toBe(false)
  expect(LoginSchema.safeParse({ password: 'a' }).success).toBe(true)
  expect(ChangePasswordSchema.safeParse({ current: 'a', next: 'court' }).success).toBe(false)
  expect(ChangePasswordSchema.safeParse({ current: 'a', next: 'nouveau-mdp' }).success).toBe(true)
})
