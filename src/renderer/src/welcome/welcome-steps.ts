// Logique sans React de la fenêtre de bienvenue : ce qui est fait, et ce qu'il reste à faire.
import type { BatchView, ProfileView, RouterView } from '../../../shared/api'
import type { Route } from '../shell/routes'

export interface Progress {
  router: RouterView | undefined
  profile: ProfileView | undefined
  batch: BatchView | undefined
}

export type WelcomeAction = 'router' | 'wifi' | 'tariff' | 'codes' | 'print'

export interface WelcomeStep {
  /** Avancement, de 0 à 4 : la fenêtre revient quand il augmente. */
  order: number
  /** Étapes cochées, sur trois : le routeur ne compte qu'avec le nom de son Wi-Fi. */
  done: number
  action: WelcomeAction
  route: Route
}

const STEPS: readonly Omit<WelcomeStep, 'order'>[] = [
  { done: 0, action: 'router', route: { page: 'settings', section: 'routers' } },
  { done: 0, action: 'wifi', route: { page: 'settings', section: 'tickets' } },
  { done: 1, action: 'tariff', route: { page: 'profiles' } },
  { done: 2, action: 'codes', route: { page: 'tickets', open: 'generate' } },
  { done: 3, action: 'print', route: { page: 'tickets', open: 'print' } }
]

export function welcomeStep({ router, profile, batch }: Progress): WelcomeStep {
  const wifi = router !== undefined && router.wifiName.trim() !== '' && router.loginAddress.trim() !== ''
  const order = router === undefined ? 0 : !wifi ? 1 : batch !== undefined ? 4 : profile !== undefined ? 3 : 2
  return { order, ...STEPS[order]! }
}

/** Premier tarif avec lequel des tickets peuvent être générés ; ceux de Mikhmon comptent. */
export function firstTariff(profiles: readonly ProfileView[] | null): ProfileView | undefined {
  return profiles?.find((p) => p.price !== null && (p.expire === 'none' || p.monitored))
}

/** Lot le plus récent dont l'envoi est fini. */
export function firstBatch(batches: readonly BatchView[] | null): BatchView | undefined {
  return batches?.find((b) => b.created > 0 && b.activity === null && b.cancelledAt === null)
}
