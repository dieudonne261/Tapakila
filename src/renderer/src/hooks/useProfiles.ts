import { useCallback, useEffect, useRef, useState } from 'react'
import type { ProfileView } from '../../../shared/api'
import { errorMessage } from '../../../shared/i18n'
import { api } from '../api'

interface State {
  /** Routeur auquel appartiennent ces profils. */
  routerId: number | null
  profiles: ProfileView[] | null
  error: string | null
}

/** Profils du routeur, relus quand il change ou revient en ligne. */
export function useProfiles(
  routerId: number | null,
  online: boolean
): { profiles: ProfileView[] | null; error: string | null; loading: boolean; reload: () => Promise<void> } {
  const [state, setState] = useState<State>({ routerId: null, profiles: null, error: null })
  const [loading, setLoading] = useState(false)
  // Seule la dernière demande compte : la réponse tardive d'un autre routeur est ignorée.
  const request = useRef(0)

  const reload = useCallback(async () => {
    const current = ++request.current
    if (routerId === null || !online) {
      setLoading(false)
      return
    }
    setLoading(true)
    const res = await api.profiles.list({ routerId })
    if (current !== request.current) return
    setLoading(false)
    setState({ routerId, profiles: res.ok ? res.value : null, error: res.ok ? null : errorMessage(res.code, res.detail) })
  }, [routerId, online])

  useEffect(() => {
    void reload()
    return () => {
      request.current += 1
    }
  }, [reload])

  const mine = state.routerId === routerId
  return { profiles: mine ? state.profiles : null, error: mine ? state.error : null, loading, reload }
}
