import { expect, test } from 'vitest'
import type { CashSession } from '../../../shared/api'
import { cashLines, gapText } from '../../../shared/format'
import { checkClose, checkMove } from './cash-view'

const AR = { expected: 10_000, currency: 'Ar' }

test('clôture : écart calculé dès la saisie, commentaire demandé seulement s’il y a un écart', () => {
  const form = { counted: '', unused: '', comment: '' }
  expect(checkClose(form, AR)).toMatchObject({ gap: null, input: null, errors: { counted: expect.any(String) } })
  expect(checkClose({ ...form, counted: '10 000' }, AR)).toEqual({
    gap: 0, total: 10_000, errors: {}, input: { counted: 10_000, unused: 0, comment: '', expected: 10_000 }
  })
  expect(checkClose({ ...form, counted: '9 000' }, AR)).toMatchObject({ gap: -1000, input: null, errors: { comment: expect.any(String) } })
  expect(checkClose({ counted: '9000', unused: '500', comment: ' monnaie ' }, AR)).toMatchObject({
    gap: -1500, input: { comment: 'monnaie', unused: 500 }
  })
  expect(checkClose({ ...form, counted: '9000', unused: 'x' }, AR)).toMatchObject({ gap: null, input: null, errors: { unused: expect.any(String) } })
})

test('clôture : attendu et écart montrés ensemble, même avant le commentaire', () => {
  expect(checkClose({ counted: '9000', unused: '500', comment: '' }, AR)).toMatchObject({ gap: -1500, total: 10_500, input: null })
  expect(checkClose({ counted: '', unused: '500', comment: '' }, AR)).toMatchObject({ gap: null, total: 10_500 })
})

test('caisse en euros : centimes comptés sans faux écart', () => {
  const session = { expected: 10.1, currency: '€' }
  expect(checkClose({ counted: '10,30', unused: '0,20', comment: '' }, session)).toMatchObject({
    gap: 0, total: 10.3, input: { counted: 10.3, unused: 0.2 }
  })
  expect(checkClose({ counted: '12,5', unused: '', comment: '' }, AR).errors).toHaveProperty('counted')
  expect(checkMove('in', { amount: '0,50', reason: 'Copie' }, '€').input).toMatchObject({ amount: 0.5 })
})

test('mouvement : montant au-dessus de zéro, motif obligatoire', () => {
  expect(checkMove('in', { amount: '3 000', reason: ' Photocopies ' }, 'Ar')).toEqual({
    errors: {}, input: { kind: 'in', amount: 3000, reason: 'Photocopies' }
  })
  expect(checkMove('out', { amount: '0', reason: 'x' }, 'Ar')).toMatchObject({
    input: null, errors: { amount: expect.any(String), reason: expect.any(String) }
  })
})

test('lignes du calcul : retard et tickets déjà payés montrés seulement s’il y en a', () => {
  const session: CashSession = {
    id: 1, currency: 'Ar', openedAt: 'x', float: 100, sales: { count: 2, amount: 3000 }, late: { count: 0, amount: 0 }, entries: 0, exits: 0,
    carried: 0, expected: 3100, movements: []
  }
  expect(cashLines(session).map((l) => l.key)).toEqual(['float', 'sales', 'entries', 'exits'])
  const full = cashLines({ ...session, late: { count: 1, amount: 1500 }, carried: 500 })
  expect(full.map((l) => l.key)).toContain('carried')
  expect(full[1]!.label).toContain('dont 1 lues en retard')
  expect([gapText(0, 'Ar'), gapText(-5, 'Ar'), gapText(5, 'Ar')]).toEqual(['Aucun écart', 'Manque de 5 Ar', 'Surplus de 5 Ar'])
})
