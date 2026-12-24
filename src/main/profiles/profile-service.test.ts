import { beforeEach, expect, test } from 'vitest'
import type { ProfileInput } from '../../shared/api'
import { AuditService } from '../audit/audit-service'
import { AppError } from '../errors'
import type { Params, Row, RunOptions } from '../routeros/client'
import { openSession } from '../routeros/client'
import { createFakeHotspot, type FakeHotspot } from '../routeros/testing/fake-hotspot'
import { startFakeRouter } from '../routeros/testing/fake-router'
import { migratedDb } from '../testing/db'
import { parseOnLogin } from './profile-script'
import { ProfileService } from './profile-service'

const day: ProfileInput = {
  name: '1-Jour',
  rateLimit: '1M/2M',
  sharedUsers: 1,
  expire: 'remove-record',
  validity: '1d',
  price: 1500,
  lockMac: false
}
const mikhmon: Row = {
  name: '1-Heure',
  'rate-limit': '512k/1M',
  'shared-users': 'unlimited',
  'address-pool': 'pool1',
  'parent-queue': 'hotspot',
  'on-login': ':put (",rem,500,1h,600,,Enable,"); {}'
}
const mikhmonTask: Row = { name: '1-Heure', comment: 'Monitor Profile 1-Heure', 'on-event': 'ancien', disabled: 'false' }

let hotspots: Map<number, FakeHotspot>
let refuse: (routerId: number, command: string) => AppError | null
let audit: AuditService
let svc: ProfileService

beforeEach(() => {
  hotspots = new Map([
    [1, createFakeHotspot({ profiles: [mikhmon], schedulers: [mikhmonTask], users: [{ name: 'abc', profile: '1-Heure' }] })],
    [2, createFakeHotspot()],
    [3, createFakeHotspot({ profiles: [{ name: '1-Heure', 'rate-limit': '9M/9M' }] })]
  ])
  refuse = () => null
  audit = new AuditService(migratedDb())
  svc = new ProfileService({
    audit,
    routers: {
      list: () => [1, 2, 3].map((id) => ({ id, name: `Cyber ${id}` })),
      connection: (id) => ({
        async run(command: string, params?: Params, opts?: RunOptions) {
          const err = refuse(id, command)
          if (err) throw err
          return hotspots.get(id)!.run(command, params, opts)
        }
      })
    }
  })
})

const named = async (routerId: number, name: string) => (await svc.list(routerId)).find((p) => p.name === name)
const refuses = (command: string, detail: string) => (_id: number, c: string) =>
  c === command ? new AppError('ROUTER_TRAP', detail) : null

test('list lit les profils de Mikhmon sans rien écrire', async () => {
  const before = JSON.stringify(hotspots.get(1))
  expect(await named(1, '1-Heure')).toMatchObject({
    rateLimit: '512k/1M', sharedUsers: null, expire: 'remove', validity: '1h', price: 500, lockMac: true,
    script: 'mikhmon', monitored: true, isDefault: false
  })
  expect(await named(1, 'default')).toMatchObject({ isDefault: true, price: null, script: 'none', monitored: false })
  expect(JSON.stringify(hotspots.get(1))).toBe(before)
})

test('create écrit le profil et sa tâche de surveillance', async () => {
  expect(await svc.create(2, day)).toMatchObject({ ...day, script: 'tapakila', monitored: true })
  expect(hotspots.get(2)!.schedulers[0]).toMatchObject({
    name: '1-Jour', comment: 'Monitor Profile 1-Jour', policy: 'read,write', interval: '00:02:00'
  })
  expect(audit.recent(1)[0]).toMatchObject({ action: 'profile.create', detail: '1-Jour (Cyber 2)' })
})

test('create sans expiration : aucune tâche', async () => {
  await svc.create(2, { ...day, expire: 'none', validity: '' })
  expect(hotspots.get(2)!.schedulers).toEqual([])
})

test('create refuse un nom déjà pris', async () => {
  await expect(svc.create(1, { ...day, name: '1-Heure' })).rejects.toMatchObject({ code: 'PROFILE_EXISTS' })
})

test('create : tâche refusée, aucun profil créé ; profil refusé, aucune tâche laissée', async () => {
  refuse = refuses('/system/scheduler/add', 'not enough permissions (9)')
  await expect(svc.create(2, day)).rejects.toMatchObject({ code: 'ROUTER_FORBIDDEN' })
  expect(hotspots.get(2)!.profiles).toHaveLength(1)
  refuse = refuses('/ip/hotspot/user/profile/add', 'invalid value')
  await expect(svc.create(2, day)).rejects.toMatchObject({ code: 'ROUTER_TRAP' })
  expect(hotspots.get(2)!.schedulers).toEqual([])
})

test('update garde le pool, la file parente et le second prix, et reprend la tâche au nouveau nom', async () => {
  const { id } = (await named(1, '1-Heure'))!
  const view = await svc.update(1, id, { ...day, name: '2-Heures', validity: '2h', price: 800 })
  expect(view).toMatchObject({ id, name: '2-Heures', price: 800, script: 'tapakila', monitored: true })
  const row = hotspots.get(1)!.profiles.find((p) => p['.id'] === id)!
  expect(row).toMatchObject({ 'address-pool': 'pool1', 'parent-queue': 'hotspot' })
  expect(parseOnLogin(row['on-login']!).secondPrice).toBe('600')
  expect(hotspots.get(1)!.schedulers).toHaveLength(1)
  expect(hotspots.get(1)!.schedulers[0]).toMatchObject({ name: '2-Heures', comment: 'Monitor Profile 2-Heures' })
  expect(audit.recent(1)[0]!.detail).toBe('1-Heure → 2-Heures (Cyber 1)')
})

test('update vers « aucune expiration » retire la tâche', async () => {
  const { id } = (await named(1, '1-Heure'))!
  await svc.update(1, id, { ...day, name: '1-Heure', expire: 'none', validity: '' })
  expect(hotspots.get(1)!.schedulers).toEqual([])
})

test('update : tâche refusée, l’expiration inactive se voit dans la liste', async () => {
  const { id } = await svc.create(2, { ...day, expire: 'none', validity: '' })
  refuse = refuses('/system/scheduler/add', 'not enough permissions (9)')
  await expect(svc.update(2, id, day)).rejects.toMatchObject({ code: 'ROUTER_FORBIDDEN' })
  expect(await named(2, '1-Jour')).toMatchObject({ expire: 'remove-record', monitored: false })
})

test('update : nom pris par un autre, ou profil disparu', async () => {
  const { id } = await svc.create(1, day)
  await expect(svc.update(1, id, { ...day, name: '1-Heure' })).rejects.toMatchObject({ code: 'PROFILE_EXISTS' })
  await expect(svc.update(1, '*FF', day)).rejects.toMatchObject({ code: 'NOT_FOUND' })
})

test('une tâche du même nom qui n’est pas une surveillance n’est jamais touchée', async () => {
  const task = { name: '1-Jour', comment: 'sauvegarde', 'on-event': 'backup' }
  hotspots.set(2, createFakeHotspot({ schedulers: [task] }))
  await expect(svc.create(2, day)).rejects.toMatchObject({ code: 'ROUTER_TRAP' })
  expect(hotspots.get(2)!.schedulers).toHaveLength(1)
  expect(hotspots.get(2)!.schedulers[0]).toMatchObject(task)
})

test('remove refuse un profil utilisé et donne le nombre de tickets', async () => {
  const { id } = (await named(1, '1-Heure'))!
  await expect(svc.remove(1, id)).rejects.toMatchObject({ code: 'PROFILE_IN_USE', detail: '1' })
  hotspots.get(1)!.users.length = 0
  await svc.remove(1, id)
  expect(await named(1, '1-Heure')).toBeUndefined()
  expect(hotspots.get(1)!.schedulers).toEqual([])
  expect(audit.recent(1)[0]).toMatchObject({ action: 'profile.delete', detail: '1-Heure (Cyber 1)' })
})

test('copy : résultat par routeur, jamais d’écrasement', async () => {
  const { id } = (await named(1, '1-Heure'))!
  expect(await svc.copy(1, id, [1, 2, 3, 2])).toEqual([
    { routerId: 2, ok: true },
    { routerId: 3, ok: false, code: 'PROFILE_EXISTS' }
  ])
  expect(await named(2, '1-Heure')).toMatchObject({ price: 500, validity: '1h', monitored: true, script: 'tapakila' })
  expect(hotspots.get(2)!.profiles[1]).not.toHaveProperty('address-pool')
  expect(await named(3, '1-Heure')).toMatchObject({ rateLimit: '9M/9M' })
})

test('copy refuse un profil au nom inutilisable dans un script', async () => {
  hotspots.set(1, createFakeHotspot({ profiles: [{ name: 'a"b' }] }))
  const { id } = (await named(1, 'a"b'))!
  await expect(svc.copy(1, id, [2])).rejects.toMatchObject({ code: 'INVALID_INPUT', detail: 'name' })
})

test('par le vrai protocole : scripts de plusieurs lignes et filtres arrivent intacts', async () => {
  const hotspot = createFakeHotspot({ users: [{ name: 'abc', profile: 'default' }] })
  const router = await startFakeRouter({ handlers: hotspot.handlers })
  const session = await openSession({ host: '127.0.0.1', port: router.port, tls: false, username: 'admin', password: '' })
  try {
    const real = new ProfileService({ audit, routers: { list: () => [], connection: () => session } })
    expect(await real.create(1, day)).toMatchObject({ ...day, monitored: true })
    expect(hotspot.profiles[1]!['on-login']).toContain('\n:local tkUser $user;\n')
    await expect(real.remove(1, hotspot.profiles[0]!['.id']!)).rejects.toMatchObject({ code: 'PROFILE_IN_USE' })
  } finally {
    session.close()
    await router.close()
  }
})
