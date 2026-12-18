import { expect, test } from 'vitest'
import type { RouterStatus, RouterView } from '../../../shared/api'
import {
  availabilityPercent,
  isFullScreenViewport,
  longDate,
  readFlag,
  routerSummary,
  shortcutAction
} from './shell-logic'

const key = (k: string, mods: Partial<Record<'ctrlKey' | 'shiftKey' | 'altKey' | 'metaKey', boolean>> = {}) => ({
  key: k,
  ctrlKey: false,
  shiftKey: false,
  altKey: false,
  metaKey: false,
  ...mods
})

test('raccourcis de la coquille, comme dans VS Code', () => {
  expect(shortcutAction(key('b', { ctrlKey: true }))).toBe('toggleNav')
  expect(shortcutAction(key('B', { ctrlKey: true }))).toBe('toggleNav')
  expect(shortcutAction(key('l', { ctrlKey: true }))).toBe('lock')
  expect(shortcutAction(key(',', { ctrlKey: true }))).toBe('settings')
  expect(shortcutAction(key('b'))).toBeNull()
  expect(shortcutAction(key('b', { ctrlKey: true, shiftKey: true }))).toBeNull()
  expect(shortcutAction(key('b', { ctrlKey: true, altKey: true }))).toBeNull()
  expect(shortcutAction(key('x', { ctrlKey: true }))).toBeNull()
})

test('préférence enregistrée : valeur par défaut si absente ou illisible', () => {
  expect(readFlag(null, true)).toBe(true)
  expect(readFlag('false', true)).toBe(false)
  expect(readFlag('true', false)).toBe(true)
  expect(readFlag('n/importe', false)).toBe(false)
})

const router = (id: number): RouterView => ({
  id,
  name: `R${id}`,
  host: '10.0.0.' + id,
  port: 8728,
  useTls: false,
  username: 'admin',
  hotspotName: '',
  currency: 'Ar',
  createdAt: '',
  updatedAt: ''
})
const status = (id: number, state: RouterStatus['state']): RouterStatus => ({
  id,
  state,
  lastSeenAt: null,
  lastError: null,
  nextRetryAt: null,
  identity: null,
  version: null
})

test('résumé des routeurs', () => {
  expect(routerSummary([], new Map())).toEqual({ total: 0, online: 0, offline: 0 })
  const statuses = new Map([
    [1, status(1, 'online')],
    [2, status(2, 'offline')],
    [3, status(3, 'connecting')]
  ])
  expect(routerSummary([router(1), router(2), router(3), router(4)], statuses)).toEqual({
    total: 4,
    online: 1,
    offline: 1
  })
})

test('disponibilité : part des routeurs en ligne, arrondie, 0 sans routeur', () => {
  expect(availabilityPercent({ total: 0, online: 0, offline: 0 })).toBe(0)
  expect(availabilityPercent({ total: 5, online: 1, offline: 4 })).toBe(20)
  expect(availabilityPercent({ total: 3, online: 2, offline: 0 })).toBe(67)
})

test('date du jour en toutes lettres, en français', () => {
  expect(longDate(new Date(2026, 9, 23))).toBe('vendredi 23 octobre 2026')
})

test('plein écran : la page occupe tout l’écran', () => {
  expect(isFullScreenViewport({ width: 1536, height: 864 }, { width: 1536, height: 864 })).toBe(true)
  expect(isFullScreenViewport({ width: 1536, height: 816 }, { width: 1536, height: 864 })).toBe(false)
  expect(isFullScreenViewport({ width: 1282, height: 762 }, { width: 1536, height: 864 })).toBe(false)
})
