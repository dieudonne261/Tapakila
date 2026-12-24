import { expect, test } from 'vitest'
import type { CashSession } from '../../../shared/api'
import { cashLines, gapText } from '../../../shared/format'
import { checkClose, checkMove, parseAmount } from './cash-view'

test('montants saisis comme on les écrit', () => {
  for (const text of ['20000', '20 000', ' 20\u00a0000 ', '20\u202f000 Ar', '20.000', '20000ar']) expect(parseAmount(text)).toBe(20_000)
  expect(parseAmount('0')).toBe(0)
  for (const text of ['', ' ', '-5', '12,5', '1.5', '2 00', 'abc', '1e3', '2000000000']) expect(parseAmount(text)).toBeNull()
})

test('clôture : écart calculé dès la saisie, commentaire demandé seulement s’il y a un écart', () => {
  const form = { counted: '', unused: '', comment: '' }
  expect(checkClose(form, 10_000)).toMatchObject({ gap: null, input: null, errors: { counted: expect.any(String) } })
  expect(checkClose({ ...form, counted: '10 000' }, 10_000)).toEqual({
    gap: 0, total: 10_000, errors: {}, input: { counted: 10_000, unused: 0, comment: '', expected: 10_000 }
  })
  expect(checkClose({ ...form, counted: '9 000' }, 10_000)).toMatchObject({ gap: -1000, input: null, errors: { comment: expect.any(String) } })
  expect(checkClose({ counted: '9000', unused: '500', comment: ' monnaie ' }, 10_000)).toMatchObject({
    gap: -1500, input: { comment: 'monnaie', unused: 500 }
  })
  expect(checkClose({ ...form, counted: '9000', unused: 'x' }, 10_000)).toMatchObject({ gap: null, input: null, errors: { unused: expect.any(String) } })
})

test('clôture : attendu et écart montrés ensemble, même avant le commentaire', () => {
  expect(checkClose({ counted: '9000', unused: '500', comment: '' }, 10_000)).toMatchObject({ gap: -1500, total: 10_500, input: null })
  expect(checkClose({ counted: '', unused: '500', comment: '' }, 10_000)).toMatchObject({ gap: null, total: 10_500 })
})

test('mouvement : montant au-dessus de zéro, motif obligatoire', () => {
  expect(checkMove('in', { amount: '3 000', reason: ' Photocopies ' })).toEqual({
    errors: {}, input: { kind: 'in', amount: 3000, reason: 'Photocopies' }
  })
  expect(checkMove('out', { amount: '0', reason: 'x' })).toMatchObject({
    input: null, errors: { amount: expect.any(String), reason: expect.any(String) }
  })
})

test('lignes du calcul : retard et tickets déjà payés montrés seulement s’il y en a', () => {
  const session: CashSession = {
    id: 1, openedAt: 'x', float: 100, sales: { count: 2, amount: 3000 }, late: { count: 0, amount: 0 }, entries: 0, exits: 0,
    carried: 0, expected: 3100, movements: []
  }
  expect(cashLines(session).map((l) => l.key)).toEqual(['float', 'sales', 'entries', 'exits'])
  const full = cashLines({ ...session, late: { count: 1, amount: 1500 }, carried: 500 })
  expect(full.map((l) => l.key)).toContain('carried')
  expect(full[1]!.label).toContain('dont 1 lues en retard')
  expect([gapText(0, 'Ar'), gapText(-5, 'Ar'), gapText(5, 'Ar')]).toEqual(['Aucun écart', 'Manque de 5 Ar', 'Surplus de 5 Ar'])
})
