import { useEffect, useState } from 'react'
import type { UpdateState } from '../../../shared/api'
import { api } from '../api'

/** Mise à jour de Tapakila ; `null` : pas encore lu. */
export function useUpdate(): UpdateState | null {
  const [state, setState] = useState<UpdateState | null>(null)
  useEffect(() => {
    let alive = true
    const off = api.on.updateChanged((next) => {
      alive = false
      setState(next)
    })
    void api.update.state().then((res) => {
      // Un événement reçu entre-temps est plus récent.
      if (alive && res.ok) setState(res.value)
    })
    return () => {
      alive = false
      off()
    }
  }, [])
  return state
}
