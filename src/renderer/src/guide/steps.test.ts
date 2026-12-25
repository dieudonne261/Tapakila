import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { expect, test } from 'vitest'
import { guideSteps } from '../../../shared/i18n/fr-guide'
import { entryStep, isPageEnd, onRoute, STEPS, stepIndex } from './steps'

const root = join(import.meta.dirname, '..')
const sources = readdirSync(root, { recursive: true, encoding: 'utf8' })
  .filter((f) => f.endsWith('.tsx'))
  .map((f) => readFileSync(join(root, f), 'utf8'))
  .join('\n')
const ids = STEPS.map((s) => s.id as string)
/** Étiquettes posées dans les écrans : textes entre guillemets des lignes qui parlent du guide. */
const anchors = new Set(
  sources
    .split('\n')
    .filter((line) => /guide/i.test(line))
    .flatMap((line) => [...line.replace(/\bt\([^)]*\)/g, '').matchAll(/["']([a-z]+\.[a-zA-Z]+)["']/g)].map((m) => m[1]))
    .filter((id) => !/^(guide|tapakila)\./.test(id ?? ''))
)

test('une étape par texte, dans le même ordre, sans doublon', () => {
  const texts = Object.entries(guideSteps).flatMap(([page, steps]) => Object.keys(steps).map((name) => `${page}.${name}`))
  expect(ids).toEqual(texts)
  expect(new Set(ids).size).toBe(112)
})

test('chaque étape a sa voix, et aucune voix ne traîne', () => {
  const voices = readdirSync(join(import.meta.dirname, 'voix')).filter((f) => f.endsWith('.ogg'))
  expect(voices.map((f) => f.slice(0, -4)).sort()).toEqual([...ids].sort())
})

test('chaque étape désigne un composant de l’écran', () => {
  // L'accueil et la fin n'en montrent aucun ; les pages entières sont posées par AppShell.
  expect(STEPS.filter((s) => s.free).map((s) => s.id)).toEqual(['window.welcome', 'settings.end'])
  expect(STEPS.filter((s) => !s.free && !s.id.endsWith('.page') && !anchors.has(s.id)).map((s) => s.id)).toEqual([])
  // Et aucune étiquette mal écrite.
  const controls = STEPS.flatMap((s) => [s.tab, s.opener])
  expect([...anchors].filter((a) => !ids.includes(a!) && !controls.includes(a))).toEqual([])
})

test('le guide n’appuie que sur des onglets et des boutons marqués pour lui', () => {
  const pressed = [...new Set(STEPS.flatMap((s) => [s.tab, s.opener]).filter((c) => c !== undefined))]
  // Rien d'autre n'est marqué : un bouton qui agit (déconnecter, supprimer) ne doit jamais l'être.
  const marked = [...sources.matchAll(/data-guide-go=(?:"|\{[^}]*')([a-z]+\.[a-zA-Z]+)/g)].map((m) => m[1])
  expect([...new Set(marked)].sort()).toEqual([...pressed].sort())
  for (const word of ['disconnect', 'disable', 'reset', 'cancel', 'remove', 'toggle', 'final', 'resume']) {
    expect(marked.some((m) => m?.endsWith(`.${word}`)), word).toBe(false)
  }
})

test('la première fois, la visite commence par la fenêtre ; ensuite, par la page ouverte', () => {
  expect(STEPS[entryStep({ page: 'tickets' }, true)]?.id).toBe('window.welcome')
  expect(STEPS[entryStep({ page: 'tickets' }, false)]?.id).toBe('tickets.page')
  expect(STEPS[entryStep({ page: 'network' }, false)]?.id).toBe('network.access')
  expect(STEPS[entryStep({ page: 'settings', section: 'home' }, false)]?.id).toBe('settings.business')
  expect(STEPS[entryStep({ page: 'settings', section: 'account' }, false)]?.id).toBe('settings.account')
})

test('la visite s’arrête à la fin de chaque page', () => {
  const ends = STEPS.filter((_s, i) => isPageEnd(i)).map((s) => s.id)
  expect(ends).toHaveLength(11)
  expect(ends.at(0)).toBe('window.guide')
  expect(ends.at(-1)).toBe('settings.end')
})

test('une étape sait si l’écran montre déjà sa page', () => {
  const step = (id: string) => STEPS[stepIndex(id)]!
  expect(onRoute(step('window.menu'), { page: 'cash' })).toBe(true)
  expect(onRoute(step('cash.page'), { page: 'cash' })).toBe(true)
  expect(onRoute(step('cash.page'), { page: 'sales' })).toBe(false)
  expect(onRoute(step('settings.account'), { page: 'settings', section: 'home' })).toBe(false)
  expect(onRoute(step('settings.updates'), { page: 'settings' })).toBe(true)
  expect(stepIndex('rien.du.tout')).toBe(-1)
})
