import { useEffect, useState } from 'react'

const query = '(prefers-color-scheme: dark)'

/** Suit le thème clair/sombre de Windows, sans redémarrage. */
export function useSystemDark(): boolean {
  const [dark, setDark] = useState(() => window.matchMedia(query).matches)
  useEffect(() => {
    const media = window.matchMedia(query)
    const onChange = (e: MediaQueryListEvent): void => setDark(e.matches)
    media.addEventListener('change', onChange)
    return () => media.removeEventListener('change', onChange)
  }, [])
  return dark
}
