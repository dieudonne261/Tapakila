import { expect, test } from 'vitest'
import { bucketKeys, isDay, localIso, neighbour, periodOf } from './periods'

const NOW = '2026-12-24T15:00:00'

test('jour en cours : comparé à hier à la même heure', () => {
  expect(periodOf('day', '2026-12-24', NOW)).toEqual({
    from: '2026-12-24T00:00:00', to: '2026-12-25T00:00:00', previousFrom: '2026-12-23T00:00:00',
    previousTo: '2026-12-23T15:00:00', current: true
  })
  expect(periodOf('day', '2026-12-20', NOW)).toMatchObject({ previousTo: '2026-12-20T00:00:00', current: false })
})

test('semaine du lundi au dimanche, même à cheval sur deux années', () => {
  expect(periodOf('week', '2026-12-24', NOW)).toMatchObject({ from: '2026-12-21T00:00:00', to: '2026-12-28T00:00:00' })
  expect(periodOf('week', '2027-01-03', NOW)).toMatchObject({ from: '2026-12-28T00:00:00', to: '2027-01-04T00:00:00' })
  expect(bucketKeys('week', periodOf('week', '2027-01-03', NOW))).toHaveLength(7)
})

test('mois : longueurs différentes', () => {
  const march = periodOf('month', '2027-03-31', '2027-03-31T12:00:00')
  // Février est fini avant le 31 : comparaison au mois entier.
  expect(march).toMatchObject({ from: '2027-03-01T00:00:00', previousFrom: '2027-02-01T00:00:00', previousTo: '2027-03-01T00:00:00' })
  expect(bucketKeys('month', periodOf('month', '2028-02-10', NOW))).toHaveLength(29)
  expect(bucketKeys('day', march)).toHaveLength(24)
})

test('période voisine et jours valides', () => {
  expect(neighbour('month', '2026-12-31', 1)).toBe('2027-01-01')
  expect(neighbour('month', '2026-03-31', -1)).toBe('2026-02-01')
  expect(neighbour('week', '2026-12-24', -1)).toBe('2026-12-14')
  expect(neighbour('day', '2026-12-31', 1)).toBe('2027-01-01')
  expect(['2026-02-28', '2026-02-30', '2026-2-3', 'x'].map(isDay)).toEqual([true, false, false, false])
  expect(localIso(new Date(2026, 11, 24, 15, 0, 0))).toBe(NOW)
})
