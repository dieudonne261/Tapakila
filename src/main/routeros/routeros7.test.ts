// Ce qui change avec RouterOS 7, essayé à travers le vrai client et un faux routeur.
import { afterEach, expect, test, vi } from 'vitest'
import type { ProfileInput, RouterStatus } from '../../shared/api'
import { AuditService } from '../audit/audit-service'
import { AppError } from '../errors'
import { nullLogger } from '../logger'
import { ProfileService } from '../profiles/profile-service'
import { probe } from '../routers/router-connection'
import { RouterRepository } from '../routers/router-repository'
import { SalesRepository } from '../sales/sales-repository'
import { SalesSync } from '../sales/sales-sync'
import { migratedDb } from '../testing/db'
import { openSession, type RouterOsSession } from './client'
import { routerError } from './errors'
import { createFakeHotspot, type FakeHotspot, type FakeHotspotSeed } from './testing/fake-hotspot'
import { startFakeRouter, type FakeRouter } from './testing/fake-router'

const profile: ProfileInput = {
  name: '1-Jour', rateLimit: '1M/2M', sharedUsers: 1, expire: 'remove-record', validity: '1d', price: 1500, lockMac: false
}
let router: FakeRouter
let session: RouterOsSession

async function connect(seed: FakeHotspotSeed): Promise<{ hotspot: FakeHotspot; profiles: ProfileService }> {
  const hotspot = createFakeHotspot(seed)
  router = await startFakeRouter({ version: '7.26 (stable)', handlers: hotspot.handlers })
  session = await openSession({ host: '127.0.0.1', port: router.port, tls: false, username: 'admin', password: '' })
  const profiles = new ProfileService({
    routers: { list: () => [{ id: 1, name: 'Cyber' }], connection: () => session },
    audit: new AuditService(migratedDb())
  })
  return { hotspot, profiles }
}

afterEach(async () => {
  session.close()
  await router.close()
})

test('routeur maison neuf : le test de connexion donne la commande, aucun profil sans expiration n’est créé', async () => {
  const { hotspot, profiles } = await connect({ v7: { hotspot: 'no', scheduler: 'no' } })
  const unlock = '/system/device-mode/update hotspot=yes scheduler=yes'
  expect(await probe(session)).toMatchObject({ version: '7.26 (stable)', unlock })
  await expect(profiles.create(1, profile)).rejects.toMatchObject({ code: 'ROUTER_DEVICE_MODE', detail: unlock })
  expect([hotspot.schedulers.length, hotspot.profiles.length]).toEqual([0, 1])
})

test('mode « basic » : seul le hotspot est à débloquer', async () => {
  await connect({ v7: { hotspot: 'no', scheduler: 'yes' } })
  expect((await probe(session)).unlock).toBe('/system/device-mode/update hotspot=yes')
})

test('profil déjà là sur un routeur bloqué : la modification est refusée sans rien changer', async () => {
  const { hotspot, profiles } = await connect({
    v7: { hotspot: 'yes', scheduler: 'no' }, profiles: [{ name: '1-Jour', 'rate-limit': '5M/5M', 'on-login': '' }]
  })
  const id = hotspot.profiles.find((p) => p['name'] === '1-Jour')!['.id']!
  await expect(profiles.update(1, id, profile)).rejects.toMatchObject({ code: 'ROUTER_DEVICE_MODE' })
  expect(hotspot.profiles.find((p) => p['.id'] === id)).toMatchObject({ 'rate-limit': '5M/5M', 'on-login': '' })
})

test('routeur débloqué : profil créé avec sa tâche active, listes vides comprises', async () => {
  const { profiles } = await connect({ v7: { hotspot: 'yes', scheduler: 'yes' } })
  expect((await probe(session)).unlock).toBeNull()
  expect(await session.run('/ip/hotspot/active/print')).toEqual([])
  expect(await profiles.create(1, profile)).toMatchObject({ name: '1-Jour', monitored: true, price: 1500 })
})

test('RouterOS 6 : le mode de l’appareil n’existe pas, rien n’est bloqué', async () => {
  const { profiles } = await connect({})
  expect((await probe(session)).unlock).toBeNull()
  expect(await profiles.create(1, profile)).toMatchObject({ monitored: true })
})

test('ventes d’un RouterOS 7 : dates en chiffres, lues par le vrai client', async () => {
  const sold = ['2026-12-24', '10:15:00', 'abc', 1500, '10.5.50.9', 'A4:5E:60:0C:1B:09', '1d', '1-Jour', 'vc-1'].join('-|-')
  await connect({
    v7: { hotspot: 'yes', scheduler: 'yes' }, clock: { date: '2026-12-24', time: '15:00:00' },
    scripts: [{ name: sold, source: '2026-12-24', comment: 'mikhmon' }]
  })
  const db = migratedDb()
  new RouterRepository(db).insert({
    name: 'Cyber', host: '127.0.0.1', port: router.port, useTls: false, username: 'admin', passwordEnc: Buffer.from('x'), hotspotName: '', currency: '€'
  })
  const online = { id: 1, state: 'online' } as RouterStatus
  const sync = new SalesSync({
    repo: new SalesRepository(db),
    routers: { list: () => [{ id: 1, name: 'Cyber', currency: '€' }], statuses: () => [online], connection: () => session, on: () => undefined },
    batches: { batchOf: () => undefined },
    logger: nullLogger
  })
  sync.start()
  await vi.waitFor(() =>
    expect(db.prepare('select code, price, currency, sold_at as soldAt from sales').all()).toEqual([
      { code: 'abc', price: 1500, currency: '€', soldAt: '2026-12-24T10:15:00' }
    ])
  )
  await sync.stop()
})

test('refus du mode de l’appareil au milieu d’une commande : même explication', () => {
  expect(routerError(new AppError('ROUTER_TRAP', 'failure: not allowed by device-mode'))).toMatchObject({ code: 'ROUTER_DEVICE_MODE' })
  expect(routerError(new AppError('ROUTER_TRAP', 'no such item'))).toMatchObject({ code: 'ROUTER_TRAP' })
})
