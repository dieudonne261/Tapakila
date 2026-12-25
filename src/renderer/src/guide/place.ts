// Place du panneau et de la zone éclairée, en pixels de la fenêtre.
import { TITLE_BAR_HEIGHT } from '../../../shared/window-colors'

export interface Size {
  width: number
  height: number
}
export interface Zone extends Size {
  x: number
  y: number
}

const MARGIN = 16

/** Rectangle qui entoure tous les `rects`, coupé aux bords de `frame` ; `null` si rien n'est visible. */
export function zoneOf(rects: readonly Zone[], frame: Zone): Zone | null {
  if (rects.length === 0) return null
  const x = Math.max(frame.x, Math.min(...rects.map((r) => r.x)))
  const y = Math.max(frame.y, Math.min(...rects.map((r) => r.y)))
  const right = Math.min(frame.x + frame.width, Math.max(...rects.map((r) => r.x + r.width)))
  const bottom = Math.min(frame.y + frame.height, Math.max(...rects.map((r) => r.y + r.height)))
  return right > x && bottom > y ? { x, y, width: right - x, height: bottom - y } : null
}

/** Coin où poser le panneau : en bas à droite, sauf s'il y cache le composant expliqué. */
export function panelPlace(target: Zone | null, panel: Size, view: Size): { x: number; y: number } {
  const right = Math.max(0, view.width - panel.width - MARGIN)
  const bottom = Math.max(0, view.height - panel.height - MARGIN)
  const top = Math.min(TITLE_BAR_HEIGHT + MARGIN, bottom)
  const corners = [
    { x: right, y: bottom },
    { x: MARGIN, y: bottom },
    { x: right, y: top },
    { x: MARGIN, y: top }
  ]
  // Une page entière est cachée un peu partout : autant ne pas bouger.
  if (!target || target.width * target.height > (view.width * view.height) / 2) return corners[0]!
  const hidden = corners.map(({ x, y }) => {
    const w = Math.min(x + panel.width, target.x + target.width) - Math.max(x, target.x)
    const h = Math.min(y + panel.height, target.y + target.height) - Math.max(y, target.y)
    return Math.max(0, w) * Math.max(0, h)
  })
  return corners[hidden.indexOf(Math.min(...hidden))]!
}
