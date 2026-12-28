import { useEffect } from 'react'
import { changing } from '../start/morph'

const WINDOW = '.fui-DialogSurface'
const LIST = '.fui-MenuPopover, .fui-Listbox'
const WINDOW_LEAVE_MS = 180
const LIST_LEAVE_MS = 110
/** Au-delà, la fenêtre s'ouvre pour une autre raison que ce clic. */
const RECENT_MS = 700

const calm = (): boolean => matchMedia('(prefers-reduced-motion: reduce)').matches
const has = (node: Node, selector: string): boolean =>
  node instanceof Element && (node.matches(selector) || node.querySelector(selector) !== null)

/**
 * Ouvertures et fermetures de toutes les fenêtres et de toutes les listes. Fluent agrandit une fenêtre depuis son
 * centre ; ici, elle part du bouton cliqué. À la fermeture, React retire tout d'un coup : ce qui vient d'être retiré est
 * remis à l'écran le temps de s'effacer vers ce même bouton. Ce n'est plus qu'une image : l'application répond déjà.
 */
export function useDialogMotion(): void {
  useEffect(() => {
    let press: { x: number; y: number; at: number; by: HTMLElement | null } | null = null
    /** Bouton qui a ouvert chaque fenêtre : le clavier y revient quand elle se ferme. */
    const openers = new WeakMap<HTMLElement, HTMLElement>()
    const buttonOf = (e: Event): HTMLElement | null => (e.target instanceof Element ? e.target.closest('button') : null)
    const onPointer = (e: PointerEvent): void => {
      press = { x: e.clientX, y: e.clientY, at: performance.now(), by: buttonOf(e) }
    }
    const onClick = (e: MouseEvent): void => {
      // Au clavier, ou par la visite guidée : le clic n'a pas de position, celle du bouton la remplace.
      if (e.detail !== 0 || !(e.target instanceof Element)) return
      const box = e.target.getBoundingClientRect()
      press = { x: box.x + box.width / 2, y: box.y + box.height / 2, at: performance.now(), by: buttonOf(e) }
    }

    function open(surface: HTMLElement): void {
      if (!press || performance.now() - press.at > RECENT_MS) return
      if (press.by && surface.parentElement) openers.set(surface.parentElement, press.by)
      // Le centre ne bouge pas pendant l'agrandissement, contrairement aux bords.
      const box = surface.getBoundingClientRect()
      const x = press.x - (box.x + box.width / 2) + surface.offsetWidth / 2
      const y = press.y - (box.y + box.height / 2) + surface.offsetHeight / 2
      surface.style.transformOrigin = `${Math.round(x)}px ${Math.round(y)}px`
    }

    function giveBack(portal: HTMLElement): void {
      const button = openers.get(portal)
      if (button?.isConnected && document.activeElement === document.body) button.focus({ preventScroll: true })
    }

    function leave(portal: HTMLElement, nodes: readonly Node[]): void {
      if (calm() || document.hidden || changing()) return
      const isWindow = nodes.some((node) => has(node, WINDOW))
      const image = portal.cloneNode(false) as HTMLElement
      image.dataset['leaving'] = ''
      image.inert = true
      image.append(...nodes)
      // Ni la visite, ni les raccourcis, ni un lecteur d'écran ne doivent la prendre pour une fenêtre ouverte.
      for (const el of image.querySelectorAll('[role], [data-guide], [data-guide-go]')) {
        for (const name of ['role', 'data-guide', 'data-guide-go']) el.removeAttribute(name)
      }
      // Un document affiché se rechargerait.
      for (const frame of image.querySelectorAll('iframe')) frame.removeAttribute('src')
      document.body.append(image)
      const duration = isWindow ? WINDOW_LEAVE_MS : LIST_LEAVE_MS
      const options = { duration, easing: 'cubic-bezier(0.4, 0, 1, 1)', fill: 'forwards' } as const
      for (const part of image.children) {
        const shrinks = part.matches(WINDOW)
        part.animate(
          shrinks ? [{ opacity: 1, transform: 'none' }, { opacity: 0, transform: 'scale(0.94)' }] : [{ opacity: 1 }, { opacity: 0 }],
          options
        )
      }
      setTimeout(() => image.remove(), duration)
    }

    const observer = new MutationObserver((records) => {
      const gone = new Map<HTMLElement, Node[]>()
      for (const { target, addedNodes, removedNodes } of records) {
        for (const node of addedNodes) {
          if (!(node instanceof HTMLElement) || 'leaving' in node.dataset) continue
          // Fluent pose chaque fenêtre dans son propre bloc, enfant direct de la page.
          if (target === document.body) observer.observe(node, { childList: true })
          const surface = node.matches(WINDOW) ? node : node.querySelector<HTMLElement>(WINDOW)
          if (surface) open(surface)
        }
        if (target === document.body || !(target instanceof HTMLElement)) continue
        const nodes = [...removedNodes].filter((node) => !node.isConnected)
        if (nodes.length > 0) gone.set(target, [...(gone.get(target) ?? []), ...nodes])
      }
      for (const [portal, nodes] of gone) {
        if (!nodes.some((node) => has(node, WINDOW) || has(node, LIST))) continue
        leave(portal, nodes)
        // Une autre fenêtre a peut-être pris la suite.
        requestAnimationFrame(() => giveBack(portal))
      }
    })
    observer.observe(document.body, { childList: true })
    window.addEventListener('pointerdown', onPointer, { capture: true, passive: true })
    window.addEventListener('click', onClick, { capture: true, passive: true })
    return () => {
      observer.disconnect()
      window.removeEventListener('pointerdown', onPointer, { capture: true })
      window.removeEventListener('click', onClick, { capture: true })
    }
  }, [])
}
