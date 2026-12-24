import { beforeEach, expect, test } from 'vitest'
import { AuditService } from '../audit/audit-service'
import { AppError } from '../errors'
import type { Params, Row, RunOptions } from '../routeros/client'
import { createFakeHotspot, type FakeHotspot } from '../routeros/testing/fake-hotspot'
import { migratedDb } from '../testing/db'
import { ActiveService } from './active-service'

let hotspot: FakeHotspot
let calls: { command: string; query: string[] }[]
let fail: ((command: string, params: Params) => void) | null
let audit: AuditService
let now: number
let svc: ActiveService

const MAC1 = 'A4:5E:60:00:00:01'
const MAC2 = 'A4:5E:60:00:00:02'

beforeEach(() => {
  hotspot = createFakeHotspot({
    profiles: [{ name: '1-Jour' }],
    users: [
      { name: 'aaa', profile: '1-Jour', comment: 'dec/25/2026 10:00:00', uptime: '3h', 'limit-uptime': '5h' },
      { name: 'bbb', profile: '1-Jour', comment: 'vc-123-12.24.26-' },
      { name: 'ccc', profile: '1-Jour', comment: 'dec/20/2026 10:00:00', 'limit-uptime': '1s', disabled: 'true' }
    ],
    active: [
      { user: 'aaa', address: '10.5.50.2', 'mac-address': MAC1, uptime: '2h14m', 'bytes-in': '1000', 'bytes-out': '5000' },
      { user: 'aaa', address: '10.5.50.3', 'mac-address': MAC2, uptime: '5m', 'session-time-left': '30m' },
      { user: 'T-' + MAC2, address: '10.5.50.4', 'mac-address': MAC2, uptime: '10s' }
    ],
    cookies: [{ user: 'aaa', 'mac-address': MAC1 }, { user: 'aaa', 'mac-address': MAC2 }, { user: 'bbb', 'mac-address': MAC1 }],
    hosts: [
      { 'mac-address': MAC1, address: '192.168.1.5', 'to-address': '10.5.50.2', authorized: 'true', bypassed: 'false' },
      { 'mac-address': MAC2, address: '10.5.50.9', authorized: 'false', bypassed: 'false' }
    ],
    // Horloge volontairement différente de celle du PC.
    clock: { date: 'dec/24/2026', time: '16:00:00' }
  })
  calls = []
  fail = null
  now = 1_000_000
  audit = new AuditService(migratedDb())
  const run = async (command: string, params: Params = {}, opts: RunOptions = {}): Promise<Row[]> => {
    calls.push({ command, query: opts.query ?? [] })
    fail?.(command, params)
    return hotspot.run(command, params, opts)
  }
  svc = new ActiveService({
    routers: { list: () => [{ id: 1, name: 'Cyber 1' }], connection: () => ({ run }) },
    batches: { batchOf: (_r, code) => (code === 'ccc' ? { comment: 'vc-777-12.20.26-', timeLimit: '4h' } : undefined) },
    audit,
    now: () => now
  })
})

const user = (name: string): Row => hotspot.users.find((u) => u['name'] === name)!
const userQueries = (): string[][] => calls.filter((c) => c.command === '/ip/hotspot/user/print').map((c) => c.query)

test('clients en ligne : profil, données vues du client, temps restant à l’heure du routeur', async () => {
  const [first, second, trial] = await svc.list(1)
  expect(first).toEqual({
    id: hotspot.active[0]!['.id'], user: 'aaa', profile: '1-Jour', address: '10.5.50.2', mac: MAC1,
    uptime: 8040, received: 5000, sent: 1000, timeLeft: 18 * 3600
  })
  // La limite de connexion finit avant la validité.
  expect(second).toMatchObject({ timeLeft: 1800 })
  expect(trial).toMatchObject({ profile: null, timeLeft: null })
})

test('horloge du routeur perdue : pas de temps restant inventé', async () => {
  hotspot.clock = { date: 'jan/02/1970', time: '00:01:00' }
  expect((await svc.list(1))[0]!.timeLeft).toBeNull()
})

test('seuls les tickets inconnus sont lus, puis relus après une minute', async () => {
  await svc.list(1)
  expect(userQueries()).toEqual([['?name=aaa', '?name=T-' + MAC2, '?#|']])
  calls = []
  hotspot.active.push({ '.id': '*F1', user: 'bbb', uptime: '1s', 'mac-address': MAC1 })
  await svc.list(1)
  // « T-… » vient d'arriver : son expiration peut encore être écrite.
  expect(userQueries()).toEqual([['?name=T-' + MAC2, '?name=bbb', '?#|']])
  user('bbb')['comment'] = 'dec/25/2026 16:00:00'
  expect((await svc.list(1)).at(-1)).toMatchObject({ user: 'bbb', timeLeft: 86400 })
  calls = []
  now += 61_000
  await svc.list(1)
  expect(userQueries()[0]).toContain('?name=aaa')
})

test('nouvelle session du même nom : ticket relu aussitôt', async () => {
  await svc.list(1)
  hotspot.active.splice(0, 3, { '.id': '*F2', user: 'aaa', uptime: '5m' })
  user('aaa')['comment'] = 'dec/24/2026 17:00:00'
  expect((await svc.list(1))[0]!.timeLeft).toBe(3600)
})

test('120 clients : demandes groupées par 50', async () => {
  hotspot.active.length = 0
  for (let i = 0; i < 120; i++) {
    hotspot.users.push({ '.id': `*A${i}`, name: `u${i}`, profile: `p${i}` })
    hotspot.active.push({ '.id': `*B${i}`, user: `u${i}`, uptime: '5m' })
  }
  const list = await svc.list(1)
  expect(userQueries()).toHaveLength(3)
  expect(list.map((c) => c.profile)).toEqual(Array.from({ length: 120 }, (_, i) => `p${i}`))
})

test('déconnecter : une seule session et son cookie', async () => {
  const [first] = await svc.list(1)
  await svc.disconnect({ routerId: 1, id: first!.id, user: 'aaa' })
  expect(hotspot.active.map((a) => a['mac-address'])).toEqual([MAC2, MAC2])
  expect(hotspot.cookies.map((c) => [c['user'], c['mac-address']])).toEqual([['aaa', MAC2], ['bbb', MAC1]])
  expect(user('aaa')['comment']).toBe('dec/25/2026 10:00:00')
  expect(audit.recent(1)[0]).toMatchObject({ action: 'client.disconnect', detail: 'aaa (Cyber 1)' })
})

test('client déjà parti : signalé, personne d’autre n’est coupé', async () => {
  const id = hotspot.active[0]!['.id']!
  hotspot.active[0]!['user'] = 'zzz'
  await expect(svc.disconnect({ routerId: 1, id, user: 'aaa' })).rejects.toMatchObject({ code: 'CLIENT_GONE' })
  expect(hotspot.active).toHaveLength(3)
  // Parti pendant la commande : le but est atteint.
  fail = (command) => {
    if (command === '/ip/hotspot/active/remove') throw new AppError('ROUTER_TRAP', 'no such item')
  }
  await svc.disconnect({ routerId: 1, id: hotspot.active[1]!['.id']!, user: 'aaa' })
})

test('désactiver coupe toutes les sessions, réactiver rend le ticket', async () => {
  await svc.ticket({ routerId: 1, user: 'aaa', action: 'disable' })
  expect(hotspot.active.map((a) => a['user'])).toEqual(['T-' + MAC2])
  expect((await svc.disabled(1)).map((d) => [d.user, d.timeLeft])).toEqual([['aaa', 18 * 3600], ['ccc', 0]])
  await svc.ticket({ routerId: 1, user: 'aaa', action: 'enable' })
  expect((await svc.disabled(1)).map((d) => d.user)).toEqual(['ccc'])
  expect(user('aaa')['comment']).toBe('dec/25/2026 10:00:00')
  await expect(svc.ticket({ routerId: 1, user: 'x', action: 'disable' })).rejects.toMatchObject({ code: 'CLIENT_GONE' })
})

test('réinitialiser : à neuf, limite de temps gardée, compteurs remis après la coupure', async () => {
  await svc.ticket({ routerId: 1, user: 'aaa', action: 'reset' })
  expect(user('aaa')).toMatchObject({ comment: '', uptime: '0s', 'limit-uptime': '5h', disabled: 'no' })
  expect(hotspot.active.some((a) => a['user'] === 'aaa')).toBe(false)
  const order = calls.map((c) => c.command.replace('/ip/hotspot/', ''))
  expect(order.lastIndexOf('active/remove')).toBeLessThan(order.indexOf('user/reset-counters'))
})

test('réinitialiser un ticket bloqué par l’expiration : commentaire et limite de son lot', async () => {
  await svc.ticket({ routerId: 1, user: 'ccc', action: 'reset' })
  expect(user('ccc')).toMatchObject({ comment: 'vc-777-12.20.26-', 'limit-uptime': '4h', disabled: 'no' })
})

test('coupure pendant la réinitialisation : le ticket reste désactivé, donc visible', async () => {
  fail = (command) => {
    if (command.endsWith('reset-counters')) throw new AppError('ROUTER_OFFLINE')
  }
  await expect(svc.ticket({ routerId: 1, user: 'aaa', action: 'reset' })).rejects.toMatchObject({ code: 'ROUTER_OFFLINE' })
  expect((await svc.disabled(1)).map((d) => d.user)).toContain('aaa')
  expect(audit.recent(5)).toEqual([])
})

test('appareils : état, adresse donnée par le hotspot, suppression vérifiée', async () => {
  const hosts = await svc.hosts(1)
  expect(hosts.map((h) => [h.mac, h.address, h.state])).toEqual([
    [MAC1, '10.5.50.2', 'connected'],
    [MAC2, '10.5.50.9', 'waiting']
  ])
  await expect(svc.removeHost({ routerId: 1, id: hosts[0]!.id, mac: MAC2 })).rejects.toMatchObject({ code: 'CLIENT_GONE' })
  await svc.removeHost({ routerId: 1, id: hosts[1]!.id, mac: MAC2 })
  expect(hotspot.hosts).toHaveLength(1)
})

test('droits insuffisants : message dédié', async () => {
  fail = () => {
    throw new AppError('ROUTER_TRAP', 'not enough permissions (9)')
  }
  await expect(svc.list(1)).rejects.toMatchObject({ code: 'ROUTER_FORBIDDEN' })
})
