import { expect, test } from 'vitest'
import { amountRule, CURRENCIES, numberText, parseAmount, wholeOnly } from './currency'

test('devises sans centimes : écriture libre, majuscules ou non', () => {
  for (const currency of ['Ar', 'ar', 'FCFA', 'F CFA', ' xof ', 'GNF']) expect(wholeOnly(currency)).toBe(true)
  for (const currency of ['€', '$', 'DH', 'DT', 'CHF', 'inconnue']) expect(wholeOnly(currency)).toBe(false)
})

test('montants saisis comme on les écrit', () => {
  for (const text of ['20000', '20 000', ' 20\u00a0000 ', '20\u202f000 Ar', '20.000', '20000ar']) expect(parseAmount(text, 'Ar')).toBe(20_000)
  expect(parseAmount('0', 'Ar')).toBe(0)
  for (const text of ['', ' ', '-5', '12,5', '1.5', '2 00', 'abc', '1e3', '2000000000', 'Ar']) expect(parseAmount(text, 'Ar')).toBeNull()
})

test('centimes : virgule ou point, deux chiffres au plus ; un point suivi de trois chiffres sépare les milliers', () => {
  expect(['12,50', '12.5', '12,5 €', '1 500,05', '1.500'].map((text) => parseAmount(text, '€'))).toEqual([12.5, 12.5, 12.5, 1500.05, 1500])
  for (const text of ['1,500', '12,505', ',5', '12,']) expect(parseAmount(text, '€')).toBeNull()
  // Devise pas encore choisie : le texte n'est pas rogné.
  expect(parseAmount('25', '')).toBe(25)
})

test('montant montré, puis relu sans changer', () => {
  expect([1500, 0.5, 1500.05].map((n) => numberText(n).replace(/\s/g, ' '))).toEqual(['1 500', '0,50', '1 500,05'])
  for (const n of [0, 0.5, 12.05, 1500, 1_234_567.89]) expect(parseAmount(numberText(n), '€')).toBe(n)
  expect(amountRule('Ar')).not.toBe(amountRule('€'))
  for (const currency of CURRENCIES) expect(currency.length).toBeLessThanOrEqual(8)
})
