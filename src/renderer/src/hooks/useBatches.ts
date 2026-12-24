import { useEffect, useState } from 'react'
import type { BatchView } from '../../../shared/api'
import { errorMessage } from '../../../shared/i18n'
import { api } from '../api'
import { mergeBatch } from '../tickets/ticket-form'

/** Lots d'un routeur : lecture dans la base du PC, puis suivi en direct. */
export function useBatches(routerId: number | null): { batches: BatchView[] | null; error: string | null } {
  const [batches, setBatches] = useState<BatchView[] | null>(null)
  const [error, setError] = useState<string | null>(null)
  useEffect(() => {
    if (routerId === null) return
    let alive = true
    const off = api.on.ticketProgress((batch) => {
      if (batch.routerId === routerId) setBatches((list) => (list ? mergeBatch(list, batch) : list))
    })
    void api.tickets.batches({ routerId }).then((res) => {
      if (!alive) return
      if (res.ok) setBatches(res.value)
      else setError(errorMessage(res.code, res.detail))
    })
    return () => {
      alive = false
      off()
    }
  }, [routerId])
  return { batches, error }
}
