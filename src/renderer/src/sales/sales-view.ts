// Logique sans React de l'écran Ventes.
import type { SalesReport, SaleTotal } from '../../../shared/api'
import { t } from '../../../shared/i18n'
import type { PeriodKind } from '../../../shared/periods'

/** « +12 % » ; `null` : rien à comparer. */
export function changeText(amount: number, previous: number): string | null {
  if (previous === 0) return null
  const percent = Math.round(((amount - previous) / previous) * 100)
  return percent === 0 ? '0 %' : `${percent > 0 ? '+' : '−'}${Math.abs(percent).toLocaleString('fr-FR')} %`
}

export function compareLabel(kind: PeriodKind, current: boolean): string {
  return t(`sales.compare.${kind}${current ? 'Now' : ''}` as `sales.compare.${PeriodKind}`)
}

/** Sous une colonne : « 9 h », « lun. 21 », « 24 ». */
export function bucketLabel(kind: PeriodKind, name: string): string {
  if (kind === 'day') return `${Number(name)} h`
  if (kind === 'month') return String(Number(name.slice(8)))
  return new Date(`${name}T00:00:00Z`).toLocaleDateString('fr-FR', { weekday: 'short', day: 'numeric', timeZone: 'UTC' })
}

/** Dans la bulle : « 9 h à 10 h », « jeudi 24 décembre ». */
export function bucketTitle(kind: PeriodKind, name: string): string {
  if (kind === 'day') return t('sales.hour', { from: Number(name), to: Number(name) + 1 })
  return new Date(`${name}T00:00:00Z`).toLocaleDateString('fr-FR', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    timeZone: 'UTC'
  })
}

/** Un jour : seulement les heures utiles, d'un bloc, pour des colonnes assez larges. */
export function shownBuckets(kind: PeriodKind, buckets: readonly SaleTotal[]): SaleTotal[] {
  if (kind !== 'day') return [...buckets]
  const used = buckets.flatMap((b, i) => (b.count > 0 ? [i] : []))
  const first = Math.min(8, ...used)
  const last = Math.max(17, ...used)
  return buckets.slice(first, last + 1)
}

export const soldAtText = (iso: string): string =>
  `${iso.slice(8, 10)}/${iso.slice(5, 7)}/${iso.slice(0, 4)} ${iso.slice(11, 16)}`

/** Routeurs hors ligne concernés : leurs dernières ventes manquent encore. */
export function missingRouters(
  routers: readonly { id: number; name: string }[],
  online: (id: number) => boolean,
  routerId: number | null
): string[] {
  return routers.filter((r) => (routerId === null || r.id === routerId) && !online(r.id)).map((r) => r.name)
}

export const isEmpty = (report: SalesReport): boolean => report.salesTotal === 0
