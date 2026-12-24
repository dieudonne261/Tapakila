import { beforeEach, expect, test } from 'vitest'
import { AuditService } from '../audit/audit-service'
import type { Params, Row, RunOptions } from '../routeros/client'
import { createFakeHotspot, type FakeHotspot } from '../routeros/testing/fake-hotspot'
import { migratedDb } from '../testing/db'
import { NetworkService } from './network-service'

const PC = 'A4:5E:60:00:00:FF'
const M1 = 'A4:5E:60:00:00:01'
const M2 = 'A4:5E:60:00:00:02'
const M3 = 'A4:5E:60:00:00:03'

let hotspot: FakeHotspot
let audit: AuditService
let svc: NetworkService
let changes: string[]

beforeEach(() => {
  hotspot = createFakeHotspot({
    bindings: [
      { 'mac-address': M3, type: 'bypassed', comment: 'Imprimante', disabled: 'false' },
      { address: '10.5.50.2-10.5.50.5', type: 'blocked', disabled: 'true' }
    ],
    leases: [
      { address: '10.5.50.10', 'mac-address': M2, 'host-name': 'Galaxy', dynamic: 'true', status: 'bound', 'last-seen': '1m5s' },
      { address: '10.5.50.9', 'mac-address': M3, 'host-name': 'EPSON', comment: 'Imprimante', dynamic: 'false', status: 'waiting', 'last-seen': 'never' }
    ],
    active: [
      { user: 'aaa', address: '10.5.50.3', 'mac-address': M1 },
      { user: 'aaa', address: '10.5.50.10', 'mac-address': M2 }
    ],
    cookies: [
      { user: 'bbb', 'mac-address': M2, 'expires-in': '2d3h' },
      { user: 'aaa', 'mac-address': M1, 'expires-in': '1d' }
    ],
    hosts: [
      { 'mac-address': M1, address: '10.5.50.3' },
      { 'mac-address': M2, address: '10.5.50.10' },
      { 'mac-address': M3, address: '192.168.1.7', 'to-address': '10.5.50.9' }
    ]
  })
  changes = []
  audit = new AuditService(migratedDb())
  const run = async (command: string, params: Params = {}, opts: RunOptions = {}): Promise<Row[]> => {
    if (!command.endsWith('/print')) changes.push(command)
    return hotspot.run(command, params, opts)
  }
  svc = new NetworkService({
    routers: { list: () => [{ id: 1, name: 'Cyber 1' }], connection: () => ({ run }) },
    audit,
    self: () => ({ macs: [PC], addresses: ['10.5.50.4'] })
  })
})

const code = (name: string) => expect.objectContaining({ code: name })
const hosts = () => hotspot.hosts.map((h) => h['mac-address'])
const entry = async (i: number) => {
  const { id, mac, address } = (await svc.access(1))[i]!
  return { routerId: 1, id, mac, address }
}

test('listes : nom choisi avant celui de l’appareil, ordre des adresses, durées', async () => {
  expect(await svc.access(1)).toMatchObject([
    { name: 'Imprimante', mac: M3, address: '', type: 'bypassed', enabled: true },
    { name: '', mac: '', address: '10.5.50.2-10.5.50.5', type: 'blocked', enabled: false }
  ])
  expect(await svc.leases(1)).toMatchObject([
    { name: 'Imprimante', address: '10.5.50.9', mac: M3, fixed: true, lastSeen: null },
    { name: 'Galaxy', address: '10.5.50.10', mac: M2, fixed: false, lastSeen: 65 }
  ])
  expect(await svc.cookies(1)).toMatchObject([{ user: 'aaa', mac: M1, expiresIn: 86_400 }, { user: 'bbb' }])
  expect(await svc.devices(1)).toEqual([
    { mac: M1, address: '10.5.50.3', name: '' },
    { mac: M3, address: '10.5.50.9', name: 'Imprimante' },
    { mac: M2, address: '10.5.50.10', name: 'Galaxy' }
  ])
})

test('sans ticket : reconnu par sa MAC seule, effet immédiat', async () => {
  await svc.addAccess({ routerId: 1, mac: M1, type: 'bypassed', name: 'PC caisse' })
  const row = hotspot.bindings.at(-1)!
  expect(row).toMatchObject({ 'mac-address': M1, type: 'bypassed', comment: 'PC caisse' })
  expect(row['address']).toBeUndefined()
  expect(hosts()).toEqual([M2, M3])
  expect(audit.recent(1)[0]).toMatchObject({ action: 'access.add', detail: expect.stringMatching(/PC caisse.*Cyber 1/) })
})

test('bloquer : cookie et session de cet appareil seulement', async () => {
  await svc.addAccess({ routerId: 1, mac: M1, type: 'blocked', name: 'Voisin' })
  expect(hotspot.active.map((a) => a['mac-address'])).toEqual([M2])
  expect(hotspot.cookies.map((c) => c['mac-address'])).toEqual([M2])
  expect(hosts()).toEqual([M2, M3])
})

test('doublon refusé, l’accès existant est nommé, même écrit en minuscules', async () => {
  hotspot.bindings[0]!['mac-address'] = M3.toLowerCase()
  await expect(svc.addAccess({ routerId: 1, mac: M3, type: 'blocked', name: 'x' })).rejects.toThrow(
    expect.objectContaining({ code: 'ACCESS_EXISTS', detail: 'Imprimante' })
  )
  expect(changes).toEqual([])
})

test('ce PC ne peut pas être bloqué : par sa MAC, ni par une plage', async () => {
  await expect(svc.addAccess({ routerId: 1, mac: PC, type: 'blocked', name: 'x' })).rejects.toThrow(code('ACCESS_SELF'))
  await expect(svc.changeAccess({ ...(await entry(1)), action: 'enable' })).rejects.toThrow(code('ACCESS_SELF'))
  expect(changes).toEqual([])
  await svc.addAccess({ routerId: 1, mac: PC, type: 'bypassed', name: 'Ce PC' })
  expect(hotspot.bindings).toHaveLength(3)
})

test('plage faite dans Winbox : les appareils concernés sont coupés', async () => {
  hotspot.bindings[1]!['address'] = '10.5.50.2-10.5.50.3'
  await svc.changeAccess({ ...(await entry(1)), action: 'enable' })
  expect(hotspot.bindings[1]).toMatchObject({ disabled: 'no', address: '10.5.50.2-10.5.50.3' })
  expect(hosts()).toEqual([M2, M3])
  expect(hotspot.active.map((a) => a['mac-address'])).toEqual([M2])
})

test('désactiver puis supprimer : l’appareil revient devant la page de connexion', async () => {
  await svc.changeAccess({ ...(await entry(0)), action: 'disable' })
  expect(hotspot.bindings[0]).toMatchObject({ disabled: 'yes', comment: 'Imprimante' })
  expect(hosts()).toEqual([M1, M2])
  await svc.changeAccess({ ...(await entry(0)), action: 'remove' })
  expect(hotspot.bindings).toHaveLength(1)
  expect(audit.recent(2).map((a) => a.action)).toEqual(['access.remove', 'access.disable'])
})

test('numéro réattribué depuis l’affichage : rien n’est modifié', async () => {
  const access = await entry(0)
  await expect(svc.changeAccess({ ...access, mac: M1, action: 'remove' })).rejects.toThrow(code('ITEM_GONE'))
  const lease = (await svc.leases(1))[0]!
  await expect(svc.changeLease({ routerId: 1, id: lease.id, mac: M1, fixed: false })).rejects.toThrow(code('ITEM_GONE'))
  const cookie = (await svc.cookies(1))[0]!
  await expect(svc.removeCookie({ routerId: 1, id: cookie.id, user: 'bbb' })).rejects.toThrow(code('ITEM_GONE'))
  expect(changes).toEqual([])
})

test('adresse gardée puis rendue automatique ; déjà fait entre-temps : rien', async () => {
  const [, galaxy] = await svc.leases(1)
  const lease = { routerId: 1, id: galaxy!.id, mac: M2 }
  await expect(svc.changeLease({ ...lease, fixed: false })).rejects.toThrow(code('ITEM_GONE'))
  await svc.changeLease({ ...lease, fixed: true })
  expect(hotspot.leases[0]!['dynamic']).toBe('false')
  await expect(svc.changeLease({ ...lease, fixed: true })).rejects.toThrow(code('ITEM_GONE'))
  await svc.changeLease({ ...lease, fixed: false })
  expect(hotspot.leases.map((l) => l['mac-address'])).toEqual([M3])
  expect(audit.recent(2).map((a) => a.action)).toEqual(['lease.release', 'lease.keep'])
})

test('cookie supprimé : la session ouverte continue', async () => {
  const [cookie] = await svc.cookies(1)
  await svc.removeCookie({ routerId: 1, id: cookie!.id, user: 'aaa' })
  expect(hotspot.cookies.map((c) => c['user'])).toEqual(['bbb'])
  expect(hotspot.active).toHaveLength(2)
})
