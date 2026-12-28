import { useEffect, useState } from 'react'
import type { RouterView } from '../../../shared/api'
import { api } from '../api'

// Liste partagée : un enregistrement dans Réglages rafraîchit aussi la barre du haut et le tableau de bord.
let cache: RouterView[] = []
const listeners = new Set<(routers: RouterView[]) => void>()

/** Liste imposée d'un coup : passage aux données d'exemple, et retour. */
export function primeRouters(routers: RouterView[]): void {
  cache = routers
  for (const listener of listeners) listener(cache)
}

async function reloadRouters(): Promise<void> {
  const res = await api.routers.list()
  if (res.ok) primeRouters(res.value)
}

export function useRouters(): { routers: RouterView[]; reload(): Promise<void> } {
  const [routers, setRouters] = useState(cache)
  useEffect(() => {
    listeners.add(setRouters)
    void reloadRouters()
    return () => {
      listeners.delete(setRouters)
    }
  }, [])
  return { routers, reload: reloadRouters }
}
