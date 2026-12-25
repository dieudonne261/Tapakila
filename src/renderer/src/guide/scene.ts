// Lecture de l'écran pour la visite : où est le composant expliqué, et comment l'y amener.
import type { Step } from './steps'

/** Fenêtres et menus posés par-dessus la page. */
const LAYER = '[role=dialog], [role=alertdialog], [role=menu]'

const shown = (el: Element): boolean => {
  const { width, height } = el.getBoundingClientRect()
  return width > 0 && height > 0
}
const openLayer = (): Element | null => [...document.querySelectorAll(LAYER)].filter(shown).at(-1) ?? null
const control = (id: string): HTMLElement | undefined =>
  [...document.querySelectorAll<HTMLElement>(`[data-guide-go="${id}"]`)].find(shown)
const usable = (el: HTMLElement): boolean => !el.matches(':disabled, [aria-disabled=true]')

/** Champs voisins qui portent la même étape (débit montant et descendant) : une seule zone. */
const together = (all: Element[]): Element[] => all.filter((el) => el.parentElement === all[0]!.parentElement)

/** Éléments à éclairer. `picked` : celui sur lequel le gérant a cliqué, plutôt que le premier de la liste. */
export function targetsOf(step: Step, picked: Element | null): Element[] {
  const layer = openLayer()
  const place = step.opener ? layer : document
  if (!place) return []
  const here = (el: Element): boolean => shown(el) && (step.opener !== undefined || !el.closest(LAYER))
  const all = [...place.querySelectorAll(`[data-guide="${step.id}"]`)].filter(here)
  if (all.length === 0) return []
  if (picked && all.includes(picked)) return all.filter((el) => el.parentElement === picked.parentElement)
  return together(all)
}

/** À défaut du composant : le bouton qui y mène (grisé, par exemple, si le routeur ne répond pas), sinon la page. */
export function insteadOf(step: Step): Element[] {
  const element = (step.opener === undefined ? undefined : control(step.opener)) ?? document.querySelector('main')
  return element && !step.free ? [element] : []
}

/** Cadre visible autour d'un élément : la page, qui défile, ou la fenêtre. */
export const frameOf = (element: Element | undefined): DOMRect =>
  element?.closest('main')?.getBoundingClientRect() ?? new DOMRect(0, 0, innerWidth, innerHeight)

/**
 * Fait défiler jusqu'à `element` ce qui défile d'ordinaire : la page, le menu, une fenêtre. La barre de titre, elle,
 * ferait glisser toute l'application, qui n'a pas de barre de défilement pour revenir.
 */
export function reveal(element: Element): void {
  if (!element.closest(`main, nav, ${LAYER}`)) return
  const behavior = matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth'
  element.scrollIntoView({ block: 'nearest', behavior })
}

/** Ce que le guide a ouvert lui-même. */
export interface Opened {
  by: string | undefined
  /** Bouton déjà pressé pour l'étape en cours : jamais deux fois. */
  pressed: boolean
}

/** Un pas vers l'étape : fermer la fenêtre d'une autre étape, choisir l'onglet, ouvrir la fenêtre. */
export function approach(step: Step, opened: Opened): void {
  const layer = openLayer()
  if (layer && opened.by !== step.opener) {
    layer.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }))
    return
  }
  const tab = step.tab === undefined ? undefined : control(step.tab)
  if (tab && tab.getAttribute('aria-selected') !== 'true') {
    if (usable(tab)) tab.click()
    return
  }
  if (step.opener === undefined || layer || opened.pressed) return
  const button = control(step.opener)
  if (!button || !usable(button)) return
  opened.pressed = true
  opened.by = step.opener
  button.click()
}
