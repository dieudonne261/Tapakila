import { makeStyles } from '@fluentui/react-components'
import { useEffect, useRef, useState } from 'react'
import loop from '../assets/logo-boucle.mp4'
import still from '../assets/logo-boucle.png'

const useStyles = makeStyles({
  // Noir dans les deux thèmes : c'est le fond du film.
  film: { display: 'block', width: '100%', height: '100%', objectFit: 'cover', backgroundColor: '#000000' }
})

const CALM = '(prefers-reduced-motion: reduce)'

/** Le film du logo, dix secondes sans raccord visible. Décoratif, et muet. Fabriqué par scripts/intro (HyperFrames). */
export function Stage() {
  const styles = useStyles()
  const video = useRef<HTMLVideoElement>(null)
  const [calm, setCalm] = useState(() => matchMedia(CALM).matches)
  useEffect(() => {
    const query = matchMedia(CALM)
    const onChange = (): void => setCalm(query.matches)
    query.addEventListener('change', onChange)
    return () => query.removeEventListener('change', onChange)
  }, [])
  // Fenêtre réduite : inutile de décoder un film que personne ne voit.
  useEffect(() => {
    if (calm) return
    const onVisible = (): void => {
      if (document.hidden) video.current?.pause()
      else void video.current?.play().catch(() => undefined)
    }
    onVisible()
    document.addEventListener('visibilitychange', onVisible)
    return () => document.removeEventListener('visibilitychange', onVisible)
  }, [calm])

  if (calm) return <img className={styles.film} src={still} alt="" />
  return <video ref={video} className={styles.film} src={loop} poster={still} muted loop playsInline preload="auto" aria-hidden tabIndex={-1} />
}
