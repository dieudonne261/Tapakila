// Prix, durées et quantités de données en toutes lettres, communs à l'écran et aux tickets imprimés.
import { durationSeconds } from './duration'
import { t } from './i18n'
import type { PeriodKind } from './periods'

export type ValidityUnit = 's' | 'm' | 'h' | 'd'
const UNIT_SECONDS: Record<ValidityUnit, number> = { s: 1, m: 60, h: 3600, d: 86400 }

/** Plus grande unité qui tombe juste : 1w → 7 j, 90m → 90 min. */
export function splitValidity(text: string): { validity: string; unit: ValidityUnit } {
  const seconds = durationSeconds(text)
  if (seconds === null) return { validity: '', unit: 'd' }
  const unit = (['d', 'h', 'm', 's'] as const).find((u) => seconds % UNIT_SECONDS[u] === 0) ?? 's'
  return { validity: String(seconds / UNIT_SECONDS[unit]), unit }
}

export function validityText(text: string): string {
  if (text === '') return t('profiles.none')
  const { validity, unit } = splitValidity(text)
  // Écriture inconnue : montrée telle quelle plutôt que cachée.
  return validity === '' ? text : t(`profiles.short.${unit}`, { n: validity })
}

/** « 1 jour », « 3 jours » : pour le client, sans abréviation. */
export function longDuration(text: string): string {
  const { validity, unit } = splitValidity(text)
  if (validity === '') return text
  return t(`print.${validity === '1' ? 'one' : 'many'}.${unit}`, { n: validity })
}

export function priceText(price: number | null, currency: string): string {
  return price === null ? t('profiles.none') : `${price.toLocaleString('fr-FR')} ${currency}`
}

/** « 24 décembre 2026 », « semaine du 21 décembre 2026 », « décembre 2026 » ; `from` : début de la période. */
export function periodText(kind: PeriodKind, from: string): string {
  const date = new Date(`${from.slice(0, 10)}T00:00:00Z`)
  const month = { month: 'long', year: 'numeric', timeZone: 'UTC' } as const
  if (kind === 'month') return date.toLocaleDateString('fr-FR', month)
  const day = date.toLocaleDateString('fr-FR', { day: 'numeric', ...month })
  return kind === 'day' ? day : t('sales.weekOf', { day })
}

export function dataText(bytes: number): string {
  if (bytes < 1024 ** 2) return `${Math.round(bytes / 1024).toLocaleString('fr-FR')} ${t('tickets.units.kb')}`
  const gb = bytes / 1024 ** 3
  const [value, unit] = gb >= 1 ? [gb, t('tickets.units.gb')] : [bytes / 1024 ** 2, t('tickets.units.mb')]
  return `${value.toLocaleString('fr-FR', { maximumFractionDigits: 2 })} ${unit}`
}
