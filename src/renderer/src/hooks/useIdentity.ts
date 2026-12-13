import { useEffect, useState } from 'react'
import { api } from '../api'

// Nom de l'entreprise partagé : une modification dans Réglages › Apparence met aussi le menu à jour.
let businessName: string | null = null
const listeners = new Set<(name: string) => void>()

export function publishBusinessName(name: string): void {
  businessName = name
  for (const listener of listeners) listener(name)
}

/** Nom de l'entreprise (Réglages › Apparence) et nom du gérant connecté. */
export function useIdentity(): { businessName: string; managerName: string } {
  const [business, setBusiness] = useState(businessName ?? '')
  const [manager, setManager] = useState('')
  useEffect(() => {
    let alive = true
    listeners.add(setBusiness)
    if (businessName === null) {
      void api.settings.get().then((res) => {
        if (res.ok) publishBusinessName(res.value.businessName)
      })
    }
    void api.auth.state().then((res) => {
      if (alive && res.ok) setManager(res.value.managerName ?? '')
    })
    return () => {
      alive = false
      listeners.delete(setBusiness)
    }
  }, [])
  return { businessName: business, managerName: manager }
}
