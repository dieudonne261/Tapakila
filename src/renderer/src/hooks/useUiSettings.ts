import { useEffect, useState } from 'react'
import type { UiSettings } from '../../../shared/api'
import type { Result } from '../../../shared/result'
import { api } from '../api'

// Réglages partagés : un changement (thème, nom de l'entreprise) se voit aussitôt dans le menu,
// la barre d'état et Réglages › Apparence.
let current: UiSettings | null = null
let loading: Promise<void> | null = null
const listeners = new Set<(settings: UiSettings) => void>()

function publish(settings: UiSettings): void {
  current = settings
  for (const listener of listeners) listener(settings)
}

function load(): Promise<void> {
  loading ??= api.settings.get().then((res) => {
    if (res.ok) publish(res.value)
    else loading = null
  })
  return loading
}

/** Enregistre un changement de réglage et le diffuse. */
export async function updateSettings(patch: Partial<UiSettings>): Promise<Result<UiSettings>> {
  const res = await api.settings.set(patch)
  if (res.ok) publish(res.value)
  return res
}

export function useUiSettings(): UiSettings | null {
  const [settings, setSettings] = useState(current)
  useEffect(() => {
    listeners.add(setSettings)
    if (current) setSettings(current)
    else void load()
    return () => {
      listeners.delete(setSettings)
    }
  }, [])
  return settings
}
