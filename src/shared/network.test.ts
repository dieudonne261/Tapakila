import { expect, test } from 'vitest'
import { addressIn, normalMac } from './network'
import { AccessAddSchema } from './schemas'

test('adresse MAC : écritures courantes', () => {
  for (const text of ['a45e600c1b00', 'A4-5E-60-0c-1b-00', ' a4:5e:60:0C:1B:00 ', 'a45e.600c.1b00']) {
    expect(normalMac(text)).toBe('A4:5E:60:0C:1B:00')
  }
  for (const text of ['', 'a45e600c1b', 'a45e600c1b000', 'g45e600c1b00', '00:00:00:00:00:00', 'ff:ff:ff:ff:ff:ff']) {
    expect(normalMac(text)).toBeNull()
  }
})

test('adresse dans une plage telle que RouterOS l’écrit', () => {
  expect(addressIn('10.5.50.9', '10.5.50.9')).toBe(true)
  expect(addressIn('10.5.50.9', '10.5.50.90')).toBe(false)
  expect(addressIn('10.5.50.9', '10.5.50.2-10.5.50.10')).toBe(true)
  expect(addressIn('10.5.50.11', '10.5.50.2-10.5.50.10')).toBe(false)
  expect(addressIn('10.5.50.200', '10.5.50.0/24')).toBe(true)
  expect(addressIn('10.5.51.1', '10.5.50.0/24')).toBe(false)
  expect(addressIn('192.168.1.1', '0.0.0.0/0')).toBe(true)
  for (const range of ['', 'x', '10.5.50.0/33']) expect(addressIn('10.5.50.1', range)).toBe(false)
})

test('ajout d’un accès : MAC remise en forme, nom obligatoire, type normal refusé', () => {
  const input = { routerId: 1, mac: 'a45e600c1b00', type: 'bypassed', name: ' Imprimante ' }
  expect(AccessAddSchema.parse(input)).toMatchObject({ mac: 'A4:5E:60:0C:1B:00', name: 'Imprimante' })
  for (const patch of [{ name: ' ' }, { name: 'a\nb' }, { mac: 'x' }, { type: 'regular' }]) {
    expect(AccessAddSchema.safeParse({ ...input, ...patch }).success).toBe(false)
  }
})
