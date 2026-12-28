import type { AuthState, UiSettings } from '../../../shared/api'
import type { Morph } from './morph'

/** Écran à montrer : création du compte, commerce, connexion, ou l'application. */
export type Phase = 'setup' | 'business' | 'login' | 'app'

/** Geste qui mène d'un écran à l'autre ; `opening` : le film seul, plein cadre. */
export function morphBetween(from: Phase | 'opening', to: Phase | 'opening'): Morph {
  if (to === 'opening') return 'close'
  if (from === 'opening') return 'open'
  if (to === 'app') return 'enter'
  return from === 'app' ? 'lock' : 'step'
}

/** `null` tant que l'état n'est pas connu. Le nom et la devise sont redemandés s'ils manquent encore. */
export function phaseOf(auth: AuthState | null, settings: UiSettings | null): Phase | null {
  if (!auth || !settings) return null
  if (!auth.hasAccount) return 'setup'
  if (!auth.unlocked) return 'login'
  return settings.businessName === '' || settings.currency === '' ? 'business' : 'app'
}
