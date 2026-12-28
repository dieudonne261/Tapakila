// Début et fin de la visite avec données d'exemple.
import { flushSync } from 'react-dom'
import type { TrafficSample } from '../../../shared/api'
import { realApi, replaceWithShop } from '../api'
import { primeRouters } from '../hooks/useRouters'
import { restoreChoice } from '../hooks/useSelectedRouter'
import { createShop, type Shop } from './shop'

let shop: Shop | null = null

/** Sans effet si elle est déjà ouverte. */
export function openShop(currency: string): void {
  if (shop) return
  const next = createShop({ real: realApi, currency })
  shop = next
  // Tout change dans la même image : jamais un routeur d'un côté avec les données de l'autre.
  flushSync(() => {
    replaceWithShop(next.api)
    primeRouters([...next.routers])
  })
}

/** Les vrais routeurs sont relus d'abord : l'écran ne passe pas par « aucun routeur ». */
export async function closeShop(): Promise<void> {
  if (!shop) return
  const res = await realApi.routers.list()
  if (!shop) return
  shop = null
  flushSync(() => {
    replaceWithShop(null)
    primeRouters(res.ok ? res.value : [])
    restoreChoice()
  })
}

/** Session verrouillée pendant la visite : l'écran disparaît, il n'y a rien à relire. */
export function dropShop(): void {
  if (!shop) return
  shop = null
  replaceWithShop(null)
  primeRouters([])
}

/** Étape de la visite : certaines parties de la boutique la suivent. */
export const followTour = (step: string): void => shop?.scene(step)
export const pastTraffic = (): TrafficSample[] => shop?.pastTraffic() ?? []

/**
 * Le gérant a-t-il de quoi illustrer la visite ? Un routeur et un lot de tickets : avant, la plupart des pages seraient
 * vides.
 */
export async function hasOwnData(): Promise<boolean> {
  const routers = await realApi.routers.list()
  if (!routers.ok) return true
  for (const { id } of routers.value) {
    const batches = await realApi.tickets.batches({ routerId: id })
    if (batches.ok && batches.value.some((b) => b.created > 0)) return true
  }
  return false
}
