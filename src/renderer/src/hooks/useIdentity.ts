import { useEffect, useState } from 'react'
import { api } from '../api'
import { useUiSettings } from './useUiSettings'

/** Nom de l'entreprise (Réglages › Apparence) et nom du gérant connecté. */
export function useIdentity(): { businessName: string; managerName: string } {
  const settings = useUiSettings()
  const [manager, setManager] = useState('')
  useEffect(() => {
    let alive = true
    void api.auth.state().then((res) => {
      if (alive && res.ok) setManager(res.value.managerName ?? '')
    })
    return () => {
      alive = false
    }
  }, [])
  return { businessName: settings?.businessName ?? '', managerName: manager }
}
