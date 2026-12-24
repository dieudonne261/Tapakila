import { expect, test } from 'vitest'
import type { BatchView } from '../../../shared/api'
import { batchState, emptyTicketForm, isPrintable, mergeBatch, validateTickets, type TicketFormValues } from './ticket-form'

const check = (patch: Partial<TicketFormValues>) => validateTickets({ ...emptyTicketForm(), profile: '1-Jour', ...patch }, 1)

test('réglages par défaut : seul le profil est à choisir', () => {
  expect(Object.keys(validateTickets(emptyTicketForm(), 1).errors)).toEqual(['profile'])
  expect(check({}).input).toEqual({
    routerId: 1, profile: '1-Jour', quantity: 50, mode: 'code', kind: 'mixed', length: 6, prefix: '', note: '',
    timeLimit: '', dataLimit: null
  })
})

test('longueur : le message donne le minimum pour cette quantité', () => {
  expect(check({ kind: 'digits', length: '4', quantity: '500' }).errors.length).toContain('6')
  expect(check({ kind: 'digits', length: '6', quantity: '500' }).input).not.toBeNull()
  expect(check({ length: '4', quantity: 'abc' }).errors).toHaveProperty('quantity')
})

test('limites facultatives', () => {
  expect(check({ time: '90', timeUnit: 'm', data: '1,5', dataUnit: 'gb' }).input).toMatchObject({
    timeLimit: '90m', dataLimit: 1.5 * 1024 ** 3
  })
  for (const time of ['0', 'x', '-1']) expect(check({ time }).errors).toHaveProperty('timeLimit')
  for (const data of ['0', 'x', '-1']) expect(check({ data }).errors).toHaveProperty('dataLimit')
})

const batch: BatchView = {
  id: 1, routerId: 1, routerName: 'Cyber 1', profile: '1-Jour', price: 1500, currency: 'Ar', validity: '1d', quantity: 500,
  mode: 'code', kind: 'mixed', length: 6, prefix: '', note: '', comment: 'vc-123-12.24.26-', timeLimit: '', dataLimit: null,
  createdAt: '2026-12-24T07:00:00.000Z', cancelledAt: null, printedAt: null, created: 320, failed: 0, cancelled: 0, activity: null, lastError: null
}

test('état d’un lot', () => {
  expect(batchState(batch)).toEqual({ state: 'incomplete', text: 'Incomplet : 320 sur 500' })
  expect(batchState({ ...batch, activity: 'sending' }).state).toBe('sending')
  expect(batchState({ ...batch, created: 500 }).state).toBe('ready')
  expect(batchState({ ...batch, created: 3, cancelledAt: 'x' }).text).toContain('3')
  expect(batchState({ ...batch, created: 0, cancelledAt: 'x' }).text).toBe('Annulé')
})

test('lot imprimable', () => {
  expect(isPrintable(batch)).toBe(true)
  for (const patch of [{ created: 0 }, { cancelledAt: 'x' }, { activity: 'sending' as const }]) {
    expect(isPrintable({ ...batch, ...patch })).toBe(false)
  }
})

test('mergeBatch remplace ou ajoute en tête', () => {
  expect(mergeBatch([batch], { ...batch, created: 9 })).toEqual([{ ...batch, created: 9 }])
  expect(mergeBatch([batch], { ...batch, id: 2 }).map((b) => b.id)).toEqual([2, 1])
})
