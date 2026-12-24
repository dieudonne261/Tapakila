// Débits calculés à partir des compteurs du routeur, sans React.
import type { InterfaceCounters, TrafficSample } from '../../../shared/api'

export const WINDOW_MS = 5 * 60_000
/** Au-delà, la page était en pause : un débit moyen sur ce temps serait trompeur. */
const MAX_GAP_MS = 10_000

/** Débits en bits par seconde, vus des clients ; `null` : pas de mesure (trou dans la courbe). */
export interface Rate {
  at: number
  down: number | null
  up: number | null
}

export interface TrafficHistory {
  last: TrafficSample | null
  series: ReadonlyMap<string, readonly Rate[]>
}

export const emptyHistory: TrafficHistory = { last: null, series: new Map() }

function rate(before: InterfaceCounters | undefined, now: InterfaceCounters, at: number, ms: number): Rate {
  // Compteur qui recule : routeur redémarré ou compteurs remis à zéro.
  if (!before || ms <= 0 || ms > MAX_GAP_MS || now.rx < before.rx || now.tx < before.tx) {
    return { at, down: null, up: null }
  }
  const received = ((now.rx - before.rx) * 8000) / ms
  const sent = ((now.tx - before.tx) * 8000) / ms
  return now.clientSide ? { at, down: sent, up: received } : { at, down: received, up: sent }
}

export function addSample(history: TrafficHistory, sample: TrafficSample): TrafficHistory {
  const { last } = history
  if (!last) return { last: sample, series: new Map() }
  const before = new Map(last.interfaces.map((i) => [i.name, i]))
  const from = sample.at - WINDOW_MS
  const series = new Map<string, readonly Rate[]>()
  for (const now of sample.interfaces) {
    const kept = (history.series.get(now.name) ?? []).filter((r) => r.at >= from)
    series.set(now.name, [...kept, rate(before.get(now.name), now, sample.at, sample.at - last.at)])
  }
  return { last: sample, series }
}

/** Interface montrée : le choix gardé, sinon la première active côté Internet. */
export function shownInterface(interfaces: readonly InterfaceCounters[], chosen: string | null): string | null {
  const pick =
    interfaces.find((i) => i.name === chosen) ??
    interfaces.find((i) => i.running && !i.clientSide) ??
    interfaces.find((i) => i.running) ??
    interfaces[0]
  return pick?.name ?? null
}

const number = (value: number): string =>
  value.toLocaleString('fr-FR', { maximumFractionDigits: value < 10 ? 1 : 0 })

export function rateText(bits: number | null): string {
  if (bits === null) return '—'
  if (bits >= 999.5e6) return `${number(bits / 1e9)} Gbit/s`
  if (bits >= 999.5e3) return `${number(bits / 1e6)} Mbit/s`
  return `${Math.round(bits / 1000)} kbit/s`
}

/** Graduations rondes de 0 au-dessus du maximum : au plus 5 intervalles, au moins `min` (100 kbit/s). */
export function scaleTicks(max: number, min = 100_000): number[] {
  const top = Math.max(max, min)
  const magnitude = 10 ** Math.floor(Math.log10(top / 4))
  const step = [1, 2, 2.5, 5, 10].map((m) => m * magnitude).find((s) => top / s <= 5) ?? 10 * magnitude
  return Array.from({ length: Math.ceil(top / step) + 1 }, (_, i) => i * step)
}

/** Tracé SVG, coupé là où la mesure manque. */
export function linePath(points: readonly { x: number; y: number | null }[]): string {
  let path = ''
  let pen = false
  for (const { x, y } of points) {
    if (y === null) {
      pen = false
      continue
    }
    path += `${pen ? 'L' : 'M'}${x.toFixed(1)} ${y.toFixed(1)}`
    pen = true
  }
  return path
}
