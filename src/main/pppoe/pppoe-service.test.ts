import { beforeEach, expect, test } from 'vitest'
import { AuditService } from '../audit/audit-service'
import type { DB } from '../db/database'
import type { Params, Row, RunOptions } from '../routeros/client'
import { createFakeHotspot, type FakeHotspot } from '../routeros/testing/fake-hotspot'
import { RouterRepository } from '../routers/router-repository'
import { migratedDb } from '../testing/db'
import { PppoeService } from './pppoe-service'
import { SubscriberRepository } from './subscriber-repository'

let db: DB
let routers: RouterRepository
let hotspot: FakeHotspot
let repo: SubscriberRepository
let audit: AuditService
let svc: PppoeService
let online: boolean
let calls: { command: string; params: Params }[]
const NOW = new Date(2026, 11, 24, 10, 0, 0)

const addRouter = (name = 'Cyber 1') =>
  routers.insert({
    name, host: '10.0.0.1', port: 8728, useTls: false, username: 'a', passwordEnc: Buffer.from('x'), hotspotName: '', currency: 'Ar'
  })
const ppp = () => hotspot.ppp

beforeEach(() => {
  db = migratedDb()
  routers = new RouterRepository(db)
  addRouter()
  online = true
  calls = []
  hotspot = createFakeHotspot({
    ppp: {
      profiles: [
        { name: 'default', default: 'true' },
        { name: '5M', 'rate-limit': '1M/5M', 'local-address': '10.0.0.1', 'remote-address': 'abonnes' }
      ],
      secrets: [
        { name: 'rakoto', service: 'pppoe', profile: '5M', disabled: 'false', password: 'secret-1' },
        { name: 'rabe', service: 'any', profile: '5M', disabled: 'true', 'remote-address': '10.0.0.50' },
        { name: 'bureau', service: 'l2tp', profile: 'default', disabled: 'false' }
      ],
      active: [
        { name: 'rakoto', service: 'pppoe', address: '10.0.0.9', 'caller-id': 'A4:5E:60:00:00:01', uptime: '2h5m' },
        { name: 'rakoto', service: 'l2tp', address: '10.0.0.8', 'caller-id': '41.0.0.1', uptime: '1m' }
      ],
      servers: [{ 'service-name': 'internet', 'default-profile': 'default', disabled: 'false' }],
      pools: [{ name: 'abonnes', ranges: '10.0.0.10-10.0.0.99' }]
    }
  })
  repo = new SubscriberRepository(db)
  audit = new AuditService(db)
  const run = async (command: string, params: Params = {}, opts: RunOptions = {}): Promise<Row[]> => {
    calls.push({ command, params })
    return hotspot.run(command, params, opts)
  }
  svc = new PppoeService({
    repo,
    audit,
    cash: { accepts: () => true },
    routers: {
      list: () => routers.list(),
      statuses: () => routers.list().map((r) => ({ id: r.id, state: online ? 'online' : 'offline' })),
      connection: () => ({ run })
    },
    now: () => NOW
  })
})

const code = (name: string) => expect.objectContaining({ code: name })
const tracking = { phone: '034 00', monthly: 50_000, dueOn: '2027-01-24' }
const fields = { routerId: 1, profile: '5M', address: '', tracking }
const list = async () => (await svc.subscribers(1)).subscribers
const one = async (name: string) => (await list()).find((s) => s.name === name)!
const target = async (name: string) => ({ routerId: 1, id: (await one(name)).id!, name })
const changes = () => calls.filter((c) => !c.command.endsWith('/print')).map((c) => c.command)

test('abonnés : PPPoE seulement, état du suivi et de la connexion, mot de passe jamais demandé', async () => {
  repo.track({ routerId: 1, routerName: 'Cyber 1', name: 'rakoto', phone: '', monthly: 1, dueOn: '2026-12-20' }, 'x')
  repo.track({ routerId: 1, routerName: 'Cyber 1', name: 'parti', phone: '', monthly: 1, dueOn: '2026-12-20' }, 'x')
  const result = await svc.subscribers(1)
  expect(result).toMatchObject({ live: true, server: true, cashOpen: true, today: '2026-12-24', received: { count: 0, amount: 0 } })
  expect(result.subscribers.map((s) => [s.name, s.state, s.connected, s.address])).toEqual([
    ['rakoto', 'late', true, ''], ['rabe', 'suspended', false, '10.0.0.50'], ['parti', 'absent', false, '']
  ])
  for (const { params } of calls) expect(String(params['.proplist'])).not.toContain('password')
  // Suspendu et absent ne comptent pas comme en retard.
  expect(svc.late()).toEqual({ late: 1, total: 1 })
})

test('routeur hors ligne : suivi et échéances lus sur le PC', async () => {
  repo.track({ routerId: 1, routerName: 'Cyber 1', name: 'rakoto', phone: '', monthly: 1, dueOn: '2026-12-25' }, 'x')
  online = false
  expect(await svc.subscribers(1)).toMatchObject({
    live: false, server: null, subscribers: [{ id: null, name: 'rakoto', state: 'soon', connected: null, profile: null }]
  })
  expect(calls).toEqual([])
})

test('créer : compte pppoe, suivi, mot de passe absent du journal', async () => {
  await svc.create({ ...fields, name: 'soa', password: 'Azerty12', address: '10.0.0.60' })
  expect(ppp().secrets.at(-1)).toMatchObject({
    name: 'soa', password: 'Azerty12', service: 'pppoe', profile: '5M', 'remote-address': '10.0.0.60'
  })
  expect(await one('soa')).toMatchObject({ state: 'ok', tracking: { monthly: 50_000, dueOn: '2027-01-24', phone: '034 00' } })
  expect(JSON.stringify(audit.recent(10))).not.toContain('Azerty12')
  await expect(svc.create({ ...fields, name: 'bureau', password: 'Azerty12' })).rejects.toThrow(code('SUBSCRIBER_EXISTS'))
})

test('modifier : seulement ce qui change ; adresse fixe retirée ; suivi arrêté sans perdre les paiements', async () => {
  const rabe = await target('rabe')
  calls = []
  await svc.update({ ...fields, ...rabe, password: null, address: '10.0.0.50' })
  expect(changes()).toEqual([])
  expect((await one('rabe')).tracking).toMatchObject({ monthly: 50_000 })
  await svc.update({ ...fields, ...rabe, password: 'Nouveau1', profile: 'default' })
  expect(ppp().secrets[1]).toMatchObject({ password: 'Nouveau1', profile: 'default' })
  expect(ppp().secrets[1]!['remote-address']).toBeUndefined()
  await svc.update({ ...fields, ...rabe, password: null, profile: 'default', tracking: null })
  expect((await one('rabe')).tracking).toBeNull()
  expect(JSON.stringify(audit.recent(10))).not.toContain('Nouveau1')
})

test('suspendre : bloqué puis coupé, l’autre VPN du même nom reste ; réactiver', async () => {
  const rakoto = await target('rakoto')
  await svc.setEnabled({ ...rakoto, enabled: false })
  expect(ppp().secrets[0]!['disabled']).toBe('yes')
  expect(ppp().active.map((a) => a['service'])).toEqual(['l2tp'])
  expect((await one('rakoto')).state).toBe('suspended')
  await svc.setEnabled({ ...rakoto, enabled: true })
  expect((await one('rakoto')).state).toBe('untracked')
})

test('supprimer : compte retiré et coupé ; un absent perd seulement son suivi', async () => {
  repo.track({ routerId: 1, routerName: 'Cyber 1', name: 'parti', phone: '', monthly: 1, dueOn: '2026-12-20' }, 'x')
  await svc.remove(await target('rakoto'))
  expect(ppp().secrets.map((s) => s['name'])).toEqual(['rabe', 'bureau'])
  expect(ppp().active).toHaveLength(1)
  await svc.remove({ routerId: 1, id: null, name: 'parti' })
  expect((await list()).map((s) => s.name)).toEqual(['rabe'])
  // Un compte toujours présent ne perd pas son suivi par erreur.
  await expect(svc.remove({ routerId: 1, id: null, name: 'rabe' })).rejects.toThrow(code('ITEM_GONE'))
})

test('compte recréé ou renommé depuis l’affichage, ou d’un autre VPN : rien n’est modifié', async () => {
  const rakoto = await target('rakoto')
  const l2tp = { routerId: 1, id: ppp().secrets[2]!['.id']!, name: 'bureau' }
  calls = []
  for (const wrong of [{ ...rakoto, name: 'rabe' }, { ...rakoto, id: '*FF' }, l2tp]) {
    await expect(svc.setEnabled({ ...wrong, enabled: false })).rejects.toThrow(code('ITEM_GONE'))
    await expect(svc.remove(wrong)).rejects.toThrow(code('ITEM_GONE'))
    await expect(svc.update({ ...fields, ...wrong, password: null })).rejects.toThrow(code('ITEM_GONE'))
  }
  await expect(svc.disconnect({ routerId: 1, id: ppp().active[1]!['.id']!, name: 'rakoto' })).rejects.toThrow(code('ITEM_GONE'))
  expect(changes()).toEqual([])
})

test('connexions : PPPoE seulement, déconnexion d’une seule', async () => {
  const connections = await svc.connections(1)
  expect(connections).toMatchObject([{ name: 'rakoto', address: '10.0.0.9', mac: 'A4:5E:60:00:00:01', uptime: 7500 }])
  await svc.disconnect({ routerId: 1, id: connections[0]!.id, name: 'rakoto' })
  expect(ppp().active.map((a) => a['service'])).toEqual(['l2tp'])
})

test('routeur supprimé puis rajouté sous le même nom : suivi retrouvé, même renommé entre-temps', async () => {
  repo.track({ routerId: 1, routerName: 'Ancien nom', name: 'rakoto', phone: '032', monthly: 7, dueOn: '2027-01-01' }, 'x')
  await svc.subscribers(1)
  routers.delete(1)
  expect(svc.late().total).toBe(0)
  const other = addRouter('Zone 2')
  expect((await svc.subscribers(other)).subscribers.find((s) => s.name === 'rakoto')!.tracking).toBeNull()
  const id = addRouter('Cyber 1')
  expect((await svc.subscribers(id)).subscribers.find((s) => s.name === 'rakoto')!.tracking).toMatchObject({ phone: '032', monthly: 7 })
})

test('profils : nouveau à une connexion, modifié sans toucher au reste', async () => {
  const profile = { name: '10M', rateLimit: '2M/10M', localAddress: '10.0.0.1', remoteAddress: 'abonnes' }
  await svc.saveProfile({ routerId: 1, id: null, profile })
  expect(ppp().profiles.at(-1)).toMatchObject({ name: '10M', 'rate-limit': '2M/10M', 'only-one': 'yes', 'remote-address': 'abonnes' })
  await expect(svc.saveProfile({ routerId: 1, id: null, profile })).rejects.toThrow(code('PROFILE_EXISTS'))
  const saved = (await svc.profiles(1)).find((p) => p.name === '10M')!
  calls = []
  await svc.saveProfile({ routerId: 1, id: saved.id, profile: { ...profile, rateLimit: '3M/10M', remoteAddress: '' } })
  expect(calls.find((c) => c.command === '/ppp/profile/set')!.params).toEqual({ '.id': saved.id, 'rate-limit': '3M/10M' })
  expect(ppp().profiles.at(-1)!['remote-address']).toBeUndefined()
  expect(await svc.pools(1)).toEqual(['abonnes'])
})

test('profil : adresse inconnue refusée ; utilisé ou d’origine, jamais supprimé', async () => {
  const profile = { name: 'x', rateLimit: '', localAddress: '', remoteAddress: 'inconnu' }
  await expect(svc.saveProfile({ routerId: 1, id: null, profile })).rejects.toThrow(
    expect.objectContaining({ code: 'INVALID_INPUT', detail: 'remoteAddress' })
  )
  const [five, original] = await svc.profiles(1)
  expect(original).toMatchObject({ name: 'default', builtin: true })
  await expect(svc.removeProfile({ routerId: 1, id: five!.id, name: '5M' })).rejects.toThrow(
    expect.objectContaining({ code: 'PPP_PROFILE_USED', detail: '2 compte(s)' })
  )
  await expect(svc.removeProfile({ routerId: 1, id: original!.id, name: 'default' })).rejects.toThrow(code('PPP_PROFILE_USED'))
  await svc.saveProfile({ routerId: 1, id: null, profile: { ...profile, remoteAddress: '' } })
  const free = (await svc.profiles(1)).find((p) => p.name === 'x')!
  await svc.removeProfile({ routerId: 1, id: free.id, name: 'x' })
  expect(await svc.profiles(1)).toHaveLength(2)
})
