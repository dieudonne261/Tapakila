import { flushSync } from 'react-dom'

let running: Promise<unknown> = Promise.resolve()
let busy = false
/** Un changement d'écran est en cours. */
export const changing = (): boolean => busy

/** Tenue quand le morphing en cours est fini : ouvrir une fenêtre avant la ferait passer derrière lui. */
export const settled = (): Promise<unknown> => running

const calm = (): boolean => matchMedia('(prefers-reduced-motion: reduce)').matches

/** Ce qui se passe, pour que global.css choisisse les bons gestes. */
export type Morph = 'open' | 'step' | 'enter' | 'lock' | 'close'

/**
 * Change d'écran en morphing (View Transitions de Chromium) : ce qui porte le même `view-transition-name` avant et après
 * se transforme de l'un en l'autre. Fenêtre cachée ou en arrière-plan, animations désactivées dans Windows : le
 * changement est immédiat. C'est voulu au verrouillage : l'écran ne reste pas lisible le temps d'une animation.
 */
export function morph(kind: Morph, change: () => void): void {
  const now = (): void => flushSync(change)
  if (document.hidden || !document.hasFocus() || calm()) return now()
  document.documentElement.dataset['morph'] = kind
  const transition = document.startViewTransition(now)
  // Interrompue (fenêtre réduite au milieu) : l'écran, lui, a bien changé.
  transition.ready.catch(() => undefined)
  busy = true
  running = transition.finished.catch(() => undefined).then(() => {
    busy = false
  })
}
