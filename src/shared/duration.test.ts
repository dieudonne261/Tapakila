import { expect, test } from 'vitest'
import { durationSeconds } from './duration'

test('durées RouterOS en secondes', () => {
  expect(durationSeconds('30m')).toBe(1800)
  expect(durationSeconds('1d')).toBe(86400)
  expect(durationSeconds('1w2d')).toBe(9 * 86400)
  expect(durationSeconds(' 2H30M ')).toBe(9000)
})

test('durée vide, nulle ou mal écrite', () => {
  for (const text of ['', '0d', '1', 'd', '1 d', '1d00:00:00', '-1d', '1h1d']) expect(durationSeconds(text)).toBeNull()
})
