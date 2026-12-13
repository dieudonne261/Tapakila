import { useEffect } from 'react'
import { api } from '../api'

const PING_EVERY_MS = 30_000

/** Signale l'activité du gérant (souris, clavier, molette) au plus une fois toutes les 30 s. */
export function useActivityPing(): void {
  useEffect(() => {
    let last = 0
    const onActivity = (): void => {
      const now = Date.now()
      if (now - last < PING_EVERY_MS) return
      last = now
      api.auth.activity()
    }
    const events = ['pointerdown', 'keydown', 'wheel'] as const
    for (const name of events) window.addEventListener(name, onActivity, { capture: true, passive: true })
    return () => {
      for (const name of events) window.removeEventListener(name, onActivity, { capture: true })
    }
  }, [])
}
