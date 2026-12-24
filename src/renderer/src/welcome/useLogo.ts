import { useEffect, useState } from 'react'
import { api } from '../api'

/** Logo du commerce, lu une fois ; `null` : aucun, ou pas encore lu. */
export function useLogo(): string | null {
  const [logo, setLogo] = useState<string | null>(null)
  useEffect(() => {
    let alive = true
    void api.business.logo().then((res) => {
      if (alive && res.ok) setLogo(res.value)
    })
    return () => {
      alive = false
    }
  }, [])
  return logo
}
