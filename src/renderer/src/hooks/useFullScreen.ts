import { useEffect, useState } from 'react'
import { isFullScreenViewport } from '../shell/shell-logic'

const measure = (): boolean =>
  isFullScreenViewport(
    { width: window.innerWidth, height: window.innerHeight },
    { width: window.screen.width, height: window.screen.height }
  )

/** Vrai quand la fenêtre est en plein écran (F11) ; suit les changements de taille. */
export function useFullScreen(): boolean {
  const [full, setFull] = useState(measure)
  useEffect(() => {
    const onResize = (): void => setFull(measure())
    window.addEventListener('resize', onResize)
    return () => window.removeEventListener('resize', onResize)
  }, [])
  return full
}
