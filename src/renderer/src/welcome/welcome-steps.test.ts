import { expect, test } from 'vitest'
import type { BatchView, ProfileView, RouterView } from '../../../shared/api'
import { firstBatch, firstTariff, welcomeStep, type Progress } from './welcome-steps'

const router = (patch: Partial<RouterView> = {}): RouterView => ({
  id: 1, name: 'Centre', host: '192.168.88.1', port: 8728, useTls: false, username: 'tapakila', hotspotName: '', currency: '€',
  wifiName: 'Soa WiFi', loginAddress: 'soa.net', createdAt: 'x', updatedAt: 'x', ...patch
})
const profile = (name: string, patch: Partial<ProfileView> = {}): ProfileView => ({
  id: '*1', name, rateLimit: '', sharedUsers: 1, expire: 'remove-record', validity: '1h', price: 0.5, lockMac: false, isDefault: false,
  script: 'tapakila', monitored: true, ...patch
})
const batch = (id: number, patch: Partial<BatchView> = {}): BatchView => ({
  id, routerId: 1, routerName: 'Centre', profile: '1-Heure', quantity: 5, mode: 'code', kind: 'mixed', length: 6, prefix: '', note: '',
  timeLimit: '', dataLimit: null, price: 0.5, currency: '€', validity: '1h', comment: 'vc', createdAt: 'x', cancelledAt: null,
  printedAt: null, created: 5, failed: 0, cancelled: 0, activity: null, lastError: null, ...patch
})
const none: Progress = { router: undefined, profile: undefined, batch: undefined }

test('les étapes se suivent : routeur, nom du Wi-Fi, tarif, codes, impression', () => {
  expect(welcomeStep(none)).toEqual({ order: 0, done: 0, action: 'router', route: { page: 'settings', section: 'routers' } })
  const bare = { ...none, router: router({ wifiName: ' ' }) }
  expect(welcomeStep(bare)).toEqual({ order: 1, done: 0, action: 'wifi', route: { page: 'settings', section: 'tickets' } })
  const ready = { ...none, router: router() }
  expect(welcomeStep(ready)).toEqual({ order: 2, done: 1, action: 'tariff', route: { page: 'profiles' } })
  const priced = { ...ready, profile: profile('1-Heure') }
  expect(welcomeStep(priced)).toEqual({ order: 3, done: 2, action: 'codes', route: { page: 'tickets', open: 'generate' } })
  expect(welcomeStep({ ...priced, batch: batch(1) })).toEqual({ order: 4, done: 3, action: 'print', route: { page: 'tickets', open: 'print' } })
})

test('venu de Mikhmon : un tarif déjà sur le routeur compte, l’étape est sautée', () => {
  const tariff = firstTariff([profile('default', { isDefault: true, price: null, expire: 'none' }), profile('1-Jour', { script: 'mikhmon' })])
  expect(tariff?.name).toBe('1-Jour')
  expect(welcomeStep({ ...none, router: router(), profile: tariff }).action).toBe('codes')
})

test('tarif sans prix, ou qui n’expirerait jamais : l’étape reste à faire', () => {
  expect(firstTariff([profile('a', { price: null }), profile('b', { monitored: false })])).toBeUndefined()
  expect(firstTariff([profile('libre', { expire: 'none', monitored: false })])?.name).toBe('libre')
  expect(firstTariff(null)).toBeUndefined()
})

test('lot : le premier dont l’envoi est fini, jamais un lot annulé ou en cours', () => {
  expect(firstBatch([batch(3, { activity: 'sending' }), batch(2, { cancelledAt: 'x' }), batch(1)])?.id).toBe(1)
  expect(firstBatch([batch(1, { created: 0 })])).toBeUndefined()
  // Une étape déjà faite ne se défait pas si le routeur ne répond plus.
  expect(welcomeStep({ router: router(), profile: undefined, batch: batch(1) }).action).toBe('print')
})
