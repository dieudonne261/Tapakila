// Prix, durées et quantités de données en toutes lettres, communs à l'écran et aux tickets imprimés.
import type { CashClosing, CashFigures } from './api'
import { numberText } from './currency'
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
  return price === null ? t('profiles.none') : `${numberText(price)} ${currency}`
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

/** Heure du PC : « 24/12/2026 19:05 ». */
export function clockText(iso: string): string {
  const date = new Date(iso)
  const two = (n: number): string => String(n).padStart(2, '0')
  return `${two(date.getDate())}/${two(date.getMonth() + 1)}/${date.getFullYear()} ${two(date.getHours())}:${two(date.getMinutes())}`
}

/** « Manque de 1 000 Ar », « Surplus de 500 Ar », « Aucun écart ». */
export function gapText(gap: number, currency: string): string {
  if (gap === 0) return t('cash.noGap')
  return t(gap < 0 ? 'cash.missing' : 'cash.extra', { amount: priceText(Math.abs(gap), currency) })
}

/** Calcul de l'attendu, ligne par ligne ; les lignes nulles facultatives sont omises. */
export function cashLines(figures: CashFigures | CashClosing): { key: string; label: string; amount: string }[] {
  const { currency, sales, late, entries, exits, carried } = figures
  const signed = (amount: number, sign: '+' | '−'): string => `${sign} ${priceText(amount, currency)}`
  const unused = 'unused' in figures ? figures.unused : 0
  return [
    { key: 'float', label: t('cash.float'), amount: priceText(figures.float, currency), shown: true },
    {
      key: 'sales',
      label:
        t('cash.salesLine', { n: sales.count }) +
        (late.count === 0 ? '' : t('cash.lateLine', { n: late.count, amount: priceText(late.amount, currency) })),
      amount: signed(sales.amount, '+'),
      shown: true
    },
    { key: 'entries', label: t('cash.entries'), amount: signed(entries, '+'), shown: true },
    { key: 'exits', label: t('cash.exits'), amount: signed(exits, '−'), shown: true },
    { key: 'carried', label: t('cash.carried'), amount: signed(carried, '−'), shown: carried > 0 },
    { key: 'unused', label: t('cash.unusedLine'), amount: signed(unused, '+'), shown: unused > 0 }
  ]
    .filter((line) => line.shown)
    .map(({ key, label, amount }) => ({ key, label, amount }))
}
