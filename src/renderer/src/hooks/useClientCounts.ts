import { useEffect, useState } from 'react'
import { api } from '../api'
import { pollWhileVisible } from './poll'

/** Clients en ligne de chaque routeur de `ids`, lus séparément : un routeur lent ne retarde pas les autres. */
export function useClientCounts(ids: readonly number[], intervalMs: number): ReadonlyMap<number, number> {
  const [counts, setCounts] = useState<ReadonlyMap<number, number>>(new Map())
  const key = ids.join(',')
  useEffect(() => {
    let alive = true
    const list = key === '' ? [] : key.split(',').map(Number)
    // Routeur passé hors ligne : son ancien nombre ne compte plus dans le total.
    setCounts((m) => new Map([...m].filter(([id]) => list.includes(id))))
    const stops = list.map((routerId) =>
      pollWhileVisible(async () => {
        const res = await api.monitor.clients({ routerId })
        if (alive && res.ok) setCounts((m) => (m.get(routerId) === res.value ? m : new Map(m).set(routerId, res.value)))
      }, intervalMs)
    )
    return () => {
      alive = false
      for (const stop of stops) stop()
    }
  }, [key, intervalMs])
  return counts
}
