import { makeStyles, tokens } from '@fluentui/react-components'
import { useEffect, useRef } from 'react'
import { win } from '../win11'
import { glide, isStill, still, type Motion } from './glide'
import { zoneOf, type Zone } from './place'
import { frameOf } from './scene'

const AROUND = 4
/** Au-delà, ce n'est plus un défilement : la cible a sauté, la lumière la rejoint en glissant. */
const JUMP = 48
/** Images sans bouger avant de dire que la cible est posée. */
const STEADY = 3

const useStyles = makeStyles({
  // Tout s'assombrit sauf le composant expliqué ; les clics et la molette passent au travers.
  light: {
    position: 'fixed',
    left: 0,
    top: 0,
    boxSizing: 'border-box',
    borderRadius: win.radiusCard,
    outline: '2px solid #ffffff',
    boxShadow: '0 0 0 200vmax rgba(0, 0, 0, 0.5)',
    pointerEvents: 'none',
    willChange: 'transform, width, height',
    transitionProperty: 'opacity',
    transitionDuration: '220ms',
    transitionTimingFunction: tokens.curveEasyEase,
    animationName: { from: { opacity: 0 }, to: { opacity: 1 } },
    animationDuration: '260ms'
  }
})

const whole = (): Zone => ({ x: -AROUND * 4, y: -AROUND * 4, width: innerWidth + AROUND * 8, height: innerHeight + AROUND * 8 })
/** Rien à montrer : la lumière se referme au milieu de la fenêtre, et tout est sombre. */
const nowhere = (): Zone => ({ x: innerWidth / 2, y: innerHeight / 2, width: 0, height: 0 })
const calm = (): boolean => matchMedia('(prefers-reduced-motion: reduce)').matches
const far = (a: Zone, b: Zone): boolean =>
  Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y), Math.abs(a.width - b.width), Math.abs(a.height - b.height)) > JUMP
const same = (a: Zone, b: Zone): boolean =>
  a.x === b.x && a.y === b.y && a.width === b.width && a.height === b.height

/**
 * Lumière posée sur le composant expliqué. Elle glisse d'un composant à l'autre, puis le suit exactement : défilement,
 * menu qui se replie, fenêtre qui s'ouvre.
 */
export function Spotlight(props: {
  /** Éléments à éclairer en ce moment ; vide : aucun ; `null` : encore en chemin, la lumière attend sur place. */
  look: (now: number) => readonly Element[] | null
  /** La cible est posée : le panneau peut choisir son coin. */
  onSettle: (zone: Zone | null) => void
  leaving: boolean
}) {
  const styles = useStyles()
  const light = useRef<HTMLDivElement>(null)
  const latest = useRef(props)
  latest.current = props

  useEffect(() => {
    let motion: Motion | null = null
    let target = nowhere()
    let lit = false
    let steady = 0
    let gliding = true
    let before = performance.now()
    let frame = 0
    const move = (now: number): void => {
      frame = requestAnimationFrame(move)
      const { look, onSettle, leaving } = latest.current
      const seconds = Math.min(now - before, 100) / 1000
      before = now
      const elements = leaving ? null : look(now)
      if (elements) {
        const zone = zoneOf(
          elements.map((el) => el.getBoundingClientRect()),
          frameOf(elements[0])
        )
        const next = zone
          ? { x: zone.x - AROUND, y: zone.y - AROUND, width: zone.width + 2 * AROUND, height: zone.height + 2 * AROUND }
          : nowhere()
        if (far(next, target) || lit !== (zone !== null)) gliding = true
        steady = same(next, target) && lit === (zone !== null) ? steady + 1 : 0
        target = next
        lit = zone !== null
        // Une cible qui bouge encore ferait sauter le panneau d'un coin à l'autre.
        if (steady === STEADY) onSettle(zone)
        // Départ : toute la fenêtre, qui se resserre sur le premier composant.
        motion ??= still(zone ? whole() : nowhere())
      } else if (leaving) {
        target = whole()
        gliding = true
      }
      if (!motion || !light.current) return
      motion = gliding && !calm() ? glide(motion, target, seconds) : still(target)
      if (isStill(motion, target)) gliding = false
      const { x, y, width, height } = motion.at
      const { style } = light.current
      style.transform = `translate3d(${x}px, ${y}px, 0)`
      style.width = `${Math.max(0, width)}px`
      style.height = `${Math.max(0, height)}px`
      style.outlineColor = width < 12 ? 'transparent' : ''
    }
    frame = requestAnimationFrame(move)
    return () => cancelAnimationFrame(frame)
  }, [])

  return <div ref={light} className={styles.light} style={{ opacity: props.leaving ? 0 : 1 }} data-guide-light="" />
}
