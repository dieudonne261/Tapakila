import { expect, test } from 'vitest'
import type { NetworkDevice } from '../../../shared/api'
import { checkAccess, deviceLabel, matchDevices, SHOWN, shownRows } from './network-view'

const device = (n: number, name = ''): NetworkDevice => ({
  mac: `A4:5E:60:00:00:${String(n).padStart(2, '0')}`, address: `10.5.50.${n}`, name
})

test('recherche sur toutes les lignes, 200 montrées au plus', () => {
  const rows = Array.from({ length: 250 }, (_, i) => ({ name: `n${i}` }))
  expect(shownRows(rows, '', (r) => [r.name])).toMatchObject({ total: 250, rows: { length: SHOWN } })
  expect(shownRows(rows, 'N249', (r) => [r.name])).toEqual({ rows: [{ name: 'n249' }], total: 1 })
})

test('appareils proposés : sans ceux qui ont déjà un accès, par nom, adresse ou MAC', () => {
  const devices = [device(1, 'Galaxy'), device(2), device(3, 'EPSON')]
  expect(matchDevices(devices, [device(3).mac], '').map((d) => d.mac)).toEqual([device(1).mac, device(2).mac])
  expect(matchDevices(devices, [], 'epson')).toEqual([devices[2]])
  expect(matchDevices(devices, [], 'a45e60000002')).toEqual([devices[1]])
  expect([deviceLabel(devices[0]!), deviceLabel(devices[1]!)]).toEqual([
    'Galaxy, 10.5.50.1, A4:5E:60:00:00:01', '10.5.50.2, A4:5E:60:00:00:02'
  ])
})

test('formulaire : MAC tapée librement, nom obligatoire', () => {
  expect(checkAccess(1, { mac: 'a4-5e-60-00-00-01', type: 'blocked', name: 'Voisin' })).toEqual({
    errors: {}, input: { routerId: 1, mac: device(1).mac, type: 'blocked', name: 'Voisin' }
  })
  expect(checkAccess(1, { mac: 'Galaxy', type: 'bypassed', name: ' ' })).toMatchObject({
    input: null, errors: { mac: expect.any(String), name: expect.any(String) }
  })
})
