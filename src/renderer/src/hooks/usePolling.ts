import { useCallback, useEffect, useRef, useState } from 'react'
import { errorMessage } from '../../../shared/i18n'
import type { Result } from '../../../shared/result'

export interface Polled<T> {
  /** Dernière valeur lue, gardée après une erreur. */
  data: T | null
  error: string | null
  updatedAt: string | null
  refresh: () => Promise<void>
}

/**
 * Lit une première fois, puis toutes les `intervalMs` tant que `live` est vrai et que la fenêtre est visible.
 * `load` doit être stable (`useCallback`) ; un changement de source se fait par une nouvelle `key` du composant.
 */
export function usePolling<T>(
  load: () => Promise<Result<T>>,
  opts: { enabled: boolean; live: boolean; intervalMs: number }
): Polled<T> {
  const { enabled, live, intervalMs } = opts
  const [state, setState] = useState<Omit<Polled<T>, 'refresh'>>({ data: null, error: null, updatedAt: null })
  // Seule la dernière demande compte.
  const request = useRef(0)
  const loaded = useRef(false)

  const refresh = useCallback(async () => {
    if (!enabled) return
    const current = ++request.current
    const res = await load()
    if (current !== request.current) return
    loaded.current ||= res.ok
    if (res.ok) setState({ data: res.value, error: null, updatedAt: new Date().toISOString() })
    else setState((s) => ({ ...s, error: errorMessage(res.code, res.detail) }))
  }, [load, enabled])

  useEffect(
    () => () => {
      request.current += 1
    },
    []
  )

  useEffect(() => {
    if (!enabled) return
    if (!live) {
      if (!loaded.current) void refresh()
      return
    }
    let turn = 0
    let timer: ReturnType<typeof setTimeout> | undefined
    const tick = async (): Promise<void> => {
      const mine = ++turn
      clearTimeout(timer)
      if (document.hidden) return
      await refresh()
      if (mine === turn) timer = setTimeout(() => void tick(), intervalMs)
    }
    const onVisibility = (): void => {
      if (!document.hidden) void tick()
    }
    document.addEventListener('visibilitychange', onVisibility)
    void tick()
    return () => {
      turn += 1
      clearTimeout(timer)
      document.removeEventListener('visibilitychange', onVisibility)
    }
  }, [enabled, live, intervalMs, refresh])

  return { ...state, refresh }
}
