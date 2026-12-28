import { expect, test } from 'vitest'
import type { AuthState, UiSettings } from '../../../shared/api'
import { morphBetween, phaseOf } from './phase'

const auth = (patch: Partial<AuthState>): AuthState => ({ hasAccount: true, unlocked: true, managerName: 'Soa', retryAfterMs: 0, ...patch })
const settings = (patch: Partial<UiSettings> = {}): UiSettings => ({
  mica: true, businessName: 'Cyber Soa', currency: 'Ar', theme: 'system', ticketContact: '', seenVersion: '', ...patch
})

test('premier lancement : compte, puis commerce, puis application', () => {
  expect(phaseOf(auth({ hasAccount: false, unlocked: false }), settings({ businessName: '', currency: '' }))).toBe('setup')
  expect(phaseOf(auth({}), settings({ businessName: '', currency: '' }))).toBe('business')
  expect(phaseOf(auth({}), settings())).toBe('app')
})

test('fermeture au milieu : le mot de passe d’abord, puis le commerce qui manque', () => {
  expect(phaseOf(auth({ unlocked: false }), settings({ currency: '' }))).toBe('login')
  expect(phaseOf(auth({}), settings({ currency: '' }))).toBe('business')
})

test('rien n’est montré tant que l’état n’est pas connu', () => {
  expect(phaseOf(null, settings())).toBeNull()
  expect(phaseOf(auth({}), null)).toBeNull()
})

test('chaque passage a son geste', () => {
  expect(morphBetween('opening', 'setup')).toBe('open')
  expect(morphBetween('setup', 'business')).toBe('step')
  expect(morphBetween('business', 'app')).toBe('enter')
  expect(morphBetween('login', 'app')).toBe('enter')
  expect(morphBetween('app', 'login')).toBe('lock')
  expect(morphBetween('app', 'opening')).toBe('close')
})
