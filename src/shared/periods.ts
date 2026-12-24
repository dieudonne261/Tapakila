// Périodes des rapports. Les heures sont celles du routeur, sans fuseau : « 2026-12-24T15:04:05 ».
export type PeriodKind = 'day' | 'week' | 'month'
export const PERIOD_KINDS: readonly PeriodKind[] = ['day', 'week', 'month']

export interface Period {
  /** Début compris, fin exclue. */
  from: string
  to: string
  previousFrom: string
  /** Pour une période en cours : même moment de la précédente. */
  previousTo: string
  current: boolean
}

const DAY_MS = 86_400_000
const text = (ms: number): string => new Date(ms).toISOString().slice(0, 19)
const parse = (iso: string): number => Date.parse(`${iso.length === 10 ? `${iso}T00:00:00` : iso}Z`)

/** Heure du PC, écrite comme celles du routeur. */
export function localIso(date: Date): string {
  return text(date.getTime() - date.getTimezoneOffset() * 60_000)
}

/** Vrai jour du calendrier (« 2026-02-30 » est refusé). */
export function isDay(day: string): boolean {
  return /^\d{4}-\d{2}-\d{2}$/.test(day) && !Number.isNaN(parse(day)) && text(parse(day)).slice(0, 10) === day
}

function startOf(kind: PeriodKind, ms: number): number {
  const date = new Date(ms)
  const day = Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate())
  if (kind === 'day') return day
  if (kind === 'month') return Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), 1)
  // Lundi = premier jour.
  return day - ((date.getUTCDay() + 6) % 7) * DAY_MS
}

function shift(kind: PeriodKind, start: number, by: number): number {
  if (kind !== 'month') return start + by * (kind === 'day' ? 1 : 7) * DAY_MS
  const date = new Date(start)
  return Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + by, 1)
}

export function periodOf(kind: PeriodKind, day: string, now: string): Period {
  const from = startOf(kind, parse(day))
  const to = shift(kind, from, 1)
  const previousFrom = shift(kind, from, -1)
  const at = parse(now)
  const current = at >= from && at < to
  // Un mois plus court que l'écoulé (31 mars, février) s'arrête à sa fin.
  const previousTo = current ? Math.min(from, previousFrom + (at - from)) : from
  return { from: text(from), to: text(to), previousFrom: text(previousFrom), previousTo: text(previousTo), current }
}

/** Premier jour de la période voisine. */
export function neighbour(kind: PeriodKind, day: string, by: 1 | -1): string {
  return text(shift(kind, startOf(kind, parse(day)), by)).slice(0, 10)
}

/** Colonnes du graphique : heures d'un jour (« 00 »), sinon jours (« 2026-12-24 »). */
export function bucketKeys(kind: PeriodKind, period: Pick<Period, 'from' | 'to'>): string[] {
  if (kind === 'day') return Array.from({ length: 24 }, (_, h) => String(h).padStart(2, '0'))
  const keys: string[] = []
  for (let ms = parse(period.from); ms < parse(period.to); ms += DAY_MS) keys.push(text(ms).slice(0, 10))
  return keys
}
