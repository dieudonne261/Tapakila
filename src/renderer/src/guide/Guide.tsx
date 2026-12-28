import { Button, makeStyles, mergeClasses, Portal, tokens, Tooltip } from '@fluentui/react-components'
import { ChevronLeft20Regular, ChevronRight20Regular, Dismiss20Regular } from '@fluentui/react-icons'
import { useCallback, useEffect, useLayoutEffect, useRef, useState, type JSX } from 'react'
import { t } from '../../../shared/i18n'
import { realApi } from '../api'
import { followTour } from '../demo/session'
import type { Navigate, Route } from '../shell/routes'
import { win } from '../win11'
import { markHeard, neverHeard } from './heard'
import { panelPlace, type Zone } from './place'
import { approach, insteadOf, reveal, targetsOf, type Opened } from './scene'
import { Spotlight } from './Spotlight'
import { entryStep, isPageEnd, onRoute, routeOf, stepIndex, STEPS } from './steps'
import { useVoice } from './useVoice'
import { VoiceButton } from './VoiceButton'

/** Respiration entre deux voix. */
const NEXT_AFTER_MS = 650
/** Temps laissé à une fenêtre ou à une liste pour arriver, avant de dire que le composant n'est pas là. */
const MISSING_AFTER_MS = 1200
/** Durée de l'effacement, à la fermeture. */
const LEAVE_MS = 220
const PANEL_WIDTH = 352
const MARGIN = 16

/** Même courbe pour le panneau et pour son texte : son bord bas ne tremble pas quand sa hauteur change. */
const SLIDE = { transitionDuration: '360ms', transitionTimingFunction: 'cubic-bezier(0.2, 0, 0, 1)' } as const
const arriving = (from: number) => ({
  animationName: { from: { opacity: 0, transform: `translateX(${from}px)` }, to: { opacity: 1, transform: 'none' } },
  animationDuration: '300ms',
  animationTimingFunction: tokens.curveDecelerateMid
})

const useStyles = makeStyles({
  // Au-dessus des fenêtres de Fluent (1 000 000), que la visite ouvre elle-même.
  layer: { zIndex: 2_000_000 },
  // Attaché en bas à droite ; un autre coin est un déplacement, qui glisse.
  corner: { position: 'fixed', right: `${MARGIN}px`, bottom: `${MARGIN}px`, transitionProperty: 'transform', ...SLIDE },
  panel: {
    boxSizing: 'border-box',
    width: `${PANEL_WIDTH}px`,
    padding: '16px 20px 14px',
    color: tokens.colorNeutralForeground1,
    backgroundColor: win.panel,
    borderRadius: win.radiusPanel,
    boxShadow: win.shadowFloat,
    outlineStyle: 'none',
    fontSize: '14px',
    lineHeight: '20px',
    transformOrigin: 'bottom right',
    transitionProperty: 'opacity, transform',
    transitionDuration: '180ms',
    transitionTimingFunction: tokens.curveAccelerateMid,
    animationName: { from: { opacity: 0, transform: 'translateY(16px) scale(0.97)' }, to: { opacity: 1, transform: 'none' } },
    animationDuration: '320ms',
    animationTimingFunction: tokens.curveDecelerateMid
  },
  gone: { opacity: 0, transform: 'translateY(8px) scale(0.98)' },
  head: { display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginRight: '-8px' },
  title: { margin: 0, fontFamily: win.fontDisplay, fontSize: '17px', lineHeight: '24px', fontWeight: tokens.fontWeightSemibold },
  // La hauteur suit le texte en glissant ; la marge laisse le texte arriver de côté sans être coupé.
  grow: {
    overflow: 'hidden',
    margin: '0 -20px',
    padding: '0 20px',
    transitionProperty: 'height',
    ...SLIDE
  },
  text: { margin: 0, paddingTop: '2px', fontSize: '15px', lineHeight: '22px' },
  note: { margin: 0, paddingTop: '8px', color: win.textSecondary },
  fromRight: arriving(14),
  fromLeft: arriving(-14),
  foot: { display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginTop: '14px' },
  count: { display: 'flex', flexDirection: 'column', color: win.textSecondary, fontVariantNumeric: 'tabular-nums' },
  controls: { display: 'flex', alignItems: 'center', gap: '6px', marginRight: '-8px' },
  round: {
    flexShrink: 0,
    minWidth: '36px',
    maxWidth: 'none',
    height: '36px',
    padding: 0,
    borderRadius: '18px',
    ':active': { transform: 'scale(0.94)' }
  },
  named: { paddingLeft: '14px', paddingRight: '8px', whiteSpace: 'nowrap' },
  last: { paddingLeft: '14px', paddingRight: '14px' }
})

/**
 * Visite guidée à voix haute de la page ouverte. Tant qu'elle est là, l'application ne réagit plus : un clic sur un
 * composant donne son explication au lieu de l'actionner. Seuls le menu et le « ? » répondent encore.
 */
export function Guide(props: {
  route: Route
  /** Premier démarrage : la visite passe d'elle-même d'une page à la suivante. */
  full: boolean
  /** L'écran montre la boutique d'exemple : le panneau le dit. */
  sample: boolean
  /** Fermé : le guide s'efface, et l'application répond déjà. */
  leaving: boolean
  onNavigate: Navigate
  onClose: () => void
  onGone: () => void
}) {
  const styles = useStyles()
  const { route, full, leaving, onNavigate, onClose, onGone } = props
  // `turn` : même étape demandée deux fois de suite, la voix repart.
  const [at, setAt] = useState(() => ({
    index: entryStep(route, full || neverHeard()),
    turn: 0,
    back: false
  }))
  const step = STEPS[at.index]!
  const { state, pause, play, spoken } = useVoice(step.id, at.turn)
  const [zone, setZone] = useState<Zone | null>(null)
  const [missing, setMissing] = useState(false)
  const panel = useRef<HTMLDivElement>(null)
  const text = useRef<HTMLDivElement>(null)
  const picked = useRef<Element | null>(null)
  const opened = useRef<Opened>({ by: undefined, pressed: false })

  const go = useCallback((index: number, element: Element | null = null): void => {
    if (index < 0 || index >= STEPS.length) return
    picked.current = element
    setAt((a) => ({ index, turn: a.turn + 1, back: index < a.index }))
  }, [])

  // Page choisie dans le menu : la visite la suit. Quand c'est le guide qui change de page, l'étape y est déjà.
  const known = useRef(route)
  useEffect(() => {
    if (known.current === route || leaving) return
    known.current = route
    if (step.page === 'window' || !onRoute(step, route)) go(entryStep(route, false))
  }, [route, step, leaving, go])
  useEffect(() => {
    // Écouter, c'est être là : Tapakila ne se verrouille pas au milieu d'une visite.
    realApi.auth.activity()
    followTour(step.id)
  }, [step, at.turn])
  // Étape d'une autre page : le guide l'ouvre.
  useEffect(() => {
    const wanted = routeOf(step)
    if (wanted && !onRoute(step, known.current)) onNavigate(wanted)
  }, [step, at.turn, onNavigate])

  useEffect(() => {
    if (leaving) return
    markHeard()
    const before = document.activeElement
    panel.current?.focus()
    return () => {
      // Une fenêtre restée ouverte garde la main : le gérant peut la remplir aussitôt.
      if (before instanceof HTMLElement && !document.querySelector('[role=dialog]')) before.focus()
    }
  }, [leaving])

  const last = at.index === STEPS.length - 1
  const pageEnd = isPageEnd(at.index)
  /** La voix s'arrête là, et attend. */
  const end = full ? last : pageEnd
  useEffect(() => {
    if (state !== 'ended' || end || leaving) return
    const timer = setTimeout(() => go(at.index + 1), NEXT_AFTER_MS)
    return () => clearTimeout(timer)
  }, [state, end, leaving, at.index, go])

  // Amène le composant à l'écran, puis dit à la lumière où il est, image par image.
  const ready = onRoute(step, route)
  const search = useRef({ start: 0, pressed: 0, scrolled: false })
  useLayoutEffect(() => {
    opened.current.pressed = false
    search.current = { start: performance.now(), pressed: 0, scrolled: false }
    setMissing(false)
  }, [step, at.turn, ready])
  const look = (now: number): readonly Element[] | null => {
    if (!ready) return null
    const found = search.current
    if (now - found.pressed > 80) {
      found.pressed = now
      approach(step, opened.current)
    }
    if (step.free) return []
    const targets = targetsOf(step, picked.current)
    if (targets[0]) {
      if (!found.scrolled) reveal(targets[0])
      found.scrolled = true
      setMissing(false)
      return targets
    }
    const late = now - found.start > MISSING_AFTER_MS
    setMissing(late)
    return late ? insteadOf(step) : null
  }

  // Fermeture : le son s'arrête tout de suite, le reste s'efface.
  useEffect(() => {
    if (!leaving) return
    pause()
    const timer = setTimeout(onGone, LEAVE_MS)
    return () => clearTimeout(timer)
  }, [leaving, onGone])

  // Hauteur du texte de l'étape, mesurée avant l'affichage : le panneau s'étire jusqu'à elle.
  const [height, setHeight] = useState<{ text: number; panel: number } | null>(null)
  useLayoutEffect(() => {
    const [box, content] = [panel.current, text.current]
    if (!box || !content) return
    const rest = box.offsetHeight - content.parentElement!.offsetHeight
    setHeight({ text: content.offsetHeight, panel: rest + content.offsetHeight })
  }, [step, missing])

  const toggle = (): void => {
    if (state === 'playing' || (state === 'ended' && !end)) pause()
    else if (state === 'paused') play()
    else go(at.index)
  }
  const forward = (): void => (last ? onClose() : go(at.index + 1))
  const keys = useRef({ toggle, forward, back: () => {} })
  useEffect(() => {
    keys.current = { toggle, forward, back: () => go(at.index - 1) }
  })

  // Clics et clavier : pris avant l'application, qui ne reçoit que ceux du guide lui-même.
  useEffect(() => {
    if (leaving) return
    const own = (target: EventTarget | null): boolean =>
      target instanceof Element && (panel.current?.contains(target) || target.closest('[data-guide-pass] button, button[data-guide-pass]') !== null)
    const block = (e: Event): void => {
      e.preventDefault()
      e.stopImmediatePropagation()
    }
    const onPointer = (e: Event): void => {
      // Un appui du guide lui-même (onglet, bouton) n'est pas « de confiance » : il passe.
      if (!e.isTrusted || own(e.target)) return
      block(e)
      if (e.type !== 'pointerdown' || (e as PointerEvent).button !== 0) return
      // Un bouton grisé ne reçoit pas les clics : on cherche sous le pointeur.
      const { clientX, clientY } = e as PointerEvent
      const element = document.elementFromPoint(clientX, clientY)?.closest('[data-guide]') ?? null
      const index = stepIndex(element?.getAttribute('data-guide') ?? '')
      if (index >= 0) go(index, element)
    }
    const onKey = (e: KeyboardEvent): void => {
      if (!e.isTrusted) return
      const inside = panel.current?.contains(e.target as Node) ?? false
      const onButton = inside && e.target instanceof HTMLButtonElement
      if (onButton && (e.key === 'Enter' || e.key === ' ')) return
      block(e)
      if (e.key === 'Escape') onClose()
      else if (e.key === 'ArrowRight') keys.current.forward()
      else if (e.key === 'ArrowLeft') keys.current.back()
      else if (e.key === ' ' && !e.repeat) keys.current.toggle()
      else if (e.key === 'Tab') {
        const buttons = [...(panel.current?.querySelectorAll<HTMLButtonElement>('button:not(:disabled)') ?? [])]
        const now = buttons.indexOf(e.target as HTMLButtonElement)
        const next = now < 0 ? 0 : (now + (e.shiftKey ? -1 : 1) + buttons.length) % buttons.length
        buttons[next]?.focus()
      }
    }
    const pointers = ['pointerdown', 'mousedown', 'pointerup', 'mouseup', 'click', 'dblclick', 'contextmenu'] as const
    for (const name of pointers) window.addEventListener(name, onPointer, { capture: true })
    window.addEventListener('keydown', onKey, { capture: true })
    document.documentElement.dataset['guideOn'] = ''
    return () => {
      for (const name of pointers) window.removeEventListener(name, onPointer, { capture: true })
      window.removeEventListener('keydown', onKey, { capture: true })
      delete document.documentElement.dataset['guideOn']
    }
  }, [go, onClose, leaving])

  const view = { width: innerWidth, height: innerHeight }
  const size = { width: PANEL_WIDTH, height: height?.panel ?? 0 }
  const place = panelPlace(zone, size, view)
  const shift = {
    x: place.x - (view.width - PANEL_WIDTH - MARGIN),
    y: place.y - (view.height - size.height - MARGIN)
  }
  const onPage = STEPS.filter((s) => s.page === step.page)
  const waiting = state === 'failed' || (state === 'ended' && end)
  const action = state === 'paused' ? 'play' : waiting ? 'replay' : 'pause'
  const next = STEPS[at.index + 1]
  // Fin de page : le bouton dit où il mène.
  const destination = pageEnd && next && next.page !== 'window' ? t(`nav.${next.page}`) : null
  const forwardLabel = last ? t('guide.finish') : destination ? t('guide.nextPage', { page: destination }) : t('guide.next')
  const hint = (label: string, button: JSX.Element): JSX.Element => (
    <Tooltip content={label} relationship="label" mountNode={{ className: styles.layer }}>
      {button}
    </Tooltip>
  )

  return (
    <Portal mountNode={{ className: styles.layer }}>
      <Spotlight look={look} onSettle={setZone} leaving={leaving} />
      <div
        className={mergeClasses(styles.corner, 'no-drag')}
        style={{ transform: `translate(${shift.x}px, ${shift.y}px)` }}
      >
        <div
          ref={panel}
          className={mergeClasses(styles.panel, leaving && styles.gone)}
          role="region"
          aria-label={t('guide.title')}
          tabIndex={-1}
          // Une fenêtre ouverte cache le reste de l'application aux lecteurs d'écran : pas ce panneau.
          data-tabster-never-hide=""
          data-guide-panel=""
        >
          <div className={styles.head}>
            <h2 key={at.turn} className={mergeClasses(styles.title, at.back ? styles.fromLeft : styles.fromRight)}>
              {t(`guide.steps.${step.id}.title`)}
            </h2>
            {hint(
              t('guide.close'),
              <Button className={styles.round} appearance="subtle" icon={<Dismiss20Regular />} onClick={onClose} />
            )}
          </div>
          <div className={styles.grow} style={{ height: height?.text }}>
            <div ref={text}>
              <div key={at.turn} className={at.back ? styles.fromLeft : styles.fromRight}>
                <p className={styles.text}>{t(`guide.steps.${step.id}.text`)}</p>
                {missing ? (
                  <p className={styles.note}>
                    {t('guide.missing')} {step.when ? t(`guide.when.${step.when}`) : null}
                  </p>
                ) : onPage[0] === step ? (
                  <p className={styles.note}>{t('guide.hint')}</p>
                ) : null}
              </div>
            </div>
          </div>
          <div className={styles.foot}>
            <span className={styles.count}>
              <span>{t('guide.position', { n: onPage.indexOf(step) + 1, total: onPage.length })}</span>
              {props.sample ? <span>{t('demo.badge')}</span> : null}
            </span>
            <div className={styles.controls}>
              {hint(
                t('guide.previous'),
                <Button
                  className={styles.round}
                  appearance="subtle"
                  icon={<ChevronLeft20Regular />}
                  disabled={at.index === 0}
                  onClick={() => go(at.index - 1)}
                />
              )}
              {hint(
                t(`guide.${action}`),
                <VoiceButton action={action} spoken={spoken} onClick={toggle} />
              )}
              {hint(
                forwardLabel,
                <Button
                  className={mergeClasses(styles.round, destination !== null && styles.named, last && styles.last)}
                  appearance="subtle"
                  icon={last ? undefined : <ChevronRight20Regular />}
                  iconPosition="after"
                  onClick={forward}
                >
                  {last ? t('guide.finish') : destination}
                </Button>
              )}
            </div>
          </div>
        </div>
      </div>
    </Portal>
  )
}
