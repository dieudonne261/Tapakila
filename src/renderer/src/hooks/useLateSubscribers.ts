import { useEffect, useState } from 'react'
import { api } from '../api'
import { pollWhileVisible } from './poll'

const REFRESH_MS = 60_000

/** Abonnés PPPoE en retard, tous routeurs réunis ; `null` : pas encore lu. */
export function useLateSubscribers(): { late: number; total: number } | null {
  const [counts, setCounts] = useState<{ late: number; total: number } | null>(null)
  useEffect(
    () =>
      pollWhileVisible(async () => {
        const res = await api.pppoe.late()
        if (res.ok) setCounts(res.value)
      }, REFRESH_MS),
    []
  )
  return counts
}
