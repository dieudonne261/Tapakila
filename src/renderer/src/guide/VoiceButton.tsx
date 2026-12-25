import { makeStyles, tokens } from '@fluentui/react-components'
import { ArrowCounterclockwise20Regular, Pause20Filled, Play20Filled } from '@fluentui/react-icons'
import { useEffect, useRef, type ComponentProps } from 'react'
import { win } from '../win11'

const SIZE = 46
const WIDTH = 2.5
const RADIUS = (SIZE - WIDTH) / 2
const TURN = 2 * Math.PI * RADIUS

const useStyles = makeStyles({
  button: {
    position: 'relative',
    flexShrink: 0,
    width: `${SIZE}px`,
    height: `${SIZE}px`,
    padding: 0,
    border: 'none',
    borderRadius: '50%',
    backgroundColor: 'transparent',
    color: tokens.colorNeutralForegroundOnBrand,
    ':focus-visible': { outline: `2px solid ${tokens.colorStrokeFocus2}`, outlineOffset: '2px' },
    // Le disque réagit, l'anneau reste en place : il mesure le temps.
    ':hover > span': { transform: 'scale(1.05)' },
    ':active > span': { transform: 'scale(0.92)' }
  },
  ring: { position: 'absolute', inset: 0, fill: 'none', transform: 'rotate(-90deg)' },
  track: { stroke: win.track },
  spoken: { stroke: tokens.colorBrandBackground },
  disc: {
    position: 'absolute',
    inset: '5px',
    display: 'grid',
    placeItems: 'center',
    borderRadius: '50%',
    backgroundColor: tokens.colorBrandBackground,
    transitionProperty: 'transform',
    transitionDuration: '180ms',
    transitionTimingFunction: tokens.curveEasyEase
  },
  icon: {
    display: 'grid',
    '& svg': { width: '18px', height: '18px' },
    animationName: { from: { opacity: 0, transform: 'scale(0.6)' }, to: { opacity: 1, transform: 'none' } },
    animationDuration: '180ms',
    animationTimingFunction: tokens.curveDecelerateMid
  }
})

const ICONS = { pause: Pause20Filled, play: Play20Filled, replay: ArrowCounterclockwise20Regular }

/**
 * Pause, écoute ou réécoute, dans un anneau qui se remplit pendant que la voix parle. Le reste (libellé, survol) vient de
 * l'info-bulle qui l'entoure.
 */
export function VoiceButton({
  action,
  spoken,
  ...button
}: ComponentProps<'button'> & {
  action: keyof typeof ICONS
  /** Part déjà dite de la voix, de 0 à 1. */
  spoken: () => number
}) {
  const styles = useStyles()
  const ring = useRef<SVGCircleElement>(null)
  const Icon = ICONS[action]

  // À chaque image, sans repasser par React. À l'étape suivante, l'anneau se vide en glissant.
  useEffect(() => {
    let frame = 0
    let before = performance.now()
    let shown = 0
    const draw = (now: number): void => {
      frame = requestAnimationFrame(draw)
      shown += (spoken() - shown) * (1 - Math.exp((before - now) / 70))
      before = now
      ring.current?.setAttribute('stroke-dashoffset', String(TURN * (1 - shown)))
      ring.current?.setAttribute('stroke-opacity', shown < 0.004 ? '0' : '1')
    }
    frame = requestAnimationFrame(draw)
    return () => cancelAnimationFrame(frame)
  }, [spoken])

  const circle = { cx: SIZE / 2, cy: SIZE / 2, r: RADIUS, strokeWidth: WIDTH }
  return (
    <button {...button} type="button" className={styles.button}>
      <svg className={styles.ring} width={SIZE} height={SIZE} aria-hidden>
        <circle {...circle} className={styles.track} />
        <circle
          {...circle}
          ref={ring}
          className={styles.spoken}
          strokeLinecap="round"
          strokeDasharray={TURN}
          strokeDashoffset={TURN}
          strokeOpacity={0}
        />
      </svg>
      <span className={styles.disc}>
        <span key={action} className={styles.icon}>
          <Icon />
        </span>
      </span>
    </button>
  )
}
