import { expect, test } from 'vitest'
import type { ActiveClient } from '../../../shared/api'
import { dataText } from '../../../shared/format'
import { byTimeLeft, filterClients, profilesOf, shortDuration, timeLeftText } from './active-list'

const client = (patch: Partial<ActiveClient>): ActiveClient => ({
  id: '*1', user: 'x7k2mp', profile: '1-Jour', address: '10.5.50.21', mac: 'A4:5E:60:00:00:01', uptime: 0, received: 0,
  sent: 0, timeLeft: null, ...patch
})

test('durées courtes', () => {
  expect([0, 45, 300, 8040, 7200, 273600, 90061].map(shortDuration)).toEqual([
    '0 s', '45 s', '5 min', '2 h 14 min', '2 h', '3 j 4 h', '1 j 1 h'
  ])
  expect(timeLeftText(0)).not.toBe(timeLeftText(null))
})

test('données', () => {
  expect([0, 5000, 350 * 1024 ** 2, 1.5 * 1024 ** 3].map(dataText)).toEqual(['0 Ko', '5 Ko', '350 Mo', '1,5 Go'])
})

test('tri : bientôt fini d’abord, sans fin en dernier', () => {
  const list = [null, 500, 0, null, 60].map((timeLeft) => ({ timeLeft }))
  expect(list.sort(byTimeLeft).map((c) => c.timeLeft)).toEqual([0, 60, 500, null, null])
})

test('recherche par code, IP ou MAC, avec le filtre de profil', () => {
  const list = [client({}), client({ user: 'abc', profile: '1-Heure', mac: 'B0:00:00:00:00:02' }), client({ user: 'T', profile: null })]
  const users = (search: string, profile = ''): string[] => filterClients(list, search, profile).map((c) => c.user)
  expect(users('')).toHaveLength(3)
  expect(users(' X7K ')).toEqual(['x7k2mp'])
  expect(users('b0-00')).toEqual(['abc'])
  expect(users('50.21', '1-Heure')).toEqual(['abc'])
  expect(profilesOf(list)).toEqual(['1-Heure', '1-Jour'])
})
