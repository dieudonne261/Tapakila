import { useCallback, useEffect, useState } from 'react'
import type { RouterView } from '../../../shared/api'
import { inDemo } from '../api'
import { pickRouter } from '../routers/router-form'
import { useRouters } from './useRouters'

const STORAGE_KEY = 'mikrodede.selectedRouter'

function readSaved(): number | null {
  const raw = localStorage.getItem(STORAGE_KEY)
  const id = raw === null ? Number.NaN : Number(raw)
  return Number.isInteger(id) ? id : null
}

// Choix partagé entre la barre de titre et les pages qui agissent sur le routeur choisi.
const listeners = new Set<(id: number | null) => void>()

function save(id: number): void {
  // Un routeur d'exemple ne remplace pas le choix du gérant.
  if (!inDemo()) localStorage.setItem(STORAGE_KEY, String(id))
  for (const listener of listeners) listener(id)
}

/** Après la boutique d'exemple : le choix du gérant, resté enregistré. */
export function restoreChoice(): void {
  for (const listener of listeners) listener(readSaved())
}

export function useSelectedRouter(): {
  routers: RouterView[]
  router: RouterView | undefined
  select: (id: number) => void
} {
  const { routers } = useRouters()
  const [saved, setSaved] = useState(readSaved)
  const selected = pickRouter(routers, saved)

  useEffect(() => {
    listeners.add(setSaved)
    return () => {
      listeners.delete(setSaved)
    }
  }, [])

  // Routeur gardé supprimé : le premier de la liste devient le routeur choisi.
  useEffect(() => {
    if (selected !== null && selected !== saved) save(selected)
  }, [selected, saved])

  const select = useCallback((id: number) => save(id), [])
  return { routers, router: routers.find((r) => r.id === selected), select }
}
