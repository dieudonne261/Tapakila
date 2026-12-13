import { expect, test, vi } from 'vitest'
import { hashPassword, verifyPassword } from './password'

vi.setConfig({ testTimeout: 20_000 })

test('hacher puis vérifier', async () => {
  const hash = await hashPassword('motdepasse1')
  expect(hash).toMatch(/^scrypt\$32768\$8\$3\$[A-Za-z0-9+/=]+\$[A-Za-z0-9+/=]+$/)
  expect(await verifyPassword('motdepasse1', hash)).toBe(true)
  expect(await verifyPassword('motdepasse2', hash)).toBe(false)
})

test('deux hachages du même mot de passe diffèrent', async () => {
  expect(await hashPassword('motdepasse1')).not.toBe(await hashPassword('motdepasse1'))
})

test('caractères spéciaux et accents', async () => {
  const hash = await hashPassword('p@ss=wörd ç€')
  expect(await verifyPassword('p@ss=wörd ç€', hash)).toBe(true)
  expect(await verifyPassword('p@ss=word ç€', hash)).toBe(false)
})

test('format inconnu : faux, sans exception', async () => {
  expect(await verifyPassword('x', 'n/importe/quoi')).toBe(false)
  expect(await verifyPassword('x', 'scrypt$1$8$3$AAAA$AAAA')).toBe(false)
  expect(await verifyPassword('x', 'scrypt$32768$8$3$AAAA$')).toBe(false)
})
