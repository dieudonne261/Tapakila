import { expect, test } from 'vitest'
import type { RouterStatus, RouterView } from '../../../shared/api'
import { newAlerts, routerAlerts } from './alerts'

const router = { id: 1, name: 'Cyber 1' } as RouterView
const status = (patch: Partial<RouterStatus>): Map<number, RouterStatus> =>
  new Map([
    [
      1,
      {
        id: 1, state: 'online', lastSeenAt: '2026-12-24T08:00:00.000Z', lastError: null, nextRetryAt: null, identity: 'R1',
        version: '6', health: { cpu: 95, memory: 50, uptime: 1, highCpu: false }, ...patch
      }
    ]
  ])
const alerts = (patch: Partial<RouterStatus>) => routerAlerts([router], status(patch))
const highCpu = { health: { cpu: 97, memory: 50, uptime: 1, highCpu: true } }
const offline = { state: 'offline', lastError: 'ROUTER_OFFLINE', health: null } as const

test('processeur chargé et routeur hors ligne', () => {
  expect(alerts({})).toEqual([])
  expect(alerts(highCpu)[0]).toMatchObject({ key: 'cpu:1', text: expect.stringContaining('97') })
  expect(alerts(offline)[0]).toMatchObject({ key: 'offline:1', notify: true })
  // Première connexion en cours : rien à signaler.
  expect(alerts({ state: 'connecting', lastSeenAt: null })).toEqual([])
})

test('une seule annonce par panne, même quand Tapakila réessaie', () => {
  const announced = new Set<string>()
  const announce = (patch: Partial<RouterStatus>) => newAlerts(alerts(patch), announced).length
  expect(announce({})).toBe(0)
  expect(announce(offline)).toBe(1)
  expect(announce({ ...offline, state: 'connecting' })).toBe(0)
  expect(announce(offline)).toBe(0)
  expect(announce({})).toBe(0)
  expect(announce(offline)).toBe(1)
})

test('routeur déjà éteint au démarrage : visible, sans annonce', () => {
  const list = alerts({ ...offline, lastSeenAt: null })
  expect(list).toHaveLength(1)
  expect(newAlerts(list, new Set())).toEqual([])
})
