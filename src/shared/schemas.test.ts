import { expect, test } from 'vitest'
import {
  ChangePasswordSchema,
  IdSchema,
  LoginSchema,
  RouterInputSchema,
  RouterTestSchema,
  RouterUpdateSchema,
  SettingsPatchSchema,
  SetupSchema
} from './schemas'

test('businessName est nettoyé et limité', () => {
  expect(SettingsPatchSchema.parse({ businessName: '  Cyber Dede  ' })).toEqual({ businessName: 'Cyber Dede' })
  expect(SettingsPatchSchema.safeParse({ businessName: '' }).success).toBe(false)
  expect(SettingsPatchSchema.safeParse({ businessName: 'x'.repeat(61) }).success).toBe(false)
  expect(SettingsPatchSchema.safeParse({ theme: 'x' }).success).toBe(false)
  for (const theme of ['system', 'light', 'dark']) expect(SettingsPatchSchema.parse({ theme })).toEqual({ theme })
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

const routerInput = {
  name: 'Cyber 1',
  host: '192.168.88.1',
  port: 8728,
  useTls: false,
  username: 'admin',
  password: 'secret',
  hotspotName: 'Dede WiFi',
  currency: 'Ar'
}

test('RouterInputSchema', () => {
  expect(RouterInputSchema.parse({ ...routerInput, host: ' 192.168.88.1 ' }).host).toBe('192.168.88.1')
  expect(RouterInputSchema.parse({ ...routerInput, host: 'routeur.local' }).host).toBe('routeur.local')
  expect(RouterInputSchema.safeParse({ ...routerInput, host: 'routeur principal' }).success).toBe(false)
  expect(RouterInputSchema.safeParse({ ...routerInput, port: 0 }).success).toBe(false)
  expect(RouterInputSchema.safeParse({ ...routerInput, port: 65536 }).success).toBe(false)
  expect(RouterInputSchema.safeParse({ ...routerInput, port: 87.5 }).success).toBe(false)
  expect(RouterInputSchema.safeParse({ ...routerInput, password: '' }).success).toBe(true)
  expect(RouterInputSchema.parse({ ...routerInput, password: ' a b ' }).password).toBe(' a b ')
  expect(RouterInputSchema.safeParse({ ...routerInput, name: 'x'.repeat(41) }).success).toBe(false)
  expect(RouterInputSchema.safeParse({ ...routerInput, currency: '' }).success).toBe(false)
  expect(RouterInputSchema.parse({ ...routerInput, hotspotName: '  ' }).hotspotName).toBe('')
  expect(RouterInputSchema.safeParse({ ...routerInput, extra: 1 }).success).toBe(false)
})

test('RouterUpdateSchema, RouterTestSchema, IdSchema', () => {
  expect(RouterUpdateSchema.safeParse({ ...routerInput, id: 3, password: null }).success).toBe(true)
  expect(RouterUpdateSchema.safeParse({ ...routerInput, password: null }).success).toBe(false)
  const testInput = { id: null, host: '10.0.0.1', port: 8729, useTls: true, username: 'api', password: 'x' }
  expect(RouterTestSchema.safeParse(testInput).success).toBe(true)
  expect(RouterTestSchema.safeParse({ ...testInput, id: 0 }).success).toBe(false)
  expect(IdSchema.safeParse({ id: 1 }).success).toBe(true)
  expect(IdSchema.safeParse({ id: -1 }).success).toBe(false)
  expect(IdSchema.safeParse({ id: '1' }).success).toBe(false)
})
