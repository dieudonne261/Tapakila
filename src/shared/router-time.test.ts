import { expect, test } from 'vitest'
import { parseRouterDate } from './router-time'

test('dates de RouterOS 6 et 7, comparables entre elles', () => {
  expect(parseRouterDate('dec/25/2026 10:00:00')).toBe(Date.UTC(2026, 11, 25, 10))
  expect(parseRouterDate('Jan/01/2027 00:00:05')).toBe(Date.UTC(2027, 0, 1, 0, 0, 5))
  expect(parseRouterDate('2026-12-25 10:00:00')).toBe(Date.UTC(2026, 11, 25, 10))
})

test('tout autre commentaire n’est pas une date', () => {
  for (const text of ['', 'vc-123-12.24.26-cafe', 'dec/25/2026', 'xyz/25/2026 10:00:00', 'dec/25/2026 10:00:00 note']) {
    expect(parseRouterDate(text)).toBeNull()
  }
})
