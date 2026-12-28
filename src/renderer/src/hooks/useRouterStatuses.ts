import { useEffect, useState } from 'react'
import type { RouterStatus } from '../../../shared/api'
import { api, useDemo } from '../api'

/** État de connexion de chaque routeur : lecture initiale, puis événements du processus principal. */
export function useRouterStatuses(): Map<number, RouterStatus> {
  const [statuses, setStatuses] = useState(() => new Map<number, RouterStatus>())
  // La barre de titre et le menu restent à l'écran quand la boutique d'exemple s'ouvre ou se ferme.
  const demo = useDemo()
  useEffect(() => {
    let alive = true
    const off = api.on.routerStatus((status) => setStatuses((m) => new Map(m).set(status.id, status)))
    // Les événements arrivés avant la réponse sont plus anciens qu'elle : la réponse les remplace.
    void api.routers.statuses().then((res) => {
      if (alive && res.ok) setStatuses(new Map(res.value.map((s) => [s.id, s])))
    })
    return () => {
      alive = false
      off()
    }
  }, [demo])
  return statuses
}
