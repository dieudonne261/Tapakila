import { expect, test } from 'vitest'
import { version } from '../../../../package.json'
import { NEWS, newsSince } from './news'

test('après une mise à jour : les nouveautés pas encore vues, une seule fois', () => {
  expect(newsSince('0.2.0', '0.3.0')?.version).toBe('0.3.0')
  expect(newsSince('0.3.0', '0.3.0')).toBeNull()
  // Une version sautée : ses nouveautés sont montrées quand même.
  expect(newsSince('0.2.0', '0.3.4')?.version).toBe('0.3.0')
  expect(newsSince('0.3.0', '0.3.4')).toBeNull()
  // Comparaison des nombres, pas du texte.
  expect(newsSince('0.10.0', '0.10.1')).toBeNull()
})

test('retour à une version plus ancienne, ou réglage illisible : rien', () => {
  expect(newsSince('0.4.0', '0.3.0')).toBeNull()
  expect(newsSince('', '0.3.0')).toBeNull()
  expect(newsSince('abc', '0.3.0')).toBeNull()
})

test('aucune nouveauté annoncée pour une version qui n’existe pas encore ; trois au plus', () => {
  for (const news of NEWS) {
    expect(newsSince('0.0.1', version), news.version).not.toBeNull()
    expect(news.items.length).toBeLessThanOrEqual(3)
    expect(new Set(news.items.map((item) => item.zone)).size).toBe(news.items.length)
  }
})
