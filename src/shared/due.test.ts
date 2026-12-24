import { expect, test } from 'vitest'
import { addMonths, daysUntil, dueState, nextDue } from './due'

test('mois plus court : dernier jour, puis retour au jour voulu', () => {
  expect(addMonths('2027-01-31', 1, 31)).toBe('2027-02-28')
  expect(addMonths('2027-02-28', 1, 31)).toBe('2027-03-31')
  expect(addMonths('2028-01-31', 1, 31)).toBe('2028-02-29')
  expect(addMonths('2026-12-24', 1, 24)).toBe('2027-01-24')
  expect(addMonths('2026-12-24', 12, 24)).toBe('2027-12-24')
})

test('échéance suivante : depuis l’ancienne, sauf abonné suspendu et en retard', () => {
  const due = { dueOn: '2026-12-10', dueDay: 10 }
  expect(nextDue({ ...due, suspended: false }, 1, '2026-12-24')).toEqual({ dueOn: '2027-01-10', dueDay: 10 })
  expect(nextDue({ ...due, suspended: true }, 1, '2026-12-24')).toEqual({ dueOn: '2027-01-24', dueDay: 24 })
  // Suspendu avant la fin d'un mois payé : ce qui reste n'est pas perdu.
  expect(nextDue({ dueOn: '2026-12-30', dueDay: 30, suspended: true }, 1, '2026-12-24')).toEqual({ dueOn: '2027-01-30', dueDay: 30 })
})

test('état : le jour même n’est pas un retard', () => {
  const state = (dueOn: string) => dueState(dueOn, '2026-12-24')
  expect([state('2026-12-23'), state('2026-12-24'), state('2026-12-27'), state('2026-12-28')]).toEqual(['late', 'soon', 'soon', 'ok'])
  expect(daysUntil('2027-01-01', '2026-12-24')).toBe(8)
  expect(daysUntil('2026-12-20', '2026-12-24')).toBe(-4)
})
