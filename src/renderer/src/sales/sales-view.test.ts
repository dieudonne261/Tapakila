import { expect, test } from 'vitest'
import { bucketLabel, bucketTitle, changeText, compareLabel, missingRouters, shownBuckets, soldAtText } from './sales-view'

test('évolution', () => {
  expect([[112, 100], [50, 100], [100, 100], [5, 0], [0, 10]].map(([a, b]) => changeText(a!, b!))).toEqual([
    '+12 %', '−50 %', '0 %', null, '−100 %'
  ])
  expect(compareLabel('day', true)).toBe('Hier à la même heure')
  expect(compareLabel('month', false)).toBe('Mois précédent')
})

test('colonnes : heures utiles d’un jour, jours entiers sinon', () => {
  const day = Array.from({ length: 24 }, (_, h) => ({ name: String(h).padStart(2, '0'), count: h === 6 || h === 21 ? 1 : 0, amount: 0 }))
  expect(shownBuckets('day', day).map((b) => b.name)).toEqual(day.slice(6, 22).map((b) => b.name))
  expect(shownBuckets('day', day.map((b) => ({ ...b, count: 0 })))).toHaveLength(10)
  expect(shownBuckets('week', day.slice(0, 7))).toHaveLength(7)
})

test('textes', () => {
  expect(bucketLabel('day', '09')).toBe('9 h')
  expect(bucketLabel('month', '2026-12-04')).toBe('4')
  expect(bucketLabel('week', '2026-12-21')).toBe('lun. 21')
  expect(bucketTitle('week', '2026-12-24')).toBe('jeudi 24 décembre')
  expect(soldAtText('2026-12-24T09:05:07')).toBe('24/12/2026 09:05')
})

test('routeurs hors ligne concernés par le rapport', () => {
  const routers = [{ id: 1, name: 'A' }, { id: 2, name: 'B' }]
  expect(missingRouters(routers, (id) => id === 1, null)).toEqual(['B'])
  expect(missingRouters(routers, (id) => id === 1, 1)).toEqual([])
})
