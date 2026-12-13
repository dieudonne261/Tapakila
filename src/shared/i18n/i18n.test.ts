import { expect, test } from 'vitest'
import { ERROR_CODES } from '../result'
import { errorMessage, t } from './index'

test('t renvoie le texte français', () => {
  expect(t('nav.dashboard')).toBe('Tableau de bord')
})

test('t remplace les paramètres', () => {
  expect(t('errors.TOO_MANY_ATTEMPTS', { seconds: 42 })).toBe("Trop d'essais. Réessayez dans 42 s.")
})

test("chaque code d'erreur a un message", () => {
  for (const code of ERROR_CODES) expect(errorMessage(code)).not.toBe(`errors.${code}`)
})

test('ROUTER_TRAP reprend le message du routeur', () => {
  expect(errorMessage('ROUTER_TRAP', 'no such item')).toBe('Le routeur a refusé la commande : no such item')
})
